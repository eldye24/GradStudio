# 04 — Schedule Conflict Check & Availability (`schedule`)

Covers **G5** (checking staff and room overlaps for a candidate time window, returning human-readable conflict reasons such as `"Mai bận 08:00–12:00"`, and suggesting open time slots) and resource validation reused by **G10** when rescheduling a booking.

## Independent execution from a fresh seed

Run this file alone after `npm run seed` and server startup. Do not run another contract file first. Read README section 7 for fixture and placeholder conventions. The following login requests are part of this file; capture each actual signed JWT in its named placeholder. Response tokens shown in braces represent captured values, not literal tokens accepted by the server.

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

No booking is created in this file. Seed Mai busy 08:00–12:00 on 24/10/2026 and keep the accepted afternoon schedule free. The existing first example means shoot at 09:00, with preceding make-up 08:00–09:00. The additional pair below directly checks Mai at 09:00.


## Schedule Validation Rules

- **Checked Resources:** Conflict checks evaluate make-up artists, photographers and studio rooms. Only confirmed reservations and pre-existing busy periods block a resource. `Đã đặt lịch` bookings block their required intervals; `Chờ cọc 30%` bookings and proposals do not hold resources. Deposit confirmation and rescheduling must use the same checks (R1/R4/R7).
  - If a booking/proposal does not include makeup (`makeupSlot` is `null` or omitted), make-up artist assignment and conflict checks are skipped.
  - Costume rental is a preparation note on the inquiry or booking. It has no stock or scheduling check.
- **Half-Open Time Intervals `[startTime, endTime)`:**
  - Dates are local to `Asia/Ho_Chi_Minh`. Each segment must have `startTime < endTime` on the supplied date. Make-up must finish on or before the shoot starts.
  - Adjacent back-to-back sessions on the same staff member or room do **not** conflict and require zero buffer time (e.g., a session ending at `14:00` (`[13:00, 14:00)`) allows the next session on the same resource to start at `14:00` (`[14:00, 16:00)`)).
- **Studio Operating Hours (`09-admin.md`):**
  - Requested slots must fall within the studio's configured operating hours for the target day of week (`weekdayHours` for Mon–Fri; `weekendHours` for Sat–Sun, configured in `GET/PUT /api/admin/settings`).
  - Any slot extending before `openTime` or after `closeTime` returns `400 Bad Request` (`OUTSIDE_BUSINESS_HOURS`) with a clear message stating the valid window.
- **Past Dates & Same-Day Rush Bookings:**
  - Past and same-day dates remain allowed under the existing contract; normal calendar, time and opening-hour validation still applies. Any future policy restricting them needs team agreement and must use APP_NOW rather than the grading host date.

---

## `POST /api/schedule/check`

Check whether specified staff members (make-up artist, photographer) and studio room are available for a requested date and time window within studio business hours. If any conflict exists, returns `hasConflict: true`, detailed conflict reasons, and up to three alternative slots, or an empty array if none qualify. Suggestions preserve the requested duration of each slot and recheck all selected resources. Conflict checks do not hold the slot.

- **Allowed Roles:** `Admin`
- **Path Parameters:** None
- **Query Parameters:** None

### Request Body

| Field | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `date` | `string` | Yes | Date in `YYYY-MM-DD` format (past and same-day dates allowed) |
| `makeupSlot` | `object` | No | `{ "startTime": "HH:mm", "endTime": "HH:mm", "staffId": string }` or `null` (skipped when booking has no makeup) |
| `shootSlot` | `object` | Yes | `{ "startTime": "HH:mm", "endTime": "HH:mm", "staffId": string, "roomId": string }` |
| `excludeBookingId` | `string` | No | Optional booking code (e.g. `"GS-1024"`) excluded during reschedule conflict checks (G10) |

### Success Response (`200 OK` — Conflict Found)

`conflicts[].resourceType` is `staff` or `room`.

```json
{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "hasConflict": true,
  "conflicts": [
    {
      "resourceType": "staff",
      "resourceId": "usr_mai",
      "resourceName": "Mai",
      "conflictStart": "08:00",
      "conflictEnd": "12:00",
      "reason": "Mai bận 08:00–12:00"
    }
  ],
  "suggestedSlots": [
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
        "staffName": "Tuấn",
        "roomId": "room_b",
        "roomName": "Phòng B"
      }
    }
  ]
}
```

### Success Response (`200 OK` — No Conflict)

```json
{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "hasConflict": false,
  "conflicts": [],
  "suggestedSlots": []
}
```

### Error Responses

- **`400 Bad Request`** — Invalid date/time format (`VALIDATION_ERROR`) or slot outside configured weekday/weekend opening hours (`OUTSIDE_BUSINESS_HOURS`):
  ```json
  {
    "error": {
      "code": "OUTSIDE_BUSINESS_HOURS",
      "message": "Khung giờ yêu cầu (19:00–21:00) nằm ngoài giờ mở cửa cuối tuần của studio (08:00–20:00).",
      "details": [
        {
          "field": "shootSlot",
          "message": "Giờ mở cửa T7–CN là 08:00–20:00."
        }
      ]
    }
  }
  ```
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.
- **`404 Not Found`** — Referenced staff, room or excluded booking does not exist.

