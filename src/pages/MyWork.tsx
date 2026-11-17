import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Ticket } from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import TicketRow, { StatusBadge, PriorityBadge } from '@/components/TicketRow';
import { timeAgo } from '@/lib/constants';
import { Loader2, Inbox, CheckCircle2, Reply, Ticket as TicketIcon } from 'lucide-react';

export default function MyWork() {
  const { profile } = useAuth();
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!profile) return;
    (async () => {
      setLoading(true);
      setError(null);
      const { data, error: err } = await supabase
        .from('tickets')
        .select('*, categories(id, name), teams(id, name)')
        .or(`assigned_user_id.eq.${profile.id},assigned_user_name.eq.${profile.display_name}`)
        .order('updated_at', { ascending: false })
        .limit(100);
      if (err) {
        setError(err.message);
        setTickets([]);
      } else {
        setTickets((data as unknown as Ticket[]) ?? []);
      }
      setLoading(false);
    })();
  }, [profile]);

  const open = tickets.filter((t) => ['new', 'assigned', 'in_progress', 'waiting_user'].includes(t.status));
  const closed = tickets.filter((t) => t.status === 'closed' || t.status === 'resolved');
  const awaitingReply = open.filter((t) => t.status === 'in_progress' || t.status === 'waiting_user');

  const stat = (label: string, value: number, icon: React.ReactNode) => (
    <div className="rounded-xl bg-white border border-slate-200 p-5 flex items-center gap-4">
      <div className="rounded-lg bg-sky-50 text-sky-600 p-2.5">{icon}</div>
      <div>
        <div className="text-2xl font-bold text-slate-900">{value}</div>
        <div className="text-sm text-slate-500">{label}</div>
      </div>
    </div>
  );

  return (
    <div>
      <PageHeader title="My Work" subtitle="Tickets assigned to you and your activity" />

      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
          Could not load your tickets: {error}
        </div>
      ) : (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 mb-8">
            {stat('Assigned, still open', open.length, <TicketIcon className="h-5 w-5" />)}
            {stat('Waiting on your reply', awaitingReply.length, <Reply className="h-5 w-5" />)}
            {stat('Resolved / closed', closed.length, <CheckCircle2 className="h-5 w-5" />)}
          </div>

          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-sm font-semibold text-slate-700">Tickets assigned to you</h2>
            <Link to="/tickets" className="text-sm text-sky-600 hover:text-sky-700">
              Full ticket queue →
            </Link>
          </div>
          {tickets.length === 0 ? (
            <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
              <Inbox className="h-10 w-10 mb-2" />
              <p className="text-sm">Nothing assigned to you yet</p>
            </div>
          ) : (
            <div className="space-y-2.5">
              {open.length > 0 && open.map((t) => <TicketRow key={t.id} ticket={t} />)}
              {open.length === 0 && (
                <p className="text-sm text-slate-400 py-4">
                  All caught up — your {closed.length} finished ticket{closed.length === 1 ? '' : 's'} are in the queue under Resolved and Closed.
                </p>
              )}
            </div>
          )}

          {closed.length > 0 && (
            <>
              <h2 className="text-sm font-semibold text-slate-700 mt-8 mb-3">Recently finished</h2>
              <div className="space-y-2.5">
                {closed.slice(0, 10).map((t) => (
                  <Link
                    key={t.id}
                    to={`/tickets/${t.id}`}
                    className="block rounded-xl bg-white border border-slate-200 px-4 py-3 hover:border-sky-300 transition-colors"
                  >
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="text-xs font-mono text-slate-400">{t.ticket_number}</span>
                      <span className="text-sm font-medium text-slate-800 truncate">{t.subject}</span>
                      <span className="ml-auto text-xs text-slate-400">{timeAgo(t.updated_at)}</span>
                      <StatusBadge status={t.status} />
                      <PriorityBadge priority={t.priority} />
                    </div>
                  </Link>
                ))}
              </div>
            </>
          )}
        </>
      )}
    </div>
  );
}
