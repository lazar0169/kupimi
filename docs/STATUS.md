# Status

Last updated: 2026-11-24, by Lazar Manasijevic.

## Done: phase 1, UI with mock data (awaiting owner review)

- Vite + Svelte 5 + TypeScript strict, Tailwind 4, Konsta UI (iOS theme), ESLint, Prettier, Vitest.
- Screens: login/registration, pending approval, lists, list, settings. Sheets: item edit, list settings (rename, invite code, members, leave, delete), new list, join by code, confirmations.
- Data layer with its final interface (`src/lib/data/backend.ts`), backed by `mock/`. The mock enforces membership, the join rate limit, last-activity and purchase triggers, and emits realtime-style changes.
- Real Dexie read cache, stale-while-revalidate, offline banner with "poslednje stanje od HH:MM", disabled writes while offline.
- Optimistic writes with pending state, 8 s timeout, revert, error toast with retry. One timeout does not lock the app; two in a row do (backoff recovery).
- Undo ("Poništi", 5 s) after deleting an item, clearing checked items or deleting a list.
- Invite code rotation ("Napravi novi kod"); the old code stops working.
- One "Možda vam treba" suggestion row.
- Whole UI on Konsta UI (2026-11-24): every screen, popup, action sheet, dialog, toast and notification is a Konsta component; shadcn-svelte and the custom Screen/Sheet/Row/Toast components are gone. Kept from the design passes: swipe actions on items, collapsible "Kupljeno", progress bar, text-only category headers, "+" menu, slide transitions. See DECISIONS.md.
- Catalog of about 1,550 ranked items generated from the chains' open-data price lists, 16 categories including "Bebe", ranked autocomplete with history, multi-word and typo matching, suggestions, Serbian relative time, live per-minute tick.
- PWA manifest, service worker for the app shell, icons, iOS meta tags.
- `ci.yml` with the frontend job (lint, typecheck, test, build).
- Review controls: the **DEMO** pill (top center) toggles offline, slow/hanging/failing writes, "someone else edits this list", shows a join code, and resets the demo. Demo accounts are listed on the login screen.

## In progress

Nothing. Waiting for the owner's phase 1 review.

## Known limitations and things to verify

- Not yet verified on a real iPhone: swipe-to-reveal feel, safe areas, the `default` status-bar style with `theme-color`, keyboard plus bottom add bar (`visualViewport`), and Konsta popups (item, list settings) and the join/new-list dialog with the keyboard open, and the bottom add toolbar resting on the keyboard (it is `absolute` in the `visualViewport`-sized app container; Konsta's safe-area bottom padding may leave a gap above the keyboard). Desktop review cannot show these; check right after the first phase 2 deploy.
- Suggestions update only on a full refresh (app open, resume, reconnect), not immediately after checking an item. Fix in phase 2.
- A realtime event that arrives while a full fetch is in flight can be overwritten by the older snapshot until the next refresh. Fix in phase 2 by comparing `updated_at`.
- Playwright smoke test (`pnpm test:e2e`, `e2e/smoke.spec.ts`) runs locally against the mock backend, about 10 s; CI runs it in the `e2e` job. It walks every screen and overlay and fails on any console error. WebKit with an iPhone viewport does not reproduce the iOS keyboard or safe areas.
- Catalog placement to review in real use: sugar and sweeteners are in "Testenine i žitarice", honey and canned ready meals in "Konzerve", smoked fish and ready salads in "Delikatesi", Toalet papir and Papirne maramice in "Kućna hemija" (following the official "papirna galanterija" grouping). Wine grape varieties (Vranac, Tamjanika…) are not separate entries yet.
- The repo pins `pnpm@8.15.9` (the locally installed version) in `packageManager`; current pnpm is newer. Upgrade in phase 2.

## Next steps: phase 2

1. Supabase migrations for the per-list model in `docs/DECISIONS.md`: tables, triggers (`updated_at`, `updated_by`, `last_activity_*`, purchases with the undo window), RLS with `is_approved()` / `is_list_member()` (including restoring soft-deleted rows for undo), column grants on `profiles`, the RPCs (`create_list`, `join_list`, `remove_member`, `rotate_invite_code`, restoring a list), and the realtime publication (`lists`, `list_items`, `category_overrides`, plus `list_members`).
2. pgTAP tests listed in the spec, adapted to lists, plus a test that the join rate limit survives failed attempts.
3. `src/lib/data/supabase.ts` implementing `Backend`; the timeout wraps every request through a custom `fetch` passed to `createClient`; `insertItem` does an upsert that ignores duplicates. Switch it in `data/index.ts` and delete `mock/` and the DEMO UI (`DemoPanel`, the pending-screen demo button, the login hint).
4. Handle auth expiry and sign-out from other devices (`onAuthStateChange`). When opening offline, use the stored session user id to pick the cache.
5. `supabase/config.toml` auth settings; check `supabase config push` and wire it into deploy, or document the dashboard steps.
6. `deploy.yml` (migrate, then pages) and `keepalive.yml`; CI `database` job; README production setup.

## Out of scope (do not build, do not block)

Offline writes (the read cache is designed so a write outbox can be added later), email (SMTP/Resend), price comparison from Serbian open-data price lists, per-store category ordering, push notifications.
