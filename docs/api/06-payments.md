# 06 — Sandbox Payments and Verified Results (`payments`)

Covers **G7** (30% deposit) and **G9** (remaining 70%). R3, R4, R6 and R8 apply to direct HTTP requests.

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

Create the inquiry, proposal, customer agreement and unpaid GS-1024 through these requests in this file. These are local prerequisites, not instructions to run files 03 or 05. GS-1023 is the independently seeded late-stage fixture with an empty selection.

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


## VNPay sources and evidence status

Team decision dated 2026-12-12: **VNPay sandbox PAY 2.1.0** for deposit and final, verifying the signed browser return on the server. No IPN/webhook dependency, querydr API or refund endpoint is introduced.

Official references, consulted 2026-12-12:

- [PAY parameters and browser Return URL](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html).
- [2.1.0 checksum migration and Node encoding example](https://sandbox.vnpayment.vn/apis/docs/chuyen-doi-thuat-toan/changeTypeHash.html).
- [Response-code meanings](https://sandbox.vnpayment.vn/apis/docs/bang-ma-loi/).
- [PAY technical specification 2.1.0, including transaction statuses](https://sandbox.vnpayment.vn/apis/files/VNPAY%20Payment%20Gateway_Techspec%202.1.0-VN.pdf).
- [Sandbox merchant configuration/registration](https://sandbox.vnpayment.vn/apis/docs/gioi-thieu/).

The tables distinguish VNPay's PAY wire protocol from GradStudio's application choices. Billing, invoice, tokenization, installment, querydr and IPN schemas are not alternative proofs here. Public demo merchant codes and signatures from the references are not credentials for this project. This contract edit has executed no sandbox payment.

## Browser flow and clocks

1. Active authenticated Customer calls relative POST /api/payments/checkout. Server checks ownership/phase/price and persists the session and unique provider reference before returning a signed sandbox checkoutUrl.
2. Browser navigates to `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html` and pays/cancels on VNPay.
3. VNPay redirects to exactly `http://localhost:4173/payment/vnpay-return` with its signed query. This is distinct from the local booking result path.
4. Client submits the **raw query without its leading ?** as vnpayReturnQuery to relative POST /api/payments/callback with Bearer JWT. Do not reconstruct with Object.fromEntries, drop duplicate keys, convert numbers, decode twice or normalize signed values. Do not append sessionId/bookingId to the signed query.
5. Server verifies the signature and persisted binding, settles once, and returns its own relative redirectUrl. Display only API results; never trust a browser status=success flag.

Direct return/reload needs no in-memory session map: signed vnp_TxnRef resolves the persisted session. Missing/expired JWT or inactive account returns 401 without settlement; after login as the owner, resubmit the unchanged query. A late genuine capture uses reconciliation below, not a fake confirmation.

APP_NOW applies **only** to booking/schedule/reminder business time. JWT and payment createdAt/expiresAt/processedAt use real time. VNPay CreateDate/ExpireDate are the same real instants formatted in GMT+7 as yyyyMMddHHmmss. Use a 15-real-minute checkout window, rounded to seconds consistently with stored UTC timestamps. PayDate is provider-reported GMT+7 time, not APP_NOW or proof by itself. Compare expiry to real now; restart, PayDate and APP_NOW changes never extend a session. Booking/task/reminder business dates still follow the story clock.

## Sandbox configuration requirements (not changes to environment files)

| GradStudio server variable | Required value |
| :--- | :--- |
| VNP_TMN_CODE | Actual assigned sandbox merchant code: 8 alphanumeric characters; no demo fallback |
| VNP_HASH_SECRET | Actual merchant sandbox hash secret, preserved exactly as issued, server-only |
| VNP_URL | https://sandbox.vnpayment.vn/paymentv2/vpcpay.html |
| VNP_RETURN_URL | http://localhost:4173/payment/vnpay-return |

Record these names in .env.example and BACKEND.md in a later authorized task. Use placeholders for credentials there; submit working sandbox credentials through marking.env separately, never in Git/ZIP. Do not expose the hash secret in JSON/client/URL/logs. Missing/empty merchant code or secret is a clear configuration failure, not permission to issue mock checkout. Unexpected/configuration errors use the shared INTERNAL_ERROR envelope without secrets.

Required gateway navigation host is sandbox.vnpayment.vn; this browser-return integration does not call merchant_webapi/querydr or depend on an incoming webhook. The implementer confirmed the real deposit/final-payment flow complete on 2026-12-23, including the configured localhost return. Grading-environment navigation and test card/account instructions still need submission preparation. If the sandbox requires other bank hosts/configuration, document the observed requirement before claiming success; do not invent hosts or credentials or silently change return URL.

## Outgoing VNPay PAY fields

All values are strings. Required/optional constraints are paraphrased from the official PAY profile; choices in the last column belong to GradStudio.

| Wire field | VNPay constraint | GradStudio value/binding |
| :--- | :--- | :--- |
| vnp_Version | Required, length 1–8 | 2.1.0 |
| vnp_Command | Required, length 1–16 | pay |
| vnp_TmnCode | Required, 8 alphanumeric | Configured merchant, also snapshotted in session |
| vnp_Amount | Required, 1–12 digits | Saved VND integer ×100: deposit 54000000; final 126000000; reject overflow |
| vnp_CurrCode | Required, length 3 | VND, persisted with the session |
| vnp_CreateDate | Required, 14 digits | Real creation time, GMT+7 yyyyMMddHHmmss |
| vnp_ExpireDate | Required, 14 digits | Real creation +15 minutes, GMT+7 |
| vnp_IpAddr | Required, length 7–45 | Valid actual customer IP via connection/trusted grading proxy; never arbitrary spoofed forwarded headers |
| vnp_Locale | Required, length 2–5 | vn |
| vnp_OrderInfo | Required, length 1–255, unaccented/no special characters | Server ASCII letters/digits/spaces, e.g. GradStudio GS1024 deposit; persist exact text |
| vnp_OrderType | Required, length 1–100 | other; merchant acceptance remains to verify |
| vnp_ReturnUrl | Required, length 10–255 | Exact configured localhost return, not the booking result path |
| vnp_TxnRef | Required, 1–100 alphanumeric, unique within day | Globally unique persisted reference **per attempt**, e.g. 32 hexadecimal characters; map to one session/booking/phase. Never booking code alone or HHmmss alone. |
| vnp_BankCode | Optional, 3–20 alphanumeric | Omitted; customer selects payment method on VNPay |
| vnp_SecureHash | Required checksum | 128-hex-character HMAC-SHA512 |

Send no SecureHashType, billing/invoice parameters, JWT/secret or APP_NOW. Client price/phase/merchant overrides cannot change persisted gateway data.

## Checksum canonicalization

Follow the [official 2.1.0 Node sorting/encoding semantics](https://sandbox.vnpayment.vn/apis/docs/chuyen-doi-thuat-toan/changeTypeHash.html), with algorithm fixed to HMAC-SHA512:

1. Outgoing: use the actual non-empty PAY fields sent, excluding vnp_SecureHash and vnp_SecureHashType. Incoming: form-decode raw query once (+ is space, %2B is literal plus); reject malformed percent/UTF-8 and duplicate decoded keys. Exclude only those two checksum fields. Include every other vnp_ field actually present, including optional/extensions. Preserve empty optional return values as empty pairs; never synthesize missing ones. Non-vnp_ query fields are rejected on this fixed return route.
2. Sort names ascending lexicographically (protocol names are ASCII). Encode each key/value using JavaScript encodeURIComponent semantics; replace %20 with + in encoded values, matching VNPay sortObject. Join key=value pairs with &, without leading ? or trailing &, JSON serialization or another encoding pass. Do not trim text or round-trip numeric strings through numbers before hashing. Outgoing URL uses exactly the encoded pairs hashed.
3. HMAC-SHA512 key is the exact UTF-8 VNP_HASH_SECRET; message is the UTF-8 canonical query. Emit 128 lowercase hex characters. Do not concatenate the secret into the message like the old MD5/SHA variants.
4. Incoming SecureHash must be 128 hex characters; compare decoded digest bytes in constant time after checking length. Optional SecureHashType is excluded from hash data but, if supplied, must be case-insensitive HmacSHA512; it cannot negotiate a weaker algorithm. Never reveal recomputed digest/secret in errors.

Encoding-only illustration, **not a provider transaction/signature**: a value's space becomes +, literal plus becomes %2B, and percent becomes %25. Confirm normalization against an actual sandbox return. A locally signed test-key fixture proves a parser/denial rule only, never real VNPay capture.

## `POST /api/payments/checkout`

Allowed role: active Customer owning the booking. No path/query parameters. Retain the existing request schema:

| JSON field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| bookingId | string | Yes | Existing booking code |
| phase | string | Yes | deposit or final |
| returnUrl | string | No | Exactly /booking/{bookingId}/payment-result; this is the post-verification local destination, not vnp_ReturnUrl |

Deposit requires Chờ cọc 30% and unpaid deposit. Final requires Đã đặt lịch, deposit paid, photography complete and non-empty saved selection. Ignore money/status/owner overrides as in README; amounts come from the saved booking. Permit one active unexpired session per booking. Expiry uses **real now >= expiresAt**. Each new attempt gets a new local ID and providerTxnRef, with immutable merchant, expected amount, currency, phase, OrderInfo and real-time deadline.

Success: 201 with existing sessionId, bookingId, phase, amount, currency, status, timeoutMinutes, checkoutUrl, returnUrl, createdAt, expiresAt, plus the following mandatory fields shared by checkout/callback/GET session objects:

| Session field | Type / initial value |
| :--- | :--- |
| provider | string, vnpay |
| providerTxnRef | string, actual persisted vnp_TxnRef |
| providerTransactionNo | string or null, null until verified result |
| providerResponseCode | string or null, null until verified result |
| providerTransactionStatus | string or null, null until verified result |
| reconciliationRequired | boolean, false initially |
| reconciliationReason | string or null, null initially |

Keep provider numeric IDs/codes as strings. Never expose hash secret. Signed URL creation is not payment success.

Errors: 400 VALIDATION_ERROR; 401 UNAUTHORIZED (including inactive/deleted account); 403 FORBIDDEN; 404 NOT_FOUND; 409 INVALID_STATE_TRANSITION, PENDING_PAYMENT_BLOCK, DUPLICATE_PAYMENT. Recorded captured funds or provider-review risk requiring reconciliation block a new charge of that phase with 409 PAYMENT_RECONCILIATION_REQUIRED even if booking paid flags were not applied. Configuration/unexpected failures use shared 500 INTERNAL_ERROR without credentials, never fake checkout success.

## `POST /api/payments/callback`

This is GradStudio's authenticated JSON browser-return endpoint, **not** VNPay IPN. Do not return IPN RspCode/Message in place of the application envelope. Allowed role: active Customer owning the persisted session resolved from the signed reference.

| JSON field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| vnpayReturnQuery | string | Yes | Raw return query without ?, 1–8192 UTF-8 bytes, unique scalar keys, valid single decoding; no URL, fragment or HTML |

sessionId is no longer a required/trusted body field: signed vnp_TxnRef resolves it. Submitted bookingId/phase/amount/status never changes the binding. The outcome simulator is rejected with 400 VALIDATION_ERROR. Client forwards VNPay's actual query and never creates SecureHash.

### Browser-return fields

Requirements below follow the official PAY parameter table. All values are scalar strings; format checks do not rewrite signed text. Unknown vnp_ extensions remain included in checksum data but cannot override application fields.

| Query field | Requirement / format | Binding |
| :--- | :--- | :--- |
| vnp_TmnCode | Required, 8 alphanumeric | Equal configured AND session-snapshot merchant |
| vnp_TxnRef | Required, 1–100 alphanumeric | Resolve exactly one session; owner/booking/phase/currency come from it |
| vnp_Amount | Required, 1–12 digits | Exact integer equality to saved VND ×100, no rounding/division/truncation |
| vnp_OrderInfo | Required, 1–255 characters | Exact outgoing persisted text |
| vnp_BankCode | Required by PAY table, 3–20 alphanumeric | Verified metadata |
| vnp_TransactionNo | Required, 1–15 digits | Store string; bind nonzero successful transaction to one merchant/session |
| vnp_ResponseCode | Required, exactly 2 digits | Read only after signature verification |
| vnp_TransactionStatus | Required, exactly 2 digits | Success requires this AND ResponseCode equal 00 |
| vnp_BankTranNo | Optional, 1–255 alphanumeric when non-empty | Preserve metadata; not a replacement for VNPay transaction ID |
| vnp_CardType | Optional, 2–20 letters when non-empty | Preserve metadata |
| vnp_PayDate | Optional, valid 14-digit yyyyMMddHHmmss in GMT+7 when non-empty | Provider time, never extends expiry |
| vnp_SecureHash | Required, 128 hex characters for this HMAC profile | Verify canonical checksum before settlement |
| vnp_SecureHashType | Optional, case-insensitive HmacSHA512 | Exclude from hash data; no algorithm negotiation |

Absent optional fields stay absent. Empty optional fields actually returned remain empty pairs for checksum and unavailable metadata. Never require optional PayDate/CardType/BankTranNo just to make an error return resemble success. The PAY table marks BankCode required: verify actual signed failure/cancel field presence for this merchant and document observed variation before relaxing the table. Fabricated values cannot resolve that configuration check.

### Processing order and application errors

1. Verify JWT/real expiry, active account and Customer role. Validate body/query length, unique decoded keys, required fields and formats. Malformed/missing fields return 400 VALIDATION_ERROR, one details entry per bad field. Query field paths are vnpayReturnQuery.vnp_Amount, etc.; malformed whole query uses vnpayReturnQuery.
2. Verify checksum **before** settlement or trusting provider codes/reference. A well-formed incorrect checksum returns 400 PAYMENT_SIGNATURE_INVALID. A missing/malformed checksum returns 400 VALIDATION_ERROR. No session/booking/payment changes occur. Tampering with amount while retaining the original signature therefore fails signature first.
3. Match configured merchant (400 PAYMENT_MERCHANT_MISMATCH), resolve session by verified reference (404 NOT_FOUND when unknown), require Customer owner (403), and compare saved merchant, currency VND, expected amount, exact OrderInfo and phase binding. Signed wrong amount returns 400 PAYMENT_AMOUNT_MISMATCH; inconsistent session/order/transaction binding returns 409 PAYMENT_REFERENCE_MISMATCH. These are GradStudio codes, not invented VNPay response codes.
4. Lock session/booking/provider transaction binding. Check processed results **before current expiry**: same fully verified canonical result replays as stored 200, including after restart/expiry. A different verified result on a processed session or successful nonzero transaction ID reused across sessions returns 409 PAYMENT_REFERENCE_MISMATCH, never duplicate state/jobs/reminders or 500. Failure identifiers such as zero are not unique captured-transaction IDs.
5. Before ordinary success/failure classification, ResponseCode/status 07 or reversal status 04 takes the provider-review path below, even if the other code is 00. Both verified codes 00 and nonzero TransactionNo are necessary for success. Do not use OR between result codes. Recheck phase eligibility. Timely deposit: atomically recheck people/room, record capture/set depositPaid and either confirm/reserve/create tasks+reminder if free, or retain Chờ cọc 30% with depositHeldReason schedule-taken-by-other-booking and no resources/jobs/reminder. Use transactions/locking/constraints against simultaneous confirmations. Held deposits cannot be charged again; eligible Admin rescheduling can confirm them (05).
6. Timely final success: require confirmed booking, deposit paid, photography complete and saved selection. Set remainingPaid, clear lastPaymentError, lock latest saved selection; booking stays Đã đặt lịch until confirm-delivery (R6).
7. Verified definitive failure/cancel changes only session/result and lastPaymentError. Booking status, paid amounts, slots/jobs/reminders stay unchanged. A new attempt uses a new reference. Browser close/no return is not signed cancel; it only leads to real-time expiry.

### Outcomes and reconciliation

| Verified result / circumstance | API result | Effect |
| :--- | :--- | :--- |
| Both codes 00, timely eligible deposit, resources free | 200 | Session Đã thanh toán, depositPaid true, booking Đã đặt lịch; one set of tasks/reminders |
| Both codes 00, timely deposit, slot taken | 200 | Capture retained, depositPaid true, booking waiting with schedule-taken-by-other-booking; no slot/jobs/reminder |
| Both codes 00, timely eligible final | 200 | remainingPaid true, selection locked, booking stays Đã đặt lịch |
| ResponseCode 51 with definitive error status such as 02 | 200 | Session Thất bại, insufficient funds; no booking/paid/job/reminder changes |
| ResponseCode 24 with definitive unsuccessful status | 200 | Session Thất bại, customer-cancel reason; booking is not cancelled |
| Incomplete/inconsistent result (status 01 or only one code 00) | 409 INVALID_STATE_TRANSITION | No invented success/definitive failure; retain verified evidence for review, session still ages by real expiry |
| ResponseCode/status 07 or reversal status 04 | 200, reconciliationRequired true | Preserve suspect/reversal evidence, no automatic booking settlement or assumption that funds are absent |
| Same verified completed canonical result | 200 stored response | No duplicate financial/state/jobs/reminders effects; authenticate/verify again |
| Conflicting verified binding/processed result | 409 PAYMENT_REFERENCE_MISMATCH | No second settlement, never 500 |
| Unprocessed expired session without verified capture | 409 PAYMENT_WINDOW_EXPIRED | No booking/paid-state change; APP_NOW/PayDate cannot bypass expiry |
| Matched verified capture after expiry/cancellation/phase became ineligible | 200 capture response, reconciliationRequired true | Preserve financial record; session may be Đã thanh toán but booking status/paid flags/slots/jobs/reminders stay unchanged; no resurrection/slot hold |
| Signed success with wrong amount/merchant/reference | Corresponding 400/409 | Never credit the expected phase. Only verifiable evidence linked to this merchant/session can create an audit/reconciliation record. Forged checksum creates none. |

[Official response codes](https://sandbox.vnpayment.vn/apis/docs/bang-ma-loi/) distinguish 24 cancel, 51 insufficient funds and 07 charged but suspicious; [official PAY transaction statuses](https://sandbox.vnpayment.vn/apis/files/VNPAY%20Payment%20Gateway_Techspec%202.1.0-VN.pdf) distinguish incomplete/error/reversal/suspect states. Do not invent a failure-code pair and call it an observed sandbox capture.

Reconciliation adds no booking status/refund API. For provider-review results (07/04), session status is Thất bại with a review-required failureReason and reconciliationRequired true; this means checkout was not applied to the booking, not that no money moved. Do not auto-charge again while review is unresolved. For a matched 00/00 capture after expiry/cancellation/ineligibility, session status is Đã thanh toán and failureReason null, reconciliationRequired true; the booking paid flags remain unchanged.

Session reconciliationReason is captured-after-expiry, captured-for-cancelled-booking, captured-for-ineligible-phase, provider-review-required or verified-amount-mismatch, with reconciliationRequired true. Persist actual signed amount, transaction/codes/time and reason once without overwriting expected session amount. Captured funds awaiting review block another charge of the phase. Replay of identical accepted reconciliation evidence returns the same saved 200 result, without another audit/payment record. A verified amount-mismatch refusal repeats the same 400 envelope without duplicating its linked audit record. For a linked verified amount mismatch return the 400 envelope but preserve financial/audit evidence, exposing reconciliation on later owner/Admin lookup. This explicit exception changes no booking paid flags/resources. A wrong-merchant result is never attached as this customer's successful payment, and a bank failure alone is not a captured-funds record.

## `GET /api/payments/{sessionId}`

Allowed: active owner Customer or active Admin. Required non-empty path ID; no body/query. Return authoritative persisted data, never browser status. Pending failureReason/processedAt/provider result codes are null. Expired unprocessed sessions report Thất bại/timeout; GET never extends expiry, invents a provider result or changes booking money. Completed/reconciliation results persist across restart.

Return session fields sessionId, bookingId, phase, amount, currency, status, failureReason, expiresAt, processedAt plus all seven provider/reconciliation fields under checkout; top-level bookingStatus and depositHeldReason. Callback session fields are the same except currency/expiry may be omitted as in the earlier callback schema, and callback adds relative redirectUrl. Errors: 400 invalid ID, 401 invalid/missing JWT or inactive account, 403 owner/role, 404 unknown session, all in README envelope.

## `GET /api/payments/pending/{bookingId}/{phase}`

Read-only discovery/resume for an active Customer owning the booking. The existing session lookup requires a session ID that is unavailable after returning to the booking in a fresh tab; adding this scoped endpoint avoids exposing checkout links through Admin-readable booking/session APIs. Existing endpoints keep their shapes and permissions.

Request: non-empty bookingId, phase exactly `deposit` or `final`; no query/body and no editable amount, reference, dates or provider. Missing/invalid JWT or inactive account: 401 UNAUTHORIZED; wrong role/owner: 403 FORBIDDEN; missing booking: 404 NOT_FOUND; invalid path/query: 400 VALIDATION_ERROR. Responses use `Cache-Control: private, no-store`.

200 response: `{ "session": null, "bookingStatus": "Chờ cọc 30%", "depositHeldReason": null, "canCheckout": true }` when no attempt exists. Otherwise session is the active unexpired pending attempt for the requested phase, or, when none exists, the newest attempt (createdAt DESC, id DESC). Prioritizing the active attempt prevents second-resolution timestamp ties and random IDs from hiding a resumable payment, with all GET-session fields plus `createdAt`, `checkoutUrl` (string or null), and `resumeUnavailableReason` (null or the codes below). canCheckout requires the existing phase eligibility, no unexpired pending session on the booking (including another phase/provider), and no reconciliation risk. Held deposits never allow another deposit.

For an eligible, unprocessed, unexpired pending VNPay session, return its exact persisted checkout_url; reason null. Repeated reads/restart never sign again, renew expiry, create sessions, write evidence or change booking state. Preserve reference, amount, merchant and original timestamps. Return null URL and reason `expired`, `processed`, `ineligible`, `reconciliation-required`, or `checkout-unavailable` otherwise. Expiry is real now >= expiresAt; keep the existing derived Thất bại/timeout projection for expired unprocessed attempts. A pending legacy session with missing/invalid/inconsistent persisted PAY URL returns `checkout-unavailable`, canCheckout false until expiry; never infer missing values or silently replace it. No migration: schema 001 already persists checkout_url, merchant, amount, reference, creation/expiry and IP. Only the booking owner receives a continuation URL; Admin session reads remain unchanged.

### Executable discovery before checkout

After the booking prerequisites, before Example 4:

```http
GET /api/payments/pending/GS-1024/deposit HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": null,
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": null,
  "canCheckout": true
}
```

After Example 4, repeat this GET manually: compare the exact session ID, URL and timestamps with checkout; resumeUnavailableReason must be null and canCheckout false. The tool does not capture session IDs or run provider interactions. The manual checks below remain required.

The stored URL approach follows the [official PAY field specification](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html) for the original reference and GMT+7 CreateDate/ExpireDate; provider acceptance of reopening a specific attempt still needs an actual merchant sandbox test. Do not claim this read proves provider acceptance.

## Independent examples and evidence boundary

Run the fresh-seed logins/inquiry/proposal/acceptance/booking prerequisites at the start of this file. Examples 1–3 need no gateway transaction. Checkout needs actual configured merchant credentials; return templates need **actual captured raw VNPay queries**. Placeholders denote captured data, never values to submit literally or fake VNPay signatures. Wrong-amount/merchant/reference fixtures below are explicitly isolated negative scenarios, not the sequential main flow or sandbox-success proof. Success of both phases must be verified separately through real sandbox payments; seeded historic payments and controlled local signatures do not prove R8.

Browser URL schema (not a real captured result; optional metadata shown only if actually present):

```text
http://localhost:4173/payment/vnpay-return?vnp_Amount=54000000&vnp_BankCode={{capturedBankCode}}&vnp_BankTranNo={{capturedBankTranNo}}&vnp_CardType={{capturedCardType}}&vnp_OrderInfo={{capturedEncodedOrderInfo}}&vnp_PayDate={{capturedPayDate}}&vnp_ResponseCode={{capturedResponseCode}}&vnp_TmnCode={{actualTmnCode}}&vnp_TransactionNo={{capturedTransactionNo}}&vnp_TransactionStatus={{capturedTransactionStatus}}&vnp_TxnRef={{actualTxnRef}}&vnp_SecureHash={{capturedHash}}
```

Forward the original raw query, not a reconstruction of this illustration. The server validates all fields and relationships above. All return-query placeholders below mean the complete query, including signature, for that precise attempt/merchant.

### Example 1 — Foreign customer cannot pay GS-1024 (S4)

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:customer2}}
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "phase": "deposit"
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

### Example 2 — Final checkout before choosing photos is refused (R6)

GS-1023 photography is complete but its fresh-seed selection is empty.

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
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "Choose photos before paying the remaining 70%.",
    "details": []
  }
}
```

### Example 3 — Save the selection in this file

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

### Example 4 — Real VNPay deposit checkout

Capture actual session/reference/URL and real timestamps. Signed gateway amount is 54000000, never the override below. Creating a signed URL is not payment success.

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "phase": "deposit",
  "amount": 1
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "…",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "…",
    "returnUrl": "/booking/GS-1024/payment-result",
    "createdAt": "…",
    "expiresAt": "…",
    "provider": "vnpay",
    "providerTxnRef": "…",
    "providerTransactionNo": null,
    "providerResponseCode": null,
    "providerTransactionStatus": null,
    "reconciliationRequired": false,
    "reconciliationReason": null
  }
}
```

### Example 5 — Unsigned simulation is refused

This does not consume or settle the pending attempt.

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "outcome": "success",
  "vnpayReturnQuery": ""
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid payment verification payload.",
    "details": [
      {
        "field": "outcome",
        "message": "Client-supplied payment outcomes are not accepted."
      },
      {
        "field": "vnpayReturnQuery",
        "message": "A non-empty raw VNPay return query is required."
      }
    ]
  }
}
```

### Example 6 — Foreign session lookup is refused

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

```text
GET /api/payments/{{session:deposit}} HTTP/1.1
Authorization: Bearer {{token:customer2}}

