# Database schema

The versioned migrations in `backend/src/database/migrations/` are the source
of truth. They run automatically when the NestJS API starts outside tests.

```mermaid
erDiagram
  USERS ||--o{ LISTINGS : owns
  USERS ||--o{ LISTING_REQUESTS : sends
  LISTINGS ||--o{ LISTING_REQUESTS : receives

  USERS {
    uuid id PK
    varchar name
    varchar email UK
    varchar password_hash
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
    datetime created_at
    datetime updated_at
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
- `listing_requests.status` is limited to `PENDING`.
- A partial unique index on `listing_requests (listing_id, requester_id)` where
  `status = 'PENDING'` enforces one active request per student per listing.
- Deleting a listing or a requesting user cascades to its listing requests.

The listing and request tables are introduced now so later sprints can add
workflows without replacing the schema. Accept/decline request transitions and
moderation endpoints are not exposed yet.
