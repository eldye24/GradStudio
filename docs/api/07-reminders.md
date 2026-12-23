# 07 — Booking Reminders & Email Delivery Status (`reminders`)

Covers **G7**: customer viewing scheduled booking reminders (both in-account and email) and their delivery statuses, driven by `reminderHoursBefore` configured in `09-admin.md`.

## Independent execution from a fresh seed

Run this file alone after `npm run seed` and server startup. Do not run another contract file first. README section 7 defines the starting fixtures and dynamic values. Run these login requests and capture the actual JWTs in their named placeholders; braces are not literal accepted tokens.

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

Read seeded `rem_1027_1` for GS-1027, not a reminder created by file 06. At the example APP_NOW `2026-10-23T14:00:00+07:00`, its send time `2026-10-24T02:00:00Z` is in the future; no sender is run by this file. The pending response below is therefore stable. GS-1024 gets its own reminder only after a real verified deposit and free-resource confirmation.


## Reminder Business Rules

- **Anchor Timestamp (`anchorTime`):** The earliest customer milestone. Use the earlier of make-up and shoot, or the shoot time if there is no make-up. Take the anchor on `shootDate` in `Asia/Ho_Chi_Minh`, subtract `reminderHoursBefore` and serialize `scheduledSendAt` in UTC.
- **Mandatory vs. Optional Content Fields:**
  - Mandatory fields on every reminder (shared between in-account view and email): `bookingCode`, `shootDate`, `anchorTime` (earliest slot time), `subject`, and `content`.
  - Optional structured fields (the subject/content must still identify booking, time and place even when these are omitted): `staffNames` (`array<string>`, e.g. `["Mai", "Tuấn"]`) and `roomName` (`string | null`, e.g. `"Phòng B"`).
- **Channels:** `channels` is an array of `account` and `email`. It lists the configured delivery channels. `emailStatus` describes email delivery only. `sentAt` is nullable and is only populated after email delivery succeeds and is retained in sent history. `isCurrent` (required boolean) identifies the current occurrence; false occurrences are history and never send/retry.
- **Canonical Email Delivery Statuses (`emailStatus`):** `"Chưa gửi"`, `"Đã gửi"`, `"Gửi lỗi"` (plus `"Đã hủy"` when an unsent reminder is cancelled due to booking reschedule or booking cancellation).
- **Reschedule/cancellation history (team decision 2026-12-12):**
  - Every occurrence has required `isCurrent: boolean`. A reschedule sets every previous occurrence to false without deleting it. Preserve its original schedule and send-attempt history (including failure reasons) for audit, even when its current emailStatus becomes Đã hủy. Preserve `Đã gửi` and its sentAt; change unsent `Chưa gửi` or `Gửi lỗi` occurrences to `Đã hủy` with null sentAt. Create exactly one new current occurrence for the new earliest milestone; it starts `Chưa gửi`. An unpaid booking still receives its first occurrence only when confirmed.
  - Cancellation disables all occurrences in the same way and creates no replacement. The sender also checks current booking status immediately before sending; cancelled bookings never send, even if an older record was failed or due.
  - Completed delivery history is immutable: rescheduling does not reset an old sent occurrence to pending or clear its sentAt. A newly scheduled occurrence is a different reminder and may be sent once.
- **Past Reminder Timestamp & Non-Retroactive Settings:**
  - If a rush booking or reschedule places `scheduledSendAt` in the past relative to creation time, the reminder is created immediately, is shown in the customer's account, and is due for email immediately. `scheduledSendAt` preserves the calculated timestamp. PA#4 sends real email through configurable SMTP; seeded status is not delivery evidence. Use SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS and MAIL_FROM. Only mark Đã gửi and populate sentAt after SMTP delivery succeeds; a failure reports Gửi lỗi and remains visible in the account.
  - Updating `reminderHoursBefore` in `PUT /api/admin/settings` (`09-admin.md`) applies **only** to reminders created or recalculated after the configuration change; existing reminders keep their original `scheduledSendAt`.

---

## `GET /api/reminders`

Retrieve the list of reminders for the authenticated customer's bookings (or all bookings when called by `Admin`), including historical sent reminders and rescheduled reminders.