```

```text
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this payment session.",
    "details": []
  }
}
```

### Example 7 — Owner reads unchanged pending session

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

Run within real expiry, before applying a provider result.

```text
GET /api/payments/{{session:deposit}} HTTP/1.1
Authorization: Bearer {{token:linh}}

```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:deposit}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "expiresAt": "{{realExpiresAt:deposit}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:deposit}}",
    "providerTransactionNo": null,
    "providerResponseCode": null,
    "providerTransactionStatus": null,
    "reconciliationRequired": false,
    "reconciliationReason": null,
    "failureReason": null,
    "processedAt": null
  },
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": null
}
```

### Example 8 — Invalid signature before settlement

Manual check: obtain a real raw provider query as described below. The unchanged checker cannot replace rawReturn placeholders; sending them literally tests payload syntax, not signature or verified-amount validation.

Capture the actual raw return from the first deposit attempt. Change one hex digit of SecureHash, preserving its format and all other fields. rawReturn:badSignature is this tampered copy, not a fixed fabricated provider signature. Submit before the intact original; then submitting the intact original in Example 10 proves this refusal did not consume the session.

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:badSignature}}"
}
```

```text
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "PAYMENT_SIGNATURE_INVALID",
    "message": "VNPay signature verification failed.",
    "details": [
      {
        "field": "vnpayReturnQuery.vnp_SecureHash",
        "message": "VNPay signature verification failed."
      }
    ]
  }
}
```

### Example 9 — Wrong amount: signature tampering versus verified mismatch

Manual check: obtain a real raw provider query as described below. The unchanged checker cannot replace rawReturn placeholders; sending them literally tests payload syntax, not signature or verified-amount validation.

Changing Amount while keeping the original signature returns PAYMENT_SIGNATURE_INVALID, as Example 8. The following **isolated negative template** requires a valid checksum but an amount different from the persisted session. A real sandbox cannot produce that simply by editing browser values. Use an explicitly controlled local verification fixture/test key if necessary for the denial check; never count it as VNPay success, alter the accepted seed/price contract to force it, or fabricate captured funds. Its eventual HTTP test creates its own session/setup; this scenario is not a dependency for the main sequence.

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:validSignatureWrongAmount}}"
}
```

