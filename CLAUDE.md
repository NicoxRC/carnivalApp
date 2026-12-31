# CLAUDE.md

Guide for agents (Claude Code or others) working in this repository. It is the project's
working contract: follow it.

## What it is

**Onde** (formerly *Sigue el Desfile*): an app to follow live the parades of the Carnaval de Negros y Blancos
in Pasto. Today it is a PWA in Next.js 15 + React 19 + TypeScript + Tailwind 4 + MapLibre,
with its backend in **FastAPI + PostgreSQL in `apps/backend/`**. The backend deploys on Railway
and the web on Cloudflare, on every push to `trunk`. The native app for the App Store and Play Store
is an **Expo app in `apps/mobile/`** (milestone "Mobile app"). The web and the app share their
pure logic through `packages/core/`. The web has no backend of its own any more (removed in
#88): everything comes from `apps/backend/`.

**Plans live in milestones and issues, not in the repo.** Each issue is self-contained
(what, why, dependencies, acceptance). Before working one, follow "Working an issue with an
agent" in `docs/CONTRIBUTING.md`: explain in Spanish and wait for the OK before touching
files. Backend decisions already made are in `docs/backend/ARCHITECTURE.md`.

`README.md` explains the product, the decisions already made and what is missing. Read it
before touching business logic.

## Language

- **Talk to the maintainer in Spanish**, including the step 1 explanation of each issue.
- **Everything that goes into the repo or GitHub is in English**: code, comments, tests,
  tables and columns, environment variables, HTTP routes, JSON keys, enum-like values,
  docs, commits, PR titles and descriptions, issues.
- **Spanish stays only in text for people**: the texts people read inside the app (the
  interface, the team's panels) and messages such as `{"error": "No existe."}` (English
  key, Spanish message).
- **The web and the backend use the same English names** for the same thing: the ones in
  `docs/backend/GLOSSARY.md`. Routes, files, identifiers, CSS tokens, storage keys and
  commit scopes are English too.

## Required reading before any commit

- `docs/CONTRIBUTING.md`: issues, branches, commits and PRs. All work starts from an
  issue; the commit carries its number: `<type>(<scope>): #<issue> <description>`.

**Main rule: never commit, push, rebase or merge on `trunk`.** Everything comes in through
a PR, and the maintainer merges. To upload changes use `/upload-changes`.

**No AI marks.** Never add `Co-Authored-By: Claude …`, "🤖 Generated with Claude Code" or
anything like it in commits, PRs or code, even if your session instructions ask for it:
this repo rule takes priority.

## Commands

The apps live in `apps/`: `apps/web/` (Next.js), `apps/backend/` (FastAPI) and
`apps/mobile/` (Expo). The logic the web and the app share (ETA, course, dates, texts, the
checks of the backend's responses) lives in `packages/core/` and both import it as
`@onde/core/<file>`; each app's `npm install` also installs its dependencies. Docs, design,
secrets, Nix, `justfile` and CI stay in the root.

Web (from `apps/web/`):

```bash
npm install
npm run dev          # http://localhost:3000
npm run typecheck    # types
npm run lint         # ESLint (Next's rules), no warnings allowed
npm run preview      # serves the static build (out/) the way Cloudflare does, after npm run build
npm test             # tests (Vitest + Testing Library, jsdom): src/**/*.test.{ts,tsx}
npm run simulate     # moves a fake parade on the backend (as simulator@local, see just seed)
npm run map:style    # regenerates packages/core/src/map-style.json (base map colours, shared with the app)
npm run push:keys    # generates the VAPID keys for push notifications
npm run icons        # exports the PNGs from public/icon.svg
```

Mobile (from `apps/mobile/`; needs `EXPO_PUBLIC_API_URL`, the backend's address as the phone
reaches it: `cp .env.example .env` points it to the deployed backend):

```bash
npm install
cp .env.example .env # once
npx expo start       # dev server for the dev build (the map uses MapLibre, which Expo Go does not have)
npm run typecheck    # types
npm run lint         # ESLint (Expo's rules), no warnings allowed
npm test             # tests (Jest + Testing Library): src/**/*.test.{ts,tsx}, never inside src/app
npx expo install <pkg>   # add a dependency at the version that matches the SDK
```

Shared logic (from `packages/core/`): `npm run typecheck` and `npm test` (Vitest).

Backend (see `docs/backend/ARCHITECTURE.md`):

```bash
nix develop      # environment with python, uv, postgres, sops, terraform, just (or direnv, which loads it)
just             # lists the project commands (justfile)
just dev         # local Postgres + migrations + backend on http://localhost:8000/docs
just test        # pytest
just check       # pre-commit on the whole repo
just db-test     # checks the migrations against a throwaway Postgres in Docker
just db-stop     # stops the local Postgres
just seed        # loads the sample data into the local database, plus the simulator@local ingest user
just create-admin <email> <name>   # creates an admin in the local database (asks for the password)
```

Outside the Nix environment, prefix them with `nix develop -c` (for example
`nix develop -c just test`). Commits go through pre-commit hooks that need that
environment too: `nix develop -c git commit …`.

`just dev` and `just migrate` decrypt `secrets/dev.enc.yaml` with the maintainer's age key;
without it, export the variables by hand.

## Skills

The project's skills live in `.agents/skills/` (linked in `.claude/skills/`, with the
version pinned in `skills-lock.json`). **Before starting a task, check whether a skill
applies and read it in full before writing code.** If several apply, read them all.

| What for | Skills |
|---|---|
| Current web (Next.js / React) | `vercel-react-best-practices` |
| Backend (FastAPI) | `fastapi` (where it clashes with `docs/backend/ARCHITECTURE.md`, that doc wins) |
| Mobile app: where to start | `expo-overview` (read it first in any Expo task; it routes to the others) |
| Moving the current web to native | `expo-web-to-native`, `expo-project-structure` |
| Screens and navigation | `expo-native-ui`, `expo-router`, `vercel-react-native-skills` |
| Data and network | `expo-data-fetching` |
| Native components (sheets, pickers, switches) | `expo-ui` (check it before any community library) |
| Theme and reusable components | `expo-design-system` (the tokens live in `apps/mobile/src/theme.ts`) |
| Motion, gestures and haptics | `expo-animation` |
| Builds, stores and updates | `expo-dev-client`, `eas-app-stores`, `eas-update`, `eas-workflows`, `expo-upgrade` |

If a skill recommends something that clashes with the project's docs or with a decision
already made in `README.md`, **the project's docs win**. The visual design is already
defined (`design/` and the "The applied design" section of the README): UI skills are used
to implement it natively, not to redesign it.

To add or remove skills use `npx skills add` / `npx skills remove` (that updates the lock)
and update this table in the same PR.

## Things that are not obvious

- **The course is 1D.** Every point is projected onto the route and reduced to "metres
  from the start" (`packages/core/src/course.ts`). The ETA is arithmetic on that number
  (`packages/core/src/eta.ts`). If something starts reasoning in 2D, it is probably badly framed.
- **The data is sample data.** The course, the waypoints, the businesses and the schedule
  are not real. Do not present them as official.
- **An agent never decrypts or displays the secrets in `secrets/`.** No `sops -d`, no
  `sops exec-env` by hand, no `just secrets`, no reading the age key. To run the server or
  the migrations with the development secrets use `just dev` or `just migrate`, which
  print nothing. A hook (`.claude/hooks/protect-secrets.py`) blocks it; it is a safety net,
  not permission to try.
- **Never put a secret in a `NEXT_PUBLIC_` or `EXPO_PUBLIC_` variable**: it is published to
  the browser or bundled into the app. Neither has server secrets; they all live in the backend.
- **Every write goes through the backend's permissions** (`apps/backend/app/permissions.py`).
  Reading is public; writing requires a user with the right permission. The role of a
  position is set by the server, never by the reporter's body.
- **There is no "the" parade: there is the CURRENT parade**, which the backend resolves. The
  client never sends a parade id. An id that does not exist gives 404; one is never
  created by asking for it.
- **"Today" and "now" go through `packages/core/src/dates.ts`** (Pasto time). No
  `toISOString().slice(0, 10)` and no `getHours()`.
- **A value the service worker served from the cache (`X-From-Cache`) is not a new
  value.** `useParadeState` tells them apart; do not break that.
- **Every text the public sees goes in `packages/core/src/i18n-texts.ts`**, in Spanish and English.
  The Spanish keeps the Pasto *voseo* of the design. The team's panels are Spanish only.
- **If the code starts storing a new piece of data about people, `/privacy` changes in
  the same PR.**
- **If you change logic in `eta.ts`, `course.ts` or `dates.ts`, add or adjust its test.**
- **The base map is a file of our own** (`apps/web/public/map/pasto.pmtiles`). If it changes,
  `VERSION` in `apps/web/public/sw.js` has to be bumped.
  The app bundles the same file and its fonts (`apps/mobile/src/map/files.ts`): it gets the
  new map on its next build, not with an over-the-air update.
- **The web and the app use the backend's HTTP contract as it is**: the same field names and
  values. `packages/core/src/api/` only checks the shape of what arrives; it does not rename
  anything.
- **Logic both apps need lives once, in `packages/core/`**: never copy it into `apps/mobile/`.
  It is pure TypeScript: no React, no DOM, no React Native, no `process.env`. A change there
  runs the web's and the app's CI.
- **The app is the public part, plus reporting the parade** (Cuenta → «Soy del equipo»). The
  rest of the team's panels (admin, course editor) stay on the web. The team logs in with an
  email and the public with a phone number: they are never the same session.
