# 05 — Bookings Lifecycle, Photo Selection & Delivery (`bookings`)

Covers **G6** (Admin creates a booking linked to an accepted chat proposal with status `"Chờ cọc 30%"`), **G7** (Customer views "Lịch chụp của tôi"), **G9** (Customer selects `1` to `editedPhotoLimit` photos for retouching, pays the remaining 70%, and clicks "Nhận ảnh" to complete), and **G10** (Admin views booking payment statuses, reschedules with conflict re-check, cancels, and attaches the final edited photo delivery link).

## Booking Business Rules

- **Canonical Booking Statuses:** `"Chờ cọc 30%"`, `"Đã đặt lịch"`, `"Hoàn thành"`, `"Đã hủy"`.
- **Server-Calculated Pricing & Package Lock:**
  - `totalAmount`, `depositAmount` (30%), and `remainingAmount` (70%) are **always computed by the server**. Admin cannot pass custom prices or discounts.
  - Package (`packageId`) is locked upon booking creation (changing packages requires cancelling and creating a new booking).
  - **Class Yearbook (`"Kỷ yếu lớp"`):** Requires integer field `soLuongNguoi` (`1–1000`). Total price equals the package's per-person `price` times `soLuongNguoi`. Admin may update the count via `PATCH /api/bookings/{bookingId}` while waiting for an unpaid deposit. The server recalculates the total, deposit and balance. Round the deposit to the nearest VND and compute the balance by subtracting the deposit from the total.
  - **Extras (`makeup`, `costume`):** Extras add `0 VND` to the total. `booking.extras.makeup` reports whether make-up is scheduled, whether included in the package or requested as an extra. `booking.extras.costume` records the preparation note.
- **Original request:** Create/detail include `originalRequest` (object with `date`, `startTime`, and nullable `changeReason`, or null for text-only consultations). Copy the active accepted proposal's nullable `changeReason`. Keep the original request unchanged when rescheduling.
- **Slot and task lifecycle:** Creating a booking records plans without reserving resources or creating staff tasks. A successful deposit rechecks availability before claiming the slot, creating assignments and milestones, and scheduling reminders. A later reschedule of a confirmed booking updates the resource reservation, tasks and reminders together. Rescheduling a held deposit into a free slot confirms the booking and creates those records.
- **Reschedule & Cancel Guards (`PATCH /api/bookings/{bookingId}` & `POST /api/bookings/{bookingId}/cancel`):**
  - Allowed only when `status` is `"Chờ cọc 30%"` or `"Đã đặt lịch"` (for reschedule, the `"Chụp ảnh"` task must also **not** be `"Đang làm"` or `"Hoàn thành"`). Violation returns `409 Conflict` (`INVALID_STATE_TRANSITION`).
  - Blocked with `409 Conflict` (`PENDING_PAYMENT_BLOCK`) if an active unexpired payment session (`status === "Chờ thanh toán"`) exists on the booking; `error.message` includes the session's `expiresAt` timestamp.
  - **No In-App Refunds on Cancel:** Cancelling a booking does not manage refunds or refund statuses; existing payment records are preserved for offline reconciliation. Cancelling sets `status: "Đã hủy"`, releases reserved staff and room slots, cancels unsent reminders, flags staff tasks as `"Booking đã hủy"`, and leaves the linked conversation at `"Đã chốt lịch"`.
- **70% Payment Gate & Delivery Lock:**
  - `GET /api/bookings/{bookingId}` exposes `paymentSummary.remainingPaymentLocked` (`boolean`) and `paymentSummary.remainingPaymentLockReason` (`string | null`). Remaining 70% payment is unlocked (`false`) **only** when `"Chụp ảnh"` task is `"Hoàn thành"` **AND** `selectedPhotoIds.length >= 1`.
  - Attaching `finalFileUrl` (`PATCH /api/bookings/{bookingId}/final-delivery`) requires `remainingPaid === true` **AND** `"Chỉnh ảnh"` task `"Hoàn thành"`, else `409 Conflict` (`DELIVERY_LOCKED`).
  - Clicking "Nhận ảnh" (`POST /api/bookings/{bookingId}/confirm-delivery`) requires `remainingPaid === true` **AND** non-null `finalFileUrl`; transitions booking to `"Hoàn thành"` and automatically transitions the linked conversation (`03-chat.md`) to `"Hoàn thành"`.

