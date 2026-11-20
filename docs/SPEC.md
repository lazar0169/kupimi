# Project: "Kupimi" - shared grocery list PWA

Build a production-grade grocery list PWA for households (couples/families, mostly on iPhone, installed to home screen). Hosted at https://kupimi.manasijevic.com. UI language: Serbian, Latin script, ekavica. Code, comments and docs in English.

Your very first action: save this entire prompt verbatim as `docs/SPEC.md` and commit it.

Then produce a short implementation plan (project structure, data model, RLS, caching and network/error handling, workflows, documentation) and wait for my approval. If anything below is ambiguous or you think a decision is wrong, say so in the plan instead of silently deviating.

## Stack

- Svelte 5 + Vite + TypeScript (strict mode), pnpm. NOT SvelteKit.
- Use Svelte 5 runes ($state, $derived, $effect, $props) consistently. Do not mix in legacy Svelte 4 syntax or stores unless a library requires it.
- Tailwind CSS + shadcn-svelte (follow its current installation docs for a plain Vite project; components are copied into the repo and may be freely modified)
- Dexie (IndexedDB) as a local READ cache only (see "Caching, network and error handling")
- vite-plugin-pwa (Workbox) for the app shell service worker and manifest
- @supabase/supabase-js v2
- Vitest for unit tests, pgTAP (via `supabase test db`) for database and RLS tests
- ESLint + Prettier
- Current stable versions, exact versions in package.json
- Routing: a minimal hash-based router (or plain state), no routing library

## Hard constraints