### Example 1 (Staff Conflict on `2026-10-24` at `09:00` + Suggested Slot)

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "date": "2026-10-24",
  "makeupSlot": {
    "startTime": "08:00",
    "endTime": "09:00",
    "staffId": "usr_mai"
  },
  "shootSlot": {
    "startTime": "09:00",
    "endTime": "11:00",
    "staffId": "usr_tuan",
    "roomId": "room_b"
  }
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "hasConflict": true,
  "conflicts": [
    {
      "resourceType": "staff",
      "resourceId": "usr_mai",
      "resourceName": "Mai",
      "conflictStart": "08:00",
      "conflictEnd": "12:00",
      "reason": "Mai bận 08:00–12:00"
    }
  ],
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
```

### Example 2 (Outside Configured Weekend Business Hours)

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "date": "2026-10-24",
  "makeupSlot": null,
  "shootSlot": {
    "startTime": "19:00",
    "endTime": "21:00",
    "staffId": "usr_tuan",
    "roomId": "room_b"
  }
}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "OUTSIDE_BUSINESS_HOURS",
    "message": "Khung giờ yêu cầu (19:00–21:00) nằm ngoài giờ mở cửa cuối tuần của studio (08:00–20:00).",
    "details": [
      {
        "field": "shootSlot",
        "message": "Giờ mở cửa T7–CN là 08:00–20:00."
      }
    ]
  }
}
```

---

## `GET /api/schedule/availability`

Fetch the full daily resource timeline for studio staff and rooms on a given date, plus the configured weekday/weekend studio operating hours.

- **Allowed Roles:** `Admin`
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `date` | `string` | Yes | Date in `YYYY-MM-DD` format |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "staff": [
    {
      "staffId": "usr_mai",
      "staffName": "Mai",
      "specialty": "Make-up",
      "busySlots": [
        { "startTime": "08:00", "endTime": "12:00", "reason": "Mai bận 08:00–12:00" }
      ],
      "freeSlots": [
        { "startTime": "12:00", "endTime": "20:00" }
      ]
    },
    {
      "staffId": "usr_tuan",
      "staffName": "Tuấn",
      "specialty": "Photographer",
      "busySlots": [],
      "freeSlots": [
        { "startTime": "08:00", "endTime": "20:00" }
      ]
    }
  ],
  "rooms": [
    {
      "roomId": "room_b",
      "roomName": "Phòng B",
      "busySlots": [],
      "freeSlots": [
        { "startTime": "08:00", "endTime": "20:00" }
      ]
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Missing or malformed `date` query parameter.
- **`401 Unauthorized`** — Missing or invalid Bearer token.
- **`403 Forbidden`** — Caller role is not `Admin`.

### Example

```http
GET /api/schedule/availability?date=2026-10-24 HTTP/1.1
Authorization: Bearer {{token:thao}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "staff": [
    {
      "staffId": "usr_mai",
      "staffName": "Mai",
      "specialty": "Make-up",
      "busySlots": [
        {
          "startTime": "08:00",
          "endTime": "12:00",
          "reason": "Mai bận 08:00–12:00"
        }
      ],
      "freeSlots": [
        {
          "startTime": "12:00",
          "endTime": "20:00"
        }
      ]
    },
    {
      "staffId": "usr_staff3",
      "staffName": "Staff 3",
      "specialty": "Photographer",
      "busySlots": [],
      "freeSlots": [
        {
          "startTime": "08:00",
          "endTime": "20:00"
        }
      ]
    },
    {
      "staffId": "usr_tuan",
      "staffName": "Tuấn",
      "specialty": "Photographer",
      "busySlots": [],
      "freeSlots": [
        {
          "startTime": "08:00",
          "endTime": "20:00"
        }
      ]
    }
  ],
  "rooms": [
    {
      "roomId": "room_b",
      "roomName": "Phòng B",
      "busySlots": [],
      "freeSlots": [
        {
          "startTime": "08:00",
          "endTime": "20:00"
        }
      ]
    }
  ]
}
```

---

## Additional R1 examples

Suggestions below show the required free alternative; the API may include up to three valid alternatives as specified above.

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "date": "2026-10-24",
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
HTTP/1.1 200 OK
Content-Type: application/json

{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "hasConflict": true,
  "conflicts": [
    {
      "resourceType": "staff",
      "resourceId": "usr_mai",
      "resourceName": "Mai",
      "conflictStart": "08:00",
      "conflictEnd": "12:00",
      "reason": "Mai bận 08:00–12:00"
    }
  ],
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
```

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{
  "date": "2026-10-24",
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
  }
}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "date": "2026-10-24",
  "dayType": "weekend",
  "studioHours": {
    "openTime": "08:00",
    "closeTime": "20:00"
  },
  "hasConflict": false,
  "conflicts": [],
  "suggestedSlots": []
}
```

---

## Changes

- Strict-value review — Keep fixed statuses, amounts, IDs and field shapes explicit; mark runtime tokens, timestamps, signed checkout data and generated UUIDs with `…`. Complete list examples and align error text with the existing validation order. Provider-dependent and binary-body checks are labelled manual; no backend or business rule changed.

- 2026-12-12 — Add Thảo login and fresh-seed prerequisites, direct Mai-at-09:00 conflict and accepted-afternoon success pairs; explicitly distinguish waiting versus confirmed resource blocking. Preserve half-open intervals and past/same-day behavior rather than invent a date policy (R1/R4/R7).

- 2026-11-30 — Align requested shoot time with the brief and cover costume conflicts.
- 2026-11-30 — Limit scheduling conflicts to staff and rooms.