---

## `POST /api/bookings`

Create a booking linked to a conversation after the customer has accepted a schedule proposal (`status: "accepted"`). Computes server-side pricing, records planned assignments (`makeupStaffId`, `photographerStaffId`, `retoucherStaffId`), and sets initial status to `"Chờ cọc 30%"`.

- **Allowed Roles:** `Admin`
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `conversationId` | `string` | Yes | Valid conversation ID in `"Đã chốt lịch"` status |
| `proposalId` | `string` | Yes | Active accepted proposal belonging to the supplied conversation. Its schedule is the booking schedule. |
| `packageId` | `string` | Yes | Valid package ID, e.g. `"pkg_grad_premium"` |
| `soLuongNguoi` | `integer` | Conditional | Required integer `1–1000` when package `serviceType === "Kỷ yếu lớp"`; omitted/null otherwise |
| `extras` | `object` | No | `{ "makeup": boolean, "costume": boolean }`, defaults to inquiry extras. For a conversation without an inquiry, defaults to the proposal's make-up selection and no costume. A make-up slot is required if the package includes make-up or make-up was requested. Otherwise omit the slot. Costume is a preparation flag only. |
| `staffAssignments` | `object` | Yes | `{ "makeupStaffId": string \| null, "photographerStaffId": string, "retoucherStaffId": string }` (shoot and make-up IDs must match the proposal, with null for no make-up. Retoucher may be the photographer) |
| `notes` | `string` | No | Optional internal booking note, max 500 characters |

### Success Response (`201 Created`)

