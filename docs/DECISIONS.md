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

About 1,550 items and 16 categories live in `src/lib/catalog/`, not in the database (see the catalog-source entry below). Alternatives: a catalog table. Why: it is read-only reference data; shipping it keeps autocomplete instant and offline. Per-list `category_overrides` cover personal preferences.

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

The app goes offline at once on a browser `offline` event, a network error or a realtime disconnect. Timeouts are different: one timeout only fails that write (with an error toast and a reconciling refresh), and **two timeouts in a row** make the app offline. Why: the app is used in stores with weak signal, where a single slow request is common, and locking the whole app for it was too strict.

While offline, writes are disabled and recovery is retried after 2 s, 5 s, then every 10 s, plus on `online` and `visibilitychange`. An entity with a write in flight accepts no further writes, so a revert never clobbers a newer change. A refresh keeps the optimistic state of pending entities. Error toasts auto-dismiss after 12 s: the reverted UI already shows that the change did not happen.

The next candidate, not decided: allow check/uncheck while offline through a narrow outbox, since checking items is what happens in the store. Revisit after real use.

## 2026-11-20: Cache versioning by database name

The cache database is `kupimi-cache-v<N>-<userId>`. Bumping `CACHE_VERSION` opens a new database, and opening one deletes every other Kupimi cache on the device. Why: "drop and rebuild, never migrate", which also guarantees one user's cache is never shown to another.

## 2026-11-20: Small UX rules not in the spec

- Adding a name that is already on the list unchecks it if it was checked, otherwise it does nothing ("već je na listi"). No duplicates.
- Lists are ordered by creation time, and items within a category by creation time.
- Rename, invite, members, leave and delete live in the list's "⋯" sheet, as in Reminders' "list info".
- UI chrome glyphs (chevrons, check, plus, pencil, trash) are inline SVG in `Icon.svelte`, because there is no fitting emoji. Content icons are native emoji.

## 2026-11-20: Visual design: polished iOS with calm, Craft-like restraint (overrides parts of SPEC)

The owner found the first UI amateurish and chose "polished iOS", citing Craft as the look they like. Principles: calm warm neutrals; one green brand accent that matches the app icon; depth from soft shadows instead of hairlines; generous spacing; a clear type hierarchy (32 px titles, uppercase 13 px section labels); fast, soft motion.

Concrete rules:

- **No emoji on item rows**, and no ⓘ button. Item emoji (catalog `icon`) appear only in autocomplete, and category emoji only in section headers. Per-row emoji in mixed styles were the main source of the amateur look.
- **Tap anywhere on a row toggles it.** On touch, swiping left reveals "Izmeni" and "Obriši". On a desktop pointer, a pencil button appears on hover.
- **Checked items move into a collapsible "Kupljeno (n)" section** at the bottom, collapsed by default, with "Obriši kupljeno" beside it. This overrides the spec's "checked items sink to the bottom of their group". A toggled item waits 700 ms before moving, so the check animation is visible.
- **Every list has an accent color** (`listColor()`, a hash of the list id onto `--kp-list-*`). It colors the list title, the check circles and the add button. The Lists screen shows cards with that color, a progress bar and the number of items left to buy.
- Primary actions are floating pill buttons. The add field floats above the content.

All values live in the tokens in `src/app.css`. Change the look there, not in components.

## 2026-11-20: Phase 1 is reviewed locally; Pages deploy comes with phase 2

The owner reviews phase 1 in a desktop browser. `deploy.yml` and `keepalive.yml` are added in phase 2 together with the backend. Note for phase 2: GitHub disables scheduled workflows after 60 days without repository activity, which would also stop the keepalive. Document this in the README.

## 2026-11-20: Catalog built from official price lists (overrides SPEC's 350-400 items)

The owner wants as many items as possible. Source: the weekly open-data price lists that Serbian retail chains must publish on data.gov.rs (Maxi, Lidl, IDEA, Univerexport; about 15,000 products, all in the same 25 government categories). Product names were cleaned of brands and pack sizes, generalized into one entry per thing a person writes on a shopping list, and mapped onto our categories. The result is about 1,550 items. The CSVs are not stored in the repo. They are the same data source as the out-of-scope price comparison.

Rules for editing the catalog:

- **Aliases are only true synonyms.** A different variant gets its own entry: "Pavlaka za kuvanje" is not an alias of "Slatka pavlaka", and "Smrznuti grašak" is not an alias of "Grašak". Hiding variants behind aliases made them look missing in autocomplete.
- No entries for flavors, brands or pack sizes. Exceptions are brand words that are the everyday name: Plazma, Eurokrem, Labelo, Patelina, Smoki.
- `rank` (1 = staple, 2 = common, 3 = occasional) is required and drives autocomplete. Keep rank 1 small, about 6%.

