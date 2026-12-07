# Database schema

The versioned migrations in `backend/src/database/migrations/` are the source
of truth. They run automatically when the NestJS API starts outside tests.

```mermaid
erDiagram
  USERS ||--o{ LISTINGS : owns
  USERS ||--o{ LISTING_REQUESTS : sends
  LISTINGS ||--o{ LISTING_REQUESTS : receives
  USERS ||--o{ LISTING_REPORTS : files
  LISTINGS ||--o{ LISTING_REPORTS : receives

  USERS {
    uuid id PK
    varchar name
    varchar email UK
    varchar password_hash
    varchar role
    datetime suspended_at
    datetime created_at
    datetime updated_at
  }

  LISTINGS {
    uuid id PK
    uuid owner_id FK
    varchar title
    text description
    varchar category
    varchar condition
    varchar photo_url
    boolean is_free
    varchar exchange_for
    varchar status
    datetime created_at
    datetime updated_at
  }

  LISTING_REQUESTS {
    uuid id PK
    uuid listing_id FK
    uuid requester_id FK
    text message
    varchar status
    datetime expires_at
    datetime created_at
    datetime updated_at
  }

  LISTING_REPORTS {
    uuid id PK
    uuid listing_id FK
    uuid reporter_id FK
    text reason
    varchar status
    datetime created_at
    datetime updated_at
  }

  MODERATION_ACTIONS {
    uuid id PK
    varchar action
    uuid admin_id
    uuid target_user_id
    uuid listing_id
    varchar listing_title
    text report_reason
    datetime created_at
  }
```

## Constraints

- `users.email` is normalized to lower case by the API and has a unique index.
- Deleting a user cascades to listings owned by that user.
- Listing status is limited to `AVAILABLE`, `RESERVED`, or `EXCHANGED`.
- Listing condition defaults to `good` and is validated by the API against
  `new`, `like_new`, `good`, `fair`, and `poor`.
- `password_hash` contains a bcrypt hash and is excluded from normal entity
  queries. There is no plaintext-password column.
- `listing_requests.status` is limited to `PENDING`, `ACCEPTED`, `DECLINED`,
  `CANCELLED`, or `EXPIRED`.
- A partial unique index on `listing_requests (listing_id, requester_id)` where
  `status = 'PENDING'` enforces one active request per student per listing.
- A partial unique index on `listing_requests (listing_id)` where
  `status = 'ACCEPTED'` enforces at most one accepted request per listing.
- Accepting a request moves it to `ACCEPTED`, moves the listing to `RESERVED`,
  moves every other pending request for that listing to `DECLINED`, and sets
  `expires_at` to the acceptance time plus `RESERVATION_PERIOD_DAYS` (default 7).
- Either the listing owner or the accepted requester can cancel the reservation.
  The request becomes `CANCELLED` and the listing returns to `AVAILABLE`.
- A reservation that is still `RESERVED` when `expires_at` passes is expired:
  the request becomes `EXPIRED` and the listing returns to `AVAILABLE`.
  Expiry is checked periodically and whenever reservation-related data is read.
- Contact details are shared only between the owner and the accepted requester.
- Deleting a listing or a requesting user cascades to its listing requests.
- `listing_reports.status` is limited to `PENDING`, `RESOLVED`, or `DISMISSED`.
- A unique index on `listing_reports (listing_id, reporter_id)` allows each
  student to report a given listing only once.
- A report needs a reason of 1 to 500 characters. Owners cannot report their own
  listings.
- Deleting a listing or the reporting user cascades to its reports.
- `users.role` is `student` or `admin`. Emails listed in the `ADMIN_EMAILS`
  setting get `admin` when they register or next log in.
- `users.suspended_at` is set when an administrator suspends an account. A
  suspended user cannot log in, and open sessions stop working on the next
  request.
- `moderation_actions` is an audit log. It has no foreign keys and keeps copies
  of names and titles, so entries stay readable after a listing is removed.