```json
{
  "booking": {
    "id": "GS-1024",
    "bookingCode": "GS-1024",
    "conversationId": "conv_1024",
    "proposalId": "prop_1024_1",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "packageId": "pkg_grad_premium",
    "packageName": "Gói Tốt nghiệp Premium",
    "serviceType": "Tốt nghiệp cá nhân",
    "durationMinutes": 120,
    "editedPhotoLimit": 30,
    "soLuongNguoi": null,
    "extras": {
      "makeup": true,
      "costume": false
    },
    "status": "Chờ cọc 30%",
    "paymentSummary": {
      "totalAmount": 1800000,
      "depositPercent": 30,
      "depositAmount": 540000,
      "depositPaid": false,
      "remainingAmount": 1260000,
      "remainingPaid": false,
      "remainingPaymentLocked": true,
      "remainingPaymentLockReason": "Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.",
      "depositHeldReason": null,
      "lastPaymentError": null
    },
    "schedule": {
      "shootDate": "2026-10-24",
      "makeupSlot": {
        "startTime": "13:00",
        "endTime": "14:00",
        "staffId": "usr_mai",
        "staffName": "Mai"
      },
      "shootSlot": {
        "startTime": "14:00",
        "endTime": "16:00",
        "staffId": "usr_tuan",
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      },
      "retoucherStaffId": "usr_tuan",
      "retoucherStaffName": "Tuấn"
    },
    "originalRequest": { "date": "2026-10-24", "startTime": "09:00", "changeReason": "Mai bận 08:00–12:00" },
    "previewPhotos": [],
    "selectedPhotoIds": [],
    "finalFileUrl": null,
    "createdAt": "2026-10-18T02:20:00Z",
    "updatedAt": "2026-10-18T02:20:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Missing required field (e.g. `soLuongNguoi` for `"Kỷ yếu lớp"`), mismatched assignments or extras, or slot outside studio opening hours (`OUTSIDE_BUSINESS_HOURS`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.
- **`404 Not Found`** — `conversationId`, `proposalId`, `packageId`, or assigned staff does not exist.
- **`409 Conflict`** — Proposal is not accepted (`PROPOSAL_NOT_ACCEPTED`), conversation already has a booking (`BOOKING_ALREADY_EXISTS`), or slot has a conflict (`SCHEDULE_CONFLICT`):
  ```json
  {
    "error": {
      "code": "PROPOSAL_NOT_ACCEPTED",
      "message": "Cannot create booking until the customer accepts the schedule proposal in chat.",
      "details": [
        { "field": "proposalId", "message": "Proposal 'prop_1024_1' has status 'pending', expected 'accepted'." }
      ]
    }
  }
  ```

### Example

```http
POST /api/bookings HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "conversationId": "conv_1024",
  "proposalId": "prop_1024_1",
  "packageId": "pkg_grad_premium",
  "extras": {
    "makeup": true,
    "costume": false
  },
  "staffAssignments": {
    "makeupStaffId": "usr_mai",
    "photographerStaffId": "usr_tuan",
    "retoucherStaffId": "usr_tuan"
  },
  "notes": "Khách chốt lịch chiều Thứ Bảy 24/10/2026."
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "booking": {
    "id": "GS-1024",
    "bookingCode": "GS-1024",
    "conversationId": "conv_1024",
    "proposalId": "prop_1024_1",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "packageId": "pkg_grad_premium",
    "packageName": "Gói Tốt nghiệp Premium",
    "serviceType": "Tốt nghiệp cá nhân",
    "durationMinutes": 120,
    "editedPhotoLimit": 30,
    "soLuongNguoi": null,
    "extras": {
      "makeup": true,
      "costume": false
    },
    "status": "Chờ cọc 30%",
    "paymentSummary": {
      "totalAmount": 1800000,
      "depositPercent": 30,
      "depositAmount": 540000,
      "depositPaid": false,
      "remainingAmount": 1260000,
      "remainingPaid": false,
      "remainingPaymentLocked": true,
      "remainingPaymentLockReason": "Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.",
      "depositHeldReason": null,
      "lastPaymentError": null
    },
    "schedule": {
      "shootDate": "2026-10-24",
      "makeupSlot": {
        "startTime": "13:00",
        "endTime": "14:00",
        "staffId": "usr_mai",
        "staffName": "Mai"
      },
      "shootSlot": {
        "startTime": "14:00",
        "endTime": "16:00",
        "staffId": "usr_tuan",
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      },
      "retoucherStaffId": "usr_tuan",
      "retoucherStaffName": "Tuấn"
    },
    "originalRequest": { "date": "2026-10-24", "startTime": "09:00", "changeReason": "Mai bận 08:00–12:00" },
    "previewPhotos": [],
    "selectedPhotoIds": [],
    "finalFileUrl": null,
    "createdAt": "2026-10-18T02:20:00Z",
    "updatedAt": "2026-10-18T02:20:00Z"
  }
}
```

---

## `GET /api/bookings`

List bookings. `Customer` sees their own bookings ("Lịch chụp của tôi" in G7); `Admin` sees all studio bookings with payment and schedule statuses (G10).

- **Allowed Roles:** `Customer`, `Admin`
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `status` | `string` | No | Filter by booking status: `["Chờ cọc 30%", "Đã đặt lịch", "Hoàn thành", "Đã hủy"]` |
| `paymentStage` | `string` | No | Filter by payment state: `["unpaid_deposit", "deposit_paid", "fully_paid"]` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "bookings": [
    {
      "id": "GS-1024",
      "bookingCode": "GS-1024",
      "customerName": "Nguyễn Thúy Linh",
      "customerEmail": "linh@gradstudio.test",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "soLuongNguoi": null,
      "extras": {
        "makeup": true,
        "costume": false
      },
      "status": "Đã đặt lịch",
      "paymentSummary": {
        "totalAmount": 1800000,
        "depositPercent": 30,
        "depositAmount": 540000,
        "depositPaid": true,
        "remainingAmount": 1260000,
        "remainingPaid": false,
        "remainingPaymentLocked": true,
        "remainingPaymentLockReason": "Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.",
        "depositHeldReason": null,
        "lastPaymentError": null
      },
      "schedule": {
        "shootDate": "2026-10-24",
        "makeupSlot": {
          "startTime": "13:00",
          "endTime": "14:00",
          "staffId": "usr_mai",
          "staffName": "Mai"
        },
        "shootSlot": {
          "startTime": "14:00",
          "endTime": "16:00",
          "staffId": "usr_tuan",
          "staffName": "Tuấn",
          "roomId": "room_b",
          "roomName": "Phòng B"
        }
      }
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Invalid `status` or `paymentStage` filter.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is `Staff` or `Superadmin`.

### Example

```http
GET /api/bookings?paymentStage=unpaid_deposit HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "bookings": [
    {
      "id": "GS-1024",
      "bookingCode": "GS-1024",
      "customerName": "Nguyễn Thúy Linh",
      "customerEmail": "linh@gradstudio.test",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "soLuongNguoi": null,
      "extras": {
        "makeup": true,
        "costume": false
      },
      "status": "Chờ cọc 30%",
      "paymentSummary": {
        "totalAmount": 1800000,
        "depositPercent": 30,
        "depositAmount": 540000,
        "depositPaid": false,
        "remainingAmount": 1260000,
        "remainingPaid": false,
        "remainingPaymentLocked": true,
        "remainingPaymentLockReason": "Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.",
        "depositHeldReason": null,
        "lastPaymentError": null
      },
      "schedule": {
        "shootDate": "2026-10-24",
        "makeupSlot": {
          "startTime": "13:00",
          "endTime": "14:00",
          "staffId": "usr_mai",
          "staffName": "Mai"
        },
        "shootSlot": {
          "startTime": "14:00",
          "endTime": "16:00",
          "staffId": "usr_tuan",
          "staffName": "Tuấn",
          "roomId": "room_b",
          "roomName": "Phòng B"
        }
      }
    }
  ]
}
```

---

## `GET /api/bookings/{bookingId}`

Retrieve full booking details including package limits, confirmed slots, payment breakdown, 70% payment lock flags (`remainingPaymentLocked`, `remainingPaymentLockReason`), deposit conflict reason (`depositHeldReason`), preview photos, customer photo selections, and final delivery link.

- **Allowed Roles:** `Customer` (own booking), `Admin`, `Staff` (assigned to booking)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Booking code, e.g. `GS-1024` |

### Query Parameters

None

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "booking": {
    "id": "GS-1024",
    "bookingCode": "GS-1024",
    "conversationId": "conv_1024",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "packageId": "pkg_grad_premium",
    "packageName": "Gói Tốt nghiệp Premium",
    "serviceType": "Tốt nghiệp cá nhân",
    "durationMinutes": 120,
    "editedPhotoLimit": 30,
    "soLuongNguoi": null,
    "extras": {
      "makeup": true,
      "costume": false
    },
    "status": "Đã đặt lịch",
    "paymentSummary": {
      "totalAmount": 1800000,
      "depositPercent": 30,
      "depositAmount": 540000,
      "depositPaid": true,
      "remainingAmount": 1260000,
      "remainingPaid": false,
      "remainingPaymentLocked": false,
      "remainingPaymentLockReason": null,
      "depositHeldReason": null,
      "lastPaymentError": null
    },
    "schedule": {
      "shootDate": "2026-10-24",
      "makeupSlot": {
        "startTime": "13:00",
        "endTime": "14:00",
        "staffId": "usr_mai",
        "staffName": "Mai"
      },
      "shootSlot": {
        "startTime": "14:00",
        "endTime": "16:00",
        "staffId": "usr_tuan",
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      },
      "retoucherStaffId": "usr_tuan",
      "retoucherStaffName": "Tuấn"
    },
    "originalRequest": { "date": "2026-10-24", "startTime": "09:00", "changeReason": "Mai bận 08:00–12:00" },
    "previewPhotos": [
      { "id": "prv_01", "url": "/assets/previews/gs-1024/01.jpg", "filename": "IMG_1001.JPG" },
      ...
    ],
    "selectedPhotoIds": ["prv_01", ...],
    "finalFileUrl": null,
    "createdAt": "2026-10-18T02:20:00Z",
    "updatedAt": "2026-10-24T10:00:00Z"
  }
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — `Customer` does not own `bookingId`, or `Staff` is not assigned to `bookingId`.
- **`404 Not Found`** — Booking `bookingId` does not exist.

### Example

```http
GET /api/bookings/GS-1024 HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "booking": {
    "id": "GS-1024",
    "bookingCode": "GS-1024",
    "conversationId": "conv_1024",
    "proposalId": "prop_1024_1",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "packageId": "pkg_grad_premium",
    "packageName": "Gói Tốt nghiệp Premium",
    "serviceType": "Tốt nghiệp cá nhân",
    "durationMinutes": 120,
    "editedPhotoLimit": 30,
    "soLuongNguoi": null,
    "extras": {
      "makeup": true,
      "costume": false
    },
    "status": "Chờ cọc 30%",
    "paymentSummary": {
      "totalAmount": 1800000,
      "depositPercent": 30,
      "depositAmount": 540000,
      "depositPaid": false,
      "remainingAmount": 1260000,
      "remainingPaid": false,
      "remainingPaymentLocked": true,
      "remainingPaymentLockReason": "Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.",
      "depositHeldReason": null,
      "lastPaymentError": null
    },
    "schedule": {
      "shootDate": "2026-10-24",
      "makeupSlot": {
        "startTime": "13:00",
        "endTime": "14:00",
        "staffId": "usr_mai",
        "staffName": "Mai"
      },
      "shootSlot": {
        "startTime": "14:00",
        "endTime": "16:00",
        "staffId": "usr_tuan",
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      },
      "retoucherStaffId": "usr_tuan",
      "retoucherStaffName": "Tuấn"
    },
    "originalRequest": { "date": "2026-10-24", "startTime": "09:00", "changeReason": "Mai bận 08:00–12:00" },
    "previewPhotos": [],
    "selectedPhotoIds": [],
    "finalFileUrl": null,
    "createdAt": "2026-10-18T02:20:00Z",
    "updatedAt": "2026-10-18T02:20:00Z"
  }
}
```

---

## `PATCH /api/bookings/{bookingId}`

Reschedule a booking's date, time slots, assigned staff, or room (G10), or update `soLuongNguoi` for `"Kỷ yếu lớp"` bookings while still in `"Chờ cọc 30%"`.

- **Preconditions:**
  - `booking.status` must be `"Chờ cọc 30%"` or `"Đã đặt lịch"`, **AND** the `"Chụp ảnh"` task must **not** be `"Đang làm"` or `"Hoàn thành"` (else `409 INVALID_STATE_TRANSITION`).
  - No active unexpired payment session (`status === "Chờ thanh toán"`) may exist on `bookingId` (else `409 PENDING_PAYMENT_BLOCK` with `expiresAt` in message).
  - Updating `soLuongNguoi` is allowed only when `status === "Chờ cọc 30%"` and `depositPaid === false` (else `409 INVALID_STATE_TRANSITION`).
  - If `bookingId` was held in `"Chờ cọc 30%"` with `depositHeldReason: "schedule-taken-by-other-booking"` (because deposit succeeded after another booking took the original slot), rescheduling to an available slot transitions `booking.status` to `"Đã đặt lịch"` and clears `depositHeldReason`.
- **Allowed Roles:** `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Booking code, e.g. `GS-1024` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `shootDate` | `string` | Yes | Date in `YYYY-MM-DD` format |
| `makeupSlot` | `object` | No | `{ "startTime": "HH:mm", "endTime": "HH:mm", "staffId": string }` or `null`. Required when booking includes make-up. Omit or pass null otherwise. |
| `shootSlot` | `object` | Yes | `{ "startTime": "HH:mm", "endTime": "HH:mm", "staffId": string, "roomId": string }` |
| `soLuongNguoi` | `integer` | No | Optional integer `1–1000` for `"Kỷ yếu lớp"` only while `status === "Chờ cọc 30%"` and `depositPaid === false` |
| `reason` | `string` | No | Reason for schedule change, max 300 characters |

