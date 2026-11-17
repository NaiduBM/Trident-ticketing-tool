/*
# Add staff profiles and require sign-in for all helpdesk data

1. New Tables
- `profiles` — one row per staff account, auto-created when someone signs up.
  - `id` (uuid, primary key, matches the auth account id)
  - `email` (text, not null)
  - `display_name` (text) — shown on tickets, notes, and audit history
  - `role` (text: requester / technician / team_lead / admin, default technician)
  - `team_id` (uuid, nullable FK to teams)
  - `created_at`
- Trigger `handle_new_user` runs when an account is created and inserts the matching profile,
  taking the display name from the sign-up form.

2. Security changes
- RLS enabled on `profiles`. Signed-in staff can read all profiles (needed to assign tickets)
  and update only their own display name. Inserts happen only via the trigger (security definer).
- Every existing helpdesk table previously allowed anonymous (logged-out) access for the
  no-login version. All policies are re-created scoped to `authenticated` only, so a logged-out
  browser can no longer read or write any ticket data. Data remains shared among signed-in
  staff — this is an internal, single-office tool, documented as intentional.
- Anonymous role privileges revoked on all helpdesk tables.

3. Important notes
- Idempotent: drop-before-create for policies and trigger.
- No transaction control statements.
*/

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  display_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'technician',
  team_id uuid REFERENCES teams(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "profiles_read" ON profiles;
CREATE POLICY "profiles_read" ON profiles FOR SELECT
TO authenticated USING (true);

DROP POLICY IF EXISTS "profiles_update_own" ON profiles;
CREATE POLICY "profiles_update_own" ON profiles FOR UPDATE
TO authenticated USING (auth.uid() = id) WITH CHECK (auth.uid() = id);

GRANT SELECT ON profiles TO authenticated;
GRANT UPDATE (display_name) ON profiles TO authenticated;

CREATE OR REPLACE FUNCTION public.handle_new_user() RETURNS trigger
SECURITY DEFINER SET search_path = public AS $$
BEGIN
  INSERT INTO public.profiles (id, email, display_name)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'display_name', split_part(NEW.email, '@', 1))
  );
  RETURN NEW;
END;
$$ LANGUAGE plpgsql;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- Tighten every helpdesk table: signed-in staff only. Data is shared within the office tool.
DROP POLICY IF EXISTS "teams_read" ON teams;
CREATE POLICY "teams_read" ON teams FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "teams_write" ON teams;
CREATE POLICY "teams_write" ON teams FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "teams_update" ON teams;
CREATE POLICY "teams_update" ON teams FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "categories_read" ON categories;
CREATE POLICY "categories_read" ON categories FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "categories_write" ON categories;
CREATE POLICY "categories_write" ON categories FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "categories_update" ON categories;
CREATE POLICY "categories_update" ON categories FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "tickets_read" ON tickets;
CREATE POLICY "tickets_read" ON tickets FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "tickets_insert" ON tickets;
CREATE POLICY "tickets_insert" ON tickets FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "tickets_update" ON tickets;
CREATE POLICY "tickets_update" ON tickets FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

DROP POLICY IF EXISTS "ticket_messages_read" ON ticket_messages;
CREATE POLICY "ticket_messages_read" ON ticket_messages FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "ticket_messages_insert" ON ticket_messages;
CREATE POLICY "ticket_messages_insert" ON ticket_messages FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "ticket_notes_read" ON ticket_notes;
CREATE POLICY "ticket_notes_read" ON ticket_notes FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "ticket_notes_insert" ON ticket_notes;
CREATE POLICY "ticket_notes_insert" ON ticket_notes FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "ticket_notes_delete" ON ticket_notes;
CREATE POLICY "ticket_notes_delete" ON ticket_notes FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "ticket_history_read" ON ticket_history;
CREATE POLICY "ticket_history_read" ON ticket_history FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "ticket_history_insert" ON ticket_history;
CREATE POLICY "ticket_history_insert" ON ticket_history FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "attachments_read" ON attachments;
CREATE POLICY "attachments_read" ON attachments FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "attachments_insert" ON attachments;
CREATE POLICY "attachments_insert" ON attachments FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "email_review_read" ON email_review_queue;
CREATE POLICY "email_review_read" ON email_review_queue FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "email_review_insert" ON email_review_queue;
CREATE POLICY "email_review_insert" ON email_review_queue FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "email_review_update" ON email_review_queue;
CREATE POLICY "email_review_update" ON email_review_queue FOR UPDATE TO authenticated USING (true) WITH CHECK (true);
DROP POLICY IF EXISTS "email_review_delete" ON email_review_queue;
CREATE POLICY "email_review_delete" ON email_review_queue FOR DELETE TO authenticated USING (true);

DROP POLICY IF EXISTS "processed_emails_read" ON processed_emails;
CREATE POLICY "processed_emails_read" ON processed_emails FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "processed_emails_insert" ON processed_emails;
CREATE POLICY "processed_emails_insert" ON processed_emails FOR INSERT TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "import_status_read" ON import_status;
CREATE POLICY "import_status_read" ON import_status FOR SELECT TO authenticated USING (true);
DROP POLICY IF EXISTS "import_status_write" ON import_status;
CREATE POLICY "import_status_write" ON import_status FOR INSERT TO authenticated WITH CHECK (true);
DROP POLICY IF EXISTS "import_status_update" ON import_status;
CREATE POLICY "import_status_update" ON import_status FOR UPDATE TO authenticated USING (true) WITH CHECK (true);

REVOKE ALL ON teams, categories, tickets, ticket_messages, ticket_notes, ticket_history,
  attachments, email_review_queue, processed_emails, import_status FROM anon;