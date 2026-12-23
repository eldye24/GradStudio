# 08 — Staff Assignments, Task Status & Preview Uploads (`staff`)

Covers **G8**: staff viewing their assigned tasks (when, where, what to do), updating task progress, and uploading preview photos to a booking for customer selection.

## Independent execution from a fresh seed

Run this file alone after `npm run seed` and server startup. Do not run another contract file first. README section 7 defines the starting fixtures and dynamic values. Run these login requests and capture the actual JWTs in their named placeholders; braces are not literal accepted tokens.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "tuan@gradstudio.test",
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
    "id": "usr_tuan",
    "fullName": "Tuấn",
    "email": "tuan@gradstudio.test",
    "role": "Staff",
    "homeRoute": "/staff"
  }
}
```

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
  "email": "customer2@gradstudio.test",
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
    "id": "usr_customer2",
    "fullName": "Customer 2",
    "email": "customer2@gradstudio.test",
    "role": "Customer",
    "homeRoute": "/booking"
  }
}
```

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{
  "email": "staff3@gradstudio.test",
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
    "id": "usr_staff3",
    "fullName": "Staff 3",
    "email": "staff3@gradstudio.test",
    "role": "Staff",
    "homeRoute": "/staff"
  }
}
```

Use the independently seeded GS-1027/tasks (25/10, make-up 09:00–10:00, shoot 10:00–12:00, no previews; editing task date 2026-10-25, null start/end/location) for this file. Execute its examples in order: list, complete photography, verify locks, upload, then read that uploaded image. No successful payment from file 06 is required. GS-1025 provides the separate already-paid locked task. GS-1024 retains its original 24/10 story and is not seeded as confirmed to make these examples pass.


## Staff Task Business Rules

- **Canonical Task Status Enum:** `"Chưa bắt đầu"`, `"Đang làm"`, `"Hoàn thành"`.
- **Task transitions:**
  - Staff can update only their own assigned tasks and may transition freely between any of the 3 states (including jumping directly from `"Chưa bắt đầu"` to `"Hoàn thành"` or reverting `"Hoàn thành"` back to `"Đang làm"` / `"Chưa bắt đầu"`), **except** when locked by the following rules (`409 Conflict`, `error.code: "TASK_LOCKED"`):
    1. **Lock 1 (`"Trang điểm"` & `"Chụp ảnh"`):** Hard-locked once the customer has completed the remaining 70% payment (`paymentSummary.remainingPaid === true`). *(Note: Before 70% payment is made, if `"Chụp ảnh"` is reverted away from `"Hoàn thành"`, the customer's 70% payment button re-locks).*
    2. **Lock 2 (`"Chỉnh ảnh"`):** Hard-locked once `Admin` has attached `finalFileUrl` (`PATCH /api/bookings/{bookingId}/final-delivery`).
    3. **Cancelled booking:** All of its tasks are locked.
    4. **Editing prerequisites:** `"Chỉnh ảnh"` cannot start or complete until the customer has a non-empty saved selection and has paid the remaining 70%. Before then, it stays `"Chưa bắt đầu"` and reports `isLocked: true` with a `lockReason`. The task unlocks when both prerequisites are satisfied.
  - **Pending final payment (user clarification, 2026-12-16; no public citation supplied):** While a final session has status `"Chờ thanh toán"` and its `expiresAt` is still in the future by real time, neither `"Trang điểm"` nor `"Chụp ảnh"` may move away from `"Hoàn thành"`. Return `409 PENDING_PAYMENT_BLOCK` with the UTC expiry timestamp in `error.message`. Repeating `"Hoàn thành"` remains allowed unless permanently locked. Expired/failed sessions release this temporary guard; APP_NOW does not control payment expiry.
- **Editing task date (team decision 2026-12-12):** `task_1027_edit.date` is `2026-10-25`, the same as the shoot; startTime/endTime/location are null. A date-filtered list includes this task even while locked. Rescheduling moves its date with the shoot, without inventing a retouching resource time interval.
- **Non-Propagation to Booking Status:** Updating a task's status never automatically transitions the parent booking's `status` (e.g., to `"Hoàn thành"`).
- **Cancelled Booking Tasks:** When `Admin` cancels a booking (`POST /api/bookings/{bookingId}/cancel`), its tasks carry `isBookingCancelled: true` and `statusNote: "Booking đã hủy"`.

---

## `GET /api/staff/tasks`

List all tasks assigned to the currently authenticated `Staff` user (e.g. `Mai` for `"Trang điểm"` `09:00–10:00`, `Tuấn` for `"Chụp ảnh"` `10:00–12:00` at `Phòng B` and `"Chỉnh ảnh"`).

- **Allowed Roles:** `Staff`
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `date` | `string` | No | Optional date filter in `YYYY-MM-DD` format |
| `status` | `string` | No | Optional task status in `["Chưa bắt đầu", "Đang làm", "Hoàn thành"]` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "tasks": [
    {
      "id": "task_1027_shoot",
      "bookingId": "GS-1027",
      "bookingCode": "GS-1027",
      "customerName": "Nguyễn Thúy Linh",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "taskType": "photography",
      "taskTitle": "Chụp ảnh",
      "taskDescription": "Chụp ảnh tốt nghiệp cá nhân (2 giờ, chọn 30 ảnh chỉnh sửa)",
      "date": "2026-10-25",
      "startTime": "10:00",
      "endTime": "12:00",
      "location": "Phòng B",
      "status": "Chưa bắt đầu",
      "isLocked": false,
      "lockReason": null,
      "isBookingCancelled": false,
      "statusNote": null
    },
    {
      "id": "task_1027_edit",
      "bookingId": "GS-1027",
      "bookingCode": "GS-1027",
      "customerName": "Nguyễn Thúy Linh",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "taskTitle": "Chỉnh ảnh",
      "taskDescription": "Chỉnh sửa ảnh khách đã chọn.",
      "date": "2026-10-25",
      "startTime": null,
      "endTime": null,
      "location": null,
      "status": "Chưa bắt đầu",
      "isLocked": true,
      "lockReason": "Khách cần lưu ảnh đã chọn và thanh toán 70% còn lại.",
      "isBookingCancelled": false,
      "statusNote": null
    }
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Malformed `date` or invalid `status`.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Staff`.