### Success Response (`200 OK`)

```json
{
  "booking": {
    "id": "GS-1024",
    "bookingCode": "GS-1024",
    "status": "Đã đặt lịch",
    "soLuongNguoi": null,
    "paymentSummary": {
      "totalAmount": 1800000,
      "depositPercent": 30,
      "depositAmount": 540000,
      "depositPaid": true,
      "remainingAmount": 1260000,
      "remainingPaid": false,
      "depositHeldReason": null
    },
    "schedule": {
      "shootDate": "2026-10-24",
      "makeupSlot": {
        "startTime": "13:00",
        "endTime": "14:00",
        "staffId": "usr_mai",
        "staffName": "Mai"
      },
      "shootSlot": {
        "startTime": "14:00",
        "endTime": "16:00",
        "staffId": "usr_tuan",
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      }
    },
    "updatedAt": "2026-10-19T04:00:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Invalid date/time format (`VALIDATION_ERROR`) or slot outside studio opening hours (`OUTSIDE_BUSINESS_HOURS`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.
- **`404 Not Found`** — Booking, staff or room does not exist.
- **`409 Conflict`** — Active payment session in progress (`PENDING_PAYMENT_BLOCK`), invalid booking/task state (`INVALID_STATE_TRANSITION`), or resource overlap (`SCHEDULE_CONFLICT`):
  ```json
  {
    "error": {
      "code": "PENDING_PAYMENT_BLOCK",
      "message": "Không thể đổi lịch hoặc hủy booking GS-1024 vì khách đang có giao dịch thanh toán còn hiệu lực đến 2026-10-18T02:40:00Z.",
      "details": [
        {
          "field": "bookingId",
          "message": "Giao dịch thanh toán pay_sess_1024_dep hết hạn lúc 2026-10-18T02:40:00Z."
        }
      ]
    }
  }
  ```

### Example 1 (Successful Reschedule)

```http
PATCH /api/bookings/GS-1027 HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "shootDate": "2026-10-26",
  "makeupSlot": {
    "startTime": "13:00",
    "endTime": "14:00",
    "staffId": "usr_mai"
  },
  "shootSlot": {
    "startTime": "14:00",
    "endTime": "16:00",
    "staffId": "usr_tuan",
    "roomId": "room_b"
  },
  "reason": "Điều chỉnh lại khung giờ chiều theo yêu cầu của khách."
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "booking": {
    "id": "GS-1027",
    "bookingCode": "GS-1027",
    "status": "Đã đặt lịch",
    "soLuongNguoi": null,
    "paymentSummary": {
      "totalAmount": 1800000,
      "depositPercent": 30,
      "depositAmount": 540000,
      "depositPaid": true,
      "remainingAmount": 1260000,
      "remainingPaid": false,
      "remainingPaymentLocked": true,
      "remainingPaymentLockReason": "Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.",
      "depositHeldReason": null,
      "lastPaymentError": null
    },
    "schedule": {
      "shootDate": "2026-10-26",
      "makeupSlot": {
        "startTime": "13:00",
        "endTime": "14:00",
        "staffId": "usr_mai",
        "staffName": "Mai"
      },
      "shootSlot": {
        "startTime": "14:00",
        "endTime": "16:00",
        "staffId": "usr_tuan",
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      }
    },
    "updatedAt": "2026-10-19T04:00:00Z"
  }
}
```

---

## `POST /api/bookings/{bookingId}/cancel`

Cancel an active booking (`"Chờ cọc 30%"` or `"Đã đặt lịch"`), releasing its reserved staff and room slots, cancelling unsent reminders, flagging assigned tasks with `"Booking đã hủy"`, and setting `booking.status` to `"Đã hủy"`.

- **Notes:**
  - The system does **not** manage refunds or refund statuses; existing payment records remain intact for offline studio refund handling.
  - The linked conversation (`conversationId`) stays in `"Đã chốt lịch"`.
  - Blocked with `409 Conflict` (`PENDING_PAYMENT_BLOCK`) if an active unexpired payment session exists.
- **Allowed Roles:** `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Booking code, e.g. `GS-1024` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `cancelReason` | `string` | Yes | Non-empty reason, min 3 characters, max 300 characters |

