# Kupimi

A shared grocery list for households, built as a PWA and meant to be installed to the iPhone home screen. Every list can be shared with other people through an invite code. Items are sorted into store categories automatically, and the app suggests what you are about to run out of. The UI is Serbian.

Production: https://kupimi.manasijevic.com (available after phase 2).

## Status

Phase 1 is complete: the full UI runs on an in-memory mock backend. The backend (Supabase) and deployment come in phase 2. Details are in [`docs/STATUS.md`](docs/STATUS.md).

## Running locally

Requirements: Node 24 or newer, pnpm.

```sh
pnpm install
pnpm dev
```

Open http://localhost:5173. Demo accounts (phase 1 only):

| Email            | Password   | State                           |
| ---------------- | ---------- | ------------------------------- |
| `demo@kupimi.rs` | `demo1234` | Approved, member of three lists |
| `novi@kupimi.rs` | `demo1234` | Waiting for approval            |

The **DEMO** pill at the top opens review controls: offline mode, slow, hanging or failing writes, "someone else edits this list", the code for joining an extra list, and a full reset.

For phone-sized review on a Mac, use the browser's responsive mode, for example Safari > Develop > Enter Responsive Design Mode, and pick an iPhone. Safe areas and home-screen behaviour can only be checked on a real device after deployment.

Other commands:

```sh
pnpm test     # unit tests
pnpm check    # typecheck
pnpm lint     # formatting and lint, as in CI
pnpm build    # production build into dist/
```

## Production setup

Arrives with phase 2: the Supabase project, auth settings, GitHub secrets, Pages with a custom domain, DNS, approving users, resetting passwords and installing on iPhone.
