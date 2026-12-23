# 03 — Conversations, Chat & Schedule Proposals (`chat`)

Covers **G3**, **G4**, **G5** (Admin sending a schedule proposal in chat), and **G6** (Customer accepting or rejecting a proposed schedule slot before a booking can be created).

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
  "token": "{{token:linh}}",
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
  "token": "{{token:thao}}",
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
  "email": "han@gradstudio.test",
  "password": "password123"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "token": "{{token:han}}",
  "tokenType": "Bearer",
  "user": {
    "id": "usr_han",
    "fullName": "Hân",
    "email": "han@gradstudio.test",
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
  "token": "{{token:customer2}}",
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

The main Example requests below create their own `conv_1024` and `prop_1024_1` and accept the proposal. The text-only example first uses seeded `conv_1023`. Hân uses seeded `conv_1022`/`prop_1022_1`; no other file is required.


## Business Rules Summary

- **100% Automatic Conversation Status Transitions (No Manual Admin Edit):**
  1. `"Chưa trả lời"` $\rightarrow$ `"Đang tư vấn"` automatically when `Admin` sends the first reply message.
  2. `"Đang tư vấn"` $\rightarrow$ `"Đã chốt lịch"` automatically when `Customer` accepts an active schedule proposal (`decision: "accepted"`).
  3. `"Đã chốt lịch"` $\rightarrow$ `"Hoàn thành"` automatically when the linked booking reaches `"Hoàn thành"` (`POST /api/bookings/{bookingId}/confirm-delivery`).
  4. **Booking Cancellation Exception:** When `Admin` cancels a booking (`POST /api/bookings/{bookingId}/cancel`), the conversation **remains** `"Đã chốt lịch"` (no separate cancelled status).
- **1-to-1 Cardinality & Message Routing Rules:**
  - Each conversation links to at most **1 booking** (`bookingId`). Each customer has at most **1 open conversation without a booking** (`status` neither `"Hoàn thành"` nor `"Đã chốt lịch"`, and `bookingId == null`).
  - From the catalogue, both request types first reuse the customer's open unbooked thread, if one exists. Without one, a structured request creates a thread. A text-only request instead uses the customer's non-completed thread with the latest message. It starts a new thread if no non-completed thread exists.
  - For latest-message routing, compare message timestamps first. Equal timestamps (including a fixed `APP_NOW`) must be resolved by persisted message append order across that customer's conversations, never by conversation ID. New messages receive an order greater than all existing messages for that customer, under the same customer lock used by routing; this order survives app/server restart. Existing seeded messages with tied local orders retain the timestamp fallback (e.g. Linh's seeded latest message in `conv_1023`). Do not alter business timestamps to manufacture uniqueness.
  - Within a selected conversation, use `POST /api/conversations/{conversationId}/messages` for text. For a new structured request from an already-booked conversation, use `POST /api/conversations`. It goes to a separate unbooked conversation, reusing an open unbooked thread if one already exists and creating one otherwise.
  - Submitting a structured request updates `conversation.inquiry` and appends a `booking_inquiry` message with its own `inquiry` snapshot. A text-only consultation appends a `text` message and leaves any existing inquiry unchanged. New text-only threads return `inquiry: null`.
- **Schedule Proposal Superseding Rules:**
  - Successfully sending a new proposal in a conversation immediately invalidates (`status: "expired"`) any previous active proposal in that conversation. Attempting to respond to an invalidated proposal returns `409 Conflict` (`PROPOSAL_EXPIRED`).
  - If the customer had already accepted an earlier proposal (`conversation.status == "Đã chốt lịch"`) and `Admin` sends a **new** proposal before creating a booking, the previously accepted proposal becomes `"expired"` and the conversation reverts to `"Đang tư vấn"` (re-locking booking creation until the new proposal is accepted).
  - **Another open conversation blocks reopening:** If that customer already has a different open unbooked conversation (`"Chưa trả lời"` or `"Đang tư vấn"`), refuse the new proposal with `409 INVALID_STATE_TRANSITION`. Keep both conversations, all proposals/messages and ID counters unchanged; the accepted proposal remains accepted. Do not automatically close, merge or reroute either conversation. Without another open conversation, superseding remains allowed.
  - Serialize structured-request routing and proposal replacement for the same customer. If the new inquiry creates conversation B first, reopening accepted A returns the 409 above. If proposal replacement reopens A first, the inquiry reuses A (`200`, `routedToExisting: true`) instead of creating B. Either order leaves exactly one open unbooked conversation and must not cause a constraint-error 500.