```text
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "PAYMENT_AMOUNT_MISMATCH",
    "message": "Verified amount does not match this payment session.",
    "details": [
      {
        "field": "vnpayReturnQuery.vnp_Amount",
        "message": "Verified amount does not match this payment session."
      }
    ]
  }
}
```

### Example 10 — Actual signed failed deposit

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

Use the first deposit session from Example 4 and obtain a genuine provider-observed failure, e.g. ResponseCode 51/TransactionStatus 02. Submit its complete raw query. If the sandbox cannot generate that failure case, record the limitation; do not fabricate provider fields or reinterpret an unrelated transaction. The response below assumes that observed pair.

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:depositFailure}}"
}
```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:deposit}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Thất bại",
    "failureReason": "VNPay: tài khoản không đủ số dư.",
    "processedAt": "{{realProcessedAt:deposit}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:deposit}}",
    "providerTransactionNo": "{{transactionNo:deposit}}",
    "providerResponseCode": "51",
    "providerTransactionStatus": "02",
    "reconciliationRequired": false,
    "reconciliationReason": null
  },
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId={{session:deposit}}"
}
```

### Example 11 — New attempt, then actual signed cancellation

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

After the failed attempt, create a **new** checkout/reference. Use VNPay's cancel action, capture ResponseCode 24 and its actual definitive unsuccessful TransactionStatus (do not invent it), then submit. Cancellation of an attempt does not cancel the booking.

