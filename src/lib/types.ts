export type TicketStatus = 'new' | 'assigned' | 'in_progress' | 'waiting_user' | 'resolved' | 'closed';
export type TicketPriority = 'low' | 'normal' | 'high' | 'urgent';
export type MessageDirection = 'inbound' | 'outbound';

export interface Team {
  id: string;
  name: string;
  email: string | null;
  is_active: boolean;
  created_at: string;
}

export interface Category {
  id: string;
  name: string;
  team_id: string | null;
  is_active: boolean;
  created_at: string;
  teams?: Pick<Team, 'id' | 'name'> | Pick<Team, 'id' | 'name'>[] | null;
}

export interface Ticket {
  id: string;
  ticket_number: string;
  subject: string;
  description: string;
  requester_name: string | null;
  requester_email: string;
  source_mailbox: string | null;
  category_id: string | null;
  priority: TicketPriority;
  status: TicketStatus;
  assigned_team_id: string | null;
  assigned_user_id: string | null;
  assigned_user_name: string | null;
  created_at: string;
  updated_at: string;
  resolved_at: string | null;
  closed_at: string | null;
  categories?: Pick<Category, 'id' | 'name'> | Pick<Category, 'id' | 'name'>[] | null;
  teams?: Pick<Team, 'id' | 'name'> | Pick<Team, 'id' | 'name'>[] | null;
}

export interface TicketMessage {
  id: string;
  ticket_id: string;
  direction: MessageDirection;
  sender_email: string | null;
  recipient_emails: string | null;
  subject: string | null;
  body_text: string;
  internet_message_id: string | null;
  conversation_id: string | null;
  received_at: string | null;
  sent_at: string | null;
  created_at: string;
}

export interface TicketNote {
  id: string;
  ticket_id: string;
  author_name: string;
  note_text: string;
  created_at: string;
}

export interface TicketHistory {
  id: string;
  ticket_id: string;
  actor_name: string;
  action: string;
  old_value: string | null;
  new_value: string | null;
  created_at: string;
}

export interface Attachment {
  id: string;
  ticket_id: string;
  ticket_message_id: string | null;
  original_filename: string;
  stored_filename: string;
  content_type: string | null;
  size_bytes: number | null;
  uploaded_at: string;
  malware_scan_status: string;
}

export interface EmailReviewItem {
  id: string;
  mailbox_address: string | null;
  sender_email: string | null;
  subject: string | null;
  body_text: string | null;
  internet_message_id: string | null;
  reason: string;
  status: 'pending' | 'resolved';
  created_at: string;
}

export interface ImportStatus {
  id: string;
  mailbox_address: string;
  last_success_at: string | null;
  last_attempt_at: string | null;
  last_error: string | null;
  is_healthy: boolean;
}
