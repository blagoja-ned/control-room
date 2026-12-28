# Control Room

A read-only web dashboard of an AI agent system: what the system is doing now, its plan, its work sessions
("runs") and how its parts fit together. It shows the system; it never controls it.

The pages speak in plain words. The system names its plan steps and runs by codes; `src/data/names.ts` gives the steps and
topics their names and `src/data/words.ts` holds every other word for the data's own terms, so a thing is called the same
on each page. The codes stand only in small print on the page of a run or a step.

**Live site:** https://control-room-9mr.pages.dev/ (a demo on a recorded snapshot; it opens without signing in)

Status: all screens of the proposal are done (Overview, Runs, Plan, Map, Projects and their detail pages), and so is
sign-in with invite-only registration. The live site is a demo: it shows one real snapshot of the system, recorded on
27 December 2026. The part that reads the newest snapshot from a database is written (`src/data/database.ts`) and tested
against a stubbed network only: no database is set up yet, and the system does not send snapshots yet.

## What to look at first
- **Overview:** the drawing is made from the snapshot. Rest on a part in the list to light its data flows; press
  *Replay*, or drag the slider, to play the 200 recorded runs; click a mark to open its run.
- **Map** (the hard part, below): pick a flow and walk it, or Tab into the map and use the arrow keys.
- **The background:** move the mouse through it; each light is one recorded run. The footer has a button to stop it.
- **Runs** and **Plan:** rest on a bar of the skyline, then filter: the picture follows. The filters live in the address, so a filtered view can be shared and Back undoes a change.
  On Runs, untick the box to leave out the runs with no step recorded: list, count and picture go without them.
- **Plan:** the steps are grouped by topic; unfold *This website* to see how this project was built, step by step.
- **A run, a step or a part:** *Back* above the heading goes one step back, to the list as it was filtered.
- **`/register`** looks like a server error on purpose; see *Sign-in*.

## Stack
React + TypeScript, built with Vite; React Router for the routes; TanStack Query for server data (caching,
loading, error and refetch states); MSW for the recorded snapshot in the browser (development) and in the tests;
Vitest and React Testing Library for the tests; Supabase for sign-in (supabase-js), with one read-only table of
snapshots and two functions, for invite keys and for receiving a snapshot (`supabase/`, see its README). Cloudflare
Pages hosts the site: it builds the public `main` branch with `npm run build` and serves `dist/`, with `VITE_MOCKS=on` and no Supabase settings.

## The hard part: the architecture map
The map is built from data, not drawn by hand, and has to stay readable when the data changes.
- `src/data/graph.ts` turns the snapshot into a graph and leaves out what cannot be drawn (repeats, loops to itself,
  flows to a part that is not there), and the page says how many.
- `src/data/layout.ts` places it with ELK, loaded only when the map opens, and keeps the route ELK finds for each
  arrow, so no arrow runs under a part it does not join (a test checks this on the recorded map). If ELK fails, a
  simple grid takes over and the page says so.
- `src/data/stable.ts` keeps every part whose flows did not change where it was when a new snapshot arrives.
- `src/data/mapKeys.ts` moves the focus along the flows with the arrow keys and says in words where it is.
- `src/data/flows.ts` walks a named flow step by step.

These files are plain functions with their own tests; the components in `src/components/map/` only show the result.
The map has no frame: it lies on the page's moving background across the whole window (`src/styles/map.css`), and a
small light runs along each arrow the way it points.

## Design
The background is the system's own work: a slow current in which every light is one recorded run, its colour the result
and its trail the length (`src/data/currents.ts` has the mathematics, `src/components/backdrop/` draws it on a canvas).
Each page has its own light, its own turn of the current and its own picture of the data: the core on the Overview, a
skyline of all runs, a mosaic of all plan steps. Text stands on dark panels or keeps the ground's colour round it.

Copper is "you are looking at this" or "in work"; green, amber and red say how something went, and the page always says
the same in words. `src/styles/tokens.css` names every value, and a test computes the contrast of the text on every
ground and every pool of light. There is no animation library: SVG, CSS and one canvas that draws at most 30 times a
second and rests in a hidden tab. A button in the footer stops the background, and under `prefers-reduced-motion` it is
one still picture. The typeface is Archivo (SIL Open Font License), served by the
site itself.

## Sign-in
Every page of the system needs a signed-in user; `/login` and `/register` are open. Public sign-ups are off:
`/register` looks like a "500 Internal Server Error" page whose one field takes a one-time invite key (in the demo a
note on the page says so). The
`invite` function checks the key on the server (single use, an end date); only a valid key opens the sign-up form,
and the function spends the key when it makes the account. After signing in, the user returns to the page asked
for (`?next=`, only a path of this site). The session is one small React context (`src/auth/session.tsx`).

The build reads `VITE_SUPABASE_URL` and `VITE_SUPABASE_ANON_KEY` from the host's settings; both are public by design
(they ship inside the site) and are never written in a file. A build without them has no sign-in: with
`VITE_MOCKS=on` (and in development) it runs as a demo on the recorded snapshot with a notice; otherwise its pages
stay closed. A build with them and `VITE_MOCKS=on` has both: the sign-in page also offers the demo, for the length of the
browser tab, and signing in ends it. The recorded snapshot and the database's have separate places in the cache
(`src/data/useSnapshot.ts`), so a page never shows one as the other. This is tested, and not used by the live site yet.

## Routes
| Path | Page |
|---|---|
| `/` | Overview |
| `/runs`, `/runs/:runId` | Runs and one run |
| `/plan`, `/plan/:stepId` | The plan and one step |
| `/projects` | The projects the system is building |
| `/map` | The architecture map (`?flow=..&step=..` walks a flow) |
| `/parts/:partId` | One part of the system |
| `/login`, `/register` | Sign-in and invite-only registration |

Any other path shows a "page not found" page. `public/_redirects` sends every path to `index.html`, so a deep link
that is refreshed still opens its page.

## Run it
Node.js 22 (22.22 or later) and npm.

```
npm ci
npm run dev      # development server; MSW serves the recorded snapshot (src/mocks/snapshot.json)
npm test         # the tests, once
npm run build    # type check, then the production build into dist/ (VITE_MOCKS=on keeps the recorded snapshot)
```

## Use of AI
This project is built with an AI coding agent, and this section says what each tool did.
- **Claude Code with Claude Opus 5.5, and with Claude Opus 5.6 for the final check and the visual overhaul**
  (Anthropic) writes the code, the tests and the configuration, in small commits made under the identity
  "AI agent (Claude)", following the rules in `AGENTS.md`. Commits under the student's own name are the student's.
- **Claude Fable 5.2** (Anthropic) reviews the agent's work from time to time.
- For the last polish the agent worked through published design guides (Impeccable, Anthropic's frontend-design skill
  and Vercel's Web Interface Guidelines) as checklists. No code was taken from them.
- `DEVLOG.md` holds the student's own answers, written down afterwards. The agent asked the questions, collected the dates from
  the student's messages, corrected the English and sorted the entries.