```text
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "phase": "deposit"
}
```

```text
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:depositCancel}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "{{checkoutUrl:depositCancel}}",
    "returnUrl": "/booking/GS-1024/payment-result",
    "createdAt": "{{realCreatedAt:depositCancel}}",
    "expiresAt": "{{realExpiresAt:depositCancel}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:depositCancel}}",
    "providerTransactionNo": null,
    "providerResponseCode": null,
    "providerTransactionStatus": null,
    "reconciliationRequired": false,
    "reconciliationReason": null
  }
}
```

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:depositCancel}}"
}
```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:depositCancel}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Thất bại",
    "failureReason": "Khách hàng đã hủy thanh toán trên VNPay.",
    "processedAt": "{{realProcessedAt:depositCancel}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:depositCancel}}",
    "providerTransactionNo": "{{transactionNo:depositCancel}}",
    "providerResponseCode": "24",
    "providerTransactionStatus": "{{capturedNonSuccessStatus}}",
    "reconciliationRequired": false,
    "reconciliationReason": null
  },
  "bookingStatus": "Chờ cọc 30%",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId={{session:depositCancel}}"
}
```

### Example 12 — New attempt, then actual signed deposit success

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

Create another distinct checkout. Actually pay on VNPay; both captured codes must be 00 and resources still free. No success flag is submitted.

