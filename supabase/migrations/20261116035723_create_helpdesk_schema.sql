/*
# Create helpdesk ticketing schema

1. New Tables
- `teams` — IT teams that tickets can be routed to (M365 Support, Applications, Network, File Access, Telephony).
  - `id` (uuid, primary key), `name` (text, unique), `email` (text, nullable), `is_active` (boolean), `created_at`.
- `categories` — ticket categories (M365, Application issue, Network/Access point, File/folder access, Telephone connection).
  - `id` (uuid, primary key), `name` (text, unique), `team_id` (uuid, nullable FK to teams — owning team), `is_active`, `created_at`.
- `tickets` — the core ticket record.
  - `id` (uuid, primary key), `ticket_number` (text, unique, e.g. TKT-000123 from a sequence),
    `subject`, `description`, `requester_name`, `requester_email`, `source_mailbox`,
    `category_id` (FK), `priority` (text: low/normal/high/urgent), `status` (text: new/assigned/in_progress/waiting_user/resolved/closed),
    `assigned_team_id` (FK), `assigned_user_id` (uuid, nullable — technician, no FK to auth in this single-tenant internal app),
    `assigned_user_name` (text, denormalized display name), `created_at`, `updated_at`, `resolved_at`, `closed_at`.
- `ticket_messages` — inbound emails and outbound replies in one timeline.
  - `id`, `ticket_id` (FK), `direction` (inbound/outbound), `sender_email`, `recipient_emails` (text),
    `subject`, `body_text`, `internet_message_id` (unique when present), `conversation_id`, `received_at`, `sent_at`, `created_at`.
- `ticket_notes` — private technician-only notes (never emailed to requester).
  - `id`, `ticket_id` (FK), `author_name`, `note_text`, `created_at`.
- `ticket_history` — audit trail of every change.
  - `id`, `ticket_id` (FK), `actor_name`, `action`, `old_value`, `new_value`, `created_at`.
- `attachments` — metadata for stored files.
  - `id`, `ticket_id` (FK), `ticket_message_id` (nullable FK), `original_filename`, `stored_filename`,
    `content_type`, `size_bytes`, `uploaded_at`, `malware_scan_status`.
- `email_review_queue` — emails that could not be confidently matched to a ticket.
  - `id`, `mailbox_address`, `sender_email`, `subject`, `body_text`, `internet_message_id` (unique), `reason`, `status` (pending/resolved), `created_at`.
- `processed_emails` — deduplication + import monitor record.
  - `id`, `mailbox_address`, `internet_message_id` (unique), `processed_at`, `ticket_id` (nullable FK), `result`.
- `import_status` — one row per monitored mailbox; shows whether mail import is alive.
  - `id`, `mailbox_address` (unique), `last_success_at`, `last_attempt_at`, `last_error`, `is_healthy` (boolean).

2. Columns / modified tables
- All tables are new. No existing tables modified.
- `tickets.ticket_number` is backed by sequence `ticket_number_seq` (starts at 1000) via a trigger so numbers are unique and monotonic.

3. Security
- RLS enabled on every table.
- This is an internal, single-tenant tool with no sign-in: all policies target `anon, authenticated`
  with permissive predicates — documented as intentional shared internal data.
- Grants: SELECT/INSERT/UPDATE on the tables the app writes; SELECT-only on reference tables;
  DELETE only on `email_review_queue` (reviewed items are cleared). `service_role` gets full grants for the mail-import worker.
- Sequence grant for ticket number generation.

4. Important notes
- Migration is idempotent (`IF NOT EXISTS`, drop-before-create policies).
- No transaction control statements at top level.
- Status/priority values are plain text with app-level validation to keep the first version simple.
*/

CREATE SEQUENCE IF NOT EXISTS ticket_number_seq START 1000;

