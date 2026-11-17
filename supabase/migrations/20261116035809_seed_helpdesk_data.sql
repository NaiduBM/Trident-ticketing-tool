/*
# Seed teams, categories, import status, and demo tickets

1. Data seeded
- 5 teams: M365 Support, Applications, Network, File Access, Telephony.
- 5 categories, each mapped to its owning team.
- 2 monitored mailboxes with healthy import status.
- 6 demo tickets across statuses with messages, notes, history, attachments,
  referenced by stable ticket_number so re-runs are safe.

2. Security
- No policy changes; rows governed by existing RLS.
*/

INSERT INTO teams (name, email) VALUES
  ('M365 Support', 'm365-support@tridentinfosol.com'),
  ('Applications', 'apps-support@tridentinfosol.com'),
  ('Network', 'network-support@tridentinfosol.com'),
  ('File Access', 'files-support@tridentinfosol.com'),
  ('Telephony', 'telephony-support@tridentinfosol.com')
ON CONFLICT (name) DO NOTHING;

INSERT INTO categories (name, team_id)
SELECT v.name, t.id
FROM (VALUES
  ('Microsoft 365', 'M365 Support'),
  ('Application issue', 'Applications'),
  ('Network / Access point', 'Network'),
  ('File / folder access', 'File Access'),
  ('Telephone connection', 'Telephony')
) AS v(name, team_name)
JOIN teams t ON t.name = v.team_name
ON CONFLICT (name) DO NOTHING;

INSERT INTO import_status (mailbox_address, last_success_at, last_attempt_at, is_healthy)
VALUES
  ('is@tridentinfosol.com', now() - interval '2 minutes', now() - interval '2 minutes', true),
  ('it-team@tridentinfosol.com', now() - interval '3 minutes', now() - interval '3 minutes', true)
ON CONFLICT (mailbox_address) DO NOTHING;

INSERT INTO tickets (ticket_number, subject, description, requester_name, requester_email, source_mailbox, category_id, priority, status, assigned_team_id, created_at, resolved_at, closed_at)
SELECT v.ticket_number, v.subject, v.description, v.requester_name, v.requester_email, v.source_mailbox,
       c.id, v.priority, v.status, c.team_id, v.created_at, v.resolved_at, v.closed_at
FROM (VALUES
  ('TKT-1001', 'Outlook keeps asking for password', 'Since this morning Outlook prompts for my password every few minutes even after resetting it.',
   'Priya Sharma', 'priya.sharma@tridentinfosol.com', 'is@tridentinfosol.com', 'Microsoft 365', 'high', 'in_progress', now() - interval '5 hours', NULL, NULL),
  ('TKT-1002', 'Cannot reach shared folder \\fs1\projects', 'Getting access denied on the projects share. Worked fine yesterday.',
   'Arun Kumar', 'arun.kumar@tridentinfosol.com', 'it-team@tridentinfosol.com', 'File / folder access', 'normal', 'assigned', now() - interval '1 day', NULL, NULL),
  ('TKT-1003', 'Office Wi-Fi drops every few minutes', 'Access point near meeting room 3 seems to drop connections repeatedly.',
   'Meera Iyer', 'meera.iyer@tridentinfosol.com', 'is@tridentinfosol.com', 'Network / Access point', 'high', 'new', now() - interval '40 minutes', NULL, NULL),
  ('TKT-1004', 'Desk phone has no dial tone', 'Phone at reception shows Line not registered.',
   'Rahul Verma', 'rahul.verma@tridentinfosol.com', 'it-team@tridentinfosol.com', 'Telephone connection', 'urgent', 'waiting_user', now() - interval '2 days', NULL, NULL),
  ('TKT-1005', 'Excel crashes when opening monthly report', 'Excel closes instantly when I open the monthly_report macro file.',
   'Sana Khan', 'sana.khan@tridentinfosol.com', 'is@tridentinfosol.com', 'Application issue', 'normal', 'resolved', now() - interval '3 days', now() - interval '1 day', NULL),
  ('TKT-1006', 'New starter needs M365 license', 'Please provision a Microsoft 365 license for the new joiner starting Monday.',
   'Dev Patel', 'dev.patel@tridentinfosol.com', 'is@tridentinfosol.com', 'Microsoft 365', 'low', 'closed', now() - interval '6 days', now() - interval '5 days', now() - interval '4 days')
) AS v(ticket_number, subject, description, requester_name, requester_email, source_mailbox, category, priority, status, created_at, resolved_at, closed_at)
JOIN categories c ON c.name = v.category
ON CONFLICT (ticket_number) DO NOTHING;

