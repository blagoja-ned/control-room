-- What the two functions may do in the database, said here instead of left to the project's defaults: Supabase is
-- changing its default so that a new table gives no rights to any role of the API, the functions' own among them.
-- The functions' role (service_role) passes row-level security, but it still needs these rights.

-- The snapshot function adds rows and does nothing else; the site's signed-in users read them (0001).
revoke all on table public.snapshots from service_role;
grant insert on table public.snapshots to service_role;

-- One row for each moment: a snapshot that is sent twice is stored once.
create unique index snapshots_as_of_once on public.snapshots (as_of);

-- The invite function finds a key, marks it used and gives it back. It makes no keys and deletes none.
revoke all on table public.invite_keys from service_role;
grant select, update (used_at, used_by) on table public.invite_keys to service_role;
