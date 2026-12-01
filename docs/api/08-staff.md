# 08 — Staff Assignments, Task Status & Preview Uploads (`staff`)

Covers **G8**: staff viewing their assigned tasks (when, where, what to do), updating task progress, and uploading preview photos to a booking for customer selection.

## Staff Task Business Rules

- **Canonical Task Status Enum:** `"Chưa bắt đầu"`, `"Đang làm"`, `"Hoàn thành"`.
- **Task transitions:**
  - Staff can update only their own assigned tasks and may transition freely between any of the 3 states (including jumping directly from `"Chưa bắt đầu"` to `"Hoàn thành"` or reverting `"Hoàn thành"` back to `"Đang làm"` / `"Chưa bắt đầu"`), **except** when locked by the following rules (`409 Conflict`, `error.code: "TASK_LOCKED"`):
    1. **Lock 1 (`"Trang điểm"` & `"Chụp ảnh"`):** Hard-locked once the customer has completed the remaining 70% payment (`paymentSummary.remainingPaid === true`). *(Note: Before 70% payment is made, if `"Chụp ảnh"` is reverted away from `"Hoàn thành"`, the customer's 70% payment button re-locks).*
    2. **Lock 2 (`"Chỉnh ảnh"`):** Hard-locked once `Admin` has attached `finalFileUrl` (`PATCH /api/bookings/{bookingId}/final-delivery`).
    3. **Cancelled booking:** All of its tasks are locked.
    4. **Editing prerequisites:** `"Chỉnh ảnh"` cannot start or complete until the customer has a non-empty saved selection and has paid the remaining 70%. Before then, it stays `"Chưa bắt đầu"` and reports `isLocked: true` with a `lockReason`. The task unlocks when both prerequisites are satisfied.
- **Non-Propagation to Booking Status:** Updating a task's status never automatically transitions the parent booking's `status` (e.g., to `"Hoàn thành"`).
- **Cancelled Booking Tasks:** When `Admin` cancels a booking (`POST /api/bookings/{bookingId}/cancel`), its tasks carry `isBookingCancelled: true` and `statusNote: "Booking đã hủy"`.

---

## `GET /api/staff/tasks`

List all tasks assigned to the currently authenticated `Staff` user (e.g. `Mai` for `"Trang điểm"` `13:00–14:00`, `Tuấn` for `"Chụp ảnh"` `14:00–16:00` at `Phòng B` and `"Chỉnh ảnh"`).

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
      "id": "task_1024_shoot",
      "bookingId": "GS-1024",
      "bookingCode": "GS-1024",
      "customerName": "Nguyễn Thúy Linh",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "taskType": "photography",
      "taskTitle": "Chụp ảnh",
      "taskDescription": "Chụp ảnh tốt nghiệp cá nhân (2 giờ, chọn 30 ảnh chỉnh sửa)",
      "date": "2026-10-24",
      "startTime": "14:00",
      "endTime": "16:00",
      "location": "Phòng B",
      "status": "Chưa bắt đầu",
      "isLocked": false,
      "lockReason": null,
      "isBookingCancelled": false,
      "statusNote": null
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Malformed `date` or invalid `status`.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Staff`.

### Example

```http
GET /api/staff/tasks?date=2026-10-24 HTTP/1.1
Authorization: Bearer {{token:tuan}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "tasks": [
    {
      "id": "task_1024_shoot",
      "bookingId": "GS-1024",
      "bookingCode": "GS-1024",
      "customerName": "Nguyễn Thúy Linh",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "taskType": "photography",
      "taskTitle": "Chụp ảnh",
      "taskDescription": "Chụp ảnh tốt nghiệp cá nhân (2 giờ, chọn 30 ảnh chỉnh sửa)",
      "date": "2026-10-24",
      "startTime": "14:00",
      "endTime": "16:00",
      "location": "Phòng B",
      "status": "Chưa bắt đầu",
      "isLocked": false,
      "lockReason": null,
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
| `taskId` | `string` | Yes | Valid task ID, e.g. `task_1024_shoot` |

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
    "id": "task_1024_shoot",
    "bookingId": "GS-1024",
    "taskTitle": "Chụp ảnh",
    "status": "Hoàn thành",
    "isLocked": false,
    "updatedAt": "2026-10-24T09:05:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Invalid `status` value (`VALIDATION_ERROR`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not assigned to `taskId` or role is not `Staff`.
- **`404 Not Found`** — Task `taskId` does not exist.
- **`409 Conflict`** — Task is locked (`TASK_LOCKED`) after final payment for make-up or photography, after the final file link is attached for editing, when the parent booking is cancelled, or when editing prerequisites are unmet:
  ```json
  {
    "error": {
      "code": "TASK_LOCKED",
      "message": "Công việc Chụp ảnh đã bị khóa sau khi khách thanh toán đủ 70%.",
      "details": [
        {
          "field": "status",
          "message": "Không thể thay đổi trạng thái công việc Trang điểm hoặc Chụp ảnh sau khi booking GS-1024 đã hoàn tất thanh toán 70%."
        }
      ]
    }
  }
  ```

### Example 1 (Staff Completes Photography Task)

```http
PATCH /api/staff/tasks/task_1024_shoot HTTP/1.1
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
    "id": "task_1024_shoot",
    "bookingId": "GS-1024",
    "taskTitle": "Chụp ảnh",
    "status": "Hoàn thành",
    "isLocked": false,
    "updatedAt": "2026-10-24T09:05:00Z"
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
        "message": "Không thể thay đổi trạng thái công việc Trang điểm hoặc Chụp ảnh sau khi booking GS-1025 đã hoàn tất thanh toán 70%."
      }
    ]
  }
}
```

---

### Example 3 (Editing Blocked Before Photo Selection and Final Payment)

```http
PATCH /api/staff/tasks/task_1024_edit HTTP/1.1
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
    "message": "Khách chưa chọn ảnh và thanh toán 70% còn lại.",
    "details": [
      { "field": "status", "message": "Chỉ bắt đầu chỉnh ảnh sau khi khách lưu ảnh đã chọn và thanh toán 70% còn lại." }
    ]
  }
}
```

---

## `POST /api/bookings/{bookingId}/previews`

Upload preview images to a confirmed booking. The API returns generated IDs and same-origin preview URLs that resolve offline in the mock. The mock may substitute a local illustration for the uploaded bytes. `previewPhotos` in this response contains only the added items. A subsequent booking GET returns the entire gallery.

- **Allowed Roles:** `Staff` (assigned to `bookingId` only)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Valid booking code, e.g. `GS-1024` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `photos` | `file[]` | Yes | Repeated parts in `multipart/form-data`. Send 1–10 files per request. Each file must be JPEG, PNG or WebP (`image/jpeg`, `image/png`, `image/webp`), 1 byte to 5 MiB (5,242,880 bytes), with a filename of 1–120 characters. |

### Success Response (`201 Created`)

```json
{
  "bookingId": "GS-1024",
  "addedCount": 1,
  "totalPreviewCount": 1,
  "previewPhotos": [
    {
      "id": "prv_1024_01",
      "filename": "preview-sample.png",
      "url": "/assets/previews/gs-1024/01.png",
      "uploadedBy": "Tuấn",
      "uploadedAt": "2026-10-24T10:00:00Z"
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
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not assigned to `bookingId` or role is not `Staff`.
- **`404 Not Found`** — Booking `bookingId` does not exist.
- **`409 Conflict`** — Booking is `"Chờ cọc 30%"`, `"Đã hủy"`, or `"Hoàn thành"` (`INVALID_STATE_TRANSITION`).

### Example

Run from the repository root, using the token returned by signing in as Tuấn. The mock fixture is a small PNG illustration at `mock/data/preview-sample.png`.

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1024/previews' \
  -H 'Authorization: Bearer {{token:tuan}}' \
  -F 'photos=@mock/data/preview-sample.png;type=image/png'
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "addedCount": 1,
  "totalPreviewCount": 1,
  "previewPhotos": [
    {
      "id": "prv_1024_01",
      "filename": "preview-sample.png",
      "url": "/assets/previews/gs-1024/01.png",
      "uploadedBy": "Tuấn",
      "uploadedAt": "2026-10-24T10:00:00Z"
    }
  ]
}
```

---

## Changes

- 2026-11-30 — Define multipart preview upload and isolate the locked-task example.
- 2026-11-30 — Gate photo editing on a saved selection and final payment.
