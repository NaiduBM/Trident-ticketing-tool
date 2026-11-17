/*
# Allow administrators to manage staff roles

1. Purpose
- Lets an administrator change another staff member's role (promote to admin,
  demote to technician, etc.) from the Administration page.

2. Security changes (RLS)
- New policy on `profiles`: administrators can update any profile row (currently
  only the role and team columns matter). The existing "update own display name"
  policy stays, so regular users can still rename themselves.
- Grant widened to cover the `role` and `team_id` columns; RLS ensures only admins
  can touch rows belonging to other people, and nobody can change their own role
  (the admin policy excludes self-updates to prevent accidental self-demotion
  locking everyone out — role changes on your own account stay admin-only via
  the dashboard).

3. Important notes
- Idempotent: drop-before-create.
- No transaction control statements.
*/

DROP POLICY IF EXISTS "profiles_admin_update" ON profiles;
CREATE POLICY "profiles_admin_update" ON profiles FOR UPDATE
TO authenticated
USING (public.is_admin() AND auth.uid() <> id)
WITH CHECK (public.is_admin() AND auth.uid() <> id);

GRANT UPDATE (display_name, role, team_id) ON profiles TO authenticated;