A full review pass (2026-11-20) removed garbled names, merged duplicates, fixed spelling, categories, ranks and aliases, and added missing generics. Flavour variants that people do write ("Čokolada sa lešnicima", "Pileća pašteta", "Alkoholno sirće") were kept deliberately, because the owner prefers more entries.

Alternatives: the spec's 350-400 hand-picked items. Why: too many real products were missing, and the bundle cost of the larger list is about 10 KB gzipped.

## 2026-11-20: 16th category "Bebe" 👶 (overrides SPEC's 15)

Order: after "Lična higijena", before "Ostalo". It covers formula, kašice, baby cereals, pelene and baby cosmetics. Why: Serbian stores have a baby aisle, and without this category those items scattered across "Ostalo" and "Higijena". Pet food stays minimal and lives in "Ostalo".

## 2026-11-20: Ranked autocomplete

`suggest()` in `src/lib/catalog/search.ts` scores candidates on several signals:

1. The list's own history: past purchases and items, weighted by count and recency.
2. Match quality, best first: exact, prefix, every typed word a prefix of some word in any order, substring (4+ characters). Alias matches are penalized.
3. Catalog rank.
4. The shorter name wins remaining ties.

Category words also match. A query that starts a category name or one of its `keywords` ("hemija", "kozmetika") brings in that category's items. A `topic` ("dohrana" in Bebe, "alkohol" in Piće) brings in only the items whose names contain the topic's word parts. These matches rank below real name matches. Why: people type concepts, not only product names. A per-item alias cannot do this, because aliases must be unique.

When nothing matches exactly, a typo fallback runs per word: each typed word of 4+ characters may be one edit away (two for words of 8+ characters) from the start of some word, so "zmrznuti spanac" finds "Smrznuti spanać". Alternatives: plain prefix search; a fuzzy library. Why: with about 1,550 items, plain prefix search returned noise ("mle" offered "Mleko u prahu" before "Mleko"). A linear scan costs under 1 ms, or about 5 ms when the typo fallback runs (desktop), so no index library is needed. The weights are tuned on real queries: change them together with `search.test.ts`.

## 2026-11-20: Undo for deletes is a real write

Deleting an item, "Obriši kupljeno" and deleting a list show "… · Poništi" for 5 s after the server confirms the delete. Undo is a separate write that clears `deleted_at` (`restoreItems`, `restoreList`). Alternatives: delaying the delete for 5 s. Why: a delayed delete would make the user believe something was deleted when it was not yet, for example if the app is closed within the 5 s. Phase 2 RLS must allow members to set `deleted_at` back to null.

## 2026-11-20: Invite codes can be rotated

"Napravi novi kod" in the list settings replaces the code. The old code stops working at once, and existing members stay. Why: a code shared in a group chat would otherwise grant access forever. Phase 2: a `rotate_invite_code(list_id)` RPC for members.

## 2026-11-20: One "Možda vam treba" suggestion row (overrides SPEC's two labels)

"Vreme je za" and "Često kupujete" are merged into one row, "Možda vam treba", showing due items first, then frequent ones, up to 8 chips, all styled the same. The computation in `suggestions.ts` is unchanged. Why: the owner found the "Vreme je za" label confusing.

## 2026-11-24: Design pass 2 for the Lists and List screens

The owner still found pass 1 amateurish. A first attempt at pass 2 was rejected in parts: progress rings, custom asymmetric bottom buttons, and thin line icons that were unrecognizable at 15 px. Lesson: prefer standard iOS patterns over custom ideas. The current state:

- **No cards around list content.** Items and lists are plain rows on the page background with inset hairlines. Structure comes from small section labels and spacing.
- **Category headers are text only**, as in Reminders' grocery lists. Emoji remain only in the category picker of the item sheet.
- **Lists screen:** each row has a standard green circle with a list glyph, the last change, member count, number left and a chevron. "Nova lista" and "Pridruži se kodom" live behind a standard "+" in the top right, which opens a two-item menu. Settings open from the avatar at the top left. There are no bottom buttons.
- **List screen:** a neutral title, a thin green progress bar with "3/15", a standard rounded add field in a bottom toolbar, and a top hairline.
- **Neutral colors:** per-list hashed accent colors were removed because they looked arbitrary. User-chosen list colors are a phase 2 candidate and need a `lists.color` column.
- **Smaller, denser type:** 30 px titles, 16 px items, 13 px labels and meta, 46 px rows.
- **Screen changes slide** like iOS navigation, through the View Transitions API (`router.go`). It falls back to an instant switch.