### Success Response (`200 OK`)

```json
{
  "booking": {
    "id": "GS-1024",
    "bookingCode": "GS-1024",
    "status": "Đã hủy",
    "cancelReason": "Khách báo hoãn lịch tốt nghiệp sang tháng sau.",
    "updatedAt": "2026-10-20T03:00:00Z"
  },
  "conversationStatus": "Đã chốt lịch"
}
```

### Error Responses

- **`400 Bad Request`** — Missing `cancelReason`.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.
- **`404 Not Found`** — Booking `bookingId` does not exist.
- **`409 Conflict`** — Booking is already `"Hoàn thành"` or `"Đã hủy"` (`INVALID_STATE_TRANSITION`), or has an active unexpired payment session (`PENDING_PAYMENT_BLOCK`).

### Example

```http
POST /api/bookings/GS-1027/cancel HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "cancelReason": "Khách báo hoãn lịch tốt nghiệp sang tháng sau."
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "booking": {
    "id": "GS-1027",
    "bookingCode": "GS-1027",
    "status": "Đã hủy",
    "cancelReason": "Khách báo hoãn lịch tốt nghiệp sang tháng sau.",
    "updatedAt": "2026-10-20T03:00:00Z"
  },
  "conversationStatus": "Đã chốt lịch"
}
```

