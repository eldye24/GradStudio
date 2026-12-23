# 09 — Superadmin Account Management & System Settings (`admin`)

Covers **G11**: `Superadmin` managing `Admin` accounts and configuring studio-wide settings (separate weekday Mon–Fri and weekend Sat–Sun opening hours, plus `reminderHoursBefore`).

## Independent execution from a fresh seed

Run this file alone after `npm run seed` and server startup. Do not run another contract file first. README section 7 defines the starting fixtures and dynamic values. Run these login requests and capture the actual JWTs in their named placeholders; braces are not literal accepted tokens.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "superadmin@gradstudio.test",
  "password": "password123"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "token": "…",
  "tokenType": "Bearer",
  "user": {
    "id": "usr_superadmin",
    "fullName": "System Superadmin",
    "email": "superadmin@gradstudio.test",
    "role": "Superadmin",
    "homeRoute": "/admin"
  }
}
```

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "thao@gradstudio.test",
  "password": "password123"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "token": "…",
  "tokenType": "Bearer",
  "user": {
    "id": "usr_thao",
    "fullName": "Thảo",
    "email": "thao@gradstudio.test",
    "role": "Admin",
    "homeRoute": "/studio"
  }
}
```

Run the existing account-create Example before its status/lock Example; capture the created account ID (shown as usr_admin_02). The new account is not pre-seeded. Settings begin at 08:00–20:00 and reminderHoursBefore 24. No earlier file is needed.


## Scope & Non-Retroactive Rules

- **Admin Account Management Scope:**
  - **Mandatory:** Listing (`GET /api/admin/accounts`) and creating (`POST /api/admin/accounts`) `Admin` accounts.
  - **Not Supported:** Editing `Admin` profile fields or deleting `Admin` accounts is disallowed (no edit/delete endpoints exist).
  - **Included in the PA#4 contract:** Locking/unlocking an `Admin` account (`PATCH /api/admin/accounts/{accountId}/status`). A locked `Admin` (`active: false`) cannot log in (`401 INVALID_CREDENTIALS`). This endpoint remains required while listed in README; the contract does not grant a grading exemption. **Team decision (2026-12-12):** every protected request checks account existence and active status. Locking prevents use of an already-issued JWT with 401 UNAUTHORIZED; no JWT denylist is added. Unlocking permits an otherwise valid unexpired JWT again (01).
- **Non-Retroactive Settings Rule:**
  - Updating `weekdayHours`, `weekendHours`, or `reminderHoursBefore` applies **only** to proposals, bookings, and reminders created or recalculated after the update. Existing bookings and previously created reminders are never retroactively altered or invalidated.
  - Default seed hours are `08:00–20:00` for weekdays and weekends. This covers Linh's requested shoot at `09:00`, its proposed make-up start at `08:00`, and the accepted afternoon schedule.

---

## `GET /api/admin/accounts`

List all `Admin` accounts managed by `Superadmin`. *(Mandatory)*

- **Allowed Roles:** `Superadmin`
- **Path Parameters:** None
- **Query Parameters:** None
- **Request Body:** None

### Success Response (`200 OK`)

```json
{
  "accounts": [
    {
      "id": "usr_thao",
      "fullName": "Thảo",
      "email": "thao@gradstudio.test",
      "role": "Admin",
      "active": true,
      "createdAt": "2026-09-01T00:00:00Z"
    },
    ...
  ]
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Superadmin`:
  ```json
  {
    "error": {
      "code": "FORBIDDEN",
      "message": "Only Superadmin can manage Admin accounts.",
      "details": []
    }
  }
  ```

### Example

```http
GET /api/admin/accounts HTTP/1.1
Authorization: Bearer {{token:superadmin}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "accounts": [
    {
      "id": "usr_thao",
      "fullName": "Thảo",
      "email": "thao@gradstudio.test",
      "role": "Admin",
      "active": true,
      "createdAt": "…"
    }
  ]
}
```

---

## `POST /api/admin/accounts`