- NO SvelteKit, NO Supabase Edge Functions, NO Terraform.
- Supabase schema managed only via Supabase CLI migrations in `supabase/migrations`.
- NO analytics, trackers, external fonts or images. Icons are native emoji.
- Served from the domain root (`/`). Include `public/CNAME` with `kupimi.manasijevic.com`.
- Build-time env vars only: `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. No other secrets in the frontend.
- All data access (Supabase and the local cache) goes through a single data-access layer (`src/lib/data/`). UI components never call supabase-js or Dexie directly. This keeps the door open for adding offline writes later without touching the UI.

## Phase 1: UI only (stop for my review)

Build the complete UI with mock in-memory data and NO Supabase. I will review it on my phone before any backend work.

Design reference: Apple Reminders on iOS. Match its feel: clean grouped lists, generous spacing, large tap targets, subtle separators, native-feeling bottom sheets (shadcn-svelte Drawer), smooth check animation. System font stack. Define colors, radii and spacing as design tokens in one place. Light and dark mode via `prefers-color-scheme`. Correct iPhone safe-area handling in standalone mode, no 100vh bugs, one-handed use.

Screens:

- Login / Registration (name, email, password)
- "Nalog čeka odobrenje" (pending approval)
- Household setup: create a household, or join with an invite code
- Lists (multiple lists per household, e.g. "Nedeljna", "Apoteka"): create, rename, delete. Each row shows the number of unchecked items and the last change (see "Last change indicator").
- List: header with the last change indicator; add input with autocomplete (catalog + household history); items grouped by category in category order; tap to check/uncheck; checked items sink to the bottom of their group; suggestion chips above the list; "Obriši kupljeno" action
- Item edit sheet: name, category, optional quantity (free text), optional note, delete
- Settings: display name, household name, invite code (copy/share), members, logout

Quantity is optional and hidden from the main add flow; it lives only in the edit sheet and is shown subtly on the item when present.

Mock data must include realistic states: multiple lists, checked and unchecked items, an item with quantity and note, a pending (saving) item, a failed write, the offline banner, and offline mode with cached data, so I can review every state.

## Last change indicator

For every list, show when it was last changed and by whom, e.g. "Izmenjeno pre 5 min · Ana".

- Shown on each row of the Lists screen and in the header of the open list.
- Relative time in Serbian: "upravo sada", "pre 5 min", "pre 2 h", "juče u 18:32", then a date ("12. nov. u 09:15"). Updates live while the screen is open (re-render every minute).
- A change is any insert, update, check/uncheck or soft delete of the list or its items.
- If the last change was made by the current user, show "Izmenjeno pre 5 min · ti".
- Backed by the database (see `lists.last_activity_at` / `last_activity_by`), not computed on the client.

## Phase 2: Backend

### Auth and approval

- Public registration enabled, email confirmation DISABLED (no SMTP configured).
- `profiles` (id = auth.users.id, email, display_name, approved bool default false, created_at, updated_at), created by a trigger on auth.users insert; `display_name` taken from the registration form via user metadata.
- Approval is manual: I flip `approved` in the Supabase Table Editor. No admin UI.
- Unapproved users can read only their own profile and see the pending screen. Nothing else.
- Approved users can read the profiles (display_name only is needed) of members of their own households, and update their own display_name.
- Auth settings belong in `supabase/config.toml`. Check whether the current CLI can push auth config (`supabase config push`); if yes, wire it into deploy, if not, document the exact dashboard steps in the README.

### Data model (all tables RLS enabled)

- `households` (id uuid pk, name, invite_code text unique, created_by, created_at)
- `household_members` (household_id, user_id, joined_at; pk on both)
- `lists` (id uuid pk, household_id, name, created_at, updated_at, deleted_at, last_activity_at timestamptz, last_activity_by uuid)
- `list_items` (id uuid pk, list_id, name, normalized_name, category_id text, icon text, quantity text null, note text null, checked bool, checked_at, created_by, updated_by, created_at, updated_at, deleted_at)
- `purchases` (id uuid pk, household_id, normalized_name, purchased_at) - appended when an item is checked; history for suggestions
- `category_overrides` (household_id, normalized_name, category_id, updated_at; pk on household_id + normalized_name)
- `join_attempts` (user_id, attempted_at) for rate limiting

Triggers:

- `updated_at` maintained automatically on all mutable tables.
- `updated_by` / `last_activity_by` set from `auth.uid()` in the trigger, never trusted from the client.
- Any change to `list_items` (insert, update, soft delete) and any rename of a list updates that list's `last_activity_at` and `last_activity_by`.

RLS: `security definer` helpers `is_approved()` and `is_household_member(household_id uuid)`; every policy requires both. Users never see anything outside their own households. Soft deletes only, no hard deletes from the client.

Invite codes: at least 8 characters from an unambiguous alphabet (no 0/O/1/I/l). `join_household(code text)` is a `security definer` RPC that requires `is_approved()` and allows max 5 attempts per user per hour.

Add `lists`, `list_items` and `category_overrides` to the `supabase_realtime` publication. Lists and the last change indicator update live when the other person changes something.

pgTAP tests: unapproved user can access nothing; approved user A cannot read/write household B; household members can see each other's display_name but not other users'; join with valid code works; invalid code fails; rate limit triggers; changing an item updates the list's last_activity_at and last_activity_by.

## Caching, network and error handling

The app is online-only for writes. The rule: a user must NEVER believe a change was saved when it was not.

Writes:

- Optimistic UI update, item marked as pending (subtle visual state), confirmed on success. On failure: revert the change, show a clear Serbian error message, offer retry.
- Every request has a timeout (around 8 seconds via AbortController). Weak signal often hangs instead of failing; a hang must become a visible error.
- While offline, all write controls are disabled.

Connection status:

- Global banner shows "Nema interneta" when offline (navigator.onLine, failed or timed-out requests, realtime channel status).
- On reconnect or app resume (visibilitychange), refetch current data and resubscribe to realtime.

Local read cache (Dexie/IndexedDB):

- Cache ALL of the household's lists and their items, not just the open one, plus the data needed for the last change indicator and member display names.
- On app open, render immediately from cache, then refresh from Supabase in the background (stale-while-revalidate). No blank screens or spinners when cached data exists.
- On every successful fetch, REPLACE the cached contents of that list entirely (no partial merging), so deleted items never linger in the cache.
- Realtime updates and confirmed writes are also written to the cache.
- The cache is strictly read-only from the user's perspective: no writes are ever queued locally.
- When offline, show cached data clearly labeled "Offline · poslednje stanje od HH:MM" (time of the last successful sync), with all editing disabled.
- Logout clears the entire cache. The cache is keyed by user id; never show one user's cached data to another.
- Version the Dexie schema; on a schema mismatch, drop and rebuild the cache rather than migrating it (it is only a cache).

Service worker caches the app shell so the app always opens, even with no network.

## Catalog and categorization

Static catalog shipped with the app (`src/lib/catalog/`), not stored in Supabase.

- `Category { id, name, icon, order }`, in this order: voce-povrce 🥦, hleb 🍞, mlecni 🥛, meso-riba 🥩, delikatesi 🥓, zitarice 🍝, konzerve 🥫, zacini-ulja 🧂, slatkisi 🍫, kafa-caj ☕, pice 🧃, smrznuto 🧊, hemija 🧽, higijena 🧴, ostalo 🛒
- `CatalogItem { name, category, icon?, aliases? }`
- Generate 350-400 of the most common grocery and household items in Serbia (Serbian Latin with proper diacritics, ekavica, include local items: ajvar, kajmak, pavlaka, kisela voda, plazma, etc.). Per-item emoji only where a fitting one exists, otherwise fall back to the category icon.
- `normalize(input)`: lowercase, trim, Cyrillic to Latin (lj, nj, dž; đ to dj), strip diacritics. Display text keeps diacritics ("Šargarepa"); all search, matching, overrides and history use the normalized form. Unit-test thoroughly: "Šargarepa", "sargarepa", "шаргарепа" must all match.
- `resolve(input)`: household override, then catalog (name or alias), then `ostalo`. Changing an item's category upserts into `category_overrides`.

## Suggestions

Computed client-side from the household's `purchases`:

- "Vreme je za": items whose last purchase + average interval between purchases is <= now (minimum 3 purchases)
- "Često kupujete": most frequent items not currently on the list
Tappable chips above the list; one tap adds the item. Hidden while offline.

## PWA

Proper manifest (name "Kupimi"), apple-touch-icon, `apple-mobile-web-app-*` meta tags, theme color, generated app icons (simple, original design).

## GitHub Actions

1. `ci.yml` - on pull_request and push: install, lint, typecheck, unit tests, build; `supabase start`, apply migrations, `supabase test db`.
2. `deploy.yml` - on push to main only, concurrency group (no parallel deploys):
    - job `migrate`: `supabase link --project-ref $SUPABASE_PROJECT_REF`, then `supabase db push` (and config push if supported)
    - job `pages` (needs: migrate): build with env vars from secrets, deploy via `actions/upload-pages-artifact` + `actions/deploy-pages`
3. `keepalive.yml` - cron every 3 days + workflow_dispatch: lightweight anon REST request so the free-tier project does not auto-pause after 7 days of inactivity. Fail loudly on error.

Secrets: `SUPABASE_ACCESS_TOKEN`, `SUPABASE_PROJECT_REF`, `SUPABASE_DB_PASSWORD`, `VITE_SUPABASE_URL`, `VITE_SUPABASE_ANON_KEY`. Pin third-party actions to full commit SHAs.

## Documentation

Two audiences: a human setting up or operating the project (README) and a future AI agent continuing the work with no memory of this session (everything else). Write for the second audience as if it knows nothing about this conversation.

- `README.md` (human): what the app is, exact one-time manual steps: create Supabase project; auth settings (signup on, email confirmation off, Site URL https://kupimi.manasijevic.com); GitHub secrets; GitHub Pages with source "GitHub Actions" and custom domain + enforce HTTPS; DNS CNAME `kupimi` -> `<username>.github.io`; how to approve a user (Table Editor, `profiles.approved`); how to manually reset a user's password from the dashboard; installing to the iPhone home screen; running locally (`supabase start`, `pnpm dev`).
- `CLAUDE.md` (agent, loaded automatically every session): keep it SHORT and dense, only what is not obvious from the code. Project purpose in two sentences; architecture overview (data-access layer, read cache, online-only writes, realtime); directory map; exact commands (dev, test, lint, typecheck, db test, new migration); conventions (Svelte 5 runes only, all data access through `src/lib/data/`, migrations only via CLI, soft deletes, normalized names); known gotchas (iOS standalone PWA quirks, base path, RLS helpers); pointers to the files below. Instruct future agents to read `docs/STATUS.md` before starting any task.
- `docs/SPEC.md`: this prompt, verbatim, never edited. If requirements change later, record the change in `docs/DECISIONS.md` instead.
- `docs/DECISIONS.md`: short dated entries, one per significant decision: the decision, alternatives considered, and why. Seed it with the decisions already made in this spec (Svelte without SvelteKit, online-only writes with read cache, no Edge Functions, no Terraform, manual user approval, no SMTP yet, static catalog, GitHub Pages on a custom domain). Purpose: stop future agents from "fixing" deliberate choices.
- `docs/STATUS.md`: current state. What is done, what is in progress, known bugs and limitations, next steps, and the out-of-scope list below. Updated at the end of every work session.

## Way of working

- Small, logical commits with descriptive messages.
- A task is done only when: lint, typecheck and tests pass, AND `docs/STATUS.md` is updated, AND `CLAUDE.md` / `docs/DECISIONS.md` are updated if architecture, conventions or decisions changed. Stale docs are worse than no docs.
- Compact, readable code; no speculative abstractions, no features not listed here.
- Out of scope for now (do not build, but do not block): offline writes (the read cache must be designed so a write outbox can be added later), email (SMTP/Resend), price comparison from Serbian open-data price lists, per-store category ordering, push notifications.
