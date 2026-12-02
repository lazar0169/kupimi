# Status

Last updated: 2026-12-02, by Lazar Manasijevic.

## Done: phase 2 backend, live at https://kupimi.manasijevic.com

- Supabase migration `supabase/migrations/20261202185716_schema.sql`: per-list schema, triggers (`updated_at`, audit fields from `auth.uid()`, `last_activity_*`, purchases with the 10-minute undo window), RLS on every table with `is_approved()` / `is_list_member()` / `shares_list()`, column-level grants (no `approved` or `email` writes, no hard deletes), RPCs `create_list`, `join_list` (rate limit that survives failed attempts), `remove_member`, `rotate_invite_code`, `keepalive`, and the realtime publication.
- 52 pgTAP tests in `supabase/tests/database/rls.test.sql`: the spec's list adapted to lists, plus grants, undo, purchases, rotation, last member, anon.
- `src/lib/data/supabase.ts` implements `Backend`: idempotent item upsert, paged snapshot reads, a timeout on every request (custom `fetch`), realtime with RLS, offline-safe `getSession()` and sign-out, `onSignedOut` for revoked or expired sessions.
- Mock backend and every demo control removed; no seed data (DECISIONS.md).
- E2E (13 tests, iPhone WebKit + desktop Chromium) against the local stack, including two members joining by code and seeing changes live, and a write surviving a reload.
- `ci.yml` (frontend, database, e2e), `deploy.yml` (migrate, then Pages; base path from `configure-pages`), `keepalive.yml`.
- Production Supabase project and all five GitHub secrets exist. `supabase db push --dry-run` against production lists exactly the one migration.

## Done: phase 1, UI

- Vite + Svelte 5 + TypeScript strict, Tailwind 4, Konsta UI (iOS theme), ESLint, Prettier, Vitest.
- Screens: login/registration, pending approval, lists, list, settings. Sheets: item edit, list settings (rename, invite code, members, leave, delete), new list, join by code, confirmations.
- Dexie read cache, stale-while-revalidate, offline banner with "poslednje stanje od HH:MM", disabled writes while offline.
- Optimistic writes with pending state, 8 s timeout, revert, error toast with retry. One timeout does not lock the app; two in a row do (backoff recovery).
- Undo ("Poništi", 5 s) after deleting an item, clearing checked items or deleting a list. Invite code rotation. One "Možda vam treba" suggestion row.
- Whole UI on Konsta UI (2026-11-24). See DECISIONS.md.
- Catalog of about 1,550 ranked items, 16 categories, ranked autocomplete with history, multi-word and typo matching, suggestions, Serbian relative time.
- PWA manifest, service worker for the app shell, icons, iOS meta tags.

## In progress

Nothing. Production is live: migrations applied, Pages on the custom domain (Cloudflare DNS only, GitHub certificate, Enforce HTTPS), production auth settings done (email confirmation off). Next: the owner signs up, approves the account in `profiles`, and checks the app on an iPhone.

## Known limitations and things to verify

- Not yet verified on a real iPhone: swipe-to-reveal feel, safe areas, the `default` status-bar style with `theme-color`, keyboard plus bottom add bar (`visualViewport`), and Konsta popups (item, list settings) and the join/new-list dialog with the keyboard open, and the bottom add toolbar resting on the keyboard (it is `absolute` in the `visualViewport`-sized app container; Konsta's safe-area bottom padding may leave a gap above the keyboard). Desktop review cannot show these; check right after the first deploy.
- Suggestions update only on a full refresh (app open, resume, reconnect), not immediately after checking an item.
- A realtime event that arrives while a full fetch is in flight can be overwritten by the older snapshot until the next refresh. Fix by comparing `updated_at`.
- Playwright smoke test (`pnpm test:e2e`, `e2e/smoke.spec.ts`) runs against the local Supabase stack, about 15 s; CI runs it in the `e2e` job. It fails on any console error. WebKit with an iPhone viewport does not reproduce the iOS keyboard or safe areas.
- Catalog placement to review in real use: sugar and sweeteners are in "Testenine i žitarice", honey and canned ready meals in "Konzerve", smoked fish and ready salads in "Delikatesi", Toalet papir and Papirne maramice in "Kućna hemija" (following the official "papirna galanterija" grouping). Wine grape varieties (Vranac, Tamjanika…) are not separate entries yet.
- The repo pins `pnpm@8.15.9` (the locally installed version) in `packageManager`; current pnpm is newer.

## Next steps

1. Owner: set the minimum password length to 8 in the dashboard (production still has 6; the client already enforces 8).
2. First real-device pass on an iPhone (see the list above), then fix what it finds.
3. Realtime vs. full fetch race: compare `updated_at` before applying an older snapshot row.
4. Suggestions recompute after checking an item, not only on a full refresh.
5. Upgrade the pinned pnpm (`packageManager`).

## Out of scope (do not build, do not block)

Offline writes (the read cache is designed so a write outbox can be added later), email (SMTP/Resend), price comparison from Serbian open-data price lists, per-store category ordering, push notifications.