Create a new `Admin` account. *(Mandatory)* Store only a password hash, never return the password/hash, and ignore a submitted `role` override: this endpoint always creates Admin, never Superadmin.

- **Allowed Roles:** `Superadmin`
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `fullName` | `string` | Yes | Non-empty display name, min 2 characters, max 80 characters |
| `email` | `string` | Yes | Valid unique email address, max 120 characters |
| `password` | `string` | Yes | Min 6 characters, max 72 UTF-8 bytes |

### Success Response (`201 Created`)

```json
{
  "account": {
    "id": "usr_admin_02",
    "fullName": "Lê Minh Quân",
    "email": "quan@gradstudio.test",
    "role": "Admin",
    "active": true,
    "createdAt": "2026-10-18T05:00:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Missing fields, invalid email format, or a password outside the documented length limits:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid Admin account payload.",
      "details": [
        { "field": "password", "message": "Password must be at least 6 characters and at most 72 UTF-8 bytes." }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Superadmin`.
- **`409 Conflict`** — Email is already registered:
  ```json
  {
    "error": {
      "code": "EMAIL_ALREADY_EXISTS",
      "message": "An account with email 'thao@gradstudio.test' already exists.",
      "details": [
        { "field": "email", "message": "Email is already in use." }
      ]
    }
  }
  ```

### Example

```http
POST /api/admin/accounts HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{
  "fullName": "Lê Minh Quân",
  "email": "quan@gradstudio.test",
  "password": "password123",
  "role": "Superadmin"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "account": {
    "id": "usr_admin_02",
    "fullName": "Lê Minh Quân",
    "email": "quan@gradstudio.test",
    "role": "Admin",
    "active": true,
    "createdAt": "…"
  }
}
```

---

## `PATCH /api/admin/accounts/{accountId}/status`

Lock or unlock an `Admin` account (`active: false` prevents login via `POST /api/auth/login`). Editing profile details or deleting `Admin` accounts is not supported.