```text
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1024",
  "phase": "deposit"
}
```

```text
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:depositSuccess}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "{{checkoutUrl:depositSuccess}}",
    "returnUrl": "/booking/GS-1024/payment-result",
    "createdAt": "{{realCreatedAt:depositSuccess}}",
    "expiresAt": "{{realExpiresAt:depositSuccess}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:depositSuccess}}",
    "providerTransactionNo": null,
    "providerResponseCode": null,
    "providerTransactionStatus": null,
    "reconciliationRequired": false,
    "reconciliationReason": null
  }
}
```

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:depositSuccess}}"
}
```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:depositSuccess}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "{{realProcessedAt:depositSuccess}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:depositSuccess}}",
    "providerTransactionNo": "{{transactionNo:depositSuccess}}",
    "providerResponseCode": "00",
    "providerTransactionStatus": "00",
    "reconciliationRequired": false,
    "reconciliationReason": null
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId={{session:depositSuccess}}"
}
```

### Example 13 — Repeat identical signed success

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

Repeat the exact query, including after restart/original expiry. Verify JWT/account/signature again. Return the stored result (same processedAt) and do not duplicate financial records, reservations, jobs or reminders.

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:depositSuccess}}"
}
```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:depositSuccess}}",
    "bookingId": "GS-1024",
    "phase": "deposit",
    "amount": 540000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "{{realProcessedAt:depositSuccess}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:depositSuccess}}",
    "providerTransactionNo": "{{transactionNo:depositSuccess}}",
    "providerResponseCode": "00",
    "providerTransactionStatus": "00",
    "reconciliationRequired": false,
    "reconciliationReason": null
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1024/payment-result?sessionId={{session:depositSuccess}}"
}
```

