create table if not exists public.submission_admins (
  user_id uuid primary key references auth.users (id) on delete cascade,
  created_at timestamptz not null default now()
);

revoke all on table public.submission_admins from anon, authenticated;

create table if not exists public.student_submissions (
  id uuid primary key,
  reference text not null unique,
  full_name text not null check (char_length(trim(full_name)) between 2 and 200),
  registration_number text not null check (char_length(trim(registration_number)) between 1 and 100),
  receipt_path text not null unique,
  receipt_name text not null check (char_length(receipt_name) between 1 and 255),
  submitted_at timestamptz not null default now(),
  constraint student_submission_reference_matches_id
    check (reference = 'PP-' || upper(substr(replace(id::text, '-', ''), 1, 10))),
  constraint student_submission_receipt_path_matches_id
    check (receipt_path ~ ('^' || id::text || '/receipt[.](pdf|jpg|jpeg|png)$'))
);

alter table public.student_submissions enable row level security;

revoke all on table public.student_submissions from anon, authenticated;
grant insert (id, reference, full_name, registration_number, receipt_path, receipt_name)
  on table public.student_submissions to anon, authenticated;
grant select on table public.student_submissions to authenticated;

create or replace function public.is_submission_admin()
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from public.submission_admins as admins
    where admins.user_id = (select auth.uid())
  );
$$;

revoke all on function public.is_submission_admin() from public;
grant execute on function public.is_submission_admin() to authenticated;

create or replace function public.is_unlinked_receipt(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select not exists (
    select 1
    from public.student_submissions as submissions
    where submissions.receipt_path = object_name
  );
$$;

revoke all on function public.is_unlinked_receipt(text) from public;
grant execute on function public.is_unlinked_receipt(text) to anon, authenticated;

create or replace function public.has_uploaded_receipt(object_name text)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select exists (
    select 1
    from storage.objects as objects
    where objects.bucket_id = 'student-receipts'
      and objects.name = object_name
  );
$$;

revoke all on function public.has_uploaded_receipt(text) from public;
grant execute on function public.has_uploaded_receipt(text) to anon, authenticated;

create policy "Anyone can submit student records"
  on public.student_submissions
  for insert
  to anon, authenticated
  with check ((select public.has_uploaded_receipt(receipt_path)));

create policy "Only submission admins can read student records"
  on public.student_submissions
  for select
  to authenticated
  using ((select public.is_submission_admin()));

insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values (
  'student-receipts',
  'student-receipts',
  false,
  5242880,
  array['application/pdf', 'image/jpeg', 'image/png']
)
on conflict (id) do update
set public = false,
    file_size_limit = excluded.file_size_limit,
    allowed_mime_types = excluded.allowed_mime_types;

create policy "Anyone can upload a receipt"
  on storage.objects
  for insert
  to anon, authenticated
  with check (
    bucket_id = 'student-receipts'
    and array_length(string_to_array(name, '/'), 1) = 2
    and split_part(name, '/', 1) ~* '^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$'
    and split_part(name, '/', 2) ~ '^receipt[.](pdf|jpg|jpeg|png)$'
  );

create policy "Only submission admins can read receipts"
  on storage.objects
  for select
  to authenticated
  using (
    bucket_id = 'student-receipts'
    and (select public.is_submission_admin())
  );

create policy "Remove an unlinked receipt after a failed submission"
  on storage.objects
  for delete
  to anon, authenticated
  using (
    bucket_id = 'student-receipts'
    and array_length(string_to_array(name, '/'), 1) = 2
    and (select public.is_unlinked_receipt(name))
  );

do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (
       select 1
       from pg_publication_tables
       where pubname = 'supabase_realtime'
         and schemaname = 'public'
         and tablename = 'student_submissions'
     ) then
    alter publication supabase_realtime add table public.student_submissions;
  end if;
end
$$;
