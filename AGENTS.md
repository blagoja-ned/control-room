# AGENTS.md — instructions for the AI agent working on Control Room

This file is the agent's instruction file for this repository. It is read at the start of every session.

## What this project is
A read-only dashboard of an AI agent system (a college frontend project). React + TypeScript + Vite, React Router,
Vitest and React Testing Library. It shows data; it never sends commands to the system it shows.

## Rules
1. **No secrets in the repository.** No key, token, password or private URL in any file or commit. Anything
   shipped to the browser is public: only the Supabase project URL and its anon key may reach the browser, and only
   from the environment (`VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`), never written in a file.
2. **Only allowed data.** The data shown comes from snapshots that hold only the fields of an allow-list: times,
   usage percentages, part ids, names, kinds and health states, run ids, step ids, kinds, results and durations,
   plan step ids, status and filtered titles, project ids and stages. Never a person's name or address, an account
   or site name of the system's accounts, a money figure, a URL, or text of logs, requests or reports. A fixture
   (`src/mocks/`) changes only through the system's snapshot builder and is checked by a second reader before it
   is published.
3. **Packages.** Exact versions only (no `^` or `~`), from the npm registry, each release at least 14 days old;
   installed from a checked lock with install scripts off. A new direct package is named, with its reason, in the
   commit that adds it. Few packages, from large and well-known projects.
4. **Builds and tests** run in an isolated box with no network (the system's build box); `node_modules` is
   read-only there, so tools keep their caches outside it (Vite: `cacheDir: ".vite-cache"`; the config is loaded
   with `--configLoader runner`, which writes no temporary file).
5. **Small, real commits.** Each commit is one step that works, with a message that says what and why. No commits
   made for activity alone, no rewriting of published history, never a forced push. The agent commits as
   "AI agent (Claude)", the student as the student for the student's own changes; neither uses the other's name.
6. **`DEVLOG.md` belongs to the student.** The agent created it once with a heading and never writes in it.
7. **Quality.** TypeScript strict mode; every screen has loading, empty, error and stale-data states; semantic
   HTML and keyboard use; a few meaningful tests for each screen and for the data handling.
8. **`README.md`** keeps the section "Use of AI" true: which tools were used and what each did.

## Layout
- `src/main.tsx` starts the app; `src/routes.tsx` holds the route table (used by the app and by the tests).
- `src/components/` shared components (`Page.tsx`: a page's heading and tab title; `states.tsx`: loading, empty, error,
  stale data and `SnapshotGate`); `components/core/` the Overview's drawing and replay; `components/map/` the map,
  loaded when it is first opened. `src/pages/` one file per page.
- `src/components/backdrop/` the background of every page: the canvas with one drifting light for each recorded run
  (`src/data/currents.ts` has its mathematics), its places by page (`scenes.ts`) and the visitor's switch
  (`useMotion.ts`). `Skyline.tsx` and `PlanMosaic.tsx` are the pictures of the Runs and Plan pages.
- `src/styles/` the styles: `tokens.css` names every colour and measure (a new text colour goes into its contrast
  test); no colour is written anywhere else but `index.html` and the icon.
- `src/auth/` the sign-in service's interface and its Supabase side (`client.ts`), the session context
  (`session.tsx`), the guard of the protected routes (`RequireAuth.tsx`) and the `?next=` check (`redirect.ts`).
- `src/data/` the snapshot's type and check, its fetch and query (`useSnapshot`), the database as its source
  (`database.ts`, only in a build with Supabase settings; the demo's recorded snapshot and the live one are two origins
  with their own source and cache key, never mixed), formats, and the words: `names.ts` (a
  plain name for each step a run worked on, for each step of this website and for each topic) and `words.ts` (kinds,
  results, states, parts). A new name is true to the step's line in the system's plan, holds no account, site, person or
  money figure, and is read by a second reader before it is pushed. No code of a step or run stands in a page's text but
  in the small print of its own page.
- `src/mocks/` the recorded snapshot, its start (`start.ts`, with a way round a refused service worker) and MSW's
  handlers (the browser's worker: `public/mockServiceWorker.js`, a copy of the installed msw's own file); `src/test/`
  the tests' server, setup and render helper.
- `public/_redirects` is the single-page-app fallback for the host.
- `supabase/` the migrations and the functions `invite` and `snapshot` (its README says how the owner sets them up); each
  `logic.ts` holds its function's checks so the tests can run them. After a change of `src/data/snapshot.ts` copy it to
  `supabase/functions/snapshot/form.ts` (a test compares them), and tell the owner to deploy the function again.