### Example

```http
GET /api/staff/tasks?date=2026-10-25 HTTP/1.1
Authorization: Bearer {{token:tuan}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "tasks": [
    {
      "id": "task_1027_shoot",
      "bookingId": "GS-1027",
      "bookingCode": "GS-1027",
      "customerName": "Nguyễn Thúy Linh",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "taskType": "photography",
      "taskTitle": "Chụp ảnh",
      "taskDescription": "Chụp ảnh tốt nghiệp cá nhân (2 giờ, chọn 30 ảnh chỉnh sửa)",
      "date": "2026-10-25",
      "startTime": "10:00",
      "endTime": "12:00",
      "location": "Phòng B",
      "status": "Chưa bắt đầu",
      "isLocked": false,
      "lockReason": null,
      "isBookingCancelled": false,
      "statusNote": null
    },
    {
      "id": "task_1027_edit",
      "bookingId": "GS-1027",
      "bookingCode": "GS-1027",
      "customerName": "Nguyễn Thúy Linh",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "taskType": "editing",
      "taskTitle": "Chỉnh ảnh",
      "taskDescription": "Chỉnh sửa ảnh khách đã chọn.",
      "date": "2026-10-25",
      "startTime": null,
      "endTime": null,
      "location": null,
      "status": "Chưa bắt đầu",
      "isLocked": true,
      "lockReason": "Khách cần lưu ảnh đã chọn và thanh toán 70% còn lại.",
      "isBookingCancelled": false,
      "statusNote": null
    }
  ]
}
```

---

## `PATCH /api/staff/tasks/{taskId}`

Update the execution status of an assigned staff task (`"Chưa bắt đầu"`, `"Đang làm"`, or `"Hoàn thành"`).

- **Allowed Roles:** `Staff` (task assignee only)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `taskId` | `string` | Yes | Valid task ID, e.g. `task_1027_shoot` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `status` | `string` | Yes | Must be one of `["Chưa bắt đầu", "Đang làm", "Hoàn thành"]` |

### Success Response (`200 OK`)