INSERT INTO ticket_messages (ticket_id, direction, sender_email, recipient_emails, subject, body_text, received_at, sent_at, created_at)
SELECT tk.id, m.direction, m.sender_email, m.recipient_emails, m.subject, m.body_text, m.at, m.at, m.at
FROM (VALUES
  ('TKT-1001', 'inbound', 'priya.sharma@tridentinfosol.com', 'is@tridentinfosol.com', 'Outlook keeps asking for password', 'Since this morning Outlook prompts for my password every few minutes even after resetting it.', now() - interval '5 hours'),
  ('TKT-1001', 'outbound', 'is@tridentinfosol.com', 'priya.sharma@tridentinfosol.com', '[TKT-1001] We received your request', 'Thank you for your request. Our M365 team is looking into the password prompt issue and will update you shortly.', now() - interval '5 hours' + interval '10 minutes'),
  ('TKT-1002', 'inbound', 'arun.kumar@tridentinfosol.com', 'it-team@tridentinfosol.com', 'Cannot reach shared folder \\fs1\projects', 'Getting access denied on the projects share. Worked fine yesterday.', now() - interval '1 day'),
  ('TKT-1003', 'inbound', 'meera.iyer@tridentinfosol.com', 'is@tridentinfosol.com', 'Office Wi-Fi drops every few minutes', 'Access point near meeting room 3 seems to drop connections repeatedly.', now() - interval '40 minutes'),
  ('TKT-1004', 'inbound', 'rahul.verma@tridentinfosol.com', 'it-team@tridentinfosol.com', 'Desk phone has no dial tone', 'Phone at reception shows Line not registered.', now() - interval '2 days'),
  ('TKT-1004', 'outbound', 'it-team@tridentinfosol.com', 'rahul.verma@tridentinfosol.com', '[TKT-1004] We need more details', 'Could you confirm the extension number printed on the phone so we can check its registration on the PBX?', now() - interval '1 day' + interval '3 hours'),
  ('TKT-1005', 'inbound', 'sana.khan@tridentinfosol.com', 'is@tridentinfosol.com', 'Excel crashes when opening monthly report', 'Excel closes instantly when I open the monthly_report macro file.', now() - interval '3 days'),
  ('TKT-1005', 'outbound', 'is@tridentinfosol.com', 'sana.khan@tridentinfosol.com', '[TKT-1005] Your request has been resolved', 'We repaired the macro file and confirmed Excel opens it without crashing. Reply within 7 days to reopen if it happens again.', now() - interval '1 day')
) AS m(ticket_number, direction, sender_email, recipient_emails, subject, body_text, at)
JOIN tickets tk ON tk.ticket_number = m.ticket_number
WHERE NOT EXISTS (SELECT 1 FROM ticket_messages tm WHERE tm.ticket_id = tk.id AND tm.subject = m.subject);

INSERT INTO ticket_notes (ticket_id, author_name, note_text, created_at)
SELECT tk.id, n.author_name, n.note_text, n.at
FROM (VALUES
  ('TKT-1001', 'Vikram (M365)', 'Credential Manager cleared, still prompting. Suspects stale Modern Auth token; raising with Microsoft support queue.', now() - interval '4 hours'),
  ('TKT-1002', 'Neha (File Access)', 'User group membership looks right in AD. Checking NTFS ACL on the projects share next.', now() - interval '20 hours'),
  ('TKT-1004', 'Imran (Telephony)', 'Extension 214 shows unregistered on PBX. Awaiting extension number confirmation from requester.', now() - interval '1 day')
) AS n(ticket_number, author_name, note_text, at)
JOIN tickets tk ON tk.ticket_number = n.ticket_number
WHERE NOT EXISTS (SELECT 1 FROM ticket_notes tn WHERE tn.note_text = n.note_text);

INSERT INTO ticket_history (ticket_id, actor_name, action, old_value, new_value, created_at)
SELECT tk.id, h.actor_name, h.action, h.old_value, h.new_value, h.at
FROM (VALUES
  ('TKT-1001', 'System', 'Created from email is@tridentinfosol.com', NULL, 'New', now() - interval '5 hours'),
  ('TKT-1001', 'Neha (Team lead)', 'Assigned', NULL, 'M365 Support / Vikram', now() - interval '4 hours' - interval '30 minutes'),
  ('TKT-1001', 'Vikram (M365)', 'Status', 'Assigned', 'In Progress', now() - interval '4 hours'),
  ('TKT-1002', 'System', 'Created from email it-team@tridentinfosol.com', NULL, 'New', now() - interval '1 day'),
  ('TKT-1002', 'Neha (Team lead)', 'Assigned', NULL, 'File Access / Ravi', now() - interval '20 hours'),
  ('TKT-1004', 'System', 'Created from email it-team@tridentinfosol.com', NULL, 'New', now() - interval '2 days'),
  ('TKT-1004', 'Imran (Telephony)', 'Status', 'In Progress', 'Waiting for User', now() - interval '1 day' + interval '3 hours'),
  ('TKT-1005', 'Ravi (File Access)', 'Status', 'In Progress', 'Resolved', now() - interval '1 day')
) AS h(ticket_number, actor_name, action, old_value, new_value, at)
JOIN tickets tk ON tk.ticket_number = h.ticket_number
WHERE NOT EXISTS (SELECT 1 FROM ticket_history th WHERE th.ticket_id = tk.id AND th.action = h.action AND th.old_value IS NOT DISTINCT FROM h.old_value);

INSERT INTO attachments (ticket_id, original_filename, stored_filename, content_type, size_bytes, malware_scan_status, uploaded_at)
SELECT tk.id, a.original_filename, a.stored_filename, a.content_type, a.size_bytes, 'clean', a.at
FROM (VALUES
  ('TKT-1005', 'screenshot_crash.png', 'att_8f3c9d1a.png', 'image/png', 184320, now() - interval '3 days'),
  ('TKT-1003', 'wifi_log.txt', 'att_2b7e5c04.txt', 'text/plain', 20480, now() - interval '40 minutes')
) AS a(ticket_number, original_filename, stored_filename, content_type, size_bytes, at)
JOIN tickets tk ON tk.ticket_number = a.ticket_number
WHERE NOT EXISTS (SELECT 1 FROM attachments at2 WHERE at2.stored_filename = a.stored_filename);