### Example 14 — Actual final checkout and signed 70% success

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

GS-1023's selection was saved in Example 3 in this file. Create the final session now and actually pay within its 15 real minutes; do not reuse an expired session or a deposit result. Booking stays confirmed until Nhận ảnh.

```text
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "bookingId": "GS-1023",
  "phase": "final"
}
```

```text
HTTP/1.1 201 Created
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:final}}",
    "bookingId": "GS-1023",
    "phase": "final",
    "amount": 1260000,
    "currency": "VND",
    "status": "Chờ thanh toán",
    "timeoutMinutes": 15,
    "checkoutUrl": "{{checkoutUrl:final}}",
    "returnUrl": "/booking/GS-1023/payment-result",
    "createdAt": "{{realCreatedAt:final}}",
    "expiresAt": "{{realExpiresAt:final}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:final}}",
    "providerTransactionNo": null,
    "providerResponseCode": null,
    "providerTransactionStatus": null,
    "reconciliationRequired": false,
    "reconciliationReason": null
  }
}
```

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:finalSuccess}}"
}
```

```text
HTTP/1.1 200 OK
Content-Type: application/json

{
  "session": {
    "sessionId": "{{session:final}}",
    "bookingId": "GS-1023",
    "phase": "final",
    "amount": 1260000,
    "status": "Đã thanh toán",
    "failureReason": null,
    "processedAt": "{{realProcessedAt:final}}",
    "provider": "vnpay",
    "providerTxnRef": "{{txnRef:final}}",
    "providerTransactionNo": "{{transactionNo:final}}",
    "providerResponseCode": "00",
    "providerTransactionStatus": "00",
    "reconciliationRequired": false,
    "reconciliationReason": null
  },
  "bookingStatus": "Đã đặt lịch",
  "depositHeldReason": null,
  "redirectUrl": "/booking/GS-1023/payment-result?sessionId={{session:final}}"
}
```

### Example 15 — Isolated signed merchant/transaction binding refusals

Manual check: use the real captured session/provider result. These text blocks are not sent by contract-check, which only expands token placeholders. Keep the stated success/refusal checks.

These are separate negative scenarios, not different outcomes to force onto Example 12. Tampering with merchant/reference without a valid new checksum first fails signature verification. Only an otherwise verified return reaches binding errors; use clearly labelled isolated local negative fixtures when the real sandbox cannot supply one, without claiming capture success.

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:validSignatureWrongMerchant}}"
}
```