---

## `POST /api/conversations`

Start a text-only consultation when only `initialMessage` is supplied, or submit a structured booking request. If any inquiry field is supplied, all conditional inquiry requirements apply. Apply the routing rules above. Appending to any existing thread returns `200 OK` and `routedToExisting: true`. Creating a thread returns `201 Created`, `routedToExisting: false` and initial status `"Chưa trả lời"`.

For text-only requests, `message.type` is `text` and the message has no `inquiry`. The response includes the existing `conversation.inquiry`, or null when the conversation has no inquiry. A text routed into an existing thread retains that thread's status and booking link.

- **Allowed Roles:** `Customer`
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `packageId` | `string` | Conditional | Required for a structured request. Valid package ID from `/api/catalog/services`, e.g. `"pkg_grad_premium"` |
| `serviceType` | `string` | Conditional | Required for a structured request. Exact service type of the selected package, max 80 characters, e.g. `"Tốt nghiệp cá nhân"` |
| `preferredDate` | `string` | Conditional | Required for a structured request. Date in `YYYY-MM-DD` format (past and same-day dates allowed) |
| `preferredStartTime` | `string` | Conditional | Required for a structured request. Requested shoot start in local 24-hour `HH:mm` format |
| `extras` | `array<string>` | No | Unique optional extra codes from `["makeup", "costume"]`, at 0 VND. Default `[]`. A package with `makeupIncluded: true` needs a make-up slot even if the list is empty. |
| `soLuongNguoi` | `integer` | Conditional | Required if `serviceType === "Kỷ yếu lớp"` (`1–1000`). Omit or pass null for fixed-price packages. |
| `initialMessage` | `string` | Yes | Non-empty message, min 1 character, max 1000 characters |

### Success Response (`201 Created` — New Conversation)

```json
{
  "routedToExisting": false,
  "conversation": {
    "id": "conv_1024",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Chưa trả lời",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    },
    "bookingId": null,
    "createdAt": "2026-10-18T02:00:00Z",
    "updatedAt": "2026-10-18T02:00:00Z"
  },
  "message": {
    "id": "msg_01",
    "conversationId": "conv_1024",
    "senderId": "usr_linh",
    "senderName": "Nguyễn Thúy Linh",
    "senderRole": "Customer",
    "type": "booking_inquiry",
    "content": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
    "createdAt": "2026-10-18T02:00:00Z",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    }
  }
}
```

### Success Response (`200 OK` — Routed to an Existing Conversation)

```json
{
  "routedToExisting": true,
  "conversation": {
    "id": "conv_1024",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Đang tư vấn",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "13:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    },
    "bookingId": null,
    "createdAt": "2026-10-18T02:00:00Z",
    "updatedAt": "2026-10-18T02:09:00Z"
  },
  "message": {
    "id": "msg_02b",
    "conversationId": "conv_1024",
    "senderId": "usr_linh",
    "senderName": "Nguyễn Thúy Linh",
    "senderRole": "Customer",
    "type": "booking_inquiry",
    "content": "Vậy mình chuyển sang hỏi khung 13:00 ngày 24/10/2026 nhé.",
    "createdAt": "2026-10-18T02:09:00Z",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "13:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    }
  }
}
```

### Error Responses