---

## `PUT /api/bookings/{bookingId}/selected-photos`

Customer selects preview photos for retouching (G9). Must select between `1` and `booking.editedPhotoLimit` (e.g. `1–30` for `"Gói Tốt nghiệp Premium"`).

- **Preconditions:**
  - The booking must be `"Đã đặt lịch"` and its photography task must be `"Hoàn thành"`. An otherwise valid request in the wrong state returns `409 INVALID_STATE_TRANSITION`.
  - Submitting `0` photos (`[]`) returns `400 Bad Request` (`PHOTO_SELECTION_EMPTY`).
  - Submitting more than `editedPhotoLimit` returns `400 Bad Request` (`PHOTO_LIMIT_EXCEEDED`).
  - Customer can overwrite their selection freely until the remaining 70% payment succeeds; a successful payment locks the latest saved selection, including changes saved while checkout was open. Once `paymentSummary.remainingPaid === true`, any attempt to modify `selectedPhotoIds` returns `409 Conflict` (`PHOTO_SELECTION_LOCKED`).
- **Allowed Roles:** `Customer` (own booking only)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Booking code, e.g. `GS-1024` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `selectedPhotoIds` | `array<string>` | Yes | Unique preview photo IDs belonging to `booking.previewPhotos`; min length `1`, max length `booking.editedPhotoLimit` |

