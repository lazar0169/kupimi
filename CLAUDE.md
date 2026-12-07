# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Kupimi

Shared grocery-list PWA for households, mostly used on iPhone from the home screen. UI is Serbian (Latin script, ekavica); code, comments and docs are English.

**Before starting any task, read `docs/STATUS.md`.** Requirements: `docs/SPEC.md` (verbatim original, never edit) plus `docs/DECISIONS.md`, which overrides the spec where they differ (notably: per-list sharing, no households).

## Architecture

- Svelte 5 (runes only) + Vite SPA, no SvelteKit. Hash router in `src/lib/router.svelte.ts`.
- UI is Konsta UI (`konsta/svelte`, iOS theme) on Tailwind 4. Use Konsta components (`Page`, `Navbar`, `List`, `Popup`, `Actions`, `Dialog`…) before writing custom ones.
- **All data access goes through `src/lib/data/`.** UI imports only `$lib/data` (`store`, `connection`, types). Never import supabase-js or Dexie from components.
- `store.svelte.ts` holds all state. Reads: render from the Dexie cache, then refresh from the server (stale-while-revalidate). Writes: optimistic, **online-only**, 8 s timeout (`withTimeout` in `net.ts`, wraps every request), reverted with an error toast on any failure. No write is ever queued locally.
- `backend.ts` is the server interface; `supabase.ts` implements it and only maps rows and errors. All rules live in Postgres (`supabase/migrations`): RLS via `is_approved()` / `is_list_member()` / `shares_list()`, column-level grants, triggers (audit fields, `last_activity_*`, purchases), and `security definer` RPCs (`create_list`, `join_list`, `remove_member`, `rotate_invite_code`, `keepalive`).
- Realtime: one channel on `lists`, `list_items`, `category_overrides`, `list_members` (RLS-filtered per subscriber); a `list_members` change makes the store refetch.
- `cache.ts`: one IndexedDB database per user, version in the name. Opening deletes every other Kupimi cache; logout deletes all. A full fetch replaces everything.
- `connection.svelte.ts`: online = browser online AND server reachable. A network error or realtime drop marks it unreachable at once, timeouts only after two in a row. While offline, write controls are disabled and recovery retries with backoff (2 s, 5 s, then every 10 s).

## Map

```
src/lib/catalog/      static categories + ~1,550 ranked items, normalize(), resolve(), suggest() autocomplete
src/lib/data/         store, backend interface + supabase.ts, cache, connection, errors
supabase/             config.jsonc (local stack only), migrations/, tests/database/ (pgTAP)
e2e/                  Playwright; accounts.ts creates users in the local stack via the admin API
src/lib/screens/      one component per screen
src/lib/components/   app-specific UI built on Konsta (item row, add bar, popups, notices)
src/lib/suggestions/  "Vreme je za" / "Često kupujete"
src/lib/time/         relative time, clock tick, Serbian plurals
src/app.css           brand color and the few app tokens Konsta lacks: the only place colors are defined
```

## Commands

```
supabase start        # local stack (Docker/OrbStack); Studio at http://127.0.0.1:54323
pnpm dev              # http://localhost:5173 against the local stack (.env.development)
pnpm test             # Vitest (tests live next to code as src/**/*.test.ts)
pnpm test src/lib/catalog/search.test.ts   # one file; add `-t "<name>"` for one test
pnpm test:watch
pnpm test:e2e         # Playwright on its own dev server + local stack, iPhone WebKit + desktop Chromium; fails on any console error
                      # first run: pnpm exec playwright install chromium webkit
supabase test db      # pgTAP: RLS, grants, triggers, RPCs
supabase db reset     # re-apply all migrations locally (wipes local data)
supabase migration new <name>
pnpm check            # svelte-check + tsc (typecheck)
pnpm lint             # prettier --check + eslint (CI runs exactly this)
pnpm format           # prettier --write
pnpm build
pnpm generate-icons   # PWA icons from public/favicon.svg
```

pnpm only (Node 24, `.nvmrc`); never npm (a stray `package-lock.json` is not part of the repo). CI (`ci.yml`): frontend (lint, check, test, build), database (`supabase test db`), e2e (local stack). `deploy.yml` on push to master: `supabase db push`, then GitHub Pages. `keepalive.yml` calls the `keepalive` RPC every 3 days so the free-tier project is not paused.
There is no seed or demo data. Locally: sign up in the app, then set `profiles.approved` in Studio.

## Conventions

- Svelte 5 runes only, no stores or `export let`. Shared state lives in `.svelte.ts` classes.
- Every change bumps `version` in `package.json` (semver: major for breaking or big user-facing changes, minor for a new feature, patch for a fix). Settings shows it with the build's commit.
- Match, dedupe, override and history by `normalize(name)`; display the name with diacritics.
- Catalog aliases are true synonyms only; a variant gets its own entry with a `rank` (DECISIONS.md).
- Soft deletes only (`deleted_at`); the client never hard-deletes.
- Inserts use client-generated UUIDs so retries after a timeout are idempotent.
- An entity with a write in flight (`store.pending`) accepts no further writes.
- Serbian copy: ekavica, Latin, „quotes“; use `plural()` for counts.
- Schema changes only via Supabase CLI migrations in `supabase/migrations`; never edit a migration that is already deployed. Add a pgTAP test for every new rule.
- New tables: enable RLS, revoke from `anon`/`authenticated`, then grant exactly the columns the client needs (the migration starts from `revoke all`).
- RPC errors the UI shows are raised (or, for `join_list`, returned) with an `ErrorCode` from `errors.ts` as the message.

## Gotchas

- iOS: `100dvh` ignores the keyboard, so the Konsta `App` container follows `visualViewport` (`--app-height`, `src/lib/viewport.ts`). The body never scrolls; screens scroll inside Konsta `Page`. Anything that must stay above the keyboard (the add bar, the offline notice) is `absolute` in that container, never `fixed`.
- iOS zooms inputs under 16px; keep form text at 16px or larger.
- Safe areas come from Konsta (`safeAreas` on `App`, `--k-safe-area-*`, `pt-safe`/`pb-safe-*` utilities).
- Konsta dark mode is class-based: `main.ts` toggles `.dark` from `prefers-color-scheme`; app tokens in `app.css` have `.dark` variants.
- Vite `base` comes from `BASE_PATH` (deploy.yml takes it from `actions/configure-pages`): `/` on the custom domain, `/kupimi/` on the plain Pages URL. Use `import.meta.env.BASE_URL` for public assets, never a leading `/`.
- `supabase/config.jsonc` is for the local stack only; it is never pushed (production auth settings are in the README).
- `profiles.email` is not readable through the API (column grants); the client takes the email from the auth session.
- Svelte `$state` proxies cannot be stored in IndexedDB; pass `$state.snapshot()` to the cache.
- Vitest needs the `browser` resolve condition for runes (set in `vite.config.ts`).