- **`400 Bad Request`** — Missing or invalid inquiry fields:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid booking inquiry payload.",
      "details": [
        { "field": "preferredDate", "message": "preferredDate must use YYYY-MM-DD format." },
        { "field": "initialMessage", "message": "initialMessage must not be empty." }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Customer`:
  ```json
  {
    "error": {
      "code": "FORBIDDEN",
      "message": "Only Customer accounts can initiate booking inquiries.",
      "details": []
    }
  }
  ```
- **`404 Not Found`** — Referenced `packageId` does not exist.

### Example 1 (Text Routes to the Latest Non-Completed Conversation)

```http
POST /api/conversations HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "initialMessage": "Studio ơi, mình xem ảnh preview của lịch trước ở đâu ạ?"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "routedToExisting": true,
  "conversation": {
    "id": "conv_1023",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Đã chốt lịch",
    "inquiry": null,
    "bookingId": "GS-1023",
    "createdAt": "2026-10-17T02:00:00Z",
    "updatedAt": "2026-10-18T01:59:00Z"
  },
  "message": {
    "id": "msg_1023_followup",
    "conversationId": "conv_1023",
    "senderId": "usr_linh",
    "senderName": "Nguyễn Thúy Linh",
    "senderRole": "Customer",
    "type": "text",
    "content": "Studio ơi, mình xem ảnh preview của lịch trước ở đâu ạ?",
    "createdAt": "2026-10-18T01:59:00Z"
  }
}
```

### Example 2 (Structured Request Starts a Separate Conversation)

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
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    },
    "bookingId": null,
    "createdAt": "2026-10-18T02:00:00Z",
    "updatedAt": "2026-10-18T02:00:00Z"
  },
  "message": {
    "id": "msg_01",
    "conversationId": "conv_1024",
    "senderId": "usr_linh",
    "senderName": "Nguyễn Thúy Linh",
    "senderRole": "Customer",
    "type": "booking_inquiry",
    "content": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
    "createdAt": "2026-10-18T02:00:00Z",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    }
  }
}
```

---

## `GET /api/conversations`

List conversations. `Admin` views all studio conversations optionally filtered by status; `Customer` views only their own conversations.

