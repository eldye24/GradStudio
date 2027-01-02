# 05 — Bookings Lifecycle, Photo Selection & Delivery (`bookings`)

Covers **G6** (Admin creates a booking linked to an accepted chat proposal with status `"Chờ cọc 30%"`), **G7** (Customer views "Lịch chụp của tôi"), **G9** (Customer selects `1` to `editedPhotoLimit` photos for retouching, pays the remaining 70%, and clicks "Nhận ảnh" to complete), and **G10** (Admin views booking payment statuses, reschedules with conflict re-check, cancels, and attaches the final edited photo delivery link).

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

Create the consultation and active proposal in this file before the booking Example. The setup pairs below use the same story IDs; they are requests to run, not a dependency on file 03.

```http
POST /api/conversations HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "packageId": "pkg_grad_premium",
  "serviceType": "Tốt nghiệp cá nhân",
  "preferredDate": "2026-10-24",
  "preferredStartTime": "09:00",
  "extras": ["makeup"],
  "initialMessage": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ."
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "routedToExisting": false,
  "conversation": {
    "id": "conv_1024",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Chưa trả lời",
    "inquiry": {
      "extras": [
        "makeup"
      ],
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "soLuongNguoi": null,
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00"
    },
    "bookingId": null,
    "createdAt": "…",
    "updatedAt": "…"
  },
  "message": {
    "id": "msg_01",
    "conversationId": "conv_1024",
    "senderId": "usr_linh",
    "senderName": "Nguyễn Thúy Linh",
    "senderRole": "Customer",
    "type": "booking_inquiry",
    "content": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
    "createdAt": "…",
    "inquiry": {
      "extras": [
        "makeup"
      ],
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "soLuongNguoi": null,
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00"
    }
  }
}
```

```http
POST /api/conversations/conv_1024/proposals HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "shootDate": "2026-10-24",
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
  "note": "Make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B.",
  "changeReason": "Mai bận 08:00–12:00"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "proposal": {
    "id": "prop_1024_1",
    "conversationId": "conv_1024",
    "status": "pending",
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
    "note": "Make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B.",
    "changeReason": "Mai bận 08:00–12:00",
    "proposedBy": "Thảo",
    "createdAt": "…",
    "respondedAt": null
  },
  "supersededProposalIds": [],
  "conversationStatus": "Đang tư vấn",
  "message": {
    "id": "msg_02",
    "conversationId": "conv_1024",
    "senderId": "usr_thao",
    "senderName": "Thảo",
    "senderRole": "Admin",
    "type": "schedule_proposal",
    "content": "Đề xuất lịch: Thứ Bảy 24/10/2026 — Make-up 13:00–14:00 (Mai), Chụp 14:00–16:00 (Tuấn, Phòng B).",
    "createdAt": "…",
    "proposalId": "prop_1024_1"
  }
}
```

