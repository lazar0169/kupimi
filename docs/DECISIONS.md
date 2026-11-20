# Decisions

Short, dated entries. Read before "fixing" something that looks odd: it is probably deliberate. Where an entry contradicts `docs/SPEC.md`, the entry wins.

## 2026-11-20: Svelte 5 + Vite, no SvelteKit

A static SPA with hash routing. Alternatives: SvelteKit with the static adapter. Why: no server, no SSR, a handful of screens; SvelteKit adds routing and build machinery that brings nothing to a home-screen PWA on GitHub Pages.

## 2026-11-20: Online-only writes with a read-only local cache

Writes go straight to the server, optimistically, and are reverted on failure. Dexie mirrors confirmed server state only. Alternatives: a local-first write outbox with sync. Why: correctness ("never believe a change was saved when it was not") is far simpler without conflict resolution. The data layer is the single seam where an outbox could be added later.

## 2026-11-20: No Supabase Edge Functions

All server logic lives in Postgres: RLS, triggers and `security definer` RPCs. Alternatives: Edge Functions for joining and invites. Why: one less runtime to deploy and secure; everything is testable with pgTAP.

## 2026-11-20: No Terraform

Supabase is configured through CLI migrations and `supabase/config.toml`; GitHub through its UI. Alternatives: Terraform providers. Why: a single small project; the one-time manual steps are documented in the README.

## 2026-11-20: Manual user approval

New accounts start with `profiles.approved = false` and see only the pending screen until the owner flips the flag in the Supabase Table Editor. Alternatives: invite-only signup, an admin UI. Why: public signup without email confirmation needs a gate, and an admin UI is not worth building for a few households.

## 2026-11-20: No SMTP yet

Email confirmation is off and there is no password-reset email; the owner resets passwords by hand (README). Alternatives: Resend or other SMTP. Why: not needed for a handful of known users; can be added without schema changes.

## 2026-11-20: Static catalog in the app bundle

About 385 items and 15 categories live in `src/lib/catalog/`, not in the database. Alternatives: a catalog table. Why: it is read-only reference data; shipping it keeps autocomplete instant and offline. Per-list `category_overrides` cover personal preferences.

## 2026-11-20: GitHub Pages on a custom domain

Hosted at https://kupimi.manasijevic.com from the domain root, deployed with `actions/deploy-pages`. Alternatives: Netlify, Vercel, Cloudflare Pages. Why: free, already where the code lives, and it is a static site. `public/CNAME` is kept as the spec asks, although Actions-based Pages takes the domain from repo settings.

## 2026-11-20: Per-list sharing instead of households (overrides SPEC data model)

There are no households. A user can have many lists, and every list is shared on its own through its own invite code. Members have no roles: any member can rename the list, edit items, remove any other member, or delete the list for everyone (after a confirmation that names the other members). The last member cannot leave, only delete. Purchase history and category overrides are per list, so "Apoteka" suggestions don't come from "Nedeljna", and every member of a list sees the same categories.

Phase 2 schema consequences:

- Drop `households` / `household_members`; add `list_members (list_id, user_id, joined_at)`.
- `lists` gains `invite_code` (unique) and `created_by`.
- `purchases` and `category_overrides` reference `list_id` instead of `household_id`.
- RLS helper `is_list_member(list_id)` replaces `is_household_member`.
- RPCs: `create_list(id, name)`, `join_list(code)` (rate limited), `remove_member(list_id, user_id)` (refuses to remove the last member).
- Profiles are readable by people who share at least one list.

Alternatives: households as specified. Why: the owner's call. Real use is "share this list with these people", not one household per user.

## 2026-11-20: Client-generated ids and idempotent writes

Inserts carry a `crypto.randomUUID()` id, and the server treats a duplicate id as success. Why: a timed-out request may still have committed. Without stable ids, a retry would create a duplicate. After a timeout the app goes offline and the recovery refresh reconciles state. This also gives a future outbox the ids it needs.

## 2026-11-20: Purchases are written by a trigger, with an undo window

When `list_items.checked` goes from false to true, a trigger appends to `purchases`. Purchases also store `name` (for suggestion chips) and `list_item_id`. Unchecking within 10 minutes deletes that purchase, so a mis-tap does not skew "Vreme je za". This is the only server-side hard delete. Alternatives: the client writes purchases. Why: the client is not trusted, and two writes per check doubles the failure surface.

## 2026-11-20: Column-level grants on `profiles`

Authenticated users may `update (display_name)` only and read `id, display_name` of co-members. Why: RLS filters rows, not columns. Without grants a user could set their own `approved = true`, or read co-members' emails.

## 2026-11-20: `join_list` returns an error value instead of raising

Why: raising an exception rolls back the `join_attempts` insert, which would silently disable the rate limit. pgTAP must cover this.

## 2026-11-20: `config.toml` uses `env()` for environment-specific auth values

`supabase config push` pushes the whole file, so values like `site_url` must not hard-code localhost. Verify with a dry run before wiring it into deploy.

## 2026-11-20: Connectivity rules

A timeout, a network error or a realtime disconnect marks the app offline. Writes are then disabled and a refresh is retried every 10 s, on `online` and on `visibilitychange`. An entity with a write in flight accepts no further writes, so a revert never clobbers a newer change. Error toasts auto-dismiss after 12 s: the reverted UI already shows that the change did not happen.

## 2026-11-20: Cache versioning by database name

The cache database is `kupimi-cache-v<N>-<userId>`. Bumping `CACHE_VERSION` opens a new database, and opening one deletes every other Kupimi cache on the device. Why: "drop and rebuild, never migrate", which also guarantees one user's cache is never shown to another.

## 2026-11-20: Small UX rules not in the spec

- Adding a name that is already on the list unchecks it if it was checked, otherwise it does nothing ("već je na listi"). No duplicates.
- A toggled item keeps its position for 650 ms before sinking, so the check animation is visible.
- Lists are ordered by creation time, items within a category by creation time, with checked items last.
- Rename, invite, members, leave and delete live in the list's "⋯" sheet, as in Reminders' "list info".
- UI chrome glyphs (chevrons, check, plus) are inline SVG in `Icon.svelte` because no emoji equivalent exists. Content icons are always native emoji.

## 2026-11-20: Phase 1 is reviewed locally; Pages deploy comes with phase 2

The owner reviews phase 1 in a desktop browser. `deploy.yml` and `keepalive.yml` are added in phase 2 together with the backend. Note for phase 2: GitHub disables scheduled workflows after 60 days without repository activity, which would also stop the keepalive. Document this in the README.
