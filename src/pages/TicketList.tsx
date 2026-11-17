import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Ticket } from '@/lib/types';
import TicketRow from '@/components/TicketRow';
import PageHeader from '@/components/PageHeader';
import { STATUSES } from '@/lib/constants';
import { Inbox, Loader2 } from 'lucide-react';

export default function TicketList() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [statusFilter, setStatusFilter] = useState<string>('open');
  const [search, setSearch] = useState('');

  useEffect(() => {
    load();
  }, [statusFilter]);

  async function load() {
    setLoading(true);
    setError(null);
    let query = supabase
      .from('tickets')
      .select('*, categories(id, name), teams(id, name)')
      .order('updated_at', { ascending: false })
      .limit(200);

    if (statusFilter === 'open') {
      query = query.in('status', ['new', 'assigned', 'in_progress', 'waiting_user']);
    } else if (statusFilter !== 'all') {
      query = query.eq('status', statusFilter);
    }

    const { data, error: err } = await query;
    if (err) {
      setError(err.message);
      setTickets([]);
    } else {
      setTickets((data as unknown as Ticket[]) ?? []);
    }
    setLoading(false);
  }

  const visible = search
    ? tickets.filter(
        (t) =>
          t.subject.toLowerCase().includes(search.toLowerCase()) ||
          t.ticket_number.toLowerCase().includes(search.toLowerCase()) ||
          t.requester_email.toLowerCase().includes(search.toLowerCase())
      )
    : tickets;

  return (
    <div>
      <PageHeader
        title="Tickets"
        subtitle="Team queue — open work first, then everything else"
      />

      <div className="mb-4 flex flex-wrap items-center gap-2">
        <div className="flex flex-wrap gap-1.5">
          {[
            { value: 'open', label: 'Open' },
            { value: 'new', label: 'New' },
            ...STATUSES.filter((s) => s.value !== 'new').map((s) => ({ value: s.value, label: s.label })),
            { value: 'all', label: 'All' },
          ].map((f) => (
            <button
              key={f.value}
              onClick={() => setStatusFilter(f.value)}
              className={`rounded-full px-3.5 py-1.5 text-sm font-medium transition-colors ${
                statusFilter === f.value
                  ? 'bg-slate-900 text-white'
                  : 'bg-white text-slate-600 border border-slate-200 hover:border-slate-400'
              }`}
            >
              {f.label}
            </button>
          ))}
        </div>
        <input
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          placeholder="Search number, subject, sender…"
          className="ml-auto w-full sm:w-64 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
        />
      </div>

      {loading ? (
        <div className="flex items-center justify-center py-20 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          Could not load tickets: {error}
        </div>
      ) : visible.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Inbox className="h-10 w-10 mb-2" />
          <p className="text-sm">No tickets match this view</p>
        </div>
      ) : (
        <div className="space-y-2.5">
          {visible.map((t) => (
            <TicketRow key={t.id} ticket={t} />
          ))}
        </div>
      )}
    </div>
  );
}