```json
{
  "task": {
    "id": "task_1027_shoot",
    "bookingId": "GS-1027",
    "taskTitle": "Chụp ảnh",
    "status": "Hoàn thành",
    "isLocked": false,
    "updatedAt": "2026-10-25T09:05:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Invalid `status` value (`VALIDATION_ERROR`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not assigned to `taskId` or role is not `Staff`.
- **`404 Not Found`** — Task `taskId` does not exist.
- **`409 Conflict` (`PENDING_PAYMENT_BLOCK`)** — A completed make-up or photography task cannot regress while a final payment session is pending and unexpired. `error.message` includes `expiresAt`; `details` is `[]`, consistent with payment checkout in 06.
- **`409 Conflict`** — Task is locked (`TASK_LOCKED`) after final payment for make-up or photography, after the final file link is attached for editing, when the parent booking is cancelled, or when editing prerequisites are unmet:
  ```json
  {
    "error": {
      "code": "TASK_LOCKED",
      "message": "Công việc Chụp ảnh đã bị khóa sau khi khách thanh toán đủ 70%.",
      "details": [
        {
          "field": "status",
          "message": "Không thể thay đổi trạng thái công việc Trang điểm hoặc Chụp ảnh sau khi booking GS-1027 đã hoàn tất thanh toán 70%."
        }
      ]
    }
  }
  ```

### Example 1 (Staff Completes Photography Task)

```http
PATCH /api/staff/tasks/task_1027_shoot HTTP/1.1
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{
  "status": "Hoàn thành"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "task": {
    "id": "task_1027_shoot",
    "bookingId": "GS-1027",
    "taskTitle": "Chụp ảnh",
    "status": "Hoàn thành",
    "isLocked": false,
    "updatedAt": "…"
  }
}
```

### Example 2 (Locked Task Rejected — `409 TASK_LOCKED`)

```http
PATCH /api/staff/tasks/task_1025_shoot HTTP/1.1
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{
  "status": "Đang làm"
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "TASK_LOCKED",
    "message": "Công việc Chụp ảnh đã bị khóa sau khi khách thanh toán đủ 70%.",
    "details": [
      {
        "field": "status",
        "message": "Công việc Chụp ảnh đã bị khóa sau khi khách thanh toán đủ 70%."
      }
    ]
  }
}
```

---

### Example 3 (Editing Blocked Before Photo Selection and Final Payment)

```http
PATCH /api/staff/tasks/task_1027_edit HTTP/1.1
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{
  "status": "Đang làm"
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "TASK_LOCKED",
    "message": "Khách cần lưu ảnh đã chọn và thanh toán 70% còn lại.",
    "details": [
      {
        "field": "status",
        "message": "Khách cần lưu ảnh đã chọn và thanh toán 70% còn lại."
      }
    ]
  }
}
```

---

## `POST /api/bookings/{bookingId}/previews`

Upload preview images to a confirmed booking. The API returns generated IDs and protected same-origin /api preview URLs. Accepted uploaded bytes are actually stored; substituting an illustration for the submitted file is not PA#4 upload evidence. Use Multer, check image signatures rather than trusting extension or client MIME, generate safe server filenames under UPLOAD_DIR outside server/src, and clean temporary/rejected files. A rejected batch stores no photos or gallery metadata. A real JPEG named ../../index.js is stored inside UPLOAD_DIR under a generated name, never at a client-derived path. `previewPhotos` in this response contains only the added items. A subsequent booking GET returns the entire gallery.

- **Allowed Roles:** `Staff` (assigned to `bookingId` only)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Valid booking code, e.g. `GS-1027` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `photos` | `file[]` | Yes | Repeated parts in `multipart/form-data`. Send 1–10 files per request. Each file must be JPEG, PNG or WebP (`image/jpeg`, `image/png`, `image/webp`), 1 byte to 5 MiB (5,242,880 bytes), with a filename of 1–120 characters. |

### Success Response (`201 Created`)

```json
{
  "bookingId": "GS-1027",
  "addedCount": 1,
  "totalPreviewCount": 1,
  "previewPhotos": [
    {
      "id": "{{photo:uploaded}}",
      "filename": "preview-sample.png",
      "url": "/api/bookings/GS-1027/previews/{{photo:uploaded}}",
      "uploadedBy": "Tuấn",
      "uploadedAt": "2026-10-25T10:00:00Z"
    }
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Missing, too many or invalid multipart files. Return `VALIDATION_ERROR` with `photos` for batch errors and `photos[0]`, etc. for file errors:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid preview upload payload.",
      "details": [
        { "field": "photos[0]", "message": "Chọn ảnh JPEG, PNG hoặc WebP tối đa 5 MiB." }
      ]
    }
  }
  ```
- **`413 Payload Too Large`** — Oversized upload may alternatively be rejected as 400; use the same `VALIDATION_ERROR` envelope. If parsing stops at the limit, `details` may name only `photos`.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not assigned to `bookingId` or role is not `Staff`.
- **`404 Not Found`** — Booking `bookingId` does not exist.
- **`409 Conflict`** — Booking is `"Chờ cọc 30%"`, `"Đã hủy"`, or `"Hoàn thành"` (`INVALID_STATE_TRANSITION`).

### Example

Run from the repository root, using the token returned by signing in as Tuấn. The input fixture is a small PNG illustration at `mock/data/preview-sample.png`.

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' \
  -H 'Authorization: Bearer {{token:tuan}}' \
  -F 'photos=@mock/data/preview-sample.png;type=image/png'
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "bookingId": "GS-1027",
  "addedCount": 1,
  "totalPreviewCount": 1,
  "previewPhotos": [
    {
      "id": "…",
      "filename": "preview-sample.png",
      "url": "…",
      "uploadedBy": "Tuấn",
      "uploadedAt": "…"
    }
  ]
}
```