## 2026-11-24: The whole UI moves to Konsta UI (supersedes parts of both design passes)

Every screen and overlay uses Konsta UI's Svelte components with the iOS theme: `Page`, large `Navbar`, inset `List`s, `Popup` for the item and list settings, `Actions` for menus and destructive confirmations, `Dialog` for new list and join by code, `Toast` for undo, `Notification` for errors. shadcn-svelte (Drawer, Button, Input, Label) and the hand-written Screen, Sheet, Row, Spinner, OfflineBanner and UndoToast components were removed. Only what Konsta does not offer stays custom: the swipeable item row, the add field with autocomplete, the suggestion row and the offline notice.

Alternatives: keep hand-building iOS patterns on shadcn-svelte. Why: both design passes showed that custom takes on iOS patterns look amateurish, and the lesson of pass 2 was to prefer standard iOS patterns; Konsta implements them as a library.

What this supersedes: soft-shadow cards, floating pill buttons and the token-driven spacing, radii and type scale of the 2026-11-20 entry, and the exact sizes of pass 2. Konsta's defaults now set those. `src/app.css` keeps only the brand color and the few colors Konsta lacks.

## 2026-12-02: No mock, no demo, no seed data

The owner uses the app with real accounts only. The phase 1 mock backend, the DEMO panel, the demo button on the pending screen and the demo logins were removed. `pnpm dev` runs against the local Supabase stack (`supabase start`, keys in `.env.development`), and there is no `seed.sql` (seeding is off in `config.jsonc`). E2E tests create their own approved and unapproved users through the local admin API (`e2e/accounts.ts`), one account per Playwright worker, so tests never depend on shared state. Offline is tested with Playwright's `setOffline`, not a demo toggle.

Alternatives: keep the mock for offline-only development, or seed demo accounts locally. Why: the owner's call; one backend means the tests exercise the real RLS, triggers and realtime.

## 2026-12-02: `VITE_SUPABASE_ANON_KEY` holds the publishable key

The secret keeps the spec's name, but its value is the new `sb_publishable_…` key, not the legacy anon JWT. Why: Supabase is retiring the legacy JWT keys; supabase-js treats both the same.

## 2026-12-02: Auth settings are not pushed from `config.jsonc`

`supabase config push` pushes every property the file declares, and the generated file declares the whole local-dev setup (localhost site URL, pooler sizes, MFA, OTP length). Production needs only three auth values, set once in the dashboard (README): email confirmation off, minimum password length 8, site URL. `deploy.yml` runs only `supabase db push`. Alternatives: a trimmed config or a `remotes` override. Why: a deploy must never silently change unrelated production settings. This supersedes the 2026-11-20 entry about `env()` values.

## 2026-12-02: Base path from `actions/configure-pages`

Vite `base` comes from `BASE_PATH`, which `deploy.yml` takes from `configure-pages`: empty with the custom domain, `/kupimi` on the plain `github.io` URL. Why: the app works before DNS is set up, and switching to the custom domain needs no code change.

## 2026-12-02: Server details of phase 2

- `profiles.email` is not granted to clients at all, not even the owner's own row: the client reads the email from the auth session.
- Soft-deleted lists and items stay visible to members through RLS (undo must clear `deleted_at`); `fetchSnapshot` filters them out.
- Errors the UI distinguishes come back as an `ErrorCode` in the exception message (`forbidden`, `not_found`, `last_member`), or, for `join_list`, as `{"error": code}`.
- `keepalive()` is the only function `anon` may execute; `keepalive.yml` calls it so the free-tier project is not paused.
- Invite codes use `ABCDEFGHJKMNPQRSTUVWXYZ23456789` (no 0/O/1/I/L), enforced by a check constraint.

## 2026-12-02: Deploy details learned on the first production deploy

- Supabase CLI 3.x runs `db push` against the local stack unless `--remote <ref>` is given, even after `supabase link`. `deploy.yml` passes `--remote` and `--password`.
- `actions/upload-pages-artifact` stays on v4: v5 uploads with `upload-artifact` v7, and `deploy-pages` v5.0.1 then fails with "No artifacts named github-pages were found". Upgrade both together and watch the first run.
- The repository is public, because GitHub Pages on a private repository needs a paid plan. A full history scan found no secrets; all keys live in GitHub secrets.
- `kupimi.manasijevic.com` is a Cloudflare CNAME with proxy off (DNS only), so GitHub issues the certificate and enforces HTTPS. Proxied would also work (as for feed.manasijevic.com) but leaves GitHub without its own certificate.