- **Allowed Roles:** `Superadmin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `accountId` | `string` | Yes | Valid `Admin` account ID, e.g. `usr_admin_02` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `active` | `boolean` | Yes | `true` to unlock, `false` to lock |

### Success Response (`200 OK`)

```json
{
  "account": {
    "id": "usr_admin_02",
    "fullName": "Lê Minh Quân",
    "email": "quan@gradstudio.test",
    "role": "Admin",
    "active": false,
    "updatedAt": "2026-10-18T05:20:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Non-boolean `active` field (`VALIDATION_ERROR`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Superadmin`.
- **`404 Not Found`** — Account `accountId` does not exist.

### Prerequisite — sign in as the newly created Admin before locking

The preceding create example makes quan@gradstudio.test/password123 (role overrides were ignored). Capture this actual JWT as `{{token:quan}}` before applying the status Example below.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "quan@gradstudio.test",
  "password": "password123"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "token": "…",
  "tokenType": "Bearer",
  "user": {
    "id": "usr_admin_02",
    "fullName": "Lê Minh Quân",
    "email": "quan@gradstudio.test",
    "role": "Admin",
    "homeRoute": "/studio"
  }
}
```

### Example

```http
PATCH /api/admin/accounts/usr_admin_02/status HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{
  "active": false
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "account": {
    "id": "usr_admin_02",
    "fullName": "Lê Minh Quân",
    "email": "quan@gradstudio.test",
    "role": "Admin",
    "active": false,
    "updatedAt": "…"
  }
}
```

---

### Example — locked Admin's previously issued JWT is refused

Manual check: retain the token from the preceding login before locking. The tool cannot capture that token or sign in again after locking. Run after the preceding status Example sets active false. This checks account state, not token-signature tampering.

```text
GET /api/auth/me HTTP/1.1
Authorization: Bearer {{token:quan}}

```

```text
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Account is missing or inactive.",
    "details": []
  }
}
```

---

## `GET /api/admin/settings`

Retrieve global studio operating settings: weekday (Mon–Fri) opening hours, weekend (Sat–Sun) opening hours, and `reminderHoursBefore`.

- **Allowed Roles:** `Superadmin`, `Admin`
- **Path Parameters:** None
- **Query Parameters:** None
- **Request Body:** None

### Success Response (`200 OK`)

```json
{
  "settings": {
    "weekdayHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "weekendHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "reminderHoursBefore": 24,
    "updatedAt": "2026-10-01T00:00:00Z"
  }
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is `Customer` or `Staff`.

### Example

```http
GET /api/admin/settings HTTP/1.1
Authorization: Bearer {{token:superadmin}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "settings": {
    "weekdayHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "weekendHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "reminderHoursBefore": 24,
    "updatedAt": "…"
  }
}
```

---

## `PUT /api/admin/settings`

Update global studio operating hours for weekdays (Mon–Fri) and weekends (Sat–Sun) and the email reminder lead time (`reminderHoursBefore`). Subsequent scheduling checks use the updated hours, including when rescheduling an existing booking. Confirmed reservations retain their times until rescheduled. Existing reminders retain their scheduled timestamps, while newly created or recalculated reminders use the updated lead time.

- **Allowed Roles:** `Superadmin`
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `weekdayHours` | `object` | Yes | `{ "openTime": "HH:mm", "closeTime": "HH:mm" }` with `openTime < closeTime` |
| `weekendHours` | `object` | Yes | `{ "openTime": "HH:mm", "closeTime": "HH:mm" }` with `openTime < closeTime` |
| `reminderHoursBefore` | `integer` | Yes | Integer between `1` and `168` (default `24`) |

### Success Response (`200 OK`)

```json
{
  "settings": {
    "weekdayHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "weekendHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "reminderHoursBefore": 24,
    "updatedAt": "2026-10-18T05:10:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Invalid time format, `openTime` not before `closeTime`, or `reminderHoursBefore` out of range:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid studio settings.",
      "details": [
        { "field": "reminderHoursBefore", "message": "reminderHoursBefore must be an integer between 1 and 168." }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Superadmin`.

### Example

```http
PUT /api/admin/settings HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{
  "weekdayHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "weekendHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "reminderHoursBefore": 24
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "settings": {
    "weekdayHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "weekendHours": {
      "openTime": "08:00",
      "closeTime": "20:00"
    },
    "reminderHoursBefore": 24,
    "updatedAt": "…"
  }
}
```

---

## Additional S4 refusal examples

The successful Superadmin requests above are the positive controls. Thảo remains logged in as Admin and cannot create Admins or change system settings. These refusals create no account and change no setting.

```http
POST /api/admin/accounts HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "fullName": "Other Admin",
  "email": "other@gradstudio.test",
  "password": "password123"
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "Only Superadmin can manage Admin accounts.",
    "details": []
  }
}
```

```http
PUT /api/admin/settings HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "weekdayHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "weekendHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "reminderHoursBefore": 48
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "Only Superadmin can change system settings.",
    "details": []
  }
}
```

---

## Changes

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- Contract-check review — Keep the locked-new-Admin JWT check as a manual request using the previously captured token; the tool cannot resolve token:quan from an earlier response.

- 2026-12-23 — Limit new Admin passwords to 72 UTF-8 bytes to reject inputs bcrypt would truncate. The minimum and login validation for existing accounts stay the same.

- 2026-12-12 — Resolve locked-account behavior: check current account active status on every protected request, even with a valid JWT, without a denylist. Add a self-contained login for the created Admin before locking and a 401 request after locking to prove the agreed behavior; settings behavior remains unchanged.

- 2026-12-11 — Add fresh-seed Superadmin/Thảo logins and account-create-before-lock prerequisites; remove the unsupported grading-exemption label for an indexed endpoint. Preserve settings/history rules, require hashed Admin passwords and ignored role escalation, and add Admin-role denial pairs for S4. Existing-token behavior after account lock remains explicitly undecided.

- 2026-11-30 — Clarify how updated studio settings affect subsequent schedule checks.
