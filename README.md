# Trident Helpdesk Ticketing Tool

A browser based internal helpdesk application built with React, TypeScript, Vite, and Supabase. Staff can manage support tickets, communicate with requesters, add private notes, and administer teams and categories.

## Requirements

- Node.js (LTS recommended) and npm
- A Supabase project
- A GitHub repository for deployment through Vercel

## Run locally

From the project root (the directory containing `package.json`):

```powershell
npm install
```

Create a `.env` file in the project root with your Supabase project URL and browser key:

```env
VITE_SUPABASE_URL=https://YOUR_PROJECT_REF.supabase.co
VITE_SUPABASE_ANON_KEY=YOUR_SUPABASE_PUBLISHABLE_OR_ANON_KEY
```

The application currently reads the variable named `VITE_SUPABASE_ANON_KEY`. Use the Supabase publishable key if your project provides one, or its legacy anon key. Never put a Supabase `service_role` or secret key in a Vite environment variable; values prefixed with `VITE_` are included in the browser build.

Start the development server:

```powershell
npm run dev
```

Vite prints a local URL, usually `http://localhost:5173`.

## Supabase setup

1. Create a Supabase project and copy its Project URL and publishable (or legacy anon) key into `.env`.
2. Apply the SQL migration files in `supabase/migrations` in ascending filename order. In the Supabase Dashboard, open **SQL Editor**, paste and run each migration in order:
   - `20261116035723_create_helpdesk_schema.sql`
   - `20261116035809_seed_helpdesk_data.sql`
   - `20261116040953_add_profiles_and_require_auth.sql`
   - `20261117033310_20261117120000_role_based_access.sql.sql`
   - `20261117033344_20261117121500_admin_manage_profiles.sql.sql`
3. Create the first staff account through the app’s sign-up page. The profile trigger initially gives the account the `technician` role.
4. Promote that account to admin in the Supabase SQL Editor, substituting the account email:

   ```sql
   UPDATE public.profiles
   SET role = 'admin'
   WHERE email = 'admin@example.com';
   ```

5. In **Authentication → URL Configuration**, set the Site URL to your local address during development and add it to the allowed redirect URLs. After deployment, update these to include your production URL.

The seed migration inserts demo teams, categories, mailboxes, and tickets. Remove or replace demo data before using the application with real support requests.

## Available scripts

```powershell
npm run dev       # Start local development server
npm run build     # Create production build in dist/
npm run preview   # Preview the production build locally
npm run lint      # Run ESLint
npm run typecheck # Run TypeScript type checking
```

## Deploy to Vercel

1. Push the project to GitHub and import the repository in Vercel.
2. Set the project root directory to the folder containing `package.json` (usually `./`), framework preset to **Vite**, build command to `npm run build`, and output directory to `dist`.
3. Add `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` in the Vercel project’s **Settings → Environment Variables** for the environments you use. Do not upload `.env` to GitHub.
4. Because this app uses React Router, add `vercel.json` in the project root so direct navigation to app routes serves the SPA entry point:

   ```json
   {
     "$schema": "https://openapi.vercel.sh/vercel.json",
     "rewrites": [
       { "source": "/(.*)", "destination": "/index.html" }
     ]
   }
   ```

5. Deploy. Add the resulting Vercel URL as the Supabase Site URL and an allowed redirect URL, then redeploy if you change Vercel environment variables.

## Access model and security

This is an internal staff tool. The database policies allow signed-in staff profiles to work with shared ticket data; ticket visibility is not restricted to each requester. Do not treat the `requester` role as a customer-only account or expose this as a public customer portal without changing and reviewing the row-level security policies.

If the site is intended only for invited staff, disable public sign-ups in Supabase Auth after setting up the initial admin, and create or invite staff accounts through a controlled process. Review the RLS policies and Supabase production security settings before loading real ticket data.

Only the Supabase publishable/anon key belongs in the browser app. Keep secret keys, service-role keys, database passwords, and email-worker credentials on a trusted server or worker, never in `.env` variables prefixed with `VITE_`.
