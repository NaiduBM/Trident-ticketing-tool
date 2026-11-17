/*
# Role-based access: administrators vs regular users

1. Purpose
- Split the app into two experiences:
  - Administrators (role = 'admin'): full access — administration, teams, categories,
    mailbox monitor, email review queue, reports, and every ticket action.
  - Regular users (role = 'technician', 'team_lead', 'requester'): can work tickets —
    view the queue, reply to requesters, add internal notes, and close tickets —
    but can no longer change teams, categories, or the email review queue.

2. Database changes
- Adds a database helper `is_admin()` (SECURITY DEFINER, stable) that returns true when
  the signed-in user's profile row has role = 'admin'. Used inside policies so the
  rules are enforced by the database itself, not just hidden in the UI.
- Adds a database helper `is_staff()` that returns true for any signed-in user with a
  profile row (any role). Regular ticket work is allowed for all staff.

3. Security changes (RLS)
- `teams` and `categories`: read stays open to all authenticated staff; INSERT and
  UPDATE are now restricted to admins only. (No DELETE policies exist — unchanged.)
- `email_review_queue`: SELECT, UPDATE, DELETE restricted to admins only. INSERT
  stays open to authenticated (the import service / staff can flag mail for review).
- `tickets`: read stays open to all staff. UPDATE restricted to staff (any role) —
  replying, changing status, closing all happen via ticket updates. INSERT stays open
  to staff (creating tickets on behalf of requesters).
- `ticket_messages`, `ticket_notes`, `ticket_history`, `attachments`: staff INSERT and
  SELECT unchanged (replying and noting are the regular user's job).
- All new/replaced policies are scoped `TO authenticated`. Policies are drop-first
  created so the migration is idempotent.
- Grants re-asserted: admins need no extra grants (RLS policies reference roles the
  client already has); regular users keep existing grants. No grant changes required
  because restrictions are enforced purely through RLS.

4. Important notes
- The first user to exist (or any user promoted by an administrator directly in the
  Supabase dashboard) becomes/behaves as admin only when their profile row has
  role = 'admin'.
- Idempotent: safe to re-run.
- No transaction control statements.
*/

CREATE OR REPLACE FUNCTION public.is_admin() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE profiles.id = auth.uid() AND profiles.role = 'admin'
  );
$$;

CREATE OR REPLACE FUNCTION public.is_staff() RETURNS boolean
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles WHERE profiles.id = auth.uid()
  );
$$;

REVOKE EXECUTE ON FUNCTION public.is_admin() FROM PUBLIC, anon;
REVOKE EXECUTE ON FUNCTION public.is_staff() FROM PUBLIC, anon;
GRANT EXECUTE ON FUNCTION public.is_admin() TO authenticated;
GRANT EXECUTE ON FUNCTION public.is_staff() TO authenticated;

-- Teams: everyone reads, only admins create or change
DROP POLICY IF EXISTS "teams_write" ON teams;
CREATE POLICY "teams_write" ON teams FOR INSERT
TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "teams_update" ON teams;
CREATE POLICY "teams_update" ON teams FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Categories: everyone reads, only admins create or change
DROP POLICY IF EXISTS "categories_write" ON categories;
CREATE POLICY "categories_write" ON categories FOR INSERT
TO authenticated WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "categories_update" ON categories;
CREATE POLICY "categories_update" ON categories FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

-- Email review queue: admin-only work area
DROP POLICY IF EXISTS "email_review_read" ON email_review_queue;
CREATE POLICY "email_review_read" ON email_review_queue FOR SELECT
TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "email_review_update" ON email_review_queue;
CREATE POLICY "email_review_update" ON email_review_queue FOR UPDATE
TO authenticated USING (public.is_admin()) WITH CHECK (public.is_admin());

DROP POLICY IF EXISTS "email_review_delete" ON email_review_queue;
CREATE POLICY "email_review_delete" ON email_review_queue FOR DELETE
TO authenticated USING (public.is_admin());

-- Tickets: all staff can read and work (reply, status, close); admin unchanged
DROP POLICY IF EXISTS "tickets_read" ON tickets;
CREATE POLICY "tickets_read" ON tickets FOR SELECT
TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "tickets_insert" ON tickets;
CREATE POLICY "tickets_insert" ON tickets FOR INSERT
TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "tickets_update" ON tickets;
CREATE POLICY "tickets_update" ON tickets FOR UPDATE
TO authenticated USING (public.is_staff()) WITH CHECK (public.is_staff());

-- Ticket conversation tables stay staff-wide (replying / notes are the user's job)
DROP POLICY IF EXISTS "ticket_messages_read" ON ticket_messages;
CREATE POLICY "ticket_messages_read" ON ticket_messages FOR SELECT
TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "ticket_messages_insert" ON ticket_messages;
CREATE POLICY "ticket_messages_insert" ON ticket_messages FOR INSERT
TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ticket_notes_read" ON ticket_notes;
CREATE POLICY "ticket_notes_read" ON ticket_notes FOR SELECT
TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "ticket_notes_insert" ON ticket_notes;
CREATE POLICY "ticket_notes_insert" ON ticket_notes FOR INSERT
TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "ticket_notes_delete" ON ticket_notes;
CREATE POLICY "ticket_notes_delete" ON ticket_notes FOR DELETE
TO authenticated USING (public.is_admin());

DROP POLICY IF EXISTS "ticket_history_read" ON ticket_history;
CREATE POLICY "ticket_history_read" ON ticket_history FOR SELECT
TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "ticket_history_insert" ON ticket_history;
CREATE POLICY "ticket_history_insert" ON ticket_history FOR INSERT
TO authenticated WITH CHECK (public.is_staff());

DROP POLICY IF EXISTS "attachments_read" ON attachments;
CREATE POLICY "attachments_read" ON attachments FOR SELECT
TO authenticated USING (public.is_staff());

DROP POLICY IF EXISTS "attachments_insert" ON attachments;
CREATE POLICY "attachments_insert" ON attachments FOR INSERT
TO authenticated WITH CHECK (public.is_staff());