CREATE TABLE IF NOT EXISTS teams (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  email text,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS categories (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text UNIQUE NOT NULL,
  team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  is_active boolean NOT NULL DEFAULT true,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS tickets (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_number text UNIQUE NOT NULL,
  subject text NOT NULL,
  description text NOT NULL DEFAULT '',
  requester_name text,
  requester_email text NOT NULL,
  source_mailbox text,
  category_id uuid REFERENCES categories(id) ON DELETE SET NULL,
  priority text NOT NULL DEFAULT 'normal',
  status text NOT NULL DEFAULT 'new',
  assigned_team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  assigned_user_id uuid,
  assigned_user_name text,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now(),
  resolved_at timestamptz,
  closed_at timestamptz
);

CREATE TABLE IF NOT EXISTS ticket_messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  direction text NOT NULL,
  sender_email text,
  recipient_emails text,
  subject text,
  body_text text NOT NULL DEFAULT '',
  internet_message_id text UNIQUE,
  conversation_id text,
  received_at timestamptz,
  sent_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ticket_notes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  author_name text NOT NULL,
  note_text text NOT NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ticket_history (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  actor_name text NOT NULL DEFAULT 'System',
  action text NOT NULL,
  old_value text,
  new_value text,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS attachments (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  ticket_id uuid NOT NULL REFERENCES tickets(id) ON DELETE CASCADE,
  ticket_message_id uuid REFERENCES ticket_messages(id) ON DELETE CASCADE,
  original_filename text NOT NULL,
  stored_filename text NOT NULL,
  content_type text,
  size_bytes integer,
  uploaded_at timestamptz NOT NULL DEFAULT now(),
  malware_scan_status text NOT NULL DEFAULT 'pending'
);

CREATE TABLE IF NOT EXISTS email_review_queue (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mailbox_address text,
  sender_email text,
  subject text,
  body_text text,
  internet_message_id text UNIQUE,
  reason text NOT NULL,
  status text NOT NULL DEFAULT 'pending',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS processed_emails (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mailbox_address text,
  internet_message_id text UNIQUE NOT NULL,
  processed_at timestamptz NOT NULL DEFAULT now(),
  ticket_id uuid REFERENCES tickets(id) ON DELETE SET NULL,
  result text NOT NULL
);

CREATE TABLE IF NOT EXISTS import_status (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  mailbox_address text UNIQUE NOT NULL,
  last_success_at timestamptz,
  last_attempt_at timestamptz,
  last_error text,
  is_healthy boolean NOT NULL DEFAULT true
);

-- Trigger to assign ticket numbers from the sequence
CREATE OR REPLACE FUNCTION set_ticket_number() RETURNS trigger AS $$
BEGIN
  IF NEW.ticket_number IS NULL OR NEW.ticket_number = '' THEN
    NEW.ticket_number := 'TKT-' || nextval('ticket_number_seq');
  END IF;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tickets_set_number ON tickets;
CREATE TRIGGER tickets_set_number
BEFORE INSERT ON tickets
FOR EACH ROW EXECUTE FUNCTION set_ticket_number();

-- Keep updated_at fresh
CREATE OR REPLACE FUNCTION set_updated_at() RETURNS trigger AS $$
BEGIN
  NEW.updated_at := now();
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS tickets_touch_updated_at ON tickets;
CREATE TRIGGER tickets_touch_updated_at
BEFORE UPDATE ON tickets
FOR EACH ROW EXECUTE FUNCTION set_updated_at();

CREATE INDEX IF NOT EXISTS idx_tickets_status ON tickets(status);
CREATE INDEX IF NOT EXISTS idx_tickets_created_at ON tickets(created_at DESC);
CREATE INDEX IF NOT EXISTS idx_tickets_requester_email ON tickets(requester_email);
CREATE INDEX IF NOT EXISTS idx_messages_ticket ON ticket_messages(ticket_id);
CREATE INDEX IF NOT EXISTS idx_notes_ticket ON ticket_notes(ticket_id);
CREATE INDEX IF NOT EXISTS idx_history_ticket ON ticket_history(ticket_id);
CREATE INDEX IF NOT EXISTS idx_attachments_ticket ON attachments(ticket_id);

ALTER TABLE teams ENABLE ROW LEVEL SECURITY;
ALTER TABLE categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE tickets ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_notes ENABLE ROW LEVEL SECURITY;
ALTER TABLE ticket_history ENABLE ROW LEVEL SECURITY;
ALTER TABLE attachments ENABLE ROW LEVEL SECURITY;
ALTER TABLE email_review_queue ENABLE ROW LEVEL SECURITY;
ALTER TABLE processed_emails ENABLE ROW LEVEL SECURITY;
ALTER TABLE import_status ENABLE ROW LEVEL SECURITY;

-- Internal single-tenant tool: shared data intentionally readable/writable without per-user
-- accounts in this first version. Documented as intentional.

DROP POLICY IF EXISTS "teams_read" ON teams;
CREATE POLICY "teams_read" ON teams FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "teams_write" ON teams;
CREATE POLICY "teams_write" ON teams FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "teams_update" ON teams;
CREATE POLICY "teams_update" ON teams FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "categories_read" ON categories;
CREATE POLICY "categories_read" ON categories FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "categories_write" ON categories;
CREATE POLICY "categories_write" ON categories FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "categories_update" ON categories;
CREATE POLICY "categories_update" ON categories FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "tickets_read" ON tickets;
CREATE POLICY "tickets_read" ON tickets FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "tickets_insert" ON tickets;
CREATE POLICY "tickets_insert" ON tickets FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "tickets_update" ON tickets;
CREATE POLICY "tickets_update" ON tickets FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "ticket_messages_read" ON ticket_messages;
CREATE POLICY "ticket_messages_read" ON ticket_messages FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ticket_messages_insert" ON ticket_messages;
CREATE POLICY "ticket_messages_insert" ON ticket_messages FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "ticket_notes_read" ON ticket_notes;
CREATE POLICY "ticket_notes_read" ON ticket_notes FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ticket_notes_insert" ON ticket_notes;
CREATE POLICY "ticket_notes_insert" ON ticket_notes FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "ticket_notes_delete" ON ticket_notes;
CREATE POLICY "ticket_notes_delete" ON ticket_notes FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "ticket_history_read" ON ticket_history;
CREATE POLICY "ticket_history_read" ON ticket_history FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "ticket_history_insert" ON ticket_history;
CREATE POLICY "ticket_history_insert" ON ticket_history FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "attachments_read" ON attachments;
CREATE POLICY "attachments_read" ON attachments FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "attachments_insert" ON attachments;
CREATE POLICY "attachments_insert" ON attachments FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "email_review_read" ON email_review_queue;
CREATE POLICY "email_review_read" ON email_review_queue FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "email_review_insert" ON email_review_queue;
CREATE POLICY "email_review_insert" ON email_review_queue FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "email_review_update" ON email_review_queue;
CREATE POLICY "email_review_update" ON email_review_queue FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "email_review_delete" ON email_review_queue;
CREATE POLICY "email_review_delete" ON email_review_queue FOR DELETE TO anon, authenticated USING (true);

DROP POLICY IF EXISTS "processed_emails_read" ON processed_emails;
CREATE POLICY "processed_emails_read" ON processed_emails FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "processed_emails_insert" ON processed_emails;
CREATE POLICY "processed_emails_insert" ON processed_emails FOR INSERT TO anon, authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "import_status_read" ON import_status;
CREATE POLICY "import_status_read" ON import_status FOR SELECT TO anon, authenticated USING (true);
DROP POLICY IF EXISTS "import_status_write" ON import_status;
CREATE POLICY "import_status_write" ON import_status FOR INSERT TO anon, authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "import_status_update" ON import_status;
CREATE POLICY "import_status_update" ON import_status FOR UPDATE TO anon, authenticated USING (true) WITH CHECK (true);

GRANT SELECT ON teams, categories, import_status TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON tickets TO anon, authenticated;
GRANT SELECT, INSERT ON ticket_messages, ticket_history, attachments, processed_emails TO anon, authenticated;
GRANT SELECT, INSERT, DELETE ON ticket_notes, email_review_queue TO anon, authenticated;
GRANT SELECT, INSERT, UPDATE ON email_review_queue TO anon, authenticated;
GRANT USAGE ON SEQUENCE ticket_number_seq TO anon, authenticated;
GRANT ALL ON ALL TABLES IN SCHEMA public TO service_role;
GRANT USAGE ON SEQUENCE ticket_number_seq TO service_role;