Before customer agreement, the otherwise valid booking request is refused (R2):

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
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "PROPOSAL_NOT_ACCEPTED",
    "message": "Cannot create booking until the customer accepts the schedule proposal in chat.",
    "details": [
      {
        "field": "proposalId",
        "message": "Proposal 'prop_1024_1' has status 'pending', expected an active accepted proposal for this conversation."
      }
    ]
  }
}
```

Now accept; the main POST booking Example below can create GS-1024:

```http
POST /api/conversations/conv_1024/proposals/prop_1024_1/respond HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "decision": "accepted",
  "comment": "Mình đồng ý khung giờ chiều 24/10 nhé!"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "proposal": {
    "id": "prop_1024_1",
    "conversationId": "conv_1024",
    "status": "accepted",
    "respondedAt": "…"
  },
  "conversationStatus": "Đã chốt lịch",
  "canCreateBooking": true
}
```


## Booking Business Rules

- **Read projection of existing payment evidence (06):** Paid flags come only from persisted `payment_evidence.applied_to_booking` captures for the corresponding phase, never from booking/session status. A waiting booking with an applied deposit exposes `depositPaid: true` and `depositHeldReason: "schedule-taken-by-other-booking"`; otherwise the held reason is null. `lastPaymentError` is the latest processed session's failure reason, or null when no processed session exists or the latest processed result succeeded. Pending attempts do not erase the previous processed result. Order processed results by processedAt descending, then createdAt descending and sessionId descending for ties. The 70% lock reason describes the missing photography completion, saved selection, or both; the combined reason is the example below.
- **Admin reconciliation read:** POST/detail responses for Admin additionally include `paymentReconciliation: []` (empty when no evidence requires reconciliation). Each entry projects a persisted evidence row with a non-null reconciliation reason: `{ "evidenceId": string, "sessionId": string, "phase": "deposit" | "final", "kind": string, "actualWireAmount": string, "appliedToBooking": boolean, "appliedAmount": integer | null, "reason": string, "recordedAt": UTC string }`. `actualWireAmount` is the exact decimal integer VNPay wire amount (100 units per VND), serialized as a string to preserve bigint precision. Sort by recordedAt then evidenceId ascending. Never include signed query/provider secrets or internal storage fields. Customer/Staff and list responses omit this Admin audit field. This exposes existing 06 evidence, including late captures, without applying it to booking money. No structured offline-refund note exists in the current schema/contract; adding such a note remains a separate product/schema decision.

- **Canonical Booking Statuses:** `"Chờ cọc 30%"`, `"Đã đặt lịch"`, `"Hoàn thành"`, `"Đã hủy"`.
- **Server-Calculated Pricing & Package Lock:**
  - `totalAmount`, `depositAmount` (30%), and `remainingAmount` (70%) are **always computed by the server**. Admin cannot pass custom prices or discounts.
  - Package (`packageId`) is locked upon booking creation (changing packages requires cancelling and creating a new booking).
  - **Class Yearbook (`"Kỷ yếu lớp"`):** Requires integer field `soLuongNguoi` (`1–1000`). Total price equals the package's per-person `price` times `soLuongNguoi`. Admin may update the count via `PATCH /api/bookings/{bookingId}` while waiting for an unpaid deposit. The server recalculates the total, deposit and balance. Round the deposit to the nearest VND and compute the balance by subtracting the deposit from the total.
  - **Extras (`makeup`, `costume`):** Extras add `0 VND` to the total. `booking.extras.makeup` reports whether make-up is scheduled, whether included in the package or requested as an extra. `booking.extras.costume` records the preparation note.
- **Original request:** Create/detail include `originalRequest` (object with `date`, `startTime`, and nullable `changeReason`, or null for text-only consultations). Copy the active accepted proposal's nullable `changeReason`. Keep the original request unchanged when rescheduling.
- **Slot and task lifecycle:** Creating a booking records plans without reserving resources or creating staff tasks. A VNPay-browser-signature-verified successful deposit rechecks availability before claiming the slot, creating assignments and milestones, and scheduling reminders. Confirmation uses a transaction and suitable locking/constraints so concurrent confirmations cannot reserve the same person or room; a losing booking keeps its recorded deposit but remains waiting with the documented conflict reason. Payment replay creates no duplicate assignments or reminders (R4/R8). A later reschedule of a confirmed booking updates the resource reservation, task dates/slots and reminders together. This includes moving the editing task date to the new shoot date while retaining its null time/location. Reminder rescheduling preserves history, disables every old occurrence and creates a new current occurrence, per 07. Rescheduling a held deposit into a free slot confirms the booking and creates those records.
- **Reschedule & Cancel Guards (`PATCH /api/bookings/{bookingId}` & `POST /api/bookings/{bookingId}/cancel`):**
  - Allowed only when `status` is `"Chờ cọc 30%"` or `"Đã đặt lịch"` (for reschedule, the `"Chụp ảnh"` task must also **not** be `"Đang làm"` or `"Hoàn thành"`). Violation returns `409 Conflict` (`INVALID_STATE_TRANSITION`).
  - Blocked with `409 Conflict` (`PENDING_PAYMENT_BLOCK`) if an active unexpired payment session (`status === "Chờ thanh toán"`) exists on the booking; `error.message` includes the session's `expiresAt` timestamp.
  - **No In-App Refunds on Cancel:** Cancelling a booking does not manage refunds or refund statuses; existing payment records are preserved for offline reconciliation. Cancelling sets `status: "Đã hủy"`, releases reserved staff and room slots, invalidates current reminder occurrences while retaining delivery history (07), flags staff tasks as `"Booking đã hủy"`, and leaves the linked conversation at `"Đã chốt lịch"`.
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

### Example (R3: server-controlled overrides are ignored)

The extra money/status/customer fields below are ignored under README section 8. The response still belongs to Linh, has server prices and starts waiting for deposit.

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
  "notes": "Khách chốt lịch chiều Thứ Bảy 24/10/2026.",
  "totalAmount": 1,
  "depositAmount": 1,
  "remainingAmount": 0,
  "status": "Hoàn thành",
  "customerId": "usr_customer2"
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
    "originalRequest": {
      "date": "2026-10-24",
      "startTime": "09:00",
      "changeReason": "Mai bận 08:00–12:00"
    },
    "previewPhotos": [],
    "selectedPhotoIds": [],
    "finalFileUrl": null,
    "createdAt": "…",
    "updatedAt": "…",
    "paymentReconciliation": []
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

- **Photography completion:** The detail response always includes `booking.photographyCompleted` (boolean). It is `true` when the booking has a `"Chụp ảnh"` task with status `"Hoàn thành"` and `false` when that task is absent or in any other status. The field is independent of saved selections and payment. Use it for the photography prerequisite to select previews. The booking status and applied final payment still determine whether selection is allowed. `remainingPaymentLockReason` is display text and may change.
- **Editing completion:** The detail response always includes `booking.editingCompleted` (boolean). It is `true` when the booking has a `"Chỉnh ảnh"` task with status `"Hoàn thành"` and `false` when that task is absent or in any other status. Admin uses it with booking status and applied final payment to determine whether to show the final delivery form. The delivery PATCH checks the prerequisites again when saving.
- **Delivery note:** The detail response includes `booking.deliveryNote` (string or null) so Admin and Customer can read the saved note after reloading.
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
      { "id": "prv_01", "url": "/api/bookings/GS-1024/previews/prv_01", "filename": "IMG_1001.JPG" },
      ...
    ],
    "photographyCompleted": true,
    "editingCompleted": false,
    "selectedPhotoIds": ["prv_01", ...],
    "finalFileUrl": null,
    "deliveryNote": null,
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
    "originalRequest": {
      "date": "2026-10-24",
      "startTime": "09:00",
      "changeReason": "Mai bận 08:00–12:00"
    },
    "previewPhotos": [],
    "selectedPhotoIds": [],
    "finalFileUrl": null,
    "createdAt": "…",
    "updatedAt": "…",
    "photographyCompleted": false,
    "editingCompleted": false,
    "deliveryNote": null
  }
}
```

