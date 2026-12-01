# 07 — Booking Reminders & Email Delivery Status (`reminders`)

Covers **G7**: customer viewing scheduled booking reminders (both in-account and email) and their delivery statuses, driven by `reminderHoursBefore` configured in `09-admin.md`.

## Reminder Business Rules

- **Anchor Timestamp (`anchorTime`):** The earliest customer milestone. Use the earlier of make-up and shoot, or the shoot time if there is no make-up. Take the anchor on `shootDate` in `Asia/Ho_Chi_Minh`, subtract `reminderHoursBefore` and serialize `scheduledSendAt` in UTC.
- **Mandatory vs. Optional Content Fields:**
  - Mandatory fields on every reminder (shared between in-account view and email): `bookingCode`, `shootDate`, `anchorTime` (earliest slot time), `subject`, and `content`.
  - Optional fields: `staffNames` (`array<string>`, e.g. `["Mai", "Tuấn"]`) and `roomName` (`string | null`, e.g. `"Phòng B"`).
- **Channels:** `channels` is an array of `account` and `email`. It lists the configured delivery channels. `emailStatus` describes email delivery only. `sentAt` is nullable and is only populated after email delivery succeeds.
- **Canonical Email Delivery Statuses (`emailStatus`):** `"Chưa gửi"`, `"Đã gửi"`, `"Gửi lỗi"` (plus `"Đã hủy"` when an unsent reminder is cancelled due to booking reschedule or booking cancellation).
- **Reschedule History Rule:**
  - When a confirmed booking is rescheduled (`PATCH /api/bookings/{bookingId}`), any existing reminder with `emailStatus === "Chưa gửi"` is marked `"Đã hủy"` and replaced with a new reminder for the updated earliest milestone. An unpaid booking gets its first reminder after confirmation.
  - Any existing reminder with `emailStatus === "Đã gửi"` is **retained in the list** (never deleted) to preserve notification history, and an additional new reminder is created for the new schedule.
- **Past Reminder Timestamp & Non-Retroactive Settings:**
  - If a rush booking or reschedule places `scheduledSendAt` in the past relative to creation time, the reminder is created immediately, is shown in the customer's account, and is due for email immediately. `scheduledSendAt` preserves the calculated timestamp. The mock reports seeded or simulated email status without sending real email.
  - Updating `reminderHoursBefore` in `PUT /api/admin/settings` (`09-admin.md`) applies **only** to reminders created or recalculated after the configuration change; existing reminders keep their original `scheduledSendAt`.

---

## `GET /api/reminders`

Retrieve the list of reminders for the authenticated customer's bookings (or all bookings when called by `Admin`), including historical sent reminders and rescheduled reminders.

- **Allowed Roles:** `Customer`, `Admin`
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | No | Optional booking code filter, e.g. `GS-1024` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "reminders": [
    {
      "id": "rem_1024_1",
      "bookingId": "GS-1024",
      "bookingCode": "GS-1024",
      "packageName": "Gói Tốt nghiệp Premium",
      "recipientEmail": "linh@gradstudio.test",
      "shootDate": "2026-10-24",
      "anchorTime": "13:00",
      "channels": ["account", "email"],
      "staffNames": ["Mai", "Tuấn"],
      "roomName": "Phòng B",
      "reminderHoursBefore": 24,
      "scheduledSendAt": "2026-10-23T06:00:00Z",
      "emailStatus": "Chưa gửi",
      "sentAt": null,
      "subject": "[GradStudio] Nhắc lịch chụp GS-1024 ngày 24/10/2026 lúc 13:00",
      "content": "Nhắc lịch hẹn mã GS-1024 vào ngày 24/10/2026 bắt đầu lúc 13:00 (Make-up: Mai, Chụp: Tuấn tại Phòng B)."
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
GET /api/reminders?bookingId=GS-1024 HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "reminders": [
    {
      "id": "rem_1024_1",
      "bookingId": "GS-1024",
      "bookingCode": "GS-1024",
      "packageName": "Gói Tốt nghiệp Premium",
      "recipientEmail": "linh@gradstudio.test",
      "shootDate": "2026-10-24",
      "anchorTime": "13:00",
      "channels": ["account", "email"],
      "staffNames": ["Mai", "Tuấn"],
      "roomName": "Phòng B",
      "reminderHoursBefore": 24,
      "scheduledSendAt": "2026-10-23T06:00:00Z",
      "emailStatus": "Chưa gửi",
      "sentAt": null,
      "subject": "[GradStudio] Nhắc lịch chụp GS-1024 ngày 24/10/2026 lúc 13:00",
      "content": "Nhắc lịch hẹn mã GS-1024 vào ngày 24/10/2026 bắt đầu lúc 13:00 (Make-up: Mai, Chụp: Tuấn tại Phòng B)."
    }
  ]
}
```

---

## Changes

- 2026-11-30 — Expose reminder channels and define due email timing.
- 2026-11-30 — Remove costume reservation language from reminder rules.