- **Allowed Roles:** `Customer`, `Admin`
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | No | Optional booking code filter, e.g. `GS-1027` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "reminders": [
    {
      "id": "rem_1027_1",
      "bookingId": "GS-1027",
      "bookingCode": "GS-1027",
      "packageName": "Gói Tốt nghiệp Premium",
      "recipientEmail": "linh@gradstudio.test",
      "shootDate": "2026-10-25",
      "anchorTime": "09:00",
      "channels": ["account", "email"],
      "staffNames": ["Mai", "Tuấn"],
      "roomName": "Phòng B",
      "reminderHoursBefore": 24,
      "scheduledSendAt": "2026-10-24T02:00:00Z",
      "isCurrent": true,
      "emailStatus": "Chưa gửi",
      "sentAt": null,
      "subject": "[GradStudio] Nhắc lịch chụp GS-1027 ngày 25/10/2026 lúc 09:00",
      "content": "Nhắc lịch hẹn mã GS-1027 vào ngày 25/10/2026 bắt đầu lúc 09:00 (Make-up: Mai, Chụp: Tuấn tại Phòng B)."
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Malformed `bookingId` filter (`VALIDATION_ERROR`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is `Staff` or `Superadmin`, or `Customer` filters by a `bookingId` they do not own.
- **`404 Not Found`** — Filtered `bookingId` does not exist.

### Example

```http
GET /api/reminders?bookingId=GS-1027 HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "reminders": [
    {
      "id": "rem_1027_1",
      "bookingId": "GS-1027",
      "bookingCode": "GS-1027",
      "packageName": "Gói Tốt nghiệp Premium",
      "recipientEmail": "linh@gradstudio.test",
      "shootDate": "2026-10-25",
      "anchorTime": "09:00",
      "channels": [
        "account",
        "email"
      ],
      "staffNames": [
        "Mai",
        "Tuấn"
      ],
      "roomName": "Phòng B",
      "reminderHoursBefore": 24,
      "scheduledSendAt": "…",
      "isCurrent": true,
      "emailStatus": "Chưa gửi",
      "sentAt": null,
      "subject": "[GradStudio] Nhắc lịch chụp GS-1027 ngày 25/10/2026 lúc 09:00",
      "content": "Nhắc lịch hẹn mã GS-1027 vào ngày 25/10/2026 bắt đầu lúc 09:00 (Make-up: Mai, Chụp: Tuấn tại Phòng B)."
    }
  ]
}
```

---

## SMTP delivery requirements and ownership example

The same reminder appears in the account and in real SMTP mail, naming the booking, earliest time and place. Re-running the sender must not resend a successfully sent reminder. A cancelled booking gets no email, including from a previously failed reminder. Preserve sent history; recompute new reminder times on eligible reschedules and cancel old pending reminders as above. Settings changes stay non-retroactive.

**Team decision (2026-12-12):** run `npm run reminders` from server/. Each invocation uses APP_NOW (or the business clock when unset), selects due current occurrences with emailStatus `Chưa gửi` or `Gửi lỗi`, and retries each eligible occurrence at most once during that invocation. No tight retry loop or scheduler is required. A failed attempt remains `Gửi lỗi`, sentAt null, eligible again at the next invocation. A successful attempt becomes `Đã gửi` with sentAt, and later invocations send nothing for it. Use locking/atomic claiming so overlapping command runs cannot send the same occurrence concurrently. Always check `isCurrent` and that the booking is not cancelled before sending. SMTP failures remain visible and do not cancel bookings.

This file's GET examples run before the reminder is due. For a delivery check, start from a fresh seed with APP_NOW advanced to `2026-10-24T09:00:00+07:00`, run `npm run reminders` twice, and read the same reminder: first run delivers it, second run does not send again. Induce SMTP refusal separately, then restore SMTP and run again to verify retry; do not edit reminder records to manufacture a success. Retain the same occurrence ID across retries. Actual Mailpit/SMTP delivery is still unverified by this contract edit.

```http
GET /api/reminders?bookingId=GS-1027 HTTP/1.1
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

---

## Post-command response schema (separate due-reminder check)

After the independently seeded due-reminder check above, GET /api/reminders?bookingId=GS-1027 returns the same fields and ID as the main Example, with these values changed: `emailStatus: "Đã gửi"`, non-null `sentAt` from the business clock, and `isCurrent: true`. A second command leaves these values unchanged. This is a schema expectation, not evidence that mail was sent in this documentation task.

## Changes

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- 2026-12-22 — Clarify slow SMTP coordination with R7: keep owner → booking locks through SMTP, but bound database lock waits at 2 seconds, ahead of the 3-second query deadline. Contending API mutations return shared 503 RESOURCE_BUSY with Retry-After: 2 and rollback; reminder sending/history remain serialized and retries are explicit.

- 2026-12-12 — Select npm run reminders and per-invocation retry of due unsent/failed current occurrences, with no resend after success or mail for cancelled bookings. Add isCurrent to the envelope records so reschedule/cancellation can disable every old occurrence while preserving sent history and create a fresh one. Define due/retry/repeat-run checks using APP_NOW; actual SMTP delivery remains to verify.

- 2026-12-12 — Replace cross-file GS-1024 reminder dependency with independently seeded rem_1027_1 (25/10 09:00, due 24/10 02:00Z); include logins and a customer2 refusal. Require actual SMTP mail with booking/time/place, no resend and no cancelled-booking mail (R9/S4); mark runner and failed-send retry/history decisions open instead of simulating delivery.

- 2026-11-30 — Expose reminder channels and define due email timing.
- 2026-11-30 — Remove costume reservation language from reminder rules.
