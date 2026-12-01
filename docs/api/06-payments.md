# 06 — Test Payment Gateway & Callback (`payments`)

Covers **G7** (30% deposit payment) and **G9** (remaining 70% balance payment).

## Test Gateway and Payment Session Rules

- Checkout creates a 15-minute session and returns a server-generated `checkoutUrl`. In PA#3 this is the internal route `/payment/gateway?sessionId=...`, labelled **Thanh toán thử nghiệm**. Open the URL returned by the API as a navigation target. The payment amount and status on the gateway page come from `GET /api/payments/{sessionId}`.
- The test page submits one simulated outcome as the signed-in owner, then navigates to the returned `redirectUrl`. The result page reads `sessionId` from the URL and loads the session from the API. Render the result from the API status and booking status.
- Only one unexpired active session is allowed per booking. Checkout returns `409 PENDING_PAYMENT_BLOCK` for an active session and `409 DUPLICATE_PAYMENT` for a phase that was already paid. A failed or expired session can be followed by a new session. An unprocessed session expires when `now >= expiresAt`. A completed session retains its recorded outcome after expiry.
- Callback retries for the same processed outcome return the existing result. A different outcome for a processed session returns `409 INVALID_STATE_TRANSITION`. A callback for an unprocessed expired session returns `409 PAYMENT_WINDOW_EXPIRED`. Admin cannot cancel while a live session exists. The mock has no late-settlement simulation. An expired, unprocessed callback returns `409 PAYMENT_WINDOW_EXPIRED` even if the booking was subsequently cancelled.
- A successful deposit for a slot claimed by another booking records the payment and reports `depositHeldReason: "schedule-taken-by-other-booking"`. The booking stays `"Chờ cọc 30%"` until Admin reschedules it to a free slot. Checkout never asks for a second deposit in this state.
- For PA#4, the server generates a real gateway URL, verifies the provider's server-side result, and exposes the same result lookup to the client. The simulated test page and callback are PA#3-only. A verified provider event that proves funds were captured for a cancelled booking is handled separately from an expired checkout callback: record the payment for offline reconciliation, preserve `Đã hủy`, and leave resources, tasks and reminders untouched.

---

## `POST /api/payments/checkout`

Create a payment session for either the 30% deposit (`phase: "deposit"`, e.g. `540000` VND) or the remaining 70% balance (`phase: "final"`, e.g. `1260000` VND) and return the internal React test gateway route with a 15-minute `expiresAt` timestamp.

- **Allowed Roles:** `Customer` (own booking only)
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `bookingId` | `string` | Yes | Valid booking code, e.g. `"GS-1024"` |
| `phase` | `string` | Yes | Must be `"deposit"` (30%) or `"final"` (70%) |
| `returnUrl` | `string` | No | If supplied, must equal `"/booking/{bookingId}/payment-result"` for the supplied booking. Defaults to that path. |

### Success Response (`201 Created`)

```json
{
  "session": {
    "sessionId": "pay_sess_1024_dep",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "/payment/gateway?sessionId=pay_sess_1024_dep",
    "returnUrl": "/booking/GS-1024/payment-result",
    "createdAt": "2026-10-18T02:25:00Z",
    "expiresAt": "2026-10-18T02:40:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Missing or malformed `bookingId` or `phase`, or invalid `returnUrl` (`VALIDATION_ERROR`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not a Customer or does not own the booking.
- **`404 Not Found`** — Booking `bookingId` does not exist.
- **`409 Conflict`** — Phase already paid (`DUPLICATE_PAYMENT`), an active session exists (`PENDING_PAYMENT_BLOCK`), or booking/phase is ineligible (`INVALID_STATE_TRANSITION`). Deposit requires `"Chờ cọc 30%"`; final requires `"Đã đặt lịch"`, deposit paid, the photography task complete and a non-empty saved selection:
  ```json
  {
    "error": {
      "code": "DUPLICATE_PAYMENT",
      "message": "Deposit for booking GS-1024 has already been paid.",
      "details": [
        { "field": "phase", "message": "Phase 'deposit' is already completed." }
      ]
    }
  }
  ```

### Example (First Deposit Attempt)

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "phase": "deposit"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1024_dep_fail",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "/payment/gateway?sessionId=pay_sess_1024_dep_fail",
    "returnUrl": "/booking/GS-1024/payment-result",
    "createdAt": "2026-10-18T02:25:00Z",
    "expiresAt": "2026-10-18T02:40:00Z"
  }
}
```

---

## `POST /api/payments/callback`

Process the simulated payment gateway result (`"success"` or `"failed"`).

- **Deposit success with availability:** Recheck scheduled resources and confirm the reservation, set `depositPaid: true`, transition to `"Đã đặt lịch"`, and create staff tasks and reminders together. If the slot is taken, retain the payment and return the held deposit result above.
- **Final success:** Recheck the final-payment preconditions. Set `paymentSummary.remainingPaid: true`, clear `lastPaymentError`, and lock the selected photos. The booking remains `"Đã đặt lịch"`. The later **Nhận ảnh** action completes it.
- **Failure for either phase:** Set the session to `"Thất bại"` and store `failureReason` in `paymentSummary.lastPaymentError`. Leave booking status and paid amounts unchanged. Successful settlement clears the last payment error.

