# GradStudio REST API Contract

This directory defines the canonical REST API contract for **GradStudio** (CSC13008 PA#4). The real Express server and frontend clients must strictly adhere to the endpoints, field names, status labels, error payloads, and sequential workflows documented here.

This is the target PA#4 contract, not a statement that the unchanged mock, client, seed or backend already implements these requirements. VNPay sandbox deposit/final-payment acceptance was confirmed by the implementer on 2026-12-23; see section 9 and BACKEND.md section 8 for evidence scope and submission preparation.

> **PA#4 clock:** Keep the fixed story date `2026-10-24`. Only booking/schedule/reminder business time uses `APP_NOW` (example `2026-10-23T14:00:00+07:00`). JWT issuance/expiry and payment session creation/expiry/processing use real time. VNPay CreateDate/ExpireDate/PayDate use GMT+7 real time; API payment timestamps serialize in UTC. Never freeze or extend a checkout by changing APP_NOW. Existing permission to use past/same-day dates is retained; introducing a new restriction needs a team decision and contract change. Cite relied-on public Product Owner decisions in `BACKEND.md`.

## 1. Base Path & Media Type

- **Base Path:** `/api`
- **Media types:** JSON requests and responses use `application/json; charset=utf-8`. Preview and private final-ZIP uploads use `multipart/form-data`; authenticated final-ZIP downloads return `application/zip` attachments (05).
- **Timestamps:** ISO-8601 UTC strings (`YYYY-MM-DDTHH:mm:ssZ`), dates in `YYYY-MM-DD`, and 24-hour local studio times in `HH:mm` (`Asia/Ho_Chi_Minh`).
- **Currency:** Integer values in Vietnamese Dong (`VND`), e.g. `1800000` (`1.800.000đ`).

## 2. Authentication

Protected endpoints require a Bearer token in the `Authorization` header:

```http
Authorization: Bearer <token>
```

In examples across this contract, token placeholders correspond directly to the demo accounts defined below (and to be documented in `BACKEND.md`):

| Placeholder | Role | Demo User | Email |
| :--- | :--- | :--- | :--- |
| `{{token:linh}}` | `Customer` | Nguyễn Thúy Linh | `linh@gradstudio.test` |
| `{{token:customer2}}` | `Customer` | Customer 2 | `customer2@gradstudio.test` |
| `{{token:staff3}}` | `Staff` | Staff 3 (not assigned to Linh's bookings) | `staff3@gradstudio.test` |
| `{{token:han}}` | `Customer` | Hân | `han@gradstudio.test` |
| `{{token:thao}}` | `Admin` | Thảo | `thao@gradstudio.test` |
| `{{token:mai}}` | `Staff` | Mai (Make-up Artist) | `mai@gradstudio.test` |
| `{{token:tuan}}` | `Staff` | Tuấn (Photographer) | `tuan@gradstudio.test` |
| `{{token:superadmin}}` | `Superadmin` | System Superadmin | `superadmin@gradstudio.test` |

Public endpoints (such as `POST /api/auth/login` and `/api/catalog/*`) do not require an `Authorization` header. Tokens are real JWTs signed with `JWT_SECRET`, expire within 24 hours of real issuance, and are verified with an explicit algorithm allowlist. Missing, edited, expired, wrong-secret and `alg:none` tokens return `401 UNAUTHORIZED`. Roles are taken from verified tokens, never request bodies. Every protected request also checks that the referenced account still exists and is active; deleted/inactive accounts receive 401 UNAUTHORIZED even with a valid JWT. Logout clears client auth; no JWT denylist is implemented. An active account's copied JWT remains usable until expiry or secret change; account locking prevents protected requests immediately through the active-account check. Missing/empty `JWT_SECRET` stops startup; no hard-coded fallback is allowed. Passwords are hashed, never stored in plaintext. All listed demo accounts use `password123` in the seed; these are non-secret grading accounts. Hân is an additional fixture, not a replacement for `customer2`. The client sends its Bearer token whenever signed in, including on public reads.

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
  - `"Đã thanh toán"` — Server verified successful payment with VNPay sandbox using the signed browser return as specified in `06-payments.md`.
  - `"Thất bại"` — Verified provider result failed/cancelled, or an unprocessed session expired past `expiresAt`; this does not itself change the booking state.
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
| `VALIDATION_ERROR` | `400`, `413` for oversized uploads | Missing required fields, invalid date/time/email/URL format, or out-of-range values. |
| `OUTSIDE_BUSINESS_HOURS` | `400` | Requested time window falls outside configured weekday (Mon–Fri) or weekend (Sat–Sun) studio opening hours. |
| `PHOTO_SELECTION_EMPTY` | `400` | Customer submitted `0` photos (`[]`) when saving selected photos for retouching. |
| `PHOTO_LIMIT_EXCEEDED` | `400` | Customer selected more photos than `booking.editedPhotoLimit`. |
| `UNAUTHORIZED` | `401` | Missing, malformed, invalid or expired Bearer JWT. |
| `INVALID_CREDENTIALS` | `401` | Incorrect email/password or locked Admin account on login. |
| `FORBIDDEN` | `403` | Authenticated user lacks required role or does not own the target resource. |
| `NOT_FOUND` | `404` | Target resource ID does not exist. |
| `SCHEDULE_CONFLICT` | `409` | A make-up artist, photographer or room reservation overlaps on a half-open interval `[startTime, endTime)`. |
| `PROPOSAL_EXPIRED` | `409` | Customer attempted to respond to a schedule proposal superseded by a newer proposal. |
| `PROPOSAL_NOT_ACCEPTED` | `409` | Admin attempted to create a booking before a valid proposal was accepted. |
| `BOOKING_ALREADY_EXISTS` | `409` | Conversation already has a linked booking (1-to-1 limit). |
| `INVALID_STATE_TRANSITION` | `409` | Action disallowed in current resource state (e.g., editing `soLuongNguoi` after deposit, rescheduling while `"Chụp ảnh"` is `"Đang làm"`, or cancelling a `"Hoàn thành"` booking). |
| `PENDING_PAYMENT_BLOCK` | `409` | The caller attempted another checkout, a reschedule or a cancellation while an active `"Chờ thanh toán"` session has not yet expired. |
| `PAYMENT_WINDOW_EXPIRED` | `409` | Unprocessed checkout result arrived after `expiresAt`; independently verified captured funds still require reconciliation (06). |
| `DUPLICATE_PAYMENT` | `409` | Customer attempted to pay a deposit or final 70% phase that was already paid. |
| `PHOTO_SELECTION_LOCKED` | `409` | Customer attempted to modify selected photos after the remaining 70% payment succeeded. |
| `DELIVERY_LOCKED` | `409` | Final delivery requires remaining 70% paid, completed editing and an eligible booking status. Archive download by Customer additionally requires confirmed receipt; see 05 for URL/ZIP status rules. |
| `TASK_LOCKED` | `409` | The parent booking was cancelled, make-up or photography is locked after final payment, or editing is blocked by unmet prerequisites or an attached final link. |
| `EMAIL_ALREADY_EXISTS` | `409` | Email address is already registered when creating a new Admin account. |
| `PAYMENT_SIGNATURE_INVALID` | `400` | VNPay checksum does not verify; nothing is settled. |
| `PAYMENT_AMOUNT_MISMATCH` | `400` | Signed amount differs from immutable server session amount. |
| `PAYMENT_MERCHANT_MISMATCH` | `400` | Signed TmnCode differs from configured/session merchant. |
| `PAYMENT_REFERENCE_MISMATCH` | `409` | Signed reference/order/transaction binding conflicts with a persisted session or transaction. |
| `PAYMENT_RECONCILIATION_REQUIRED` | `409` | Further checkout blocked by captured funds or provider review risk requiring offline reconciliation. |
| `INTERNAL_ERROR` | `500` | Unexpected server error; no stack traces, queries or secrets in responses. |
| `RESOURCE_BUSY` | `503` | Database lock contention exceeded the bounded wait. Retry the operation after the `Retry-After: 2` seconds response header; the refused transaction is rolled back. |

## 5. HTTP Status Codes

| Status Code | Meaning | When Used |
| :--- | :--- | :--- |
| `200 OK` | Request succeeded | Standard read (`GET`), update (`PATCH`/`PUT`), action (`POST` login, logout, check, respond, callback, confirm), or routing a message or inquiry into an existing conversation. |
| `201 Created` | Resource created | Creating a new conversation (`POST /api/conversations`), chat message, proposal, booking, payment session, preview batch, or Admin account. |
| `400 Bad Request` | Validation or business rule error | Missing/invalid fields, outside business hours (`OUTSIDE_BUSINESS_HOURS`), empty photo selection (`PHOTO_SELECTION_EMPTY`), exceeding photo limit (`PHOTO_LIMIT_EXCEEDED`). |
| `401 Unauthorized` | Authentication failed or missing | Missing `Authorization` header, invalid Bearer token, wrong login credentials, or locked Admin account. |
| `403 Forbidden` | Insufficient role or ownership | Authenticated user lacks required role or accesses another user's private resource. |
| `404 Not Found` | Resource does not exist | Unknown `packageId`, `conversationId`, `proposalId`, `bookingId`, `sessionId`, `taskId`, `photoId`, or `accountId`. |
| `409 Conflict` | State, timing, or resource conflict | Staff/room schedule overlap (`SCHEDULE_CONFLICT`), expired proposal (`PROPOSAL_EXPIRED`), unaccepted proposal (`PROPOSAL_NOT_ACCEPTED`), active payment lock (`PENDING_PAYMENT_BLOCK`), expired payment window (`PAYMENT_WINDOW_EXPIRED`), duplicate payment (`DUPLICATE_PAYMENT`), locked photo selection/delivery/task (`PHOTO_SELECTION_LOCKED`, `DELIVERY_LOCKED`, `TASK_LOCKED`), or duplicate email. |
| `413 Payload Too Large` | Upload exceeds a limit | `VALIDATION_ERROR` envelope; `details` may identify only `photos` if parsing stopped at the limit. |
| `500 Internal Server Error` | Server error | Unexpected errors on any API endpoint use `INTERNAL_ERROR`; malformed input must not become 500. |
| `503 Service Unavailable` | Temporary resource contention | PostgreSQL lock wait exceeds 2 seconds, including booking mutations waiting for an SMTP reminder. Returns `RESOURCE_BUSY`, a safe retry message, `details: []`, and `Retry-After: 2`. Other database failures are not classified as contention. |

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
| 22a | `POST` | `/api/bookings/{bookingId}/final-delivery/archive` | `Admin` | G10 | `05-bookings.md` |
| 22b | `GET` | `/api/bookings/{bookingId}/final-delivery/archive` | `Admin, Customer` (owner, completed) | G9, G10 | `05-bookings.md` |
| 23 | `POST` | `/api/bookings/{bookingId}/confirm-delivery` | `Customer` | G9 | `05-bookings.md` |
| 24 | `POST` | `/api/payments/checkout` | `Customer` | G7, G9 | `06-payments.md` |
| 25 | `POST` | `/api/payments/callback` | `Customer` (owner resolved by signed VNPay reference; active account) | G7, G9 | `06-payments.md` |
| 25a | `GET` | `/api/payments/pending/{bookingId}/{phase}` | `Customer` (booking owner only) | G7, G9 | `06-payments.md` |
| 26 | `GET` | `/api/payments/{sessionId}` | `Customer`, `Admin` | G7, G9, G10 | `06-payments.md` |
| 27 | `GET` | `/api/reminders` | `Customer`, `Admin` | G7 | `07-reminders.md` |
| 28 | `GET` | `/api/staff/tasks` | `Staff` | G8 | `08-staff.md` |
| 29 | `PATCH` | `/api/staff/tasks/{taskId}` | `Staff` | G8 | `08-staff.md` |
| 30 | `POST` | `/api/bookings/{bookingId}/previews` | `Staff` | G8 | `08-staff.md` |
| 31 | `GET` | `/api/admin/accounts` | `Superadmin` | G11 | `09-admin.md` |
| 32 | `POST` | `/api/admin/accounts` | `Superadmin` | G11 | `09-admin.md` |
| 33 | `PATCH` | `/api/admin/accounts/{accountId}/status` | `Superadmin` | G11 | `09-admin.md` |
| 34 | `GET` | `/api/admin/settings` | `Superadmin`, `Admin` | G11 | `09-admin.md` |
| 35 | `PUT` | `/api/admin/settings` | `Superadmin` | G11 | `09-admin.md` |
| 36 | `GET` | `/api/bookings/{bookingId}/previews/{photoId}` | `Customer` (owner), `Admin`, `Staff` (assigned) | G8, G9 | `08-staff.md` |
## 7. Independent Example Fixtures

Before **each** contract file and each BACKEND check, stop the server, seed again, then start it. Execute the file's prerequisite requests and labelled Example requests in order. Generic Success/Error Response sections describe schemas or alternatives; they are not extra requests to execute. A file must never depend on mutations made by another file.

- Capture each login's real `token` as `{{token:<name>}}`. Never manufacture a demo JWT.
- Deterministic story IDs (`conv_1024`, `prop_1024_1`, `GS-1024`) are the seed/allocation contract for the first corresponding creation on a fresh seed. Capture other generated IDs, session IDs, upload IDs and URLs from responses; no payment attempt reuses a session ID.
- Timestamps in older examples illustrate serialization, not fixed server time. Generated booking/reminder timestamps use the business clock; JWT and all payment-session timestamps use real time. `{{createdAt}}` and `{{expiresAt}}` denote actual returned values. A JSON block containing `...` is a response schematic, not literal JSON or an executable example.
- Seeded paid bookings below are declared historical fixtures, not evidence of a real sandbox transaction and not an API for marking arbitrary bookings paid. New payment success must be verified with the provider.

| Record | Required fresh-seed state and independent use |
| :--- | :--- |
| `conv_1024` / `prop_1024_1` / `GS-1024` | Absent initially. Linh has no open unbooked thread. Files 03, 05 and 06 include their own creation prerequisites as needed. New GS-1024 has no reservation, tasks, reminders or previews until a verified deposit confirms free resources. |
| `conv_1022` / `prop_1022_1` | Hân's separate unbooked thread, `Đang tư vấn`, pending proposal; used for the rejection example in 03. |
| `customer2` | Own separate conversation (at least one), unrelated to Linh. No ownership of GS-1023/1024/1025/1027 or their messages, photos or payments. Lists may include only this customer's data. |
| `staff3` | No assignment to GS-1023/1024/1025/1027 or their tasks. |
| `GS-1023` / `conv_1023` | Linh, 22/10/2026; Mai 08:00–09:00, Tuấn/Phòng B 09:00–11:00. Confirmed, photography complete, deposit paid, balance unpaid, selection empty, previews `prv_01` and `prv_02`. Linked conversation has `inquiry: null` and Linh's latest seeded message, for 03 text routing. File 06 saves its own selection before final checkout. |
| `GS-1025` | Linh, 21/10/2026; Mai 13:00–14:00, Tuấn/Phòng B 14:00–16:00. Confirmed, fully paid, photography/editing complete, preview `prv_1025_01` selected, no final link. File 05 attaches link and completes it; file 08 uses locked `task_1025_shoot` independently. |
| `GS-1027` / `conv_1027` | Linh, 25/10/2026; Mai 09:00–10:00, Tuấn/Phòng B 10:00–12:00. Confirmed, deposit paid, balance unpaid, no active session, empty selection/gallery. Assigned `task_1027_makeup`, `task_1027_shoot`, `task_1027_edit`; first two not started; `task_1027_edit` also dated `2026-10-25`, null start/end/location, `Chưa bắt đầu`, locked until selection and final payment. Tuấn's date-filtered list includes both shoot and editing tasks. File 05 reschedules then cancels; file 08 independently completes photography/uploads. |
| `rem_1027_1` | GS-1027 reminder, anchor 25/10/2026 09:00, lead 24 h, `scheduledSendAt: 2026-10-24T02:00:00Z`, `Chưa gửi`, `sentAt: null`, `isCurrent: true`. File 07 reads it before it is due at the example clock. |

Seed Mai busy on 24/10/2026 08:00–12:00 and leave Mai 13:00–14:00 and Tuấn/Phòng B 14:00–16:00 free. Each newly confirmed booking blocks only its required half-open intervals. Data persists across restarts without seed. `npm run seed` restores the same initial state on empty or seeded databases; it is not run automatically on startup.

Private previews are stored outside `server/src`, under `UPLOAD_DIR`, and opened only through the authenticated `/api/bookings/{bookingId}/previews/{photoId}` route defined in 08. Seeded previews must also have real image bytes under UPLOAD_DIR and protected URLs (GS-1023/prv_01, GS-1023/prv_02 and GS-1025/prv_1025_01); metadata alone is insufficient. They are not public client build assets. Public portfolio images remain public. The PNG at `mock/data/preview-sample.png` may be used as an upload input fixture; accepted bytes must actually be stored. The public demonstration ZIP at `client/public/assets/deliveries/gs-1025-final.zip` contains a non-personal illustration and opens offline. Use the URL `/assets/deliveries/gs-1025-final.zip` with GS-1025 from a fresh seed. Its applied seed payment evidence supports the delivery demo.

## 8. Validation and security shared by every endpoint

- Validate body, path and query before use: required fields, types, limits, enums, real calendar dates and valid local times. A syntactically valid but nonexistent resource ID returns 404; a malformed value returns 400. IDs must be non-empty strings; do not invent a stricter ID pattern for existing identifiers. Foreign photo IDs in a selection remain the documented 400 field error.
- Reject or ignore unknown fields at every nesting level, never mass-assign them. To keep examples deterministic, payloads that try to supply server-controlled money, booking status, owner or role are ignored as overrides; a booking-status-only PATCH still gets 400 for missing required schedule fields. Optional fields may be omitted. No request body supplies trusted identity or authorization.
- Use one error handler and the envelope in section 4, including JSON parse failures and Multer errors. A 400 has one message per invalid field (nested dot paths and array indices); malformed JSON uses field `body`. Non-field errors retain `details: []`. No stack traces or secrets.
- Validate query scalars as scalars, not arrays/objects (including repeated scalar keys). Numeric query limits accept a decimal integer within the specified bounds; reject fractions and nonnumeric strings. Filter/sort identifiers use allowlists; all request-derived database values are parameterized. Injection-like input must not bypass authentication, widen results or cause 500 (S1).
- Enforce role plus ownership/assignment for lists, reads, mutations and image bytes. Existing per-endpoint 403 responses are retained; an unknown resource returns 404. Authenticate before returning private data. Refusals leave booking state, paid flags, jobs, reservations and files unchanged (S4). A cryptographically verified capture discrepancy may append a reconciliation/audit record as explicitly defined in 06; it never authorizes booking settlement.
- Prefer same-origin `/api` proxying. Never return `Access-Control-Allow-Origin: *` or reflect `http://attacker.example`; if CORS is used, only the configured `CORS_ORIGIN` is allowed (S3).
- No secrets in contract examples, source or Git history. `.env` and `marking.env` never enter Git; missing `JWT_SECRET` prevents startup (S2).

## 9. Confirmed PA#4 decisions and outstanding verification

These decisions were supplied by the team on 2026-12-12; they clarify implementation, not rubric requirements. Historical Changes entries below record earlier open questions and do not override this section.

| Subject | Agreed contract |
| :--- | :--- |
| Gateway | VNPay sandbox PAY 2.1.0 for deposit and final payment; server verifies HMAC-SHA512 browser return. No IPN/webhook dependency. See 06 for official sources, fields, encoding and settlement checks. |
| Browser return | `http://localhost:4173/payment/vnpay-return`; client submits the unmodified query via relative `POST /api/payments/callback`. Server resolves booking/session from signed vnp_TxnRef. The booking result path remains a separate local destination returned by the API. |
| Clocks | APP_NOW only for booking/schedule/reminder business time; real time for JWT and payment creation, processing and expiry. |
| Reminders | `npm run reminders`; each run retries due current reminders not successfully sent. Never resend successes or send for cancelled bookings. Reschedule preserves history, disables the old occurrence and creates a new one (07). |
| Sessions/accounts | Logout clears client token, no JWT denylist. Every protected endpoint verifies JWT and account existence/active status (01/09). |
| Booking PATCH | Keep current required date/shoot-slot schema; no count-only PATCH (05). |
| GS-1027 editing fixture | Editing is dated the same day as the shoot, 25/10/2026; date-filtered Tuấn list includes the locked editing task (08). |

Acceptance update (2026-12-23): the implementer confirmed the real VNPay sandbox deposit and final-payment flow complete. See BACKEND.md section 8 for the manual confirmation and its limits; SMTP Mailpit evidence is recorded there at C12. This confirmation does not independently establish sandbox failure/cancel, optional-field, expiry, replay/tampering, login-recovery or restart checks; retain the verification checklist in 06. Prepare the grading test instructions and separate marking.env before submission. No real credentials or fabricated provider signatures appear here. Existing past/same-day permissions remain unchanged; a new restriction would require another decision.

---

## Running contract-check

For `--strict-values`, `"…"` in a response denotes a runtime value: JWTs, timestamps affected by APP_NOW or real time, signed checkout URLs/references, merchant settings, and generated UUIDs. The surrounding fields are still checked. Fixed booking codes, roles, status names, money, error codes and seed dates remain explicit. The examples list the actual seed staff and suggested slots instead of implying a shorter list is exhaustive.

Strict mode also flags non-empty binary bodies when an example omits the body. Binary success and uploaded-byte comparisons are therefore manual checks, not counted as automatic PASS. The same applies to gateway-return templates; a literal rawReturn placeholder does not test signature or amount verification.

Start Express on a dedicated test database and run each file with `--only`, reseeding and restarting between files. Do not run against the development database. The tool reads the English `Demo accounts` heading in FRONTEND.md; that heading retains its Vietnamese label alongside it.

Executable `http` and curl blocks are checked automatically. Requests requiring captured provider results, generated IDs or a JWT retained before an account lock are labelled manual and fenced as `text`. They remain required checks: follow their instructions and compare the stated responses. The tool cannot capture arbitrary response values or interact with VNPay. Never replace a genuine payment result with a fabricated signature.

Binary success examples omit their body so the tool compares status rather than trying to parse image bytes as JSON. A separate manual check compares the uploaded bytes. Generated file placeholders are tool input; replace them with a local path when using curl yourself.

## Changes

- 2027-01-03 — Complete 05's ZIP specifications and align shared media types/DELIVERY_LOCKED description. Archive upload supports eligible completed legacy bookings; authenticated owner download requires receipt. No changes to R1–R9/S1–S5, fixtures or payment acceptance.

- 2027-01-02 — Add private ZIP upload/download alongside legacy URL delivery; see 05 for validation, 100 MiB limit, nullable archive metadata, additive migration and owner/receipt checks. Preserve existing R1–R9/S1–S5, seed, legacy URLs and confirmation semantics.

- Contract-check review — Document per-file isolation, automatic versus manual checks and token-table discovery; no endpoints or business rules removed.

- 2026-12-23 — Register owner-only pending payment discovery/resume; persisted URL, unchanged deadline and documented legacy limitations in 06.

- 2026-12-23 — Record implementer-confirmed VNPay sandbox deposit/final-payment completion and link its evidence scope; no API behavior or schema changes.

- 2026-12-22 — R9 slow-SMTP follow-up: define retryable 503 RESOURCE_BUSY for bounded PostgreSQL lock waits, before the existing 3-second query/statement deadlines. Transactions roll back before the response; callers retry explicitly rather than receiving a generic 500 or silently replaying mutations.

- 2026-12-22 — Record the offline GS-1025 final-delivery fixture and use its pre-paid seed state for the standalone 05 delivery flow.

- 2026-12-12 — Record the team decisions: VNPay signed browser return and fixed client route, real JWT/payment clocks, active-account checks/no denylist, reminder command/retry/history, unchanged full PATCH and same-day GS-1027 editing. Register payment verification errors and distinguish outstanding real-sandbox evidence from resolved product choices so README matches 01/05–09.

- 2026-12-12 — Promote the shared contract to PA#4: real JWT/security/validation, required customer2 and staff3 accounts, independently seeded files, protected preview index and explicit open decisions/missing delivery fixture. Replace cross-file mock state and public private-assets assumptions because the PA#4 marker reseeds per file and enforces R1–R9/S1–S5.
