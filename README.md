# PhysioProof

PhysioProof is a student receipt submission form built with React, TypeScript, Vite, and Supabase. Student records and receipt files are stored centrally, so the authorized owner can review submissions made from other devices.

## Supabase setup

1. Create a Supabase project.
2. Copy `.env.example` to `.env.local` and set `VITE_SUPABASE_URL` and `VITE_SUPABASE_PUBLISHABLE_KEY` using the project URL and public publishable key from the Supabase dashboard. `VITE_SUPABASE_ANON_KEY` is also supported for older projects. Never use a service-role key in the browser or commit credentials.
3. In the Supabase SQL Editor, run [`supabase/migrations/20260601000000_shared_submissions.sql`](./supabase/migrations/20260601000000_shared_submissions.sql).
4. In **Authentication → Users**, create the owner account and set its password. Disable public account sign-ups; students submit without accounts.
5. Copy the owner user's UUID and register it in the SQL Editor:

   ```sql
   insert into public.submission_admins (user_id)
   values ('PASTE_OWNER_USER_UUID_HERE');
   ```

6. Install dependencies and start the app:

   ```sh
   npm install
   npm run dev
   ```

Set `VITE_SUPABASE_URL` and either `VITE_SUPABASE_PUBLISHABLE_KEY` or `VITE_SUPABASE_ANON_KEY` as environment variables in Vercel for the appropriate deployment environments, then redeploy so the build includes them. Restart the Vite server after editing `.env.local`.

## Access and storage

- Students can submit details and upload a receipt without signing in. The database allows public inserts only; student records cannot be read anonymously.
- The owner signs in through **Private submissions**. Only the Auth user UUID listed in `submission_admins` can read student records or request short-lived signed receipt links.
- Receipt storage is private, file size is limited to 5 MB, and only PDF/JPG/JPEG/PNG uploads are allowed.
- The owner view refreshes when new submissions arrive and can also refresh on demand.
- Supabase Auth stores the owner's session in that browser. Student records and receipt files are stored in Supabase, not in each student's browser.
- Existing submissions from the previous IndexedDB version are not migrated automatically. They remain only in the browser where they were originally submitted.
- Because the public form accepts submissions without student accounts, production deployments should consider adding CAPTCHA or another abuse-prevention measure.