- **Allowed Roles:** `Customer`, `Admin`
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `status` | `string` | No | Exact match in `["Chưa trả lời", "Đang tư vấn", "Đã chốt lịch", "Hoàn thành"]` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "conversations": [
    {
      "id": "conv_1024",
      "customerId": "usr_linh",
      "customerName": "Nguyễn Thúy Linh",
      "customerEmail": "linh@gradstudio.test",
      "status": "Chưa trả lời",
      "inquiry": {
        "packageId": "pkg_grad_premium",
        "packageName": "Gói Tốt nghiệp Premium",
        "serviceType": "Tốt nghiệp cá nhân",
        "preferredDate": "2026-10-24",
        "preferredStartTime": "09:00",
        "extras": ["makeup"],
        "soLuongNguoi": null
      },
      "lastMessagePreview": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
      "bookingId": null,
      "updatedAt": "2026-10-18T02:00:00Z"
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Invalid `status` value:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid conversation status filter.",
      "details": [
        {
          "field": "status",
          "message": "status must be one of: Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành."
        }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is `Staff` or `Superadmin`.

### Example

```http
GET /api/conversations?status=Ch%C6%B0a%20tr%E1%BA%A3%20l%E1%BB%9Di HTTP/1.1
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "conversations": [
    {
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
      "lastMessagePreview": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
      "bookingId": null,
      "updatedAt": "2026-10-23T07:00:00Z"
    },
    {
      "id": "conv_1021",
      "customerId": "usr_customer2",
      "customerName": "Customer 2",
      "customerEmail": "customer2@gradstudio.test",
      "status": "Chưa trả lời",
      "inquiry": null,
      "lastMessagePreview": "Mình muốn tư vấn gói chân dung.",
      "bookingId": null,
      "updatedAt": "2026-10-18T02:00:00Z"
    }
  ]
}
```

---

## `GET /api/conversations/{conversationId}`

Fetch a single conversation, its full chronological message history, and all schedule proposals (including `"pending"`, `"accepted"`, `"rejected"`, and `"expired"` proposals).

The response contains `canCreateBooking` (boolean) and `bookingCreationBlockReason` (string or null). Creation is enabled only when the active proposal is accepted and `conversation.bookingId` is null. A missing, pending, rejected or expired proposal blocks creation with a message. A linked booking also blocks creation. Both roles receive these fields for the current conversation.

- **Allowed Roles:** `Customer` (own conversation only), `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `conversationId` | `string` | Yes | Valid conversation ID, e.g. `conv_1024` |

### Query Parameters

None

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "conversation": {
    "id": "conv_1024",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Đã chốt lịch",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00",
      "extras": ["makeup"],
      "soLuongNguoi": null
    },
    "bookingId": "GS-1024",
    "createdAt": "2026-10-18T02:00:00Z",
    "updatedAt": "2026-10-18T02:25:00Z"
  },
  "messages": [
    {
      "id": "msg_01",
      "conversationId": "conv_1024",
      "senderId": "usr_linh",
      "senderName": "Nguyễn Thúy Linh",
      "senderRole": "Customer",
      "type": "text",
      "content": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
      "createdAt": "2026-10-18T02:00:00Z"
    },
    ...
  ],
  "canCreateBooking": false,
  "bookingCreationBlockReason": "Hội thoại đã có booking.",
  "proposals": [
    {
      "id": "prop_1024_1",
      "conversationId": "conv_1024",
      "status": "accepted",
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
      "comment": null,
      "proposedBy": "Thảo",
      "createdAt": "2026-10-18T02:10:00Z",
      "respondedAt": "2026-10-18T02:15:00Z"
    }
  ]
}
```

### Error Responses

- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — `Customer` attempting to view another customer's conversation, or unauthorized role.
- **`404 Not Found`** — Conversation `conversationId` does not exist.

### Example

```http
GET /api/conversations/conv_1024 HTTP/1.1
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "conversation": {
    "id": "conv_1024",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Chưa trả lời",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-24",
      "preferredStartTime": "09:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    },
    "bookingId": null,
    "createdAt": "2026-10-18T02:00:00Z",
    "updatedAt": "2026-10-18T02:00:00Z"
  },
  "messages": [
    {
      "id": "msg_01",
      "conversationId": "conv_1024",
      "senderId": "usr_linh",
      "senderName": "Nguyễn Thúy Linh",
      "senderRole": "Customer",
      "type": "booking_inquiry",
      "content": "Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.",
      "createdAt": "2026-10-18T02:00:00Z",
      "inquiry": {
        "packageId": "pkg_grad_premium",
        "packageName": "Gói Tốt nghiệp Premium",
        "serviceType": "Tốt nghiệp cá nhân",
        "preferredDate": "2026-10-24",
        "preferredStartTime": "09:00",
        "extras": [
          "makeup"
        ],
        "soLuongNguoi": null
      }
    }
  ],
  "proposals": [],
  "canCreateBooking": false,
  "bookingCreationBlockReason": "Khách chưa đồng ý với lịch được đề xuất."
}
```

---

## `POST /api/conversations/{conversationId}/messages`

Append a plain text message to an existing conversation (including conversations that already have a linked booking). When `Admin` sends the first reply on a `"Chưa trả lời"` thread, the conversation status automatically transitions to `"Đang tư vấn"`.

- **Allowed Roles:** `Customer` (own conversation only), `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `conversationId` | `string` | Yes | Valid conversation ID |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `content` | `string` | Yes | Non-empty trimmed string, min 1 character, max 1000 characters |

### Success Response (`201 Created`)

```json
{
  "message": {
    "id": "msg_02",
    "conversationId": "conv_1024",
    "senderId": "usr_thao",
    "senderName": "Thảo",
    "senderRole": "Admin",
    "type": "text",
    "content": "Chào Linh, khung 09:00 ngày 24/10 bạn Mai bận 08:00–12:00 rồi ạ. Studio đề xuất khung chiều nhé!",
    "createdAt": "2026-10-18T02:08:00Z"
  },
  "conversationStatus": "Đang tư vấn"
}
```

### Error Responses

- **`400 Bad Request`** — Empty or overly long `content`:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid message payload.",
      "details": [
        { "field": "content", "message": "content must be between 1 and 1000 characters." }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — `Customer` posting to another customer's conversation, or unauthorized role.
- **`404 Not Found`** — Conversation `conversationId` does not exist.

### Example

```http
POST /api/conversations/conv_1024/messages HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "content": "Chào Linh, khung 09:00 ngày 24/10 bạn Mai bận 08:00–12:00 rồi ạ. Studio đề xuất khung chiều nhé!"
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "message": {
    "id": "msg_02",
    "conversationId": "conv_1024",
    "senderId": "usr_thao",
    "senderName": "Thảo",
    "senderRole": "Admin",
    "type": "text",
    "content": "Chào Linh, khung 09:00 ngày 24/10 bạn Mai bận 08:00–12:00 rồi ạ. Studio đề xuất khung chiều nhé!",
    "createdAt": "2026-10-18T02:08:00Z"
  },
  "conversationStatus": "Đang tư vấn"
}
```

---

## `POST /api/conversations/{conversationId}/proposals`

Admin sends a structured schedule proposal card inside the chat thread after verifying availability and studio operating hours. Use the package and customer extras being discussed to decide whether to include a make-up slot. The booking endpoint enforces this when creating the booking from the proposal.

- **Superseding Behavior:** On success, immediately marks any prior proposal in `conversationId` (`"pending"` or `"accepted"`) as `"expired"`. If the conversation was `"Đã chốt lịch"` (and no booking has been created yet), `conversationStatus` reverts to `"Đang tư vấn"`. Before making any changes, reject reopening when the same customer has another open unbooked conversation, as specified above.
- **Allowed Roles:** `Admin`

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `conversationId` | `string` | Yes | Valid conversation ID |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `shootDate` | `string` | Yes | Date in `YYYY-MM-DD` format |
| `makeupSlot` | `object` | No | `{ "startTime": "HH:mm", "endTime": "HH:mm", "staffId": string }` (omitted/null if booking has no makeup) |
| `shootSlot` | `object` | Yes | `{ "startTime": "HH:mm", "endTime": "HH:mm", "staffId": string, "roomId": string }` |
| `note` | `string` | No | Optional note shown on proposal card, max 300 characters |
| `changeReason` | `string` | No | Reason for proposing a different time, max 300 characters. Returned on the proposal, or null if omitted |

### Success Response (`201 Created`)

```json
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
    "changeReason": "Mai bận 08:00–12:00",
    "note": "Make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B.",
    "proposedBy": "Thảo",
    "createdAt": "2026-10-18T02:10:00Z",
    "respondedAt": null
  },
  "supersededProposalIds": [],
  "conversationStatus": "Đang tư vấn",
  "message": {
    "id": "msg_03",
    "conversationId": "conv_1024",
    "senderId": "usr_thao",
    "senderName": "Thảo",
    "senderRole": "Admin",
    "type": "schedule_proposal",
    "proposalId": "prop_1024_1",
    "content": "Đề xuất lịch: Thứ Bảy 24/10/2026 — Make-up 13:00–14:00 (Mai), Chụp 14:00–16:00 (Tuấn, Phòng B).",
    "createdAt": "2026-10-18T02:10:00Z"
  }
}
```

### Error Responses

- **`400 Bad Request`** — Invalid time format, `endTime` not after `startTime`, or slot outside configured studio business hours (`OUTSIDE_BUSINESS_HOURS`).
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.
- **`404 Not Found`** — Conversation, staff or room not found.
- **`409 Conflict`** — A proposed resource has a schedule overlap (`SCHEDULE_CONFLICT`), conversation already has a booking (`BOOKING_ALREADY_EXISTS`), or reopening would conflict with another open unbooked conversation (`INVALID_STATE_TRANSITION`). Check the booking and reopening guards before the schedule check and any writes. For the reopening refusal, return exactly:
  ```json
  {
    "error": {
      "code": "INVALID_STATE_TRANSITION",
      "message": "Khách đang có hội thoại khác đang mở nên chưa thể thay đề xuất trong hội thoại này.",
      "details": []
    }
  }
  ```
  For a schedule overlap:
  ```json
  {
    "error": {
      "code": "SCHEDULE_CONFLICT",
      "message": "Mai bận 08:00–12:00",
      "details": [
        { "field": "makeupSlot", "message": "Mai bận 08:00–12:00" }
      ]
    }
  }
  ```

### Example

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
    "changeReason": "Mai bận 08:00–12:00",
    "note": "Make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B.",
    "proposedBy": "Thảo",
    "createdAt": "2026-10-18T02:10:00Z",
    "respondedAt": null
  },
  "supersededProposalIds": [],
  "conversationStatus": "Đang tư vấn",
  "message": {
    "id": "msg_03",
    "conversationId": "conv_1024",
    "senderId": "usr_thao",
    "senderName": "Thảo",
    "senderRole": "Admin",
    "type": "schedule_proposal",
    "proposalId": "prop_1024_1",
    "content": "Đề xuất lịch: Thứ Bảy 24/10/2026 — Make-up 13:00–14:00 (Mai), Chụp 14:00–16:00 (Tuấn, Phòng B).",
    "createdAt": "2026-10-18T02:10:00Z"
  }
}
```

