# UniSwap

UniSwap is a campus-only web app for students who want to pass on or find
study-related items. Sprint 1 establishes the project, database, and secure
account/session foundation. Marketplace workflows beyond that foundation are
deliberately left for later sprints.

## Sprint 1 scope

- A public starter page that works on phones and desktops.
- Registration with a name, university email, and password.
- A configurable university-email restriction (locally, `@unibz.it`).
- Duplicate-email protection and hashed passwords.
- Login, logout, and server-side sessions.
- A create-listing page that redirects logged-out visitors to login.
- The first `users` and `listings` database schema.

Payments, delivery, chat, recommendations, and the actual listing workflow are
not part of this sprint.

## Project layout

```text
backend/   NestJS REST API, authentication, sessions, and database schema
frontend/  React + TypeScript frontend built with Node.js/Vite
docs/      Project documentation
```

## Run locally

### Requirements

- Node.js 20.19 or newer
- npm 10 or newer

Install dependencies once:

```bash
npm install
```

Then use the single documented start command from the repository root:

```bash
npm run dev
```

Open <http://localhost:5173>. The frontend proxies `/api` requests to the API
at <http://localhost:3000>. The local database is created automatically at
`backend/data/uniswap.sqlite`.

The default accepted email domain is `unibz.it`. To use another university,
copy `backend/.env.example` to `backend/.env` and change
`UNIVERSITY_EMAIL_DOMAIN` before starting the app.

## Useful commands

| Command | Purpose |
| --- | --- |
| `npm run dev` | Start frontend and backend together |
| `npm run build` | Build both workspaces |
| `npm test` | Run the backend acceptance tests |
| `npm run check` | Run tests and production builds |

## Database schema

The versioned migrations create:

- `users`: identity, normalized unique email, password hash, and timestamps.
- `listings`: owner, item details, category, condition, photo URL,
  free/exchange details, status (`AVAILABLE`, `RESERVED`, or `EXCHANGED`), and
  timestamps.
- `listing_requests`: the listing, requesting student, message, status
  (`PENDING`, `ACCEPTED`, `DECLINED`, `CANCELLED`, or `EXPIRED`), reservation
  expiry, and timestamps. A partial unique index enforces one active request
  per student per listing, and another allows at most one accepted request per
  listing.
- `notifications`: request and reservation updates for a student, with an
  unread/read state. The header bell shows the unread count, and the
  notifications page lets students mark one or all as read.

Accepted reservations are held for `RESERVATION_PERIOD_DAYS` (7 by default).
The owner or the accepted student can cancel the reservation, which returns
the listing to `AVAILABLE`. If the exchange is not completed in time, the
reservation expires automatically and the listing becomes available again.

See [`docs/database-schema.md`](docs/database-schema.md) for the complete
schema and relationship. Database files and secrets are intentionally ignored
by Git.

## Starter-page deployment

The workflow in [`.github/workflows/deploy-pages.yml`](.github/workflows/deploy-pages.yml)
builds and deploys the starter frontend to GitHub Pages whenever `main` is
updated. For this repository, the expected URL is:

<https://so-ka.github.io/UniSwap/>

GitHub Pages hosts the starter frontend only. Set the repository variable
`VITE_API_URL` to a deployed NestJS API URL when online registration and login
are needed.

## Administrators

List the emails of administrators in `ADMIN_EMAILS` in `backend/.env`
(comma-separated). An account with a listed email becomes an administrator when
it registers or next logs in. Administrators see an **Admin** link that opens
the moderation page: reports waiting for review, with actions to remove the
listing, suspend the owner's account, or dismiss the report. Every action is
recorded in the page's "Recent actions" list.

## Branch rules

The detailed team workflow is in [`CONTRIBUTING.md`](CONTRIBUTING.md). In short:

1. Keep `main` deployable; do not develop directly on it.
2. Branch from an up-to-date `main` using `feature/<short-name>`,
   `fix/<short-name>`, or `docs/<short-name>`.
3. Keep commits focused and use an imperative message such as
   `Add university email validation`.
4. Open a pull request, pass `npm run check`, and get at least one teammate's
   review before merging.
5. Prefer squash merging and delete the merged branch.

## Security notes

- Passwords are hashed with bcrypt before persistence and are never returned
  by the API.
- Authentication uses an HTTP-only session cookie. Logout destroys that
  server-side session.
- Email uniqueness is enforced both in application logic and by a database
  unique constraint.
- The backend remains the authority for authorization and email-domain checks;
  browser validation is only a usability aid.
