import type { TicketPriority, TicketStatus } from './types';

export const STATUSES: { value: TicketStatus; label: string }[] = [
  { value: 'new', label: 'New' },
  { value: 'assigned', label: 'Assigned' },
  { value: 'in_progress', label: 'In Progress' },
  { value: 'waiting_user', label: 'Waiting for User' },
  { value: 'resolved', label: 'Resolved' },
  { value: 'closed', label: 'Closed' },
];

export const PRIORITIES: { value: TicketPriority; label: string }[] = [
  { value: 'low', label: 'Low' },
  { value: 'normal', label: 'Normal' },
  { value: 'high', label: 'High' },
  { value: 'urgent', label: 'Urgent' },
];

export const MAILBOXES = ['is@tridentinfosol.com', 'it-team@tridentinfosol.com'];

export const statusLabel = (s: TicketStatus) => STATUSES.find((x) => x.value === s)?.label ?? s;
export const priorityLabel = (p: TicketPriority) => PRIORITIES.find((x) => x.value === p)?.label ?? p;

export const statusClasses: Record<TicketStatus, string> = {
  new: 'bg-sky-100 text-sky-800 ring-sky-600/20',
  assigned: 'bg-violet-100 text-violet-800 ring-violet-600/20',
  in_progress: 'bg-amber-100 text-amber-800 ring-amber-600/20',
  waiting_user: 'bg-orange-100 text-orange-800 ring-orange-600/20',
  resolved: 'bg-emerald-100 text-emerald-800 ring-emerald-600/20',
  closed: 'bg-slate-200 text-slate-700 ring-slate-500/20',
};

export const priorityClasses: Record<TicketPriority, string> = {
  low: 'bg-slate-100 text-slate-600 ring-slate-500/20',
  normal: 'bg-blue-100 text-blue-800 ring-blue-600/20',
  high: 'bg-red-100 text-red-800 ring-red-600/20',
  urgent: 'bg-red-600 text-white ring-red-700/50',
};

export function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return 'just now';
  if (mins < 60) return `${mins}m ago`;
  const hours = Math.floor(mins / 60);
  if (hours < 24) return `${hours}h ago`;
  const days = Math.floor(hours / 24);
  if (days < 30) return `${days}d ago`;
  return new Date(iso).toLocaleDateString();
}

export function formatDateTime(iso: string | null): string {
  if (!iso) return '—';
  return new Date(iso).toLocaleString(undefined, {
    day: 'numeric',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  });
}

export function formatBytes(bytes: number | null): string {
  if (!bytes) return '—';
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(0)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}