---

## `POST /api/conversations/{conversationId}/proposals/{proposalId}/respond`

Customer accepts or rejects an active `"pending"` schedule proposal in chat:
- **`decision: "accepted"`:** Updates proposal to `"accepted"`, transitions `conversationStatus` to `"Đã chốt lịch"`, and sets `canCreateBooking: true`.
- **`decision: "rejected"`:** Updates proposal to `"rejected"`, keeps `conversationStatus` as `"Đang tư vấn"`, and keeps `canCreateBooking: false` so `Admin` can send another proposal.
- **Expired proposal (`status: "expired"`):** Returns `409 Conflict` (`PROPOSAL_EXPIRED`).

For either successful decision, store `comment` on the proposal so both roles see it in the chat card after reload. Proposal detail includes `comment` as a string or null. The response omits the comment because the caller already supplied it.

- **Allowed Roles:** `Customer` (own conversation only)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `conversationId` | `string` | Yes | Valid conversation ID |
| `proposalId` | `string` | Yes | Valid proposal ID belonging to `conversationId` |

### Query Parameters

None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `decision` | `string` | Yes | Must be `"accepted"` or `"rejected"` |
| `comment` | `string` | No | Optional customer note, max 300 characters |

### Success Response (`200 OK` — Accepted)

```json
{
  "proposal": {
    "id": "prop_1024_1",
    "conversationId": "conv_1024",
    "status": "accepted",
    "respondedAt": "2026-10-18T02:15:00Z"
  },
  "conversationStatus": "Đã chốt lịch",
  "canCreateBooking": true
}
```

