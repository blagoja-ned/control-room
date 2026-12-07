# Control Room

A read-only web dashboard of an AI agent system: what the system is doing now, its plan, its work sessions
("runs") and how its parts fit together. It shows the system; it never controls it.

Status: skeleton (routing and empty pages). The screens come step by step.

## Stack
React + TypeScript, built with Vite; React Router for the routes; Vitest and React Testing Library for the tests.
Planned: TanStack Query for server data, MSW for recorded data in the browser, Supabase (auth and one read-only
table of snapshots), Cloudflare Pages for hosting. The site's URL will be added here once it is deployed.

## Routes
| Path | Page |
|---|---|
| `/` | Overview |
| `/runs`, `/runs/:runId` | Runs and one run |
| `/plan`, `/plan/:stepId` | The plan and one step |
| `/parts/:partId` | One part of the system |
| `/login`, `/register` | Sign-in and invite-only registration |

Any other path shows a "page not found" page. `public/_redirects` sends every path to `index.html`, so a deep link
that is refreshed still opens its page.

## Run it
Node.js 22 (22.22 or later) and npm.

```
npm ci
npm run dev      # development server
npm test         # the tests, once
npm run build    # type check, then the production build into dist/
```

## Use of AI
This project is built with an AI coding agent, and this section says what each tool did.
- **Claude Code with Claude Opus 5.5** (Anthropic) writes the code, the tests and the configuration, in small
  commits made under the identity "AI agent (Claude)", following the rules in `AGENTS.md`.
- **Claude Fable 5.2** (Anthropic) reviews the agent's work from time to time.
- `DEVLOG.md` is written by the student, not by the AI.