---

## `GET /api/bookings/{bookingId}/previews/{photoId}`

Open private image bytes, including on direct requests/reloads. This endpoint is indexed in README. Allowed roles: Customer owning the booking, Admin, or Staff assigned to that booking. Superadmin has no individual-booking access. Both path values are required non-empty strings; photoId must identify a stored preview belonging to bookingId. There is no query or body. Invalid path values return 400; unknown booking/photo or a photo outside the path booking returns 404 after caller authorization for the existing booking. Missing/invalid/expired JWT returns 401. An existing booking belonging to another customer or without the Staff assignment returns 403. All errors use the shared JSON envelope.

Successful response: 200 with the actual stored bytes and the detected `image/jpeg`, `image/png` or `image/webp` Content-Type, never HTML. Use `Cache-Control: private, no-store` to prevent shared/cached private image exposure. Do not expose UPLOAD_DIR or the old `/assets/previews/` path through unauthenticated static middleware. Preview URLs contain identifiers, never Bearer tokens. A client loading an image must make an authenticated request (for example fetch with Bearer then a blob URL); a plain img pointing at this route does not automatically send the stored Bearer token. This specifies required API access without changing frontend code in this task.

### Example — Owner opens uploaded PNG

Manual binary check: capture `{{photo:uploaded}}` and its URL from the upload in this file. The response body below denotes binary bytes, not a JSON string.

```text
GET /api/bookings/GS-1027/previews/{{photo:uploaded}} HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```text
HTTP/1.1 200 OK
Content-Type: image/png
Cache-Control: private, no-store

<stored PNG bytes from preview-sample.png>
```

### Manual binary read from the seed

This positive control uses the existing GS-1023 preview, so no generated ID needs substitution. The manual uploaded-image check above still compares the newly uploaded bytes.

```text
GET /api/bookings/GS-1023/previews/prv_01 HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```text
HTTP/1.1 200 OK
Content-Type: image/png
Cache-Control: private, no-store
```

The checker treats a non-empty binary body as a value difference in strict mode even when the response example omits its body. Run this binary success check manually; it remains required alongside upload success and ownership refusals.

### Example — Missing token and other customer cannot open the same image

```http
GET /api/bookings/GS-1027/previews/{{photo:uploaded}} HTTP/1.1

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

```http
GET /api/bookings/GS-1027/previews/{{photo:uploaded}} HTTP/1.1
Authorization: Bearer {{token:customer2}}

```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this booking.",
    "details": []
  }
}
```

```http
PATCH /api/staff/tasks/task_1027_shoot HTTP/1.1
Authorization: Bearer {{token:staff3}}
Content-Type: application/json

{
  "status": "Đang làm"
}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not assigned to this task.",
    "details": []
  }
}
```

### S5 rejection cases (same fresh-seed file, after the successful upload)

Run from the repository root. Reuse the same request with (1) a file of 5,242,881 bytes and (2) HTML bytes named photo.jpg declared image/jpeg. The preparation commands below make this file independent of unprovided negative-input fixtures. The third case, a genuine JPEG with filename ../../index.js, must succeed under a generated safe storage name, with an image Content-Type when read through the protected route. The limits and real-file-signature check apply to every file in a batch; rejection adds no files/metadata and leaves the previous valid upload intact.