### Success Response (`200 OK` — Rejected)

```json
{
  "proposal": {
    "id": "prop_1024_0",
    "conversationId": "conv_1024",
    "status": "rejected",
    "respondedAt": "2026-10-18T02:09:30Z"
  },
  "conversationStatus": "Đang tư vấn",
  "canCreateBooking": false
}
```

### Error Responses

- **`400 Bad Request`** — Invalid `decision` value:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid proposal response.",
      "details": [
        { "field": "decision", "message": "decision must be 'accepted' or 'rejected'." }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller is not the customer who owns `conversationId`.
- **`404 Not Found`** — Conversation or proposal does not exist.
- **`409 Conflict`** — Proposal was superseded by a newer proposal (`PROPOSAL_EXPIRED`) or already responded to (`INVALID_STATE_TRANSITION`):
  ```json
  {
    "error": {
      "code": "PROPOSAL_EXPIRED",
      "message": "This schedule proposal is no longer valid because a newer proposal was sent.",
      "details": [
        { "field": "proposalId", "message": "Proposal 'prop_1024_0' has expired." }
      ]
    }
  }
  ```

### Example 1 (Customer Accepts Proposal)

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
    "respondedAt": "2026-10-18T02:15:00Z"
  },
  "conversationStatus": "Đã chốt lịch",
  "canCreateBooking": true
}
```

### Example 2 (Customer Rejects Proposal — Conversation Remains `Đang tư vấn`)

```http
POST /api/conversations/conv_1022/proposals/prop_1022_1/respond HTTP/1.1
Authorization: Bearer {{token:han}}
Content-Type: application/json

