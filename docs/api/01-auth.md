# 01 — Authentication & Session (`auth`)

Covers **G2**: login, logout, and role-based home route resolution for `Customer`, `Admin`, `Staff`, and `Superadmin`.

---

## Independent execution from a fresh seed

Run this file alone after `npm run seed` and server startup. Do not run another contract file first. Read README section 7 for fixture and placeholder conventions. The following login requests are part of this file; capture each actual signed JWT in its named placeholder. Response tokens shown in braces represent captured values, not literal tokens accepted by the server.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "linh@gradstudio.test",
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
    "id": "usr_linh",
    "fullName": "Nguyễn Thúy Linh",
    "email": "linh@gradstudio.test",
    "role": "Customer",
    "homeRoute": "/booking"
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


## `POST /api/auth/login`

Authenticate a user with email and password, returning a real signed Bearer JWT, user profile, and role-specific home route. Passwords are hashed with bcryptjs (or an approved documented option). Wrong password and unknown email receive the same 401 response. JWT signature, expiry (at most 24 real hours ahead) and an explicit algorithm allowlist are checked on every protected request. The role comes from the verified JWT, never a body field. `JWT_SECRET` is required at startup, without a fallback. APP_NOW never changes JWT issuance/expiry. Every protected request also loads the account identified by the verified JWT and requires it to exist and be active. A deleted/inactive account returns 401 UNAUTHORIZED; its JWT role does not bypass this check.

- **Allowed Roles:** Public (unauthenticated)
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `email` | `string` | Yes | Valid email format, max 120 characters, case-insensitive |
| `password` | `string` | Yes | Non-empty string, min 6 characters, max 72 characters |

### Success Response (`200 OK`)

```json
{
  "token": "{{token:linh}}",
  "tokenType": "Bearer",
  "user": {
    "id": "usr_linh",
    "fullName": "Nguyễn Thúy Linh",
    "email": "linh@gradstudio.test",
    "role": "Customer",
    "homeRoute": "/booking"
  }
}
```

Role-to-`homeRoute` mapping returned on login:
- `Customer` -> `"/booking"`
- `Admin` -> `"/studio"`
- `Staff` -> `"/staff"`
- `Superadmin` -> `"/admin"`

### Error Responses

- **`400 Bad Request`** — Missing or malformed fields:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid login payload.",
      "details": [
        { "field": "email", "message": "Email must be a valid email address." },
        { "field": "password", "message": "Password is required." }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Invalid credentials or inactive account:
  ```json
  {
    "error": {
      "code": "INVALID_CREDENTIALS",
      "message": "Email or password is incorrect.",
      "details": []
    }
  }
  ```

### Example

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "linh@gradstudio.test",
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
    "id": "usr_linh",
    "fullName": "Nguyễn Thúy Linh",
    "email": "linh@gradstudio.test",
    "role": "Customer",
    "homeRoute": "/booking"
  }
}
```

---

## `GET /api/auth/me`

Return the authenticated user's profile, role, and default home route.

- **Allowed Roles:** `Customer`, `Admin`, `Staff`, `Superadmin`
- **Path Parameters:** None
- **Query Parameters:** None
- **Request Body:** None

### Success Response (`200 OK`)

```json
{
  "user": {
    "id": "usr_thao",
    "fullName": "Thảo",
    "email": "thao@gradstudio.test",
    "role": "Admin",
    "homeRoute": "/studio"
  }
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token:
  ```json
  {
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Missing or invalid Bearer token.",
      "details": []
    }
  }
  ```

### Example

```http
GET /api/auth/me HTTP/1.1
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "user": {
    "id": "usr_thao",
    "fullName": "Thảo",
    "email": "thao@gradstudio.test",
    "role": "Admin",
    "homeRoute": "/studio"
  }
}
```

---

## `POST /api/auth/logout`

Sign out of the current client session. The client clears its stored token and profile, including when the API is temporarily unavailable. Protected endpoints require real JWT verification. A refused or expired session returns 401; the client clears stale auth and redirects to login with a visible message. **Team decision (2026-12-12):** logout clears the client token/profile; no JWT denylist or refresh-token endpoint is introduced. A copied JWT for an active account can still authenticate until real expiry or a JWT_SECRET change. Every protected request checks account existence and active status; locking an Admin immediately blocks even an otherwise valid unexpired JWT with 401. Unlocking restores eligibility if the JWT remains valid. The current localStorage storage choice and its XSS trade-off must be explained in BACKEND.md.

- **Allowed Roles:** `Customer`, `Admin`, `Staff`, `Superadmin`
- **Path Parameters:** None
- **Query Parameters:** None
- **Request Body:** None

### Success Response (`200 OK`)

```json
{
  "loggedOut": true,
  "redirectRoute": "/"
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token:
  ```json
  {
    "error": {
      "code": "UNAUTHORIZED",
      "message": "Missing or invalid Bearer token.",
      "details": []
    }
  }
  ```

### Example

```http
POST /api/auth/logout HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "loggedOut": true,
  "redirectRoute": "/"
}
```

---

## Additional PA#4 examples

The valid `/auth/me` example above is the positive control. Repeat the following request with a missing header, edited-payload JWT, expired JWT, wrong-secret JWT and `alg:none` JWT; all return the same 401 envelope. `{{invalidJwt}}` denotes each deliberately invalid value.

```http
GET /api/auth/me HTTP/1.1
Authorization: Bearer {{invalidJwt}}

```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "UNAUTHORIZED",
    "message": "Missing or invalid Bearer token.",
    "details": []
  }
}
```

The next two requests must return the same response.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "linh@gradstudio.test",
  "password": "incorrect123"
}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email or password is incorrect.",
    "details": []
  }
}
```

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "unknown@gradstudio.test",
  "password": "incorrect123"
}
```

```http
HTTP/1.1 401 Unauthorized
Content-Type: application/json

{
  "error": {
    "code": "INVALID_CREDENTIALS",
    "message": "Email or password is incorrect.",
    "details": []
  }
}
```

---

## Validation examples (PA#4)

Each invalid field has one details entry; parser failures also use the envelope.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": 42,
  "password": []
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid login payload.",
    "details": [
      {
        "field": "email",
        "message": "Email must be a valid email address."
      },
      {
        "field": "password",
        "message": "Password must be a string between 6 and 72 characters."
      }
    ]
  }
}
```

### Malformed JSON — deliberately invalid request body

The trailing comma below is intentional. It must return 400, never a parser stack trace or 500.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{"email":"linh@gradstudio.test",}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Malformed JSON body.",
    "details": [
      {
        "field": "body",
        "message": "Request body must be valid JSON."
      }
    ]
  }
}
```

## Active account denial schema (not an additional execution step in this file)

A valid JWT is necessary but insufficient. With the test account deactivated through the documented Superadmin status endpoint (see the independent setup in 09), the following request returns 401; the client clears stale auth and shows the login message. The same check applies to payment verification, private image bytes and all role-protected mutations.

```text
GET /api/auth/me HTTP/1.1
Authorization: Bearer {{inactiveAccountJwt}}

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

## Changes

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- 2026-12-12 — Resolve logout to client-token clearing without a JWT denylist and require a current active account on every protected request, including valid unexpired JWTs from locked accounts. Clarify real JWT time and add the inactive-account 401 schema; no auth endpoints or token-storage choice change.

- 2026-12-12 — Replace deterministic demo tokens with signed expiring JWT requirements and add positive/negative authentication, multi-field validation and malformed-JSON pairs; include fresh-seed Linh/Thảo logins. Clarify mandatory client logout/401 handling and leave server revocation open because PA#4 requires verified JWTs but does not select a revocation policy.
