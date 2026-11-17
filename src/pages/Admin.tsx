import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Category, ImportStatus, Team } from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import { formatDateTime, timeAgo } from '@/lib/constants';
import { Loader2, ShieldCheck, AlertTriangle, Plus, Trash2, Users } from 'lucide-react';

interface StaffRow {
  id: string;
  email: string;
  display_name: string;
  role: string;
}

const ROLE_OPTIONS = [
  { value: 'technician', label: 'User (tickets, replies, close)' },
  { value: 'admin', label: 'Administrator (full access)' },
];

export default function Admin() {
  const { profile } = useAuth();
  const [teams, setTeams] = useState<Team[]>([]);
  const [staff, setStaff] = useState<StaffRow[]>([]);
  const [categories, setCategories] = useState<Category[]>([]);
  const [mailboxes, setMailboxes] = useState<ImportStatus[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [newTeam, setNewTeam] = useState('');
  const [newCategory, setNewCategory] = useState('');
  const [newCategoryTeam, setNewCategoryTeam] = useState('');
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    const [tRes, cRes, mRes, pRes] = await Promise.all([
      supabase.from('teams').select('*').order('name'),
      supabase.from('categories').select('*, teams(id, name)').order('name'),
      supabase.from('import_status').select('*').order('mailbox_address'),
      supabase.from('profiles').select('id, email, display_name, role').order('email'),
    ]);
    if (tRes.error || cRes.error || mRes.error || pRes.error) {
      setError(tRes.error?.message ?? cRes.error?.message ?? mRes.error?.message ?? pRes.error?.message ?? 'Could not load settings');
    } else {
      setTeams((tRes.data as Team[]) ?? []);
      setCategories((cRes.data as unknown as Category[]) ?? []);
      setMailboxes((mRes.data as ImportStatus[]) ?? []);
      setStaff((pRes.data as StaffRow[]) ?? []);
      setError(null);
    }
    setLoading(false);
  }

  async function addTeam() {
    if (!newTeam.trim()) return;
    setBusy(true);
    await supabase.from('teams').insert({ name: newTeam.trim() });
    setNewTeam('');
    await load();
    setBusy(false);
  }

  async function addCategory() {
    if (!newCategory.trim()) return;
    setBusy(true);
    await supabase.from('categories').insert({
      name: newCategory.trim(),
      team_id: newCategoryTeam || null,
    });
    setNewCategory('');
    setNewCategoryTeam('');
    await load();
    setBusy(false);
  }

  async function toggleActive(table: 'teams' | 'categories', id: string, current: boolean) {
    setBusy(true);
    await supabase.from(table).update({ is_active: !current }).eq('id', id);
    await load();
    setBusy(false);
  }

  async function changeRole(id: string, role: string) {
    setBusy(true);
    await supabase.from('profiles').update({ role }).eq('id', id);
    await load();
    setBusy(false);
  }

  if (loading) {
    return (
      <div>
        <PageHeader title="Administration" />
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      </div>
    );
  }

  return (
    <div>
      <PageHeader title="Administration" subtitle="Teams, categories, and mailbox import health" />

      {error && (
        <div className="mb-4 rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{error}</div>
      )}

      <div className="space-y-6">
        <section className="rounded-xl bg-white border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-1 flex items-center gap-2">
            <Users className="h-4 w-4 text-slate-400" /> People & access
          </h2>
          <p className="text-xs text-slate-400 mb-4">
            Administrators have full access. Users can view tickets, reply to requesters, add notes, and close tickets.
          </p>
          <div className="space-y-2">
            {staff.map((p) => (
              <div key={p.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-4 py-2.5">
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-sm font-medium text-slate-800">
                    {p.role === 'admin' && <ShieldCheck className="h-3.5 w-3.5 text-emerald-600 shrink-0" />}
                    {p.display_name || p.email}
                  </div>
                  <div className="text-xs text-slate-400">{p.email}</div>
                </div>
                <span
                  className={`text-xs font-medium px-2 py-1 rounded-full ${
                    p.role === 'admin' ? 'bg-emerald-50 text-emerald-700' : 'bg-sky-50 text-sky-700'
                  }`}
                >
                  {p.role === 'admin' ? 'Administrator' : 'User'}
                </span>
                <select
                  value={p.role}
                  disabled={busy || p.id === profile?.id}
                  onChange={(e) => changeRole(p.id, e.target.value)}
                  className="ml-auto rounded-lg border border-slate-300 px-2.5 py-1.5 text-sm bg-white disabled:opacity-50"
                >
                  {ROLE_OPTIONS.map((r) => (
                    <option key={r.value} value={r.value}>{r.label}</option>
                  ))}
                </select>
              </div>
            ))}
          </div>
          <p className="text-xs text-slate-400 mt-3">
            New accounts are created through the sign-up screen and start as users. You cannot change your own role here.
          </p>
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-1">Mail import monitor</h2>
          <p className="text-xs text-slate-400 mb-4">
            Shows whether the mailbox import service last succeeded. If a mailbox stops updating, the import needs attention.
          </p>
          <div className="space-y-3">
            {mailboxes.map((m) => (
              <div key={m.id} className="flex flex-wrap items-center gap-3 rounded-lg border border-slate-200 px-4 py-3">
                {m.is_healthy ? (
                  <ShieldCheck className="h-5 w-5 text-emerald-600 shrink-0" />
                ) : (
                  <AlertTriangle className="h-5 w-5 text-red-600 shrink-0" />
                )}
                <div className="min-w-0">
                  <div className="text-sm font-medium text-slate-800">{m.mailbox_address}</div>
                  <div className="text-xs text-slate-400">
                    Last success: {formatDateTime(m.last_success_at)} ({timeAgo(m.last_success_at ?? '')})
                  </div>
                  {m.last_error && <div className="text-xs text-red-600 mt-0.5">{m.last_error}</div>}
                </div>
                <span
                  className={`ml-auto text-xs font-medium px-2 py-1 rounded-full ${
                    m.is_healthy ? 'bg-emerald-50 text-emerald-700' : 'bg-red-50 text-red-700'
                  }`}
                >
                  {m.is_healthy ? 'Healthy' : 'Failing'}
                </span>
              </div>
            ))}
          </div>
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Teams</h2>
          <div className="space-y-2 mb-4">
            {teams.map((t) => (
              <div key={t.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-2.5">
                <span className="text-sm text-slate-800">{t.name}</span>
                {t.email && <span className="text-xs text-slate-400">{t.email}</span>}
                <button
                  onClick={() => toggleActive('teams', t.id, t.is_active)}
                  disabled={busy}
                  className={`ml-auto text-xs font-medium px-2 py-1 rounded-full ${
                    t.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                  }`}
                >
                  {t.is_active ? 'Active' : 'Inactive'}
                </button>
              </div>
            ))}
          </div>
          <div className="flex gap-2">
            <input
              value={newTeam}
              onChange={(e) => setNewTeam(e.target.value)}
              placeholder="New team name"
              className="flex-1 rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            <button
              onClick={addTeam}
              disabled={busy || !newTeam.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        </section>

        <section className="rounded-xl bg-white border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-4">Categories</h2>
          <div className="space-y-2 mb-4">
            {categories.map((c) => {
              const team = Array.isArray(c.teams) ? c.teams[0] : c.teams;
              return (
                <div key={c.id} className="flex items-center gap-3 rounded-lg border border-slate-200 px-4 py-2.5">
                  <span className="text-sm text-slate-800">{c.name}</span>
                  <span className="text-xs text-slate-400">{team?.name ?? 'No owning team'}</span>
                  <button
                    onClick={() => toggleActive('categories', c.id, c.is_active)}
                    disabled={busy}
                    className={`ml-auto text-xs font-medium px-2 py-1 rounded-full ${
                      c.is_active ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                    }`}
                  >
                    {c.is_active ? 'Active' : 'Inactive'}
                  </button>
                </div>
              );
            })}
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              value={newCategory}
              onChange={(e) => setNewCategory(e.target.value)}
              placeholder="New category name"
              className="flex-1 min-w-[180px] rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
            />
            <select
              value={newCategoryTeam}
              onChange={(e) => setNewCategoryTeam(e.target.value)}
              className="rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white"
            >
              <option value="">No owning team</option>
              {teams.map((t) => (
                <option key={t.id} value={t.id}>{t.name}</option>
              ))}
            </select>
            <button
              onClick={addCategory}
              disabled={busy || !newCategory.trim()}
              className="inline-flex items-center gap-1 rounded-lg bg-slate-900 px-3.5 py-2 text-sm font-medium text-white hover:bg-slate-800 disabled:opacity-50"
            >
              <Plus className="h-4 w-4" /> Add
            </button>
          </div>
        </section>

        <section className="rounded-xl bg-slate-50 border border-slate-200 p-5">
          <h2 className="text-sm font-semibold text-slate-700 mb-2">Microsoft 365 connection checklist</h2>
          <ul className="text-sm text-slate-600 space-y-1.5 list-disc list-inside">
            <li>Confirm is@ and it-team@ are real mailboxes (or shared mailboxes) the service can read.</li>
            <li>Register the import service in Microsoft Entra ID with Mail.Read and Mail.Send application permissions.</li>
            <li>Restrict mailbox access to only the two ticket mailboxes via Exchange Online application RBAC.</li>
            <li>Use certificate-based authentication for the background service.</li>
            <li>Send acknowledgments with the ticket number in the subject, e.g. [TKT-1001].</li>
          </ul>
        </section>
      </div>
    </div>
  );
}