{
  "decision": "rejected",
  "comment": "Khung 16:00 hơi trễ với mình, studio xem giúp mình khung 13:00–16:00 được không ạ?"
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "proposal": {
    "id": "prop_1022_1",
    "conversationId": "conv_1022",
    "status": "rejected",
    "respondedAt": "2026-10-18T02:09:30Z"
  },
  "conversationStatus": "Đang tư vấn",
  "canCreateBooking": false
}
```

---

## Ownership refusal after the main examples (S4)

```http
GET /api/conversations/conv_1024 HTTP/1.1
Authorization: Bearer {{token:customer2}}

```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{
  "error": {
    "code": "FORBIDDEN",
    "message": "You do not own this conversation.",
    "details": []
  }
}
```

`GET /api/conversations` as customer2 lists only their own seeded conversation(s), never Linh's. The successful Admin GET above is the positive control. The refusal changes no messages, proposals or booking links.

---

## Path identifier encoding

All chat path IDs must have valid URL percent encoding and decode to valid UTF-8. After authentication, malformed encoding returns `400 VALIDATION_ERROR`, using the common error handler and one detail per invalid field (`conversationId`, `proposalId`). It must not return 500 or echo parser internals. This applies to detail, messages, proposals and proposal response paths; invalid input changes no data or counters. A correctly encoded, syntactically valid but nonexistent ID still returns 404.

Using this file's login prerequisites, these checks require no conversation creation:

```http
GET /api/conversations/%FF HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid path parameters.",
    "details": [{ "field": "conversationId", "message": "conversationId must use valid URL encoding." }]
  }
}
```

`GET /api/conversations/%E0%A4%A` returns the same response. For `POST /api/conversations/conv_1024/proposals/%FF/respond` with `{"decision":"accepted"}` and Linh's token, return the same 400 envelope with detail `{"field":"proposalId","message":"proposalId must use valid URL encoding."}`; path encoding validation happens before resource lookup. If both path IDs have invalid encoding, include one detail for each. Missing/invalid authentication still returns 401.

## Changes

- Contract-check review — Show both list entries, including null inquiry; supply the missing response for the second inquiry prerequisite.

- 2026-12-13 — Correct fixed-APP_NOW latest-message routing by specifying persisted append-order comparison when timestamps tie, instead of conversation-ID comparison. Clarify malformed percent/UTF-8 path IDs as field-specific 400 VALIDATION_ERROR, with self-contained examples using only this file's logins. These clarify existing routing/validation promises; no schema, seed or booking change is required.

- 2026-12-13 — Team-authorized clarification: refuse reopening an accepted, unbooked conversation when the same customer has another open unbooked thread, with 409 INVALID_STATE_TRANSITION and no changes to either thread, proposals, messages or counters. Preserve the one-open-thread constraint without closing/merging conversations; specify both serial outcomes for concurrent inquiry routing and proposal replacement. Added a self-contained alternative example below, using only this file's fresh-seed prerequisites. No booking endpoint or schema change is authorized by this clarification.

- 2026-12-12 — Include all login prerequisites and an explicit customer2 cross-owner refusal, keeping the existing self-contained conversation/proposal sequence and Hân fixture. This makes file 03 independent from a fresh seed and documents S4 without changing valid chat/routing behavior.

## Independent alternative example — Another open thread blocks proposal replacement

