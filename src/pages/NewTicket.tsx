import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { supabase } from '@/lib/supabase';
import type { Category, TicketPriority } from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import { PRIORITIES, MAILBOXES } from '@/lib/constants';
import { Loader2, CheckCircle2 } from 'lucide-react';

export default function NewTicket() {
  const navigate = useNavigate();
  const [categories, setCategories] = useState<Category[]>([]);
  const [subject, setSubject] = useState('');
  const [description, setDescription] = useState('');
  const [requesterName, setRequesterName] = useState('');
  const [requesterEmail, setRequesterEmail] = useState('');
  const [sourceMailbox, setSourceMailbox] = useState(MAILBOXES[0]);
  const [categoryId, setCategoryId] = useState('');
  const [priority, setPriority] = useState<TicketPriority>('normal');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [created, setCreated] = useState<string | null>(null);

  useEffect(() => {
    supabase
      .from('categories')
      .select('*')
      .eq('is_active', true)
      .order('name')
      .then(({ data }) => setCategories((data as Category[]) ?? []));
  }, []);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    if (!subject.trim() || !requesterEmail.trim()) {
      setError('Subject and requester email are required.');
      return;
    }
    setSaving(true);
    const category = categories.find((c) => c.id === categoryId);
    const { data, error: err } = await supabase
      .from('tickets')
      .insert({
        subject: subject.trim(),
        description: description.trim(),
        requester_name: requesterName.trim() || null,
        requester_email: requesterEmail.trim(),
        source_mailbox: sourceMailbox,
        category_id: categoryId || null,
        priority,
        status: 'new',
      })
      .select('ticket_number, id')
      .maybeSingle();
    setSaving(false);
    if (err || !data) {
      setError(err?.message ?? 'Could not create the ticket.');
      return;
    }
    await supabase.from('ticket_history').insert({
      ticket_id: (data as { id: string }).id,
      actor_name: 'Staff (web form)',
      action: 'Created via web form',
      new_value: 'New',
    });
    setCreated((data as { ticket_number: string }).ticket_number);
    setTimeout(() => navigate(`/tickets/${(data as { id: string }).id}`), 1500);
  }

  if (created) {
    return (
      <div className="flex flex-col items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 py-20">
        <CheckCircle2 className="h-12 w-12 text-emerald-600 mb-3" />
        <h2 className="text-lg font-semibold text-emerald-900">Ticket {created} created</h2>
        <p className="text-sm text-emerald-700 mt-1">An acknowledgment email would be sent to the requester.</p>
      </div>
    );
  }

  const inputCls =
    'w-full rounded-lg border border-slate-300 bg-white px-3 py-2 text-sm focus:border-sky-500 focus:outline-none focus:ring-2 focus:ring-sky-500/20';

  return (
    <div className="max-w-2xl">
      <PageHeader
        title="New ticket"
        subtitle="For walk-ups and phone requests. Staff can also just email is@ or it-team@tridentinfosol.com."
      />
      <form onSubmit={submit} className="rounded-xl bg-white border border-slate-200 p-6 space-y-4">
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Subject *</label>
          <input value={subject} onChange={(e) => setSubject(e.target.value)} className={inputCls} placeholder="Brief summary of the issue" />
        </div>
        <div>
          <label className="block text-sm font-medium text-slate-700 mb-1">Description</label>
          <textarea value={description} onChange={(e) => setDescription(e.target.value)} rows={4} className={inputCls} placeholder="What happened, when, and who is affected?" />
        </div>
        <div className="grid gap-4 sm:grid-cols-2">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Requester name</label>
            <input value={requesterName} onChange={(e) => setRequesterName(e.target.value)} className={inputCls} placeholder="Full name" />
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Requester email *</label>
            <input value={requesterEmail} onChange={(e) => setRequesterEmail(e.target.value)} type="email" className={inputCls} placeholder="name@tridentinfosol.com" />
          </div>
        </div>
        <div className="grid gap-4 sm:grid-cols-3">
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Category</label>
            <select value={categoryId} onChange={(e) => setCategoryId(e.target.value)} className={inputCls}>
              <option value="">Uncategorized</option>
              {categories.map((c) => (
                <option key={c.id} value={c.id}>{c.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Priority</label>
            <select value={priority} onChange={(e) => setPriority(e.target.value as TicketPriority)} className={inputCls}>
              {PRIORITIES.map((p) => (
                <option key={p.value} value={p.value}>{p.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="block text-sm font-medium text-slate-700 mb-1">Received via</label>
            <select value={sourceMailbox} onChange={(e) => setSourceMailbox(e.target.value)} className={inputCls}>
              {MAILBOXES.map((m) => (
                <option key={m} value={m}>{m}</option>
              ))}
            </select>
          </div>
        </div>
        {error && <p className="text-sm text-red-600">{error}</p>}
        <button
          type="submit"
          disabled={saving}
          className="inline-flex items-center gap-2 rounded-lg bg-sky-600 px-5 py-2.5 text-sm font-semibold text-white hover:bg-sky-700 disabled:opacity-50 transition-colors"
        >
          {saving && <Loader2 className="h-4 w-4 animate-spin" />}
          Create ticket
        </button>
      </form>
    </div>
  );
}
