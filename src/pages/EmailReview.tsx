import { useEffect, useState } from 'react';
import { supabase } from '@/lib/supabase';
import type { EmailReviewItem } from '@/lib/types';
import PageHeader from '@/components/PageHeader';
import { formatDateTime } from '@/lib/constants';
import { MailWarning, Loader2, Check } from 'lucide-react';

export default function EmailReview() {
  const [items, setItems] = useState<EmailReviewItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    load();
  }, []);

  async function load() {
    setLoading(true);
    const { data, error: err } = await supabase
      .from('email_review_queue')
      .select('*')
      .order('created_at', { ascending: false });
    if (err) setError(err.message);
    else setItems((data as EmailReviewItem[]) ?? []);
    setError(null);
    setLoading(false);
  }

  async function markResolved(id: string) {
    await supabase.from('email_review_queue').update({ status: 'resolved' }).eq('id', id);
    load();
  }

  const pending = items.filter((i) => i.status === 'pending');

  return (
    <div>
      <PageHeader
        title="Email review"
        subtitle="Emails that could not be confidently matched to a ticket. Nothing is silently lost."
      />
      {loading ? (
        <div className="flex items-center justify-center py-24 text-slate-400">
          <Loader2 className="h-6 w-6 animate-spin" />
        </div>
      ) : error ? (
        <div className="rounded-xl bg-red-50 border border-red-200 text-red-700 px-4 py-3 text-sm">{error}</div>
      ) : pending.length === 0 ? (
        <div className="flex flex-col items-center justify-center rounded-xl border border-dashed border-slate-300 bg-white py-16 text-slate-400">
          <Check className="h-10 w-10 mb-2 text-emerald-500" />
          <p className="text-sm">No emails waiting for review</p>
        </div>
      ) : (
        <div className="space-y-3">
          {pending.map((item) => (
            <div key={item.id} className="rounded-xl bg-white border border-slate-200 p-5">
              <div className="flex items-start gap-3">
                <MailWarning className="h-5 w-5 text-amber-500 mt-0.5 shrink-0" />
                <div className="min-w-0 flex-1">
                  <div className="text-sm font-medium text-slate-900">{item.subject ?? '(no subject)'}</div>
                  <div className="text-xs text-slate-500 mt-0.5">
                    From {item.sender_email ?? 'unknown'} · to {item.mailbox_address ?? 'unknown'} · {formatDateTime(item.created_at)}
                  </div>
                  <p className="mt-2 text-sm text-slate-700 whitespace-pre-wrap line-clamp-4">{item.body_text}</p>
                  <div className="mt-2 text-xs text-amber-700 bg-amber-50 rounded px-2 py-1 inline-block">
                    Reason: {item.reason}
                  </div>
                </div>
                <button
                  onClick={() => markResolved(item.id)}
                  className="shrink-0 inline-flex items-center gap-1 rounded-lg border border-slate-300 px-3 py-1.5 text-xs font-medium text-slate-600 hover:bg-slate-50"
                >
                  <Check className="h-3.5 w-3.5" /> Mark handled
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