- **Allowed Roles:** `Customer` (owner of the session's booking, PA#3 test gateway only)
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `sessionId` | `string` | Yes | Valid payment session ID returned by `/api/payments/checkout` |
| `outcome` | `string` | Yes | Must be `"success"` or `"failed"` |
| `failureReason` | `string` | Conditional | Required when `outcome === "failed"`, min 3 characters, max 250 characters |

### Success Response (`200 OK` — Standard Deposit Succeeded)

```json
{
  "session": {
    "sessionId": "pay_sess_1024_dep",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "2026-10-18T02:26:00Z"
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId=pay_sess_1024_dep"
}
```

### Success Response (`200 OK` — Deposit Succeeded, Slot Claimed by Another Booking)

```json
{
  "session": {
    "sessionId": "pay_sess_1025_dep",
    "bookingId": "GS-1025",
    "phase": "deposit",
    "amount": 540000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "2026-10-18T02:26:05Z"
  },
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": "schedule-taken-by-other-booking",
  "redirectUrl": "/booking/GS-1025/payment-result?sessionId=pay_sess_1025_dep"
}
```

### Success Response (`200 OK` — Payment Failed)

```json
{
  "session": {
    "sessionId": "pay_sess_1024_dep_fail",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Thất bại",
    "failureReason": "Thẻ không đủ số dư hoặc giao dịch bị từ chối bởi ngân hàng phát hành.",
    "processedAt": "2026-10-18T02:25:30Z"
  },
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId=pay_sess_1024_dep_fail"
}
```

### Error Responses

- **`400 Bad Request`** — Missing `failureReason` when `outcome` is `"failed"`, or invalid `outcome` (`VALIDATION_ERROR`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not the Customer who owns the session.
- **`404 Not Found`** — `sessionId` does not exist.
- **`409 Conflict`** — Unprocessed session expired (`PAYMENT_WINDOW_EXPIRED`), the phase was already paid by another session (`DUPLICATE_PAYMENT`), the request changes a processed outcome, or the booking no longer permits the payment (`INVALID_STATE_TRANSITION`):
  ```json
  {
    "error": {
      "code": "PAYMENT_WINDOW_EXPIRED",
      "message": "Payment session 'pay_sess_1024_dep' expired at 2026-10-18T02:40:00Z. Please create a new payment session.",
      "details": [
        {
          "field": "sessionId",
          "message": "Session exceeded its 15-minute payment window."
        }
      ]
    }
  }
  ```

### Example 1 (Deposit Fails)

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "sessionId": "pay_sess_1024_dep_fail",
  "outcome": "failed",
  "failureReason": "Giao dịch thử nghiệm bị từ chối."
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1024_dep_fail",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Thất bại",
    "failureReason": "Giao dịch thử nghiệm bị từ chối.",
    "processedAt": "2026-10-18T02:26:00Z"
  },
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId=pay_sess_1024_dep_fail"
}
```

### Example 2 (Retry Deposit)

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "phase": "deposit"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1024_dep",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "/payment/gateway?sessionId=pay_sess_1024_dep",
    "returnUrl": "/booking/GS-1024/payment-result",
    "createdAt": "2026-10-18T02:27:00Z",
    "expiresAt": "2026-10-18T02:42:00Z"
  }
}
```

### Example 3 (Deposit Succeeds)

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "sessionId": "pay_sess_1024_dep",
  "outcome": "success"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1024_dep",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "2026-10-18T02:28:00Z"
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId=pay_sess_1024_dep"
}
```

### Example 4 (Checkout Final Balance for GS-1023)

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1023",
  "phase": "final"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1023_final",
    "bookingId": "GS-1023",
    "phase": "final",
    "amount": 1260000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "/payment/gateway?sessionId=pay_sess_1023_final",
    "returnUrl": "/booking/GS-1023/payment-result",
    "createdAt": "2026-10-18T02:29:00Z",
    "expiresAt": "2026-10-18T02:44:00Z"
  }
}
```

### Example 5 (Final Balance Succeeds)

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "sessionId": "pay_sess_1023_final",
  "outcome": "success"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1023_final",
    "bookingId": "GS-1023",
    "phase": "final",
    "amount": 1260000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "2026-10-18T02:30:00Z"
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1023/payment-result?sessionId=pay_sess_1023_final"
}
```

---

## `GET /api/payments/{sessionId}`

Retrieve the status and details for the test checkout or payment result. The client uses the API response as the source of truth when opening a URL directly. `failureReason` and `processedAt` are null for a pending session. An expired unprocessed session returns `"Thất bại"` with a timeout message.

- **Allowed Roles:** `Customer` (own booking), `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `sessionId` | `string` | Yes | Valid payment session ID |

### Query Parameters

None

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "session": {
    "sessionId": "pay_sess_1024_dep",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Đã thanh toán",
    "failureReason": null,
    "expiresAt": "2026-10-18T02:40:00Z",
    "processedAt": "2026-10-18T02:26:00Z"
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is neither an Admin nor the Customer who owns the session.
- **`404 Not Found`** — `sessionId` does not exist.

### Example (Read the Final Payment Result)

```http
GET /api/payments/pay_sess_1023_final HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "pay_sess_1023_final",
    "bookingId": "GS-1023",
    "phase": "final",
    "amount": 1260000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "2026-10-18T02:30:00Z",
    "currency": "VND",
    "expiresAt": "2026-10-18T02:44:00Z"
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null
}
```

---

## Changes

- 2026-11-30 — Specify deposit retry, final settlement, result lookup and state guard behavior.
- 2026-11-30 — Separate PA#3 timeout behavior from PA#4 provider reconciliation.
