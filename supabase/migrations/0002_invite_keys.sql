-- One-time invite keys. Only each key's SHA-256 (hex) is stored; the key itself is shown once, to the owner who
-- makes it in the SQL editor. The invite function (supabase/functions/invite) checks and spends keys with the
-- service-role key; nobody else can read or change this table.

create table public.invite_keys (
  id uuid primary key default gen_random_uuid(),
  key_hash text not null unique check (key_hash ~ '^[0-9a-f]{64}$'),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at timestamptz,
  used_by uuid references auth.users (id) on delete set null
);

alter table public.invite_keys enable row level security;
-- No policy on purpose: visitors and signed-in users get nothing, through the API or otherwise.
revoke all on table public.invite_keys from anon, authenticated;

-- Makes one key that is valid for `valid_days` days (1 to 30) and returns it. Run by the owner in the SQL editor:
--   select public.make_invite(7);
-- 24 random bytes in base64url: 32 characters, the form the site's key field and the function accept.
create or replace function public.make_invite(valid_days integer default 7)
returns text
language plpgsql
security invoker
set search_path = ''
as $$
declare
  k text;
begin
  if valid_days is null or valid_days < 1 or valid_days > 30 then
    raise exception 'valid_days must be between 1 and 30';
  end if;
  k := translate(encode(extensions.gen_random_bytes(24), 'base64'), '+/', '-_');
  insert into public.invite_keys (key_hash, expires_at)
  values (encode(extensions.digest(k, 'sha256'), 'hex'), now() + make_interval(days => valid_days));
  return k;
end;
$$;

-- Only the database owner (the SQL editor) may make keys; never through the API.
revoke all on function public.make_invite(integer) from public, anon, authenticated, service_role;
