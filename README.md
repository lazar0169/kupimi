# Kupimi

A shared grocery list for households, built as a PWA and meant to be installed to the iPhone home screen. Every list can be shared with other people through an invite code. Items are sorted into store categories automatically, and the app suggests what you are about to run out of. The UI is Serbian.

Production: https://kupimi.manasijevic.com (available after phase 2).

## Status

Phase 1 (UI) and the phase 2 backend are done and tested against a local Supabase stack. The first production deploy waits for the one-time setup below. Details are in [`docs/STATUS.md`](docs/STATUS.md).

## Running locally

Requirements: Node 24 or newer, pnpm (`corepack enable`), Docker (for example OrbStack), the Supabase CLI.

```sh
pnpm install
supabase start   # local Postgres, auth, API and realtime; applies supabase/migrations
pnpm dev         # http://localhost:5173, talks to the local stack (.env.development)
```

There is no demo data. Create an account in the app, then approve it in the local Studio (http://127.0.0.1:54323, Table Editor, `profiles`, set `approved` to true) and tap "Proveri ponovo".

For phone-sized review on a Mac, use the browser's responsive mode, for example Safari > Develop > Enter Responsive Design Mode, and pick an iPhone. Safe areas and home-screen behaviour can only be checked on a real device.

Other commands:

```sh
pnpm test          # unit tests
pnpm check         # typecheck
pnpm lint          # formatting and lint, as in CI
pnpm build         # production build into dist/
pnpm test:e2e      # browser tests; needs `supabase start` (first run: pnpm exec playwright install chromium webkit)
supabase test db   # database tests (RLS, triggers, RPCs)
```

## Production setup (one time)

1. **Supabase project.** Create a project (free tier, region close to Serbia). Then in the dashboard:
   - Authentication > Sign In / Providers > Email: turn **Confirm email** off (there is no SMTP), and set the minimum password length to **8**.
   - Authentication > URL Configuration: set **Site URL** to `https://kupimi.manasijevic.com`.

   These are not pushed from `supabase/config.jsonc`, which only configures the local stack (see DECISIONS.md).

2. **GitHub secrets** (Settings > Secrets and variables > Actions):

   | Secret                   | Value                                                                     |
   | ------------------------ | ------------------------------------------------------------------------- |
   | `SUPABASE_ACCESS_TOKEN`  | a personal token from supabase.com/dashboard/account/tokens               |
   | `SUPABASE_PROJECT_REF`   | the project ref (the id in the project URL)                               |
   | `SUPABASE_DB_PASSWORD`   | the database password chosen when creating the project                    |
   | `VITE_SUPABASE_URL`      | `https://<project-ref>.supabase.co`                                       |
   | `VITE_SUPABASE_ANON_KEY` | the **publishable** key (`sb_publishable_…`, Project Settings > API Keys) |

3. **GitHub Pages.** Settings > Pages > Source: **GitHub Actions**. A private repository needs a paid GitHub plan for Pages; otherwise make the repository public (nothing secret is in it). Until the custom domain is set, the app is at `https://<username>.github.io/kupimi/`.

4. **Deploy.** Every push to `master` runs `deploy.yml`: it applies new migrations (`supabase db push`), then builds and publishes the site. It can also be started by hand from the Actions tab.

5. **Custom domain** (any time later). At the DNS provider for manasijevic.com (Cloudflare) add `CNAME kupimi -> <username>.github.io` with proxy status **DNS only**, so GitHub can issue its own certificate. Then in Settings > Pages enter `kupimi.manasijevic.com` as the custom domain, wait for the certificate and tick **Enforce HTTPS**. Run the deploy once more so the app is built for the domain root.

## Operating

- **Approving a user:** Supabase dashboard > Table Editor > `profiles` > set `approved` to true. The user taps "Proveri ponovo" on the pending screen.
- **Resetting a password:** there is no SMTP, so recovery emails do not work. In the SQL editor run `update auth.users set encrypted_password = extensions.crypt('new password', extensions.gen_salt('bf')) where email = 'user@example.com';` and tell the user the new password.
- **Keepalive:** `keepalive.yml` pings the database every 3 days so the free-tier project is not paused after 7 idle days. GitHub disables scheduled workflows after 60 days without repository activity: if that happens, re-enable it in the Actions tab.
- **Installing on iPhone:** open the site in Safari, Share > Add to Home Screen.
