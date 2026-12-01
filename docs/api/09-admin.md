# 09 — Superadmin Account Management & System Settings (`admin`)

Covers **G11**: `Superadmin` managing `Admin` accounts and configuring studio-wide settings (separate weekday Mon–Fri and weekend Sat–Sun opening hours, plus `reminderHoursBefore`).

## Scope & Non-Retroactive Rules

- **Admin Account Management Scope:**
  - **Mandatory:** Listing (`GET /api/admin/accounts`) and creating (`POST /api/admin/accounts`) `Admin` accounts.
  - **Not Supported:** Editing `Admin` profile fields or deleting `Admin` accounts is disallowed (no edit/delete endpoints exist).
  - **Optional (Not Graded as Mandatory):** Locking/unlocking an `Admin` account (`PATCH /api/admin/accounts/{accountId}/status`). A locked `Admin` (`active: false`) cannot log in (`401 INVALID_CREDENTIALS`).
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
      "createdAt": "2026-09-01T00:00:00Z"
    }
  ]
}
```

---

## `POST /api/admin/accounts`

Create a new `Admin` account. *(Mandatory)*

- **Allowed Roles:** `Superadmin`
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `fullName` | `string` | Yes | Non-empty display name, min 2 characters, max 80 characters |
| `email` | `string` | Yes | Valid unique email address, max 120 characters |
| `password` | `string` | Yes | Min 6 characters, max 72 characters |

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

- **`400 Bad Request`** — Missing fields, invalid email format, or short password:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid Admin account payload.",
      "details": [
        { "field": "password", "message": "Password must be at least 6 characters." }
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
  "password": "password123"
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
    "createdAt": "2026-10-18T05:00:00Z"
  }
}
```

---

## `PATCH /api/admin/accounts/{accountId}/status` *(Optional — Not Graded as Mandatory)*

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
    "updatedAt": "2026-10-18T05:20:00Z"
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
    "updatedAt": "2026-10-01T00:00:00Z"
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
    "updatedAt": "2026-10-18T05:10:00Z"
  }
}
```

---

## Changes

- 2026-11-30 — Clarify how updated studio settings affect subsequent schedule checks.