Start from a fresh seed. Run this file's login prerequisites, text-only Example 1, structured Example 2, the Admin message Example, the afternoon proposal Example and Customer Accepts Proposal Example 1. These requests create accepted `conv_1024`/`prop_1024_1` without a booking. Do not execute contract 05 or create any booking. The successful proposal Example above is the positive control when no other open thread exists.

Linh now submits another structured inquiry. Since `conv_1024` is accepted and no open unbooked thread exists, this creates B. Capture its returned ID as `{{conversationBId}}` (on this sequence, `conv_1026`; seeded `conv_1025` is skipped).

```http
POST /api/conversations HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{
  "packageId": "pkg_grad_premium",
  "serviceType": "Tốt nghiệp cá nhân",
  "preferredDate": "2026-10-26",
  "preferredStartTime": "14:00",
  "extras": ["makeup"],
  "initialMessage": "Mình muốn hỏi thêm một buổi chụp khác."
}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{
  "routedToExisting": false,
  "conversation": {
    "id": "conv_1026",
    "customerId": "usr_linh",
    "customerName": "Nguyễn Thúy Linh",
    "customerEmail": "linh@gradstudio.test",
    "status": "Chưa trả lời",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-26",
      "preferredStartTime": "14:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    },
    "bookingId": null,
    "createdAt": "2026-10-18T02:00:00Z",
    "updatedAt": "2026-10-18T02:00:00Z"
  },
  "message": {
    "id": "msg_01",
    "conversationId": "conv_1026",
    "senderId": "usr_linh",
    "senderName": "Nguyễn Thúy Linh",
    "senderRole": "Customer",
    "type": "booking_inquiry",
    "content": "Mình muốn hỏi thêm một buổi chụp khác.",
    "createdAt": "2026-10-18T02:00:00Z",
    "inquiry": {
      "packageId": "pkg_grad_premium",
      "packageName": "Gói Tốt nghiệp Premium",
      "serviceType": "Tốt nghiệp cá nhân",
      "preferredDate": "2026-10-26",
      "preferredStartTime": "14:00",
      "extras": [
        "makeup"
      ],
      "soLuongNguoi": null
    }
  }
}
```

Expect `201 Created`, `routedToExisting: false`, conversation B with `status: "Chưa trả lời"`, `bookingId: null`, and its own `booking_inquiry` message. Record GET detail of A and B before continuing.

```http
POST /api/conversations/conv_1024/proposals HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "shootDate": "2026-10-24",
  "makeupSlot": { "startTime": "13:00", "endTime": "14:00", "staffId": "usr_mai" },
  "shootSlot": { "startTime": "14:00", "endTime": "16:00", "staffId": "usr_tuan", "roomId": "room_b" },
  "note": "Studio muốn thay đề xuất trong hội thoại A."
}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{
  "error": {
    "code": "INVALID_STATE_TRANSITION",
    "message": "Khách đang có hội thoại khác đang mở nên chưa thể thay đề xuất trong hội thoại này.",
    "details": []
  }
}
```

GET detail of A and B again: both responses retain the same conversation fields, proposals and messages. A remains `"Đã chốt lịch"`, `prop_1024_1` remains `"accepted"`, and A still has `canCreateBooking: true`; B remains open. No new proposal/message or counter allocation occurs. B being `"Đang tư vấn"` instead also blocks reopening A. This example does not create a booking or complete R2.

### Fixed-clock latest-message routing check

From the same independent setup above, send the afternoon proposal to B (`{{conversationBId}}`) as Thảo, then accept B's returned proposal as Linh using the proposal/response bodies in this file. A and B are now both accepted with no booking. With fixed `APP_NOW`, POST a new text message to A using `/api/conversations/conv_1024/messages`, then POST `/api/conversations` with only `{"initialMessage":"Tiếp tục hội thoại vừa nhắn."}`. Expect 200, `routedToExisting: true`, `conversation.id: "conv_1024"`; B's higher ID must not win. Send a new message to B and repeat the text-only catalog request: it now routes to B. Timestamps may all remain identical. An application restart without reseeding must preserve these choices.
