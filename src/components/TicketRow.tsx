import { Link } from 'react-router-dom';
import type { Ticket } from '@/lib/types';
import {
  statusLabel,
  priorityLabel,
  statusClasses,
  priorityClasses,
  timeAgo,
} from '@/lib/constants';
import { Paperclip } from 'lucide-react';

export function StatusBadge({ status }: { status: Ticket['status'] }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${statusClasses[status]}`}
    >
      {statusLabel(status)}
    </span>
  );
}

export function PriorityBadge({ priority }: { priority: Ticket['priority'] }) {
  return (
    <span
      className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-xs font-medium ring-1 ring-inset ${priorityClasses[priority]}`}
    >
      {priorityLabel(priority)}
    </span>
  );
}

export default function TicketRow({ ticket, hasAttachments }: { ticket: Ticket; hasAttachments?: boolean }) {
  const category = Array.isArray(ticket.categories) ? ticket.categories[0] : ticket.categories;
  const team = Array.isArray(ticket.teams) ? ticket.teams[0] : ticket.teams;

  return (
    <Link
      to={`/tickets/${ticket.id}`}
      className="block bg-white rounded-xl border border-slate-200 px-4 py-3.5 hover:border-sky-300 hover:shadow-sm transition-all"
    >
      <div className="flex flex-wrap items-center gap-x-3 gap-y-1.5">
        <span className="font-mono text-sm font-semibold text-slate-900">{ticket.ticket_number}</span>
        <span className="text-sm font-medium text-slate-800 truncate max-w-full sm:max-w-md">
          {ticket.subject}
        </span>
        {hasAttachments && <Paperclip className="h-3.5 w-3.5 text-slate-400 shrink-0" />}
        <span className="ml-auto text-xs text-slate-400 whitespace-nowrap">{timeAgo(ticket.updated_at)}</span>
      </div>
      <div className="mt-2 flex flex-wrap items-center gap-2">
        <StatusBadge status={ticket.status} />
        <PriorityBadge priority={ticket.priority} />
        {category && (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
            {category.name}
          </span>
        )}
        {team && (
          <span className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-0.5 text-xs text-slate-600">
            {team.name}
          </span>
        )}
        {ticket.assigned_user_name && (
          <span className="text-xs text-slate-500">→ {ticket.assigned_user_name}</span>
        )}
        <span className="text-xs text-slate-400 truncate max-w-[200px]">{ticket.requester_email}</span>
      </div>
    </Link>
  );
}
