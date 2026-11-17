import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { Category, Ticket } from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import { STATUSES, priorityLabel } from '@/lib/constants';
import { Loader2 } from 'lucide-react';

export default function Reports() {
  const [tickets, setTickets] = useState<Ticket[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [tRes, cRes] = await Promise.all([
        supabase.from('tickets').select('*, categories(id, name), teams(id, name)').order('created_at', { ascending: false }).limit(500),
        supabase.from('categories').select('*'),
      ]);
      if (tRes.error || cRes.error) {
        setError(tRes.error?.message ?? cRes.error?.message ?? 'Could not load reports');
      } else {
        setTickets((tRes.data as unknown as Ticket[]) ?? []);
        setCategories((cRes.data as Category[]) ?? []);
      }
      setLoading(false);
    })();
  }, []);

  if (loading) {
    return (
      <div>
        <PageHeader title="Reports" />
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div>
        <PageHeader title="Reports" />
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{error}</div>
      </div>
    );
  }

  const total = tickets.length;
  const open = tickets.filter((t) => ['new', 'assigned', 'in_progress', 'waiting_user'].includes(t.status));
  const resolved = tickets.filter((t) => t.status === 'resolved' || t.status === 'closed');
  const avgResolutionHours =
    resolved.length > 0
      ? resolved.reduce((sum, t) => {
          const end = t.closed_at ?? t.resolved_at;
          if (!end) return sum;
          return sum + (new Date(end).getTime() - new Date(t.created_at).getTime()) / 3600000;
        }, 0) / resolved.length
      : null;

  const byCategory = categories
    .map((c) => ({ name: c.name, count: tickets.filter((t) => t.category_id === c.id).length }))
    .filter((c) => c.count > 0)
    .sort((a, b) => b.count - a.count);
  const maxCat = Math.max(1, ...byCategory.map((c) => c.count));

  const byPriority = (['urgent', 'high', 'normal', 'low'] as const).map((p) => ({
    priority: p,
    open: open.filter((t) => t.priority === p).length,
  }));

  const byTeam = Object.entries(
    tickets.reduce<Record<string, number>>((acc, t) => {
      const team = Array.isArray(t.teams) ? t.teams[0] : t.teams;
      const name = team?.name ?? 'Unassigned';
      acc[name] = (acc[name] ?? 0) + 1;
      return acc;
    }, {})
  ).sort((a, b) => b[1] - a[1]);
  const maxTeam = Math.max(1, ...byTeam.map(([, n]) => n));

  const last30 = tickets.filter((t) => new Date(t.created_at).getTime() > Date.now() - 30 * 86400000).length;

  const card = 'rounded-xl bg-white border border-slate-200 p-5';
  const stat = (label: string, value: string, sub?: string) => (
    <div className={card}>
      <div className="text-3xl font-bold text-slate-900">{value}</div>
      <div className="mt-1 text-sm text-slate-500">{label}</div>
      {sub && <div className="text-xs text-slate-400 mt-0.5">{sub}</div>}
    </div>
  );

  return (
    <div>
      <PageHeader title="Reports" subtitle="Ticket volume, backlog, and resolution performance" />
      <div className="grid grid-cols-2 xl:grid-cols-4 gap-3 mb-6">
        {stat('Total tickets', String(total))}
        {stat('Open backlog', String(open.length), 'new, assigned, in progress, waiting')}
        {stat('Resolved / closed', String(resolved.length))}
        {stat('Avg resolution time', avgResolutionHours !== null ? `${avgResolutionHours.toFixed(1)} h` : '—', `${last30} tickets in last 30 days`)}
      </div>

      <div className="grid gap-4 lg:grid-cols-2">
        <div className={card}>
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Open backlog by priority</h2>
          <div className="space-y-3">
            {byPriority.map(({ priority, open: n }) => (
              <div key={priority} className="flex items-center gap-3">
                <span className="w-16 text-sm text-slate-600">{priorityLabel(priority)}</span>
                <div className="flex-1 h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div
                    className={`h-full rounded-full ${
                      priority === 'urgent' ? 'bg-red-600' : priority === 'high' ? 'bg-red-400' : priority === 'normal' ? 'bg-blue-400' : 'bg-slate-300'
                    }`}
                    style={{ width: `${open.length ? (n / open.length) * 100 : 0}%` }}
                  />
                </div>
                <span className="w-8 text-sm font-medium text-slate-700 text-right">{n}</span>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Tickets by category</h2>
          {byCategory.length === 0 ? (
            <p className="text-sm text-slate-400">No categorized tickets yet.</p>
          ) : (
            <div className="space-y-3">
              {byCategory.map((c) => (
                <div key={c.name}>
                  <div className="flex justify-between text-sm mb-1">
                    <span className="text-slate-600">{c.name}</span>
                    <span className="font-medium text-slate-700">{c.count}</span>
                  </div>
                  <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                    <div className="h-full rounded-full bg-sky-500" style={{ width: `${(c.count / maxCat) * 100}%` }} />
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className={card}>
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Tickets by team</h2>
          <div className="space-y-3">
            {byTeam.map(([name, n]) => (
              <div key={name}>
                <div className="flex justify-between text-sm mb-1">
                  <span className="text-slate-600">{name}</span>
                  <span className="font-medium text-slate-700">{n}</span>
                </div>
                <div className="h-2.5 rounded-full bg-slate-100 overflow-hidden">
                  <div className="h-full rounded-full bg-slate-500" style={{ width: `${(n / maxTeam) * 100}%` }} />
                </div>
              </div>
            ))}
          </div>
        </div>

        <div className={card}>
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Status distribution</h2>
          <div className="space-y-3">
            {STATUSES.map((s) => {
              const n = tickets.filter((t) => t.status === s.value).length;
              return (
                <div key={s.value} className="flex justify-between items-center text-sm">
                  <span className="text-slate-600">{s.label}</span>
                  <span className="font-medium text-slate-700">{n}</span>
                </div>
              );
            })}
          </div>
        </div>
      </div>
    </div>
  );
}
