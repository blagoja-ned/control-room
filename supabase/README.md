# supabase/ — the backend's files (not graded)

The site reads its data from a Supabase project in the owner's name. These files are pasted or deployed by the
owner; nothing here holds a key or the project's address.

| File | What it does |
|---|---|
| `migrations/0001_snapshots.sql` | The `snapshots` table: row-level security on, read only by signed-in users, written only by the `snapshot` function. The site reads the newest row (`src/data/database.ts`). |
| `migrations/0002_invite_keys.sql` | The `invite_keys` table (only each key's SHA-256 is kept; no access through the API) and `make_invite(days)`, which the owner runs in the SQL editor to make one key. |
| `migrations/0003_function_rights.sql` | What the two functions may do in those tables, and one row for each moment. Supabase is changing its default so that new tables give no rights by themselves. |
| `functions/invite/index.ts` | The Edge Function `invite` (Deno): checks a key (`check`), and spends it to make one account (`redeem`). |
| `functions/invite/logic.ts` | Its logic, without Deno or Supabase, so the project's tests can run it (`logic.test.ts`). |
| `functions/snapshot/index.ts`, `logic.ts` | The Edge Function `snapshot`: takes one snapshot from the system's exporter, checks its secret, size and form, and adds one row. |
| `functions/snapshot/form.ts` | The form of a snapshot: a copy of `src/data/snapshot.ts`, so that the function can be deployed alone. A test fails when the two differ: copy the file again. |
| `functions/_shared/serviceKey.ts` | The key with which both functions reach the database, given to them by Supabase. |

## Setting it up
1. Authentication: public sign-ups **off**. Accounts are made only by the `invite` function.
2. SQL Editor: run the three files of `migrations/`, in their order, each once.
3. Edge Functions > Secrets: `SITE_ORIGIN` is the site's address, exactly as the browser shows it, without a trailing slash
   (for example `https://<name>.pages.dev`); `SNAPSHOT_SECRET` is a long random text (at least 40 of `A-Z a-z 0-9 _ -`), of which
   the exporter's side holds the only other copy. Without its secret, each function refuses every call.
4. Deploy both functions with Supabase's command-line tool and `--no-verify-jwt`: the callers have no user's token, and each
   function does its own check (`invite` the key, `snapshot` the secret).
5. A first key: in the SQL editor `select public.make_invite(7);` (valid 7 days; 1 to 30). The key is shown once;
   give it to the guest with the address of the site's `/register` page. Each key makes one account.

## What the snapshot function answers
`{"result": ...}` with `stored` (201) or `already` (200: a snapshot of that moment is there, nothing was changed);
`method` (405), `not_set_up` (503), `refused` (401: the secret), `too_large` (413), `not_json` and `bad_form` (400, the second
with the place of the fault, never its value), `unavailable` (500). Of a request without the right secret it reads no body.

## What the invite function answers
`{"result": ...}` with `valid` / `invalid` for `check`; `created`, `invalid` (unknown, used or expired), `taken`,
`weak` for `redeem`; `bad_request`, `unavailable` and others with a non-2xx status. It never logs or returns a
key, an e-mail or a password. A key is spent in one database statement that only matches an unused, unexpired
key, and given back if the account cannot be made.