---

## `PATCH /api/bookings/{bookingId}`

Reschedule a booking's date, time slots, assigned staff, or room (G10), or update `soLuongNguoi` for `"Kỷ yếu lớp"` bookings while still in `"Chờ cọc 30%"`.

- **Preconditions:**
  - `booking.status` must be `"Chờ cọc 30%"` or `"Đã đặt lịch"`, **AND** the `"Chụp ảnh"` task must **not** be `"Đang làm"` or `"Hoàn thành"` (else `409 INVALID_STATE_TRANSITION`).
  - No active unexpired payment session (`status === "Chờ thanh toán"`, expiry checked against real time, never APP_NOW) may exist on `bookingId` (else `409 PENDING_PAYMENT_BLOCK` with `expiresAt` in message).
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
      "message": "Không thể đổi lịch hoặc hủy booking GS-1024 vì khách đang có giao dịch thanh toán còn hiệu lực đến {{realExpiresAt}}.",
      "details": [
        {
          "field": "bookingId",
          "message": "Giao dịch thanh toán pay_sess_1024_dep hết hạn lúc {{realExpiresAt}}."
        }
      ]
    }
  }
  ```

### Example 0 (Reschedule Clash Refused — R7)

GS-1027 is still confirmed at its original seeded time. Refusing this change leaves that reservation and its tasks/reminder unchanged. For a PATCH `SCHEDULE_CONFLICT`, the first field detail also carries `suggestedSlots`, an array of up to three alternatives (possibly empty), using the same shape as `POST /api/schedule/check` in 04. Each detail retains its `field` and `message` keys.

```http
PATCH /api/bookings/GS-1027 HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "shootDate": "2026-10-24",
  "makeupSlot": {
    "startTime": "09:00",
    "endTime": "10:00",
    "staffId": "usr_mai"
  },
  "shootSlot": {
    "startTime": "10:00",
    "endTime": "12:00",
    "staffId": "usr_tuan",
    "roomId": "room_b"
  }
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "SCHEDULE_CONFLICT",
    "message": "Mai bận 08:00–12:00",
    "details": [
      {
        "field": "makeupSlot",
        "message": "Mai bận 08:00–12:00",
        "suggestedSlots": [
          {
            "date": "2026-10-24",
            "makeupSlot": {
              "startTime": "12:00",
              "endTime": "13:00",
              "staffId": "usr_mai",
              "staffName": "Mai"
            },
            "shootSlot": {
              "startTime": "13:00",
              "endTime": "15:00",
              "staffId": "usr_tuan",
              "roomId": "room_b",
              "staffName": "Tuấn",
              "roomName": "Phòng B"
            }
          },
          {
            "date": "2026-10-24",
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
              "roomId": "room_b",
              "staffName": "Tuấn",
              "roomName": "Phòng B"
            }
          },
          {
            "date": "2026-10-24",
            "makeupSlot": {
              "startTime": "14:00",
              "endTime": "15:00",
              "staffId": "usr_mai",
              "staffName": "Mai"
            },
            "shootSlot": {
              "startTime": "15:00",
              "endTime": "17:00",
              "staffId": "usr_tuan",
              "roomId": "room_b",
              "staffName": "Tuấn",
              "roomName": "Phòng B"
            }
          }
        ]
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
    "conversationId": "conv_1027",
    "proposalId": "prop_1027_1",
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
      },
      "retoucherStaffId": "usr_tuan",
      "retoucherStaffName": "Tuấn"
    },
    "originalRequest": null,
    "previewPhotos": [],
    "selectedPhotoIds": [],
    "finalFileUrl": null,
    "createdAt": "…",
    "updatedAt": "…",
    "paymentReconciliation": []
  }
}
```

---

## `POST /api/bookings/{bookingId}/cancel`

Cancel an active booking (`"Chờ cọc 30%"` or `"Đã đặt lịch"`), releasing its reserved staff and room slots, invalidating current reminder occurrences while retaining delivery history (07), flagging assigned tasks with `"Booking đã hủy"`, and setting `booking.status` to `"Đã hủy"`.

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
    "updatedAt": "…"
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
  "updatedAt": "…"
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

This JSON URL API remains supported unchanged for legacy deliveries. Saving a URL after a ZIP upload switches the active delivery back to that URL and clears the active ZIP metadata; it does not delete historical bytes.

Admin attaches the final edited photo album URL to the booking (G10). Vite serves the example ZIP from `client/public/assets/deliveries/gs-1025-final.zip`. It contains a sample image and a README for offline demonstration.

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
| `deliveryNote` | `string` | No | Optional delivery note for customer, max 300 characters. Omit to keep the current note, or send an empty string to clear it |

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

- **`400 Bad Request`** — Missing or invalid `finalFileUrl`, or invalid `deliveryNote`.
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
    "updatedAt": "…"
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
    "completedAt": "…"
  },
  "conversationStatus": "Hoàn thành"
}
```

