import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import type { Ticket } from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import TicketRow, { StatusBadge, PriorityBadge } from '@/components/TicketRow';
import { STATUSES, statusLabel, timeAgo } from '@/lib/constants';
import { Inbox, Loader2, AlertTriangle, RefreshCw } from 'lucide-react';

export default function Dashboard() {
  const [openTickets, setOpenTickets] = useState<Ticket[]>([]);
  const [allCount, setAllCount] = useState(0);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    setError(null);
    const [openRes, allRes] = await Promise.all([
      supabase
        .from('tickets')
        .select('*, categories(id, name), teams(id, name)')
        .in('status', ['new', 'assigned', 'in_progress', 'waiting_user'])
        .order('updated_at', { ascending: false })
        .limit(10),
      supabase.from('tickets').select('id', { count: 'exact', head: true }),
    ]);
    if (openRes.error || allRes.error) {
      setError(openRes.error?.message ?? allRes.error?.message ?? 'Could not load tickets');
    } else {
      setOpenTickets((openRes.data as unknown as Ticket[]) ?? []);
      setAllCount(allRes.count ?? 0);
    }
    setLoading(false);
  }

  const counts = STATUSES.map((s) => ({
    ...s,
    count: s.value === 'new' || s.value === 'assigned' || s.value === 'in_progress' || s.value === 'waiting_user'
      ? openTickets.filter((t) => t.status === s.value).length
      : null,
  }));

  return (
    <div>
      <PageHeader
        title="Dashboard"
        subtitle="Live view of the helpdesk queue"
        actions={
          <button
            onClick={load}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm font-medium text-slate-600 hover:bg-slate-50 transition-colors"
          >
            <RefreshCw className="h-4 w-4" /> Refresh
          </button>
        }
      />

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          Could not load the dashboard: {error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-6 gap-3 mb-8">
            {STATUSES.map((s) => (
              <Link
                key={s.value}
                to={`/tickets?status=${s.value}`}
                className="rounded-xl bg-white border border-slate-200 p-4 hover:border-sky-300 transition-colors"
              >
                <div className="text-2xl font-bold text-slate-900">
                  {openTickets.filter((t) => t.status === s.value).length}
                </div>
                <div className="mt-1 text-xs text-slate-500">{s.label}</div>
              </Link>
            ))}
          </div>

          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Recently updated open tickets</h2>
            <Link to="/tickets" className="text-sm text-sky-600 hover:text-sky-700">
              All tickets ({allCount}) →
            </Link>
          </div>
          {openTickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
              <Inbox className="h-10 w-10 mb-2" />
              <p className="text-sm">No open tickets — the queue is clear</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {openTickets.map((t) => (
                <TicketRow key={t.id} ticket={t} />
              ))}
            </div>
          )}
        </>
      )}
    </div>
  );
}