```text
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "PAYMENT_MERCHANT_MISMATCH",
    "message": "Verified merchant does not match this integration.",
    "details": [
      {
        "field": "vnpayReturnQuery.vnp_TmnCode",
        "message": "Verified merchant does not match this integration."
      }
    ]
  }
}
```

```text
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "vnpayReturnQuery": "{{rawReturn:conflictingVerifiedTransaction}}"
}
```

```text
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "PAYMENT_REFERENCE_MISMATCH",
    "message": "Verified transaction is already bound to another payment session.",
    "details": []
  }
}
```

## Sandbox acceptance and verification checklist

On 2026-12-23 the implementer confirmed the VNPay sandbox integration complete after testing the deposit and final-payment flow. This is manual acceptance reported by the implementer, not an assistant browser run. See [BACKEND.md section 8](../../BACKEND.md#8-thanh-toán-và-nhắc-lịch). The checks below remain a reproducibility/regression checklist; this confirmation does not claim every negative scenario was exercised on the real gateway. Credentials and signed raw returns are not committed.

- For reproduction, configure this project's working sandbox TmnCode/hash secret locally and confirm 2.1.0 HMAC-SHA512, merchant category other, 15-minute expiry and exact HTTP localhost return acceptance. Use the official current test card/account instructions for the issued merchant; do not invent or commit card/OTP/account values.
- Inspect actual checkout amounts 54000000 and 126000000, real GMT+7 CreateDate/ExpireDate and UTC API dates while APP_NOW remains the October story time. Advance APP_NOW without extending checkout or JWT expiry.
- Capture real raw success/failure/cancel queries and optional/empty field behavior. Verify both deposit and final success and persistence across restart. This document contains no real captured signature/query.
- Verify checksum normalization (space/plus/percent), missing/edited signature, amount/merchant/reference tampering, identical replay and simultaneous deposit/resource contention. Controlled local signatures/doubles prove denial/rule behavior only, not real VNPay capture.
- Verify direct return/reload, login recovery and authenticated relative API submission at localhost:4173, with inbound IPN/webhook unavailable. Browser close/missing return only times out: this browser-only design cannot discover payment without a returned signed result; retain this operational limit and reconcile offline rather than claim background settlement discovery.
- Verify capture after expiry/cancellation/ineligible phase goes to reconciliation without duplicate charge/slot/job/reminder; offline refund workflow remains outside this API.

## Changes

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- Contract-check review — Separate provider/session-dependent manual checks from runnable examples; do not send unresolved placeholders or fabricate signatures. Add runnable pending discovery before checkout.

- Contract-check review — Include the full booking projection and paymentReconciliation in success responses; no API rule changed.

- 2026-12-23 — Prioritize the active pending attempt in discovery; consecutive attempts may share the same second and UUID ordering does not establish creation order.

- 2026-12-23 — Add owner-only persisted pending-session discovery/resume, explicit legacy/state limits and read-only retry flow; preserve checkout 409/deadline and existing session/Admin response.

- 2026-12-23 — Record implementer-confirmed sandbox completion for deposit and final payment; retain regression checks and distinguish manual acceptance from local fixtures. No endpoint or payment-rule changes.

- 2026-12-13 — Cross-reference 05's Admin-only booking detail reconciliation projection of existing evidence. Late captures are visible with exact wire amounts and reasons without changing applied paid flags. This is read-only; structured offline-refund notes are not in the current data model.

- 2026-12-12 — Select VNPay sandbox PAY 2.1.0 using official references, exact browser return/raw-query callback, full PAY/return fields and HMAC-SHA512 encoding/signature verification. Define merchant/amount/reference/transaction/session binding, real payment clocks, provider metadata/application errors, success/failure/cancel/mismatch/replay and reconciliation behavior. Preserve independent prerequisites, distinguish actual-capture templates from isolated negative fixtures, and list sandbox credentials/configuration/evidence still unverified; no fake provider data is payment-success evidence.

- 2026-12-12 — Remove the PA#3 outcome simulator and internal checkout URL as payment authority; retain provider-independent pricing, guards, idempotency, transaction/resource and reconciliation rules for R3/R4/R6/R8. Include fresh-seed API prerequisites and final-photo selection, add ownership/forgery refusal pairs and explicitly block real checkout/signed-result details until the team selects a gateway and supplies working sandbox credentials. Provider-dependent positive schemas are illustrative, not claims of sandbox verification.

- 2026-11-30 — Specify deposit retry, final settlement, result lookup and state guard behavior.
- 2026-11-30 — Separate PA#3 timeout behavior from PA#4 provider reconciliation.
