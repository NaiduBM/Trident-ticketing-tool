import { useEffect, useState, useCallback } from 'react';
import { useParams, Link } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type {
  Attachment,
  Ticket,
  TicketHistory,
  TicketMessage,
  TicketNote,
  TicketPriority,
  TicketStatus,
} from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import { StatusBadge, PriorityBadge } from '@/components/TicketRow';
import { STATUSES, PRIORITIES, statusLabel, priorityLabel, formatDateTime, formatBytes, timeAgo } from '@/lib/constants';
import {
  Loader2,
  Mail,
  ArrowUpRight,
  StickyNote,
  History,
  Send,
  Paperclip,
  RotateCcw,
} from 'lucide-react';

const assignable = ['Vikram (M365)', 'Neha (Team lead)', 'Ravi (File Access)', 'Imran (Telephony)', 'Arjun (Network)'];


export default function TicketDetail() {
  const { id } = useParams<{ id: string }>();
  const { profile, isAdmin } = useAuth();
  const [ticket, setTicket] = useState<Ticket | null>(null);
  const [messages, setMessages] = useState<TicketMessage[]>([]);
  const [notes, setNotes] = useState<TicketNote[]>([]);
  const [history, setHistory] = useState<TicketHistory[]>([]);
  const [attachments, setAttachments] = useState<Attachment[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  const [reply, setReply] = useState('');
  const [note, setNote] = useState('');
  const [sending, setSending] = useState(false);
  const [actionError, setActionError] = useState<string | null>(null);
  const [showHistory, setShowHistory] = useState(false);
  const [teams, setTeams] = useState<{ id: string; name: string }[]>([]);

  const load = useCallback(async () => {
    if (!id) return;
    const [tRes, mRes, nRes, hRes, aRes] = await Promise.all([
      supabase.from('tickets').select('*, categories(id, name), teams(id, name)').eq('id', id).maybeSingle(),
      supabase.from('ticket_messages').select('*').eq('ticket_id', id).order('created_at'),
      supabase.from('ticket_notes').select('*').eq('ticket_id', id).order('created_at'),
      supabase.from('ticket_history').select('*').eq('ticket_id', id).order('created_at', { ascending: false }),
      supabase.from('attachments').select('*').eq('ticket_id', id).order('uploaded_at'),
    ]);
    if (tRes.error) {
      setError(tRes.error.message);
    } else if (!tRes.data) {
      setError('Ticket not found');
    } else {
      setTicket(tRes.data as unknown as Ticket);
      setMessages((mRes.data as TicketMessage[]) ?? []);
      setNotes((nRes.data as TicketNote[]) ?? []);
      setHistory((hRes.data as TicketHistory[]) ?? []);
      setAttachments((aRes.data as Attachment[]) ?? []);
    }
    setLoading(false);
  }, [id]);

  useEffect(() => {
    setLoading(true);
    load();
    supabase.from('teams').select('id, name').eq('is_active', true).order('name')
      .then(({ data }) => setTeams(data ?? []));
  }, [load]);

  if (loading) {
    return (
      <div className="flex items-center justify-center py-24 text-slate-400">
        <Loader2 className="h-6 w-6 animate-spin" />
      </div>
    );
  }
  if (error || !ticket) {
    return (
      <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">
        {error ?? 'Ticket not found'} — <Link to="/tickets" className="underline">back to tickets</Link>
      </div>
    );
  }

  const category = Array.isArray(ticket.categories) ? ticket.categories[0] : ticket.categories;
  const team = Array.isArray(ticket.teams) ? ticket.teams[0] : ticket.teams;

  async function addHistory(action: string, oldValue: string | null, newValue: string | null) {
    await supabase.from('ticket_history').insert({
      ticket_id: ticket!.id,
      actor_name: profile?.display_name || 'Unknown',
      action,
      old_value: oldValue,
      new_value: newValue,
    });
  }

  async function patchTicket(fields: Partial<Ticket>, action: string, oldValue: string | null, newValue: string | null) {
    setActionError(null);
    setSending(true);
    const { error: err } = await supabase.from('tickets').update(fields).eq('id', ticket!.id);
    if (err) {
      setActionError(err.message);
    } else {
      await addHistory(action, oldValue, newValue);
      await load();
    }
    setSending(false);
  }

  async function changeStatus(status: TicketStatus) {
    const extra: Partial<Ticket> = { status };
    if (status === 'resolved') extra.resolved_at = new Date().toISOString();
    if (status === 'closed') extra.closed_at = new Date().toISOString();
    if (status !== 'resolved' && status !== 'closed') {
      extra.resolved_at = null;
      extra.closed_at = null;
    }
    await patchTicket(extra, 'Status', statusLabel(ticket!.status), statusLabel(status));
  }

  async function sendReply() {
    if (!reply.trim()) return;
    setSending(true);
    setActionError(null);
    const { error: err } = await supabase.from('ticket_messages').insert({
      ticket_id: ticket!.id,
      direction: 'outbound',
      sender_email: ticket!.source_mailbox ?? 'is@tridentinfosol.com',
      recipient_emails: ticket!.requester_email,
      subject: `[${ticket!.ticket_number}] Update on your request`,
      body_text: reply.trim(),
      sent_at: new Date().toISOString(),
    });
    if (err) {
      setActionError(err.message);
    } else {
      setReply('');
      await load();
    }
    setSending(false);
  }

  async function addNote() {
    if (!note.trim()) return;
    setSending(true);
    setActionError(null);
    const { error: err } = await supabase.from('ticket_notes').insert({
      ticket_id: ticket!.id,
      author_name: profile?.display_name || 'Unknown',
      note_text: note.trim(),
    });
    if (err) {
      setActionError(err.message);
    } else {
      setNote('');
      await load();
    }
    setSending(false);
  }

  return (
    <div>
      <PageHeader
        title={`${ticket.ticket_number} — ${ticket.subject}`}
        subtitle={`Requested by ${ticket.requester_name ?? ticket.requester_email} · via ${ticket.source_mailbox ?? 'email'} · ${formatDateTime(ticket.created_at)}`}
        backTo="/tickets"
        actions={<StatusBadge status={ticket.status} />}
      />

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="lg:col-span-2 space-y-6">
          <div className="rounded-xl bg-white border border-slate-200 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">Description</h2>
            <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{ticket.description}</p>
            {attachments.length > 0 && (
              <div className="mt-4 border-t border-slate-100 pt-3">
                <h3 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2 flex items-center gap-1.5">
                  <Paperclip className="h-3.5 w-3.5" /> Attachments
                </h3>
                <ul className="space-y-1.5">
                  {attachments.map((a) => (
                    <li key={a.id} className="flex items-center gap-2 text-sm">
                      <Paperclip className="h-3.5 w-3.5 text-slate-400" />
                      <span className="text-slate-700">{a.original_filename}</span>
                      <span className="text-xs text-slate-400">{formatBytes(a.size_bytes)}</span>
                      <span
                        className={`text-xs px-1.5 rounded ${
                          a.malware_scan_status === 'clean'
                            ? 'bg-emerald-50 text-emerald-700'
                            : 'bg-amber-50 text-amber-700'
                        }`}
                      >
                        {a.malware_scan_status}
                      </span>
                    </li>
                  ))}
                </ul>
              </div>
            )}
          </div>

          <div className="space-y-3">
            <h2 className="text-sm font-semibold text-slate-700">Conversation & activity</h2>
            {messages.map((m) => (
              <div
                key={m.id}
                className={`rounded-xl border p-4 ${
                  m.direction === 'inbound'
                    ? 'bg-white border-slate-200'
                    : 'bg-sky-50/60 border-sky-200'
                }`}
              >
                <div className="flex items-center gap-2 text-xs text-slate-500 mb-1.5">
                  {m.direction === 'inbound' ? (
                    <span className="inline-flex items-center gap-1 font-medium text-slate-700">
                      <Mail className="h-3.5 w-3.5" /> Email from requester
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1 font-medium text-sky-700">
                      <ArrowUpRight className="h-3.5 w-3.5" /> Reply sent
                    </span>
                  )}
                  <span>{formatDateTime(m.created_at)}</span>
                </div>
                {m.subject && <div className="text-sm font-medium text-slate-800 mb-1">{m.subject}</div>}
                <p className="text-sm text-slate-700 whitespace-pre-wrap leading-relaxed">{m.body_text}</p>
              </div>
            ))}
            {notes.map((n) => (
              <div key={n.id} className="rounded-xl border border-amber-300 bg-amber-50 p-4">
                <div className="flex items-center gap-2 text-xs text-amber-700 mb-1.5">
                  <span className="inline-flex items-center gap-1 font-semibold uppercase tracking-wide">
                    <StickyNote className="h-3.5 w-3.5" /> Internal note
                  </span>
                  <span className="text-amber-600">{n.author_name} · {formatDateTime(n.created_at)}</span>
                </div>
                <p className="text-sm text-amber-900 whitespace-pre-wrap leading-relaxed">{n.note_text}</p>
              </div>
            ))}
            {messages.length === 0 && notes.length === 0 && (
              <p className="text-sm text-slate-400 py-4">No messages or notes yet.</p>
            )}
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div>
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                Reply to requester
              </label>
              <textarea
                value={reply}
                onChange={(e) => setReply(e.target.value)}
                rows={3}
                placeholder={`Sent from ${ticket.source_mailbox ?? 'the support mailbox'} — the requester will see this.`}
                className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
              />
              <button
                onClick={sendReply}
                disabled={sending || !reply.trim()}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-sky-600 px-4 py-2 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition-colors"
              >
                <Send className="h-4 w-4" /> Send reply
              </button>
            </div>
            <div className="border-t border-slate-100 pt-4">
              <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-2">
                Add internal note (never emailed to requester)
              </label>
              <textarea
                value={note}
                onChange={(e) => setNote(e.target.value)}
                rows={2}
                placeholder="Private technician note…"
                className="w-full rounded-lg border border-amber-300 bg-amber-50/40 px-3 py-2 text-sm focus:border-amber-500 focus:outline-none focus:ring-2 focus:ring-amber-500/20"
              />
              <button
                onClick={addNote}
                disabled={sending || !note.trim()}
                className="mt-2 inline-flex items-center gap-1.5 rounded-lg bg-amber-600 px-4 py-2 text-sm font-semibold text-white hover:bg-amber-700 disabled:opacity-50 transition-colors"
              >
                <StickyNote className="h-4 w-4" /> Add note
              </button>
            </div>
            {actionError && (
              <p className="text-sm text-red-600">Something went wrong: {actionError}</p>
            )}
          </div>
        </div>

        <div className="space-y-4">
          <div className="rounded-xl bg-white border border-slate-200 p-5 space-y-4">
            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400">Status</label>
                {!isAdmin && (
                  <button
                    onClick={() => changeStatus('closed')}
                    disabled={sending || ticket.status === 'closed'}
                    className="text-xs font-semibold text-slate-600 border border-slate-300 rounded-lg px-2.5 py-1 hover:bg-slate-50 disabled:opacity-50 transition-colors"
                  >
                    Close ticket
                  </button>
                )}
              </div>
              {isAdmin ? (
                <select
                  value={ticket.status}
                  onChange={(e) => changeStatus(e.target.value as TicketStatus)}
                  className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                >
                  {STATUSES.map((s) => (
                    <option key={s.value} value={s.value}>{s.label}</option>
                  ))}
                </select>
              ) : (
                <div className="rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm text-slate-700">
                  {statusLabel(ticket.status)}
                </div>
              )}
            </div>
            {isAdmin && (
              <>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Priority</label>
                  <select
                    value={ticket.priority}
                    onChange={(e) => patchTicket({ priority: e.target.value as TicketPriority }, 'Priority', priorityLabel(ticket!.priority), PRIORITIES.find((p) => p.value === e.target.value)?.label ?? '')}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    {PRIORITIES.map((p) => (
                      <option key={p.value} value={p.value}>{p.label}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Assigned team</label>
                  <select
                    value={ticket.assigned_team_id ?? ''}
                    onChange={(e) => {
                      const teamId = e.target.value || null;
                      if (teamId) {
                        patchTicket({ assigned_team_id: teamId, status: ticket!.status === 'new' ? 'assigned' : ticket!.status }, 'Assigned team', team?.name ?? 'Unassigned', teams.find((tm) => tm.id === teamId)?.name ?? 'team');
                      }
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    <option value="">Unassigned</option>
                    {teams.map((tm) => (
                      <option key={tm.id} value={tm.id}>{tm.name}</option>
                    ))}
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold uppercase tracking-wide text-slate-400 mb-1.5">Assigned technician</label>
                  <select
                    value={ticket.assigned_user_name ?? ''}
                    onChange={(e) => {
                      const name = e.target.value || null;
                      patchTicket(
                        { assigned_user_name: name, assigned_user_id: name ? name : null, status: ticket!.status === 'new' ? 'assigned' : ticket!.status },
                        'Assigned', ticket!.assigned_user_name ?? 'Unassigned', name ?? 'Unassigned'
                      );
                    }}
                    className="w-full rounded-lg border border-slate-300 px-3 py-2 text-sm bg-white focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20"
                  >
                    <option value="">Unassigned</option>
                    {assignable.map((n) => (
                      <option key={n} value={n}>{n}</option>
                    ))}
                  </select>
                </div>
              </>
            )}
            {(ticket.status === 'resolved' || ticket.status === 'closed') && (
              <button
                onClick={() => patchTicket({ status: 'in_progress', resolved_at: null, closed_at: null }, 'Status', statusLabel(ticket!.status), 'In Progress (reopened)')}
                className="w-full inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-300 px-4 py-2 text-sm font-medium text-slate-700 hover:bg-slate-50 transition-colors"
              >
                <RotateCcw className="h-4 w-4" /> Reopen ticket
              </button>
            )}
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-5">
            <h2 className="text-xs font-semibold uppercase tracking-wide text-slate-400 mb-3">Details</h2>
            <dl className="space-y-2 text-sm">
              {[
                ['Category', category?.name ?? '—'],
                ['Team', team?.name ?? 'Unassigned'],
                ['Source mailbox', ticket.source_mailbox ?? '—'],
                ['Requester', ticket.requester_email],
                ['Resolved', formatDateTime(ticket.resolved_at)],
                ['Closed', formatDateTime(ticket.closed_at)],
                ['Last updated', timeAgo(ticket.updated_at)],
              ].map(([k, v]) => (
                <div key={k} className="flex justify-between gap-3">
                  <dt className="text-slate-400">{k}</dt>
                  <dd className="text-slate-700 text-right truncate">{v}</dd>
                </div>
              ))}
            </dl>
          </div>

          <div className="rounded-xl bg-white border border-slate-200 p-5">
            <button
              onClick={() => setShowHistory(!showHistory)}
              className="flex items-center gap-1.5 text-xs font-semibold uppercase tracking-wide text-slate-400 hover:text-slate-600"
            >
              <History className="h-3.5 w-3.5" /> Audit history ({history.length})
            </button>
            {showHistory && (
              <ul className="mt-3 space-y-3">
                {history.map((h) => (
                  <li key={h.id} className="text-xs leading-relaxed">
                    <span className="font-semibold text-slate-700">{h.actor_name}</span>{' '}
                    <span className="text-slate-600">{h.action}</span>
                    {h.old_value && <span className="text-slate-400"> · {h.old_value} → {h.new_value}</span>}
                    <div className="text-slate-400">{formatDateTime(h.created_at)}</div>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      </div>
    </div>
  );
}
