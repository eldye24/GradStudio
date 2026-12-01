# 01 — Authentication & Session (`auth`)

Covers **G2**: login, logout, and role-based home route resolution for `Customer`, `Admin`, `Staff`, and `Superadmin`.

---

## `POST /api/auth/login`

Authenticate a user with email and password, returning a Bearer token, user profile, and role-specific home route.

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
  "token": "tok_linh_demo_2026",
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
  "token": "tok_linh_demo_2026",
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

Sign out of the current client session. The client clears its stored token and profile on sign-out, including when the mock is temporarily unavailable. PA#3 demo tokens are deterministic per active account, are not revoked by logout, and remain valid across mock restarts. Server-side session revocation is outside the PA#3 mock.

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

## Changes