### Success Response (`200 OK`)

```json
{
  "bookingId": "GS-1024",
  "selectedCount": 30,
  "editedPhotoLimit": 30,
  "selectedPhotoIds": [
    "prv_01",
    "prv_02",
    ...
  ],
  "remainingPaymentLocked": false,
  "remainingPaymentLockReason": null,
  "updatedAt": "2026-10-25T07:00:00Z"
}
```

### Error Responses

- **`400 Bad Request`** — Empty photo array (`PHOTO_SELECTION_EMPTY`), count exceeding `editedPhotoLimit` (`PHOTO_LIMIT_EXCEEDED`), duplicate IDs, or unknown preview ID:
  ```json
  {
    "error": {
      "code": "PHOTO_SELECTION_EMPTY",
      "message": "Customer must select at least 1 photo for retouching.",
      "details": [
        {
          "field": "selectedPhotoIds",
          "message": "selectedPhotoIds must contain between 1 and 30 items."
        }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller does not own `bookingId`.
- **`404 Not Found`** — Booking `bookingId` does not exist.
- **`409 Conflict`** — Remaining 70% payment has already succeeded (`PHOTO_SELECTION_LOCKED`), or the booking or photography task is in the wrong state (`INVALID_STATE_TRANSITION`):
  ```json
  {
    "error": {
      "code": "PHOTO_SELECTION_LOCKED",
      "message": "Selected photos are locked after the remaining 70% payment is completed.",
      "details": [
        {
          "field": "selectedPhotoIds",
          "message": "Booking GS-1024 has already completed final payment."
        }
      ]
    }
  }
  ```

### Example 1 (Valid Selection of Two Photos)

```http
PUT /api/bookings/GS-1023/selected-photos HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "selectedPhotoIds": [
    "prv_01",
    "prv_02"
  ]
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "bookingId": "GS-1023",
  "selectedCount": 2,
  "editedPhotoLimit": 30,
  "selectedPhotoIds": [
    "prv_01",
    "prv_02"
  ],
  "remainingPaymentLocked": false,
  "remainingPaymentLockReason": null,
  "updatedAt": "2026-10-25T07:00:00Z"
}
```

### Example 2 (Empty Selection Rejected — `400 PHOTO_SELECTION_EMPTY`)

```http
PUT /api/bookings/GS-1023/selected-photos HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "selectedPhotoIds": []
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "PHOTO_SELECTION_EMPTY",
    "message": "Customer must select at least 1 photo for retouching.",
    "details": [
      {
        "field": "selectedPhotoIds",
        "message": "selectedPhotoIds must contain between 1 and 30 items."
      }
    ]
  }
}
```

---

## `PATCH /api/bookings/{bookingId}/final-delivery`

Admin attaches the final edited photo album URL to the booking (G10).

- **Preconditions:** Allowed **only** on a `"Đã đặt lịch"` booking when `paymentSummary.remainingPaid === true` **AND** the `"Chỉnh ảnh"` staff task has status `"Hoàn thành"`; otherwise returns `409 Conflict` (`DELIVERY_LOCKED`).
- **Allowed Roles:** `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Booking code, e.g. `GS-1025` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `finalFileUrl` | `string` | Yes | Valid absolute HTTP(S) URL or same-origin path under `/assets/deliveries/`, max 500 characters. No Markdown, credentials, or path traversal |
| `deliveryNote` | `string` | No | Optional delivery note for customer, max 300 characters |