The tool generates the oversized file from `{{file:gradstudio-oversize.png:5242881B}}`. For manual curl, replace that placeholder with a local 5,242,881-byte file. The disguised-image request uses repository Markdown bytes named photo.jpg with MIME image/jpeg. It must be refused just like disguised HTML. No shell preparation is needed for the tool.

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews'   -H 'Authorization: Bearer {{token:tuan}}'   -F 'photos=@{{file:gradstudio-oversize.png:5242881B}};type=image/png'
```

```http
HTTP/1.1 413 Payload Too Large
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid preview upload payload.",
    "details": [
      {
        "field": "photos",
        "message": "Each preview must be at most 5,242,880 bytes."
      }
    ]
  }
}
```

A 400 with the same envelope is also permitted for this size refusal. For disguised HTML:

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews'   -H 'Authorization: Bearer {{token:tuan}}'   -F 'photos=@client/README.md;filename=photo.jpg;type=image/jpeg'
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid preview upload payload.",
    "details": [
      {
        "field": "photos[0]",
        "message": "File bytes must be JPEG, PNG or WebP."
      }
    ]
  }
}
```

As staff3, the same valid PNG upload request returns 403 before storing anything. Both the successful upload/read and the refusals are required evidence (S4/S5); a 404 from a nonexistent endpoint is insufficient.

---

### Example — Genuine JPEG with a traversal filename is safely stored (S5)

Run after the rejection cases. This repository's local portfolio input is a JPEG; its supplied filename is not a storage path. Capture the new generated photo ID separately from the earlier PNG.

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' \
  -H 'Authorization: Bearer {{token:tuan}}' \
  -F 'photos=@client/public/assets/gallery/grad-solo-01.jpg;filename=../../index.js;type=image/jpeg'
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "bookingId": "GS-1027",
  "addedCount": 1,
  "totalPreviewCount": 2,
  "previewPhotos": [
    {
      "id": "…",
      "filename": "index.js",
      "url": "…",
      "uploadedBy": "Tuấn",
      "uploadedAt": "…"
    }
  ]
}
```

The filename field is display metadata (some multipart parsers strip path components; `index.js` is also allowed as display metadata). It is never a disk path. The response uses the generated ID/URL regardless of metadata normalization. Opening this URL as Linh returns 200 with `Content-Type: image/jpeg`, the stored JPEG bytes and `Cache-Control: private, no-store`; unassigned staff3 is refused:

```http
GET /api/bookings/GS-1027/previews/{{photo:jpeg}} HTTP/1.1
Authorization: Bearer {{token:staff3}}

```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not assigned to this booking.",
    "details": []
  }
}
```

### Example — Unassigned staff cannot upload to the existing booking (S4)

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' \
  -H 'Authorization: Bearer {{token:staff3}}' \
  -F 'photos=@mock/data/preview-sample.png;type=image/png'
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You are not assigned to this booking.",
    "details": []
  }
}
```

The two earlier accepted previews remain; the refused upload adds nothing.

## Changes

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- Contract-check review — Include editing taskType. Mark the generated-ID binary read as manual. Use generated oversized bytes and repository non-image bytes instead of unexecuted /tmp setup.

- 2026-12-16 — User-provided clarification (no public citation supplied): while a final (70%) session is pending and unexpired by real time, neither completed make-up nor completed photography may move away from Hoàn thành. Return 409 PENDING_PAYMENT_BLOCK with expiresAt in the message. Expired/failed sessions no longer impose this temporary guard; permanent TASK_LOCKED rules still apply.

- 2026-12-12 — Fix GS-1027 retouching to the shoot date 2026-10-25 with null time/location, and include the locked editing task alongside photography in both date-filtered list responses. Specify that rescheduling moves the editing date with the shoot, preserving existing payment/selection locks.

- 2026-12-12 — Use independently seeded GS-1027/tasks for executable staff/upload examples and GS-1025 for the paid lock, with all login prerequisites. Add authenticated preview-byte GET with owner/Admin/assignment checks, protected URLs and no public static previews. Require real Multer storage, signature checks, safe filenames and cleanup; add read/ownership/task/size/disguised-image examples for S4/S5 without changing the existing upload bounds or task locks.

- 2026-11-30 — Define multipart preview upload and isolate the locked-task example.
- 2026-11-30 — Gate photo editing on a saved selection and final payment.
