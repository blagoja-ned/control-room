# supabase/ — the backend's files (not graded)

The site reads its data from a Supabase project in the owner's name. These files are pasted or deployed by the
owner; nothing here holds a key or the project's address. Screen and setting names below are written from memory,
not read at Supabase's pages: where a name differs, Supabase's own page is right.

| File | What it does |
|---|---|
| `migrations/0001_snapshots.sql` | The `snapshots` table: row-level security on, read only by signed-in users, written only with the service-role key (the system's exporter, a later step). The site reads the newest row (`src/data/database.ts`). |
| `migrations/0002_invite_keys.sql` | The `invite_keys` table (only each key's SHA-256 is kept; no access through the API) and `make_invite(days)`, which the owner runs in the SQL editor to make one key. |
| `functions/invite/index.ts` | The Edge Function `invite` (Deno): checks a key (`check`), and spends it to make one account (`redeem`). |
| `functions/invite/logic.ts` | Its logic, without Deno or Supabase, so the project's tests can run it (`logic.test.ts`). |

## Setting it up (the start page's C1 and C2)
1. Authentication: public sign-ups **off** (the start page's B2). Accounts are made only by the `invite` function.
2. SQL Editor: run `0001_snapshots.sql`, then `0002_invite_keys.sql`, each once.
3. Edge Functions: deploy `invite` with the two files `index.ts` and `logic.ts`. Its secret `SITE_ORIGIN` is the
   site's address, exactly as the browser shows it, without a trailing slash (for example `https://<name>.pages.dev`);
   without it the function refuses every call. `SUPABASE_URL` and `SUPABASE_SERVICE_ROLE_KEY` are given to the
   function by Supabase itself.
4. JWT check of the function: the site calls it with the project's public key and no user. If the project's
   public key is the older "anon" key (a JWT), the default check passes; if it is a newer "publishable" key, the
   check has to be switched off for this function (it does its own checks). Unsure, from memory: try a key
   on the register page after deploying.
5. A first key: in the SQL editor `select public.make_invite(7);` (valid 7 days; 1 to 30). The key is shown once;
   give it to the guest with the address of the site's `/register` page. Each key makes one account.

## What the function answers
`{"result": ...}` with `valid` / `invalid` for `check`; `created`, `invalid` (unknown, used or expired), `taken`,
`weak` for `redeem`; `bad_request`, `unavailable` and others with a non-2xx status. It never logs or returns a
key, an e-mail or a password. A key is spent in one database statement that only matches an unused, unexpired
key, and given back if the account cannot be made.