### Success Response (`200 OK`)

```json
{
  "booking": {
    "id": "GS-1025",
    "bookingCode": "GS-1025",
    "status": "Đã đặt lịch",
    "finalFileUrl": "/assets/deliveries/gs-1025-final.zip",
    "deliveryNote": "Đã hoàn thiện 30 ảnh chỉnh sửa chi tiết và toàn bộ ảnh gốc.",
    "updatedAt": "2026-10-27T09:00:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Malformed URL or empty `finalFileUrl`.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.
- **`404 Not Found`** — Booking `bookingId` does not exist.
- **`409 Conflict`** — Booking is not `"Đã đặt lịch"`, remaining 70% is unpaid or `"Chỉnh ảnh"` task is not `"Hoàn thành"` (`DELIVERY_LOCKED`):
  ```json
  {
    "error": {
      "code": "DELIVERY_LOCKED",
      "message": "Cannot attach final delivery link until 70% balance is paid and retouching task is completed.",
      "details": [
        {
          "field": "finalFileUrl",
          "message": "Công việc Chỉnh ảnh chưa ở trạng thái Hoàn thành hoặc khách chưa thanh toán đủ 70%."
        }
      ]
    }
  }
  ```

### Example

```http
PATCH /api/bookings/GS-1025/final-delivery HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "finalFileUrl": "/assets/deliveries/gs-1025-final.zip",
  "deliveryNote": "Đã hoàn thiện 30 ảnh chỉnh sửa chi tiết và toàn bộ ảnh gốc."
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "booking": {
    "id": "GS-1025",
    "bookingCode": "GS-1025",
    "status": "Đã đặt lịch",
    "finalFileUrl": "/assets/deliveries/gs-1025-final.zip",
    "deliveryNote": "Đã hoàn thiện 30 ảnh chỉnh sửa chi tiết và toàn bộ ảnh gốc.",
    "updatedAt": "2026-10-27T09:00:00Z"
  }
}
```

---

## `POST /api/bookings/{bookingId}/confirm-delivery`

Customer clicks "Nhận ảnh" on a `"Đã đặt lịch"` booking after paying the remaining 70% (`remainingPaid === true`) and receiving `finalFileUrl` (G9). Transitions `booking.status` to `"Hoàn thành"` and automatically transitions the linked conversation (`03-chat.md`) to `"Hoàn thành"`.

- **Allowed Roles:** `Customer` (own booking only)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Booking code, e.g. `GS-1025` |

### Query Parameters

None

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "booking": {
    "id": "GS-1025",
    "bookingCode": "GS-1025",
    "status": "Hoàn thành",
    "finalFileUrl": "/assets/deliveries/gs-1025-final.zip",
    "completedAt": "2026-10-27T10:15:00Z"
  },
  "conversationStatus": "Hoàn thành"
}
```

### Error Responses

- **`409 Conflict`** — Booking is not `"Đã đặt lịch"`, remaining 70% has not been paid yet or Admin has not attached `finalFileUrl` (`INVALID_STATE_TRANSITION`):
  ```json
  {
    "error": {
      "code": "INVALID_STATE_TRANSITION",
      "message": "Booking is not ready for delivery confirmation.",
      "details": []
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller does not own `bookingId`.
- **`404 Not Found`** — Booking `bookingId` does not exist.

### Example

```http
POST /api/bookings/GS-1025/confirm-delivery HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "booking": {
    "id": "GS-1025",
    "bookingCode": "GS-1025",
    "status": "Hoàn thành",
    "finalFileUrl": "/assets/deliveries/gs-1025-final.zip",
    "completedAt": "2026-10-27T10:15:00Z"
  },
  "conversationStatus": "Hoàn thành"
}
```

---

## Changes

- 2026-12-02 — Bổ sung `proposalId` vào ví dụ GET GS-1024 và ba trường trạng thái thanh toán vào ví dụ PATCH GS-1027 vì `contract-check.mjs` phát hiện các trường này có trong phản hồi mock nhưng thiếu trong ví dụ.