---

## Additional PA#4 refusals and unresolved PATCH scope

Run after the main examples. GS-1024 exists and is still unpaid; photo-selection and final-payment success for this new booking are not simulated. GS-1023/1025/1027 were independently seeded fixtures.

```http
GET /api/bookings/GS-1024 HTTP/1.1
Authorization: Bearer {{token:customer2}}

```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own or have an assignment to this booking.",
    "details": []
  }
}
```

```http
GET /api/bookings/GS-1024 HTTP/1.1
Authorization: Bearer {{token:staff3}}

```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own or have an assignment to this booking.",
    "details": []
  }
}
```

```http
PUT /api/bookings/GS-1024/selected-photos HTTP/1.1
Authorization: Bearer {{token:customer2}}
Content-Type: application/json

{
  "selectedPhotoIds": [
    "prv_01"
  ]
}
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
POST /api/bookings/GS-1024/confirm-delivery HTTP/1.1
Authorization: Bearer {{token:linh}}

```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "Booking is not ready for delivery confirmation.",
    "details": []
  }
}
```

```http
PATCH /api/bookings/GS-1024/final-delivery HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "finalFileUrl": "/assets/deliveries/gs-1025-final.zip"
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "DELIVERY_LOCKED",
    "message": "Cannot attach final delivery link until 70% balance is paid and retouching task is completed.",
    "details": [
      {
        "field": "finalFileUrl",
        "message": "Booking phải ở trạng thái Đã đặt lịch."
      }
    ]
  }
}
```

### Unassigned staff cannot upload to the newly created GS-1024 (S4)

GS-1024 exists after this file's creation Example, but staff3 is not assigned. Authorization returns 403 without storing a file, rather than using the booking's pending state as an authorization substitute.

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1024/previews' \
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

**Team decision (2026-12-12) — retain current PATCH:** `shootDate` and `shootSlot` remain required, including when changing `soLuongNguoi`. Count-only PATCH is not supported. Existing optional fields remain optional; a count-only request returns 400 with one details entry for each missing required schedule field.

Booking status is not an editable field. Server-controlled status supplied alongside a valid payload is ignored; a status-only PATCH is not a transition API and returns 400 for missing required schedule fields. Customers cannot create, reschedule, cancel or attach delivery links; return 403 for those Admin-only operations without changing state. Photo selection still requires 1–editedPhotoLimit distinct previews from this booking, not exactly 30.

---

## Private ZIP delivery

ZIP upload is an alternative to the existing URL delivery API. It does not fetch or convert a legacy URL. Existing bookings keep their URL and omit `finalArchive` until an Admin uploads a ZIP. The existing confirmation endpoint and R1–R9/S1–S5 rules remain unchanged.

### Persistence and compatibility

- Apply versioned migration `003_final_archive` explicitly with `npm --prefix server run migrate` before serving archive requests. Startup does not migrate or seed. This additive migration preserves existing rows, seed fixtures and URLs; all four new columns start null. Reapplying the migration runner is idempotent. Do not reseed a database containing data to preserve.
- Internal columns are `final_archive_key` (text), `final_archive_name` (text), `final_archive_size` (bigint) and `final_archive_sha256` (text). A database constraint requires all four to be null together or all four to be non-null, with size in `1–104857600`. Keys and checksums are never returned by the API.
- Store accepted bytes under generated private paths in `UPLOAD_DIR`, outside public assets. Never use an uploaded filename as a storage path or expose a public uploads route. Back up storage together with the database.
- Uploads update the active archive pointer atomically and serialize replacements for a booking. Recheck payment, editing and booking eligibility while holding the booking lock. A refused/failed upload removes its new temporary batch and leaves the prior delivery intact. Superseded files remain private; automatic historical-file deletion is outside this change.
- Saving a legacy URL through the existing PATCH clears all active archive metadata, retains historical bytes and preserves PATCH's existing eligibility rules. A completed legacy booking may receive a ZIP through POST below without changing its completed state.

### `POST /api/bookings/{bookingId}/final-delivery/archive`

- **Allowed role:** `Admin` only. Authenticate and authorize before accepting file data. Customer, Staff and Superadmin receive 403.
- **Path:** nonempty `bookingId` without NUL; unknown booking returns 404. No query parameters.
- **Preconditions:** booking status is `"Đã đặt lịch"` or `"Hoàn thành"`, remaining 70% is paid according to persisted applied payment evidence, and editing is `"Hoàn thành"`. Otherwise return `409 DELIVERY_LOCKED`. Uploading never marks a booking/conversation complete, changes money or creates another payment/task/reminder.
- **Request:** `multipart/form-data`, exactly one file named `archive` and at most one text field named `deliveryNote`. Do not manually supply a multipart boundary when using FormData/curl.

| Field | Required | Constraints |
| :--- | :--- | :--- |
| `archive` | Yes | One structurally valid, non-encrypted ZIP, maximum **100 MiB = 104857600 bytes**. Original filename must be nonempty, at most 120 Unicode code points and contain no NUL. The filename/MIME label is not proof of ZIP content. |
| `deliveryNote` | No | At most 300 Unicode code points, no NUL. Omit to preserve the existing note; an empty string clears it. |

Duplicate files/notes, unexpected fields, malformed multipart or missing files return 400. The multipart parser additionally bounds text fields to 2048 bytes, field names to 100 bytes, and accepts at most two parts. Oversized file data returns 413.

ZIP validation checks headers, central directory, local-entry consistency, offsets and non-overlapping entry ranges. Only single-disk, non-ZIP64 archives with stored/deflate entries are supported, with 1–10000 entries and a central directory up to 8 MiB. Reject encrypted entries, symbolic links, absolute paths, drive/colon paths, NUL and `.`/`..` path components (including backslash variants). This is structural validation; the server never decompresses/extracts entries and does not claim malware scanning or validation of decompressed photo content.

**Success: `200 OK`, JSON.** `finalFileUrl` becomes the relative protected archive route. The response booking contains `id`, `bookingCode`, unchanged `status`, `finalFileUrl`, nullable `deliveryNote`, `updatedAt` and:

```json
{
  "finalArchive": {
    "filename": "album.zip",
    "byteSize": 536,
    "downloadUrl": "/api/bookings/GS-1025/final-delivery/archive"
  }
}
```

This block illustrates the metadata shape, not a complete response. `filename` is the uploaded display name and `byteSize` is the actual stored byte count (536 applies to the supplied demo ZIP). `GET /api/bookings/{bookingId}` additionally exposes this same optional `finalArchive` object for an active ZIP; legacy bookings omit it. List and existing confirmation/PATCH response shapes are unchanged.

### `GET /api/bookings/{bookingId}/final-delivery/archive`

- **Allowed roles:** `Admin`, or owning `Customer`. Other roles return 403. An authenticated Customer requesting another customer's existing booking receives 403 before delivery checks. A missing booking returns 404.
- **Path/query:** same validation as POST; query parameters are rejected.
- **Preconditions:** the same paid/editing/status checks as POST. Admin may download before receipt. Customer must additionally have completed `POST /api/bookings/{bookingId}/confirm-delivery` so the booking is `"Hoàn thành"`; otherwise return `409 DELIVERY_LOCKED`.
- An eligible booking with only a legacy URL has no active private archive and returns 404. Missing/unreadable files, invalid stored ZIP structure, or size/SHA-256 mismatch also return `404 NOT_FOUND`; never redirect to or fetch a legacy URL.
- **Success: `200 OK`, exact uploaded ZIP bytes**, streamed as an attachment, with these headers for GS-1025:

```http
Content-Type: application/zip
Content-Disposition: attachment; filename="GradStudio-GS-1025.zip"
Cache-Control: private, no-store
X-Content-Type-Options: nosniff
```

`Content-Length` is the stored byte count. The attachment filename uses the booking ID with unsafe characters replaced by underscores; it never uses an untrusted uploaded filename. Download does not alter booking, payment or conversation state.

### Shared archive errors

All errors detected before streaming use README's JSON envelope with `error.code`, `message` and `details` (array), without internal paths or stack traces. After response streaming starts, a connection failure may interrupt the download; it cannot be replaced with a JSON response.

| Status | Code | Condition |
| :--- | :--- | :--- |
| 400 | `VALIDATION_ERROR` | Invalid path/query; invalid/missing ZIP, filename, note or multipart fields. Field details identify `bookingId`, `query`, `archive` or `deliveryNote`. |
| 401 | `UNAUTHORIZED` | Missing/invalid/expired JWT or inactive account. |
| 403 | `FORBIDDEN` | Disallowed role, or Customer is not the owner. |
| 404 | `NOT_FOUND` | Unknown booking; eligible download has no active archive or stored bytes fail integrity checks. |
| 409 | `DELIVERY_LOCKED` | Unpaid final balance, incomplete editing, ineligible booking status, or Customer has not confirmed receipt. |
| 413 | `VALIDATION_ERROR` | Archive exceeds 104857600 bytes; details field is `archive`. |
| 500 | `INTERNAL_ERROR` | Unexpected storage/database failure. Failed uploads preserve the previous active delivery. |

### Manual binary example (independent of provider/network outcomes)

Use the logins at the start of this file. On a fresh **disposable** seed, GS-1025 already has applied final-payment evidence and completed editing: Admin may upload, Customer receives 409 before receipt, then confirms through the existing endpoint and downloads. If the earlier URL-delivery/confirmation examples have already run, GS-1025 is completed and can receive/download the ZIP directly; do not repeat confirmation solely for this example. No new checkout or provider result is fabricated.

The following commands are manual binary checks, not JSON contract-runner requests. Substitute captured JWTs locally; run from the repository root.

```sh
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1025/final-delivery/archive' \
  -H 'Authorization: Bearer {{token:thao}}' \
  -F 'archive=@client/public/assets/deliveries/gs-1025-final.zip;filename=album.zip;type=application/zip' \
  -F 'deliveryNote=Album hoàn thiện.'

