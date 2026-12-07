-- The snapshots of the system: written only by the system's exporter (through its own function, with the
-- service-role key inside Supabase), read only by signed-in users. Public sign-ups are off in the project's Auth
-- settings, so a signed-in user is the owner or a guest who used an invite key.

create table public.snapshots (
  id bigint generated always as identity primary key,
  as_of timestamptz not null,
  body jsonb not null check (jsonb_typeof(body) = 'object'),
  received_at timestamptz not null default now()
);

create index snapshots_as_of_desc on public.snapshots (as_of desc);

-- Row-level security on: without a policy, nobody but the service role and the database owner sees a row.
alter table public.snapshots enable row level security;

-- Nothing for visitors who are not signed in; read only for signed-in users.
revoke all on table public.snapshots from anon, authenticated;
grant select on table public.snapshots to authenticated;

create policy "signed-in users read snapshots"
  on public.snapshots
  for select
  to authenticated
  using (true);
