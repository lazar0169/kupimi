# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

# Kupimi

Shared grocery-list PWA for households, mostly used on iPhone from the home screen. UI is Serbian (Latin script, ekavica); code, comments and docs are English.

**Before starting any task, read `docs/STATUS.md`.** Requirements: `docs/SPEC.md` (verbatim original, never edit) plus `docs/DECISIONS.md`, which overrides the spec where they differ (notably: per-list sharing, no households).

## Architecture

- Svelte 5 (runes only) + Vite SPA, no SvelteKit. Hash router in `src/lib/router.svelte.ts`.
- UI is Konsta UI (`konsta/svelte`, iOS theme) on Tailwind 4. Use Konsta components (`Page`, `Navbar`, `List`, `Popup`, `Actions`, `Dialog`…) before writing custom ones.
- **All data access goes through `src/lib/data/`.** UI imports only `$lib/data` (`store`, `connection`, types). Never import supabase-js, Dexie or `mock/` from components.
- `store.svelte.ts` holds all state. Reads: render from the Dexie cache, then refresh from the server (stale-while-revalidate). Writes: optimistic, **online-only**, 8 s timeout, reverted with an error toast on any failure. No write is ever queued locally.
- `backend.ts` is the server interface. Phase 1 uses `mock/` (in-memory, persisted in localStorage, simulates triggers, RLS and realtime). Phase 2 adds a Supabase implementation; switch it in `data/index.ts` only.
- `cache.ts`: one IndexedDB database per user, version in the name. Opening deletes every other Kupimi cache; logout deletes all. A full fetch replaces everything.
- `connection.svelte.ts`: online = browser online AND last request/realtime OK. While offline, write controls are disabled and a recovery refresh runs every 10 s.

## Map

```
src/lib/catalog/      static categories + ~1,550 ranked items, normalize(), resolve(), suggest() autocomplete
src/lib/data/         store, backend interface, cache, connection, errors, mock/
src/lib/screens/      one component per screen
src/lib/components/   app-specific UI built on Konsta (item row, add bar, popups, notices)
src/lib/suggestions/  "Vreme je za" / "Često kupujete"
src/lib/time/         relative time, clock tick, Serbian plurals
src/app.css           brand color and the few app tokens Konsta lacks: the only place colors are defined
```

## Commands

```
pnpm dev              # http://localhost:5173, mock backend, DEMO pill opens review controls
pnpm test             # Vitest (tests live next to code as src/**/*.test.ts)
pnpm test src/lib/catalog/search.test.ts   # one file; add `-t "<name>"` for one test
pnpm test:watch
pnpm test:e2e         # Playwright smoke test on its own dev server, iPhone WebKit + desktop Chromium; fails on any console error
pnpm check            # svelte-check + tsc (typecheck)
pnpm lint             # prettier --check + eslint (CI runs exactly this)
pnpm format           # prettier --write
pnpm build
pnpm generate-icons   # PWA icons from public/favicon.svg
```

pnpm only (Node 24, `.nvmrc`); never npm (a stray `package-lock.json` is not part of the repo). CI runs lint, check, test, build in that order, plus a separate e2e job (`playwright install chromium webkit`, then `pnpm test:e2e`).
Demo logins (mock only): `demo@kupimi.rs` / `demo1234` (approved, three lists), `novi@kupimi.rs` / `demo1234` (awaiting approval).

Phase 2 (not yet present): `supabase start`, `supabase test db`, `supabase migration new <name>`.

## Conventions

- Svelte 5 runes only, no stores or `export let`. Shared state lives in `.svelte.ts` classes.
- Match, dedupe, override and history by `normalize(name)`; display the name with diacritics.
- Catalog aliases are true synonyms only; a variant gets its own entry with a `rank` (DECISIONS.md).
- Soft deletes only (`deleted_at`); the client never hard-deletes.
- Inserts use client-generated UUIDs so retries after a timeout are idempotent.
- An entity with a write in flight (`store.pending`) accepts no further writes.
- Serbian copy: ekavica, Latin, „quotes“; use `plural()` for counts.
- Schema changes only via Supabase CLI migrations in `supabase/migrations`.

## Gotchas

- iOS: `100dvh` ignores the keyboard, so the Konsta `App` container follows `visualViewport` (`--app-height`, `src/lib/viewport.ts`). The body never scrolls; screens scroll inside Konsta `Page`. Anything that must stay above the keyboard (the add bar, the offline notice) is `absolute` in that container, never `fixed`.
- iOS zooms inputs under 16px; keep form text at 16px or larger.
- Safe areas come from Konsta (`safeAreas` on `App`, `--k-safe-area-*`, `pt-safe`/`pb-safe-*` utilities).
- Konsta dark mode is class-based: `main.ts` toggles `.dark` from `prefers-color-scheme`; app tokens in `app.css` have `.dark` variants.
- Served from `/` on a custom domain; Vite `base` is `/`.
- Svelte `$state` proxies cannot be stored in IndexedDB; pass `$state.snapshot()` to the cache.
- Vitest needs the `browser` resolve condition for runes (set in `vite.config.ts`).