# Fresh seed only: confirm receipt after the successful upload.
curl -i -X POST 'http://localhost:3001/api/bookings/GS-1025/confirm-delivery' \
  -H 'Authorization: Bearer {{token:linh}}'

curl --fail -D archive-headers.txt \
  -H 'Authorization: Bearer {{token:linh}}' \
  -o GradStudio-GS-1025.zip \
  'http://localhost:3001/api/bookings/GS-1025/final-delivery/archive'
```

Expect upload 200 with the protected URL/metadata, receipt 200 with the existing completion response, and download 200 with matching bytes and attachment headers. Check the downloaded ZIP offline and compare bytes to the input; an HTTP status alone does not establish integrity. The client uses shared Bearer authentication and a relative `/api` request for ZIP downloads, preserves legacy link behavior, offers retry on error and prevents duplicate submissions.

## Changes

- 2027-01-03 — Complete the missing private ZIP endpoint specifications: multipart validation/limits, roles/receipt checks, metadata/migration/storage, legacy compatibility, attachment headers, errors and a standalone binary example. This fills the incomplete 2027-01-02 entry without changing R1–R9/S1–S5 or seed/payment rules.

- 2027-01-02 — Requested direct ZIP downloads with legacy URL compatibility. Add private Admin ZIP upload and owner download below; optional `finalArchive` in booking detail/upload responses. Preserve existing URL/confirmation contracts, payments, statuses and fixtures.

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- Contract-check review — Include the full booking projection and paymentReconciliation in success responses; no API rule changed.

- 2026-12-22 — PATCH/reschedule and POST/cancel may receive the shared 503 RESOURCE_BUSY envelope with Retry-After: 2 when an ongoing reminder or another transaction holds a required lock for over 2 seconds. No booking mutation is committed by the refused request; retry explicitly after the holder finishes. Successful and business-conflict responses remain unchanged.

- 2026-12-22 — Document 04's structured slot suggestions on the first PATCH schedule-conflict detail so Admin can choose a new slot if availability changes after the preview.

- 2026-12-22 — Add `editingCompleted` to booking detail GET so the Admin form can explain the final delivery lock before submission. PATCH and POST delivery responses stay the same.

- 2026-12-22 — Provide the offline GS-1025 ZIP used in the delivery examples and document both request fields covered by validation.

- 2026-12-22 — Expose the persisted delivery note in GET booking detail so both roles can read it after reload. Document how PATCH preserves or clears the optional note.

- 2026-12-22 — Add the photographyCompleted boolean to booking detail GET for G9. Separate the photography prerequisite from the payment lock message so wording edits cannot change selection eligibility.

- 2026-12-13 — Correct the preceding lastPaymentError clarification to use the latest processed session, including its null failure reason on success, matching 06's success-clears-error rule. Define stable timestamp ties and keep pending attempts from erasing the prior processed result.

- 2026-12-13 — Clarify GET/POST booking projections of persisted applied payments, held deposits, failure reasons and Admin-only reconciliation evidence already defined by 06. Late receipts remain separate from applied booking money; exact wire amounts preserve bigint precision. No payment mutation, refund workflow or schema change is added; offline refund notes remain unsupported.

- 2026-12-12 — Confirm no count-only PATCH and retain all current required/optional fields. Align payment-lock expiry and illustrative payment expiry placeholders with real time and reschedule/cancel with preserved, disabled reminder history; move editing task dates with the shoot date. These are team decisions, not reasons to relax R3/R6/R7 guards.

- 2026-12-11 — Add in-file logins, inquiry/proposal setup, pre-agreement 409 and acceptance before creating GS-1024, so this file runs from a fresh seed. Add ignored money/owner/status overrides, ownership (including staff3 upload to GS-1024), reschedule-clash and delivery-order refusals, protected preview URL and atomic confirmation requirements for R2–R6/R8/S4. Keep the existing full-schedule PATCH schema; count-only PATCH remains a team decision.

- 2026-12-02 — Bổ sung `proposalId` vào ví dụ GET GS-1024 và ba trường trạng thái thanh toán vào ví dụ PATCH GS-1027 vì `contract-check.mjs` phát hiện các trường này có trong phản hồi mock nhưng thiếu trong ví dụ.
