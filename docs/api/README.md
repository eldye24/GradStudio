# GradStudio REST API Contract

This directory defines the canonical REST API contract for **GradStudio** (CSC13008 PA#3). All frontend clients and mock server implementations must strictly adhere to the endpoints, field names, status labels, error payloads, and sequential workflows documented here.

> **PA#3 sample date:** The mock permits the fixed assignment date `2026-10-24` even when grading takes place later. Date and opening-hour validation still applies. Document any actual Product Owner decisions relied on in `FRONTEND.md`.

## 1. Base Path & Media Type

- **Base Path:** `/api`
- **Media types:** JSON requests and responses use `application/json; charset=utf-8`. Preview uploads use `multipart/form-data`.
- **Timestamps:** ISO-8601 UTC strings (`YYYY-MM-DDTHH:mm:ssZ`), dates in `YYYY-MM-DD`, and 24-hour local studio times in `HH:mm` (`Asia/Ho_Chi_Minh`).
- **Currency:** Integer values in Vietnamese Dong (`VND`), e.g. `1800000` (`1.800.000đ`).

## 2. Authentication

Protected endpoints require a Bearer token in the `Authorization` header:

```http
Authorization: Bearer <token>
```

In examples across this contract, token placeholders correspond directly to the demo accounts defined in `FRONTEND.md`:

| Placeholder | Role | Demo User | Email |
| :--- | :--- | :--- | :--- |
| `{{token:linh}}` | `Customer` | Nguyễn Thúy Linh | `linh@gradstudio.test` |
| `{{token:han}}` | `Customer` | Hân | `han@gradstudio.test` |
| `{{token:thao}}` | `Admin` | Thảo | `thao@gradstudio.test` |
| `{{token:mai}}` | `Staff` | Mai (Make-up Artist) | `mai@gradstudio.test` |
| `{{token:tuan}}` | `Staff` | Tuấn (Photographer) | `tuan@gradstudio.test` |
| `{{token:superadmin}}` | `Superadmin` | System Superadmin | `superadmin@gradstudio.test` |

Public endpoints (such as `POST /api/auth/login` and `/api/catalog/*`) do not require an `Authorization` header. PA#3 tokens are stable across mock restarts. The client sends its Bearer token whenever signed in, including on public reads.

## 3. Canonical Domain Statuses

Status strings must match exact casing and diacritics across all requests, responses, and UI state transitions:

- **Conversation `status` (100% automatic transitions; Admin cannot edit manually):**
  - `"Chưa trả lời"` — Customer initiated chat/inquiry; no Admin reply yet.
  - `"Đang tư vấn"` — Admin replied or proposed a schedule slot (or invalidated a previously accepted proposal by sending a new one).
  - `"Đã chốt lịch"` — Customer accepted the active schedule proposal (remains `"Đã chốt lịch"` even if the linked booking is later cancelled).
  - `"Hoàn thành"` — Linked booking reached `"Hoàn thành"` after customer confirmed delivery ("Nhận ảnh").
- **Booking `status`:**
  - `"Chờ cọc 30%"` — Booking created from an accepted schedule proposal; awaiting 30% deposit (or deposit held due to slot conflict).
  - `"Đã đặt lịch"` — 30% deposit succeeded and slot is confirmed.
  - `"Hoàn thành"` — Remaining 70% paid, final edited photos uploaded, and customer clicked "Nhận ảnh".
  - `"Đã hủy"` — Booking cancelled by Admin.
- **Staff Task `status`:**
  - `"Chưa bắt đầu"` — Task created and assigned, not started yet.
  - `"Đang làm"` — Staff is actively executing the task.
  - `"Hoàn thành"` — Staff finished the task.
- **Payment Session `status`:**
  - `"Chờ thanh toán"` — Checkout session created and within its active timeout window (`expiresAt`).
  - `"Đã thanh toán"` — Payment gateway callback confirmed successful payment.
  - `"Thất bại"` — Payment gateway callback failed or session expired past `expiresAt`.
- **Reminder `emailStatus`:**
  - `"Chưa gửi"` — Reminder scheduled, email not sent yet.
  - `"Đã gửi"` — Reminder email sent.
  - `"Gửi lỗi"` — Email delivery failed; reminder remains visible in customer account.
  - `"Đã hủy"` — Unsent reminder cancelled due to booking reschedule or booking cancellation.

## 4. Unified Error Format & Error Codes

Every `4xx` and `5xx` response across `/api` returns the following single JSON envelope:

```json
{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Human-readable summary of what went wrong.",
    "details": [
      {
        "field": "fieldName",
        "message": "Specific validation failure message for this field."
      }
    ]
  }
}
```

- `error.code` (`string`, required): Machine-readable uppercase error identifier from the canonical table below.
- `error.message` (`string`, required): Concise human-readable summary.
- `error.details` (`array<object>`, required): Field-level error descriptions `{ "field": string, "message": string }`. Always present; returns `[]` when not tied to specific input fields. Use the property name, dot paths for nested fields (for example `shootSlot.endTime`), and zero-based bracket indices for array entries (for example `photos[0]`). On a 400, include one message per invalid field.

### Canonical `error.code` Registry

| `error.code` | Typical HTTP Status | Description |
| :--- | :--- | :--- |
| `VALIDATION_ERROR` | `400` | Missing required fields, invalid date/time/email/URL format, or out-of-range values. |
| `OUTSIDE_BUSINESS_HOURS` | `400` | Requested time window falls outside configured weekday (Mon–Fri) or weekend (Sat–Sun) studio opening hours. |
| `PHOTO_SELECTION_EMPTY` | `400` | Customer submitted `0` photos (`[]`) when saving selected photos for retouching. |
| `PHOTO_LIMIT_EXCEEDED` | `400` | Customer selected more photos than `booking.editedPhotoLimit`. |
| `UNAUTHORIZED` | `401` | Missing, malformed, or invalid Bearer token. |
| `INVALID_CREDENTIALS` | `401` | Incorrect email/password or locked Admin account on login. |
| `FORBIDDEN` | `403` | Authenticated user lacks required role or does not own the target resource. |
| `NOT_FOUND` | `404` | Target resource ID does not exist. |
| `SCHEDULE_CONFLICT` | `409` | A make-up artist, photographer or room reservation overlaps on a half-open interval `[startTime, endTime)`. |
| `PROPOSAL_EXPIRED` | `409` | Customer attempted to respond to a schedule proposal superseded by a newer proposal. |
| `PROPOSAL_NOT_ACCEPTED` | `409` | Admin attempted to create a booking before a valid proposal was accepted. |
| `BOOKING_ALREADY_EXISTS` | `409` | Conversation already has a linked booking (1-to-1 limit). |
| `INVALID_STATE_TRANSITION` | `409` | Action disallowed in current resource state (e.g., editing `soLuongNguoi` after deposit, rescheduling while `"Chụp ảnh"` is `"Đang làm"`, or cancelling a `"Hoàn thành"` booking). |
| `PENDING_PAYMENT_BLOCK` | `409` | The caller attempted another checkout, a reschedule or a cancellation while an active `"Chờ thanh toán"` session has not yet expired. |
| `PAYMENT_WINDOW_EXPIRED` | `409` | Payment callback arrived after the session's `expiresAt` timeout timestamp. |
| `DUPLICATE_PAYMENT` | `409` | Customer attempted to pay a deposit or final 70% phase that was already paid. |
| `PHOTO_SELECTION_LOCKED` | `409` | Customer attempted to modify selected photos after the remaining 70% payment succeeded. |
| `DELIVERY_LOCKED` | `409` | Admin attempted to attach `finalFileUrl` before remaining 70% is paid AND `"Chỉnh ảnh"` task is `"Hoàn thành"`. |
| `TASK_LOCKED` | `409` | The parent booking was cancelled, make-up or photography is locked after final payment, or editing is blocked by unmet prerequisites or an attached final link. |
| `EMAIL_ALREADY_EXISTS` | `409` | Email address is already registered when creating a new Admin account. |
| `INTERNAL_ERROR` | `500` | The mock is in error mode, or an unexpected server error occurred. |

## 5. HTTP Status Codes

| Status Code | Meaning | When Used |
| :--- | :--- | :--- |
| `200 OK` | Request succeeded | Standard read (`GET`), update (`PATCH`/`PUT`), action (`POST` login, logout, check, respond, callback, confirm), or routing a message or inquiry into an existing conversation. |
| `201 Created` | Resource created | Creating a new conversation (`POST /api/conversations`), chat message, proposal, booking, payment session, preview batch, or Admin account. |
| `400 Bad Request` | Validation or business rule error | Missing/invalid fields, outside business hours (`OUTSIDE_BUSINESS_HOURS`), empty photo selection (`PHOTO_SELECTION_EMPTY`), exceeding photo limit (`PHOTO_LIMIT_EXCEEDED`). |
| `401 Unauthorized` | Authentication failed or missing | Missing `Authorization` header, invalid Bearer token, wrong login credentials, or locked Admin account. |
| `403 Forbidden` | Insufficient role or ownership | Authenticated user lacks required role or accesses another user's private resource. |
| `404 Not Found` | Resource does not exist | Unknown `packageId`, `conversationId`, `proposalId`, `bookingId`, `sessionId`, `taskId`, or `accountId`. |
| `409 Conflict` | State, timing, or resource conflict | Staff/room schedule overlap (`SCHEDULE_CONFLICT`), expired proposal (`PROPOSAL_EXPIRED`), unaccepted proposal (`PROPOSAL_NOT_ACCEPTED`), active payment lock (`PENDING_PAYMENT_BLOCK`), expired payment window (`PAYMENT_WINDOW_EXPIRED`), duplicate payment (`DUPLICATE_PAYMENT`), locked photo selection/delivery/task (`PHOTO_SELECTION_LOCKED`, `DELIVERY_LOCKED`, `TASK_LOCKED`), or duplicate email. |
| `500 Internal Server Error` | Server error | All API endpoints except sign-in return the shared error envelope with `INTERNAL_ERROR` in mock error mode. |

## 6. Endpoint Index

| Order | Method | Path | Allowed Roles | Flow | Spec File |
| :--- | :--- | :--- | :--- | :--- | :--- |
| 1 | `POST` | `/api/auth/login` | Public | G2 | `01-auth.md` |
| 2 | `GET` | `/api/auth/me` | `Customer`, `Admin`, `Staff`, `Superadmin` | G2 | `01-auth.md` |
| 3 | `POST` | `/api/auth/logout` | `Customer`, `Admin`, `Staff`, `Superadmin` | G2 | `01-auth.md` |
| 4 | `GET` | `/api/catalog/services` | Public | G1 | `02-catalog.md` |
| 5 | `GET` | `/api/catalog/packages/{packageId}` | Public | G1 | `02-catalog.md` |
| 6 | `GET` | `/api/catalog/gallery` | Public | G1 | `02-catalog.md` |
| 7 | `GET` | `/api/catalog/reviews` | Public | G1 | `02-catalog.md` |
| 8 | `POST` | `/api/conversations` | `Customer` | G3 | `03-chat.md` |
| 9 | `GET` | `/api/conversations` | `Customer`, `Admin` | G3, G4 | `03-chat.md` |
| 10 | `GET` | `/api/conversations/{conversationId}` | `Customer`, `Admin` | G3, G4 | `03-chat.md` |
| 11 | `POST` | `/api/conversations/{conversationId}/messages` | `Customer`, `Admin` | G3, G4 | `03-chat.md` |
| 12 | `POST` | `/api/conversations/{conversationId}/proposals` | `Admin` | G5 | `03-chat.md` |
| 13 | `POST` | `/api/conversations/{conversationId}/proposals/{proposalId}/respond` | `Customer` | G6 | `03-chat.md` |
| 14 | `POST` | `/api/schedule/check` | `Admin` | G5, G10 | `04-schedule.md` |
| 15 | `GET` | `/api/schedule/availability` | `Admin` | G5, G10 | `04-schedule.md` |
| 16 | `POST` | `/api/bookings` | `Admin` | G6 | `05-bookings.md` |
| 17 | `GET` | `/api/bookings` | `Customer`, `Admin` | G7, G10 | `05-bookings.md` |
| 18 | `GET` | `/api/bookings/{bookingId}` | `Customer`, `Admin`, `Staff` | G7, G8, G9, G10 | `05-bookings.md` |
| 19 | `PATCH` | `/api/bookings/{bookingId}` | `Admin` | G10 | `05-bookings.md` |
| 20 | `POST` | `/api/bookings/{bookingId}/cancel` | `Admin` | G10 | `05-bookings.md` |
| 21 | `PUT` | `/api/bookings/{bookingId}/selected-photos` | `Customer` | G9 | `05-bookings.md` |
| 22 | `PATCH` | `/api/bookings/{bookingId}/final-delivery` | `Admin` | G10 | `05-bookings.md` |
| 23 | `POST` | `/api/bookings/{bookingId}/confirm-delivery` | `Customer` | G9 | `05-bookings.md` |
| 24 | `POST` | `/api/payments/checkout` | `Customer` | G7, G9 | `06-payments.md` |
| 25 | `POST` | `/api/payments/callback` | `Customer` (own session, test gateway) | G7, G9 | `06-payments.md` |
| 26 | `GET` | `/api/payments/{sessionId}` | `Customer`, `Admin` | G7, G9, G10 | `06-payments.md` |
| 27 | `GET` | `/api/reminders` | `Customer`, `Admin` | G7 | `07-reminders.md` |
| 28 | `GET` | `/api/staff/tasks` | `Staff` | G8 | `08-staff.md` |
| 29 | `PATCH` | `/api/staff/tasks/{taskId}` | `Staff` | G8 | `08-staff.md` |
| 30 | `POST` | `/api/bookings/{bookingId}/previews` | `Staff` | G8 | `08-staff.md` |
| 31 | `GET` | `/api/admin/accounts` | `Superadmin` | G11 | `09-admin.md` |
| 32 | `POST` | `/api/admin/accounts` | `Superadmin` | G11 | `09-admin.md` |
| 33 | `PATCH` | `/api/admin/accounts/{accountId}/status` | `Superadmin` *(Optional)* | G11 | `09-admin.md` |
| 34 | `GET` | `/api/admin/settings` | `Superadmin`, `Admin` | G11 | `09-admin.md` |
| 35 | `PUT` | `/api/admin/settings` | `Superadmin` | G11 | `09-admin.md` |
## 7. Sequential Example Fixtures

Run the request examples from top to bottom in files `01` through `09` against one freshly started mock. The numbered endpoint index is a reference. The physical order of request examples, including checkout retries in the callback section, is the execution order. The normal mock mutates in-memory state. It does not reset between requests.

| Record | Initial state and use |
| :--- | :--- |
| `conv_1024` / `prop_1024_1` / `GS-1024` | Created by the examples in that order. Linh has no open unbooked thread at startup. The new booking starts with no tasks, reminders or previews. After the failed deposit and successful retry in `06`, the mock creates the Mai and Tuấn assignments and a reminder. In `08`, Tuấn completes `task_1024_shoot`, gets a lock response when trying to start `task_1024_edit` before photo selection and final payment, and uploads one preview. |
| `conv_1022` / `prop_1022_1` | Hân's separate unbooked thread in `Đang tư vấn` with a pending proposal for the rejection example. |
| `GS-1023` / `conv_1023` | Linh's confirmed booking on a date with no conflict with GS-1024. Its linked `Đã chốt lịch` conversation starts with `inquiry: null` and Linh's latest seeded message, so the first text example in `03` routes there. Photography is complete, the deposit is paid, the balance is unpaid and the selection is empty. The examples select `prv_01` and `prv_02` in `05` and pay the balance in `06`. The booking supports direct-entry routes at startup. |
| `GS-1025` | Linh's separate booking, fully paid with completed photography and editing, a linked conversation, an existing selection and no final link. The examples attach the final link and mark it complete in `05`. Tuấn's photography task `task_1025_shoot` still exists and is locked in `08`. |
| `GS-1027` | Separate confirmed booking with no active payment and photography not started. The examples first move it from 25/10 to a free slot on 26/10, then cancel it. |

The mock uses the documented IDs for objects created by these examples and allocates a distinct ID for every new payment attempt. Use the mock's current clock to create and expire sessions. The timestamp values in the HTTP examples are illustrative, so a session created during grading stays usable for 15 minutes from creation. Serve the named preview and final delivery assets locally in the client build. Include the PNG named in the upload example as a mock fixture.

Use the same demo accounts in mock data and `FRONTEND.md`, including Hân for the rejected proposal. The seed holds Mai busy on `2026-10-24` from `08:00` to `12:00` and leaves the accepted afternoon schedule available. Seed bookings used for later-stage examples occupy other dates or non-overlapping resources. The newly confirmed GS-1024 reminder starts as `"Chưa gửi"`.

In empty mode, every response array is empty, including nested arrays. Single resources still return an object. Normal responses arrive after about 150 ms and slow responses after about 2 s.

---

## Changes
