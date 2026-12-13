# 02 — Public Catalog, Gallery & Reviews (`catalog`)

Covers **G1**: unauthenticated browsing of service categories, packages, pricing, sample portfolio images, and customer reviews.

---

## Independent execution from a fresh seed

Run this file alone after `npm run seed` and server startup. Do not run another contract file first. Read README section 7 for fixture and placeholder conventions. The following login requests are part of this file; capture each actual signed JWT in its named placeholder. Response tokens shown in braces represent captured values, not literal tokens accepted by the server.

No authentication or prerequisite mutation is needed. Read only the fresh-seed catalogue. These public portfolio URLs must not be reused for private booking previews.


## `GET /api/catalog/services`

List all photography service categories and their associated packages. The unfiltered seed includes Kỷ yếu lớp (350000 per person), Tốt nghiệp cá nhân (1800000 per booking), and Chân dung / CV (690000 per booking). A package uses the same price unit as its category. `makeupIncluded` is a boolean and is true for Gói Tốt nghiệp Premium.

- **Allowed Roles:** Public (unauthenticated)
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `serviceType` | `string` | No | Filter by exact service type name, max 80 characters, e.g. `"Tốt nghiệp cá nhân"`, `"Kỷ yếu lớp"`, `"Chân dung / CV"` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "services": [
    {
      "id": "srv_grad_solo",
      "serviceType": "Tốt nghiệp cá nhân",
      "description": "Chụp ảnh tốt nghiệp cá nhân trong studio hoặc ngoại cảnh với hỗ trợ make-up và trang phục.",
      "startingPrice": 1800000,
      "priceUnit": "per_booking",
      "packages": [
        {
          "id": "pkg_grad_premium",
          "name": "Gói Tốt nghiệp Premium",
          "serviceType": "Tốt nghiệp cá nhân",
          "durationMinutes": 120,
          "makeupIncluded": true,
          "editedPhotoLimit": 30,
          "price": 1800000,
          "priceUnit": "per_booking",
          "depositPercent": 30,
          "depositAmount": 540000,
          "includes": [
            "2 giờ chụp tại studio",
            "30 ảnh chỉnh sửa chi tiết",
            "Toàn bộ file gốc chất lượng cao"
          ]
        }
      ]
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Invalid query parameter:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid catalog filter.",
      "details": [
        { "field": "serviceType", "message": "serviceType must not exceed 80 characters." }
      ]
    }
  }
  ```

### Example

```http
GET /api/catalog/services?serviceType=T%E1%BB%91t%20nghi%E1%BB%87p%20c%C3%A1%20nh%C3%A2n HTTP/1.1
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "services": [
    {
      "id": "srv_grad_solo",
      "serviceType": "Tốt nghiệp cá nhân",
      "description": "Chụp ảnh tốt nghiệp cá nhân trong studio hoặc ngoại cảnh với hỗ trợ make-up và trang phục.",
      "startingPrice": 1800000,
      "priceUnit": "per_booking",
      "packages": [
        {
          "id": "pkg_grad_premium",
          "name": "Gói Tốt nghiệp Premium",
          "serviceType": "Tốt nghiệp cá nhân",
          "durationMinutes": 120,
          "makeupIncluded": true,
          "editedPhotoLimit": 30,
          "price": 1800000,
          "priceUnit": "per_booking",
          "depositPercent": 30,
          "depositAmount": 540000,
          "includes": [
            "2 giờ chụp tại studio",
            "30 ảnh chỉnh sửa chi tiết",
            "Toàn bộ file gốc chất lượng cao"
          ]
        }
      ]
    }
  ]
}
```

---

## `GET /api/catalog/packages/{packageId}`

Retrieve full details, pricing breakdown, and optional extras for a single photography package. `priceUnit` is `per_person` for class yearbook packages and `per_booking` otherwise. Catalogue amounts for a per-person package are quoted per person. Booking amounts use the party size. Make-up and costume rental are available as extras at 0 VND for every package. `makeupIncluded: true` means make-up is part of the package and must be scheduled regardless of extra selections.

- **Allowed Roles:** Public (unauthenticated)

### Path Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `packageId` | `string` | Yes | Non-empty package identifier, e.g. `pkg_grad_premium` |

### Query Parameters

None

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "package": {
    "id": "pkg_grad_premium",
    "name": "Gói Tốt nghiệp Premium",
    "serviceType": "Tốt nghiệp cá nhân",
    "durationMinutes": 120,
    "makeupIncluded": true,
    "editedPhotoLimit": 30,
    "price": 1800000,
    "priceUnit": "per_booking",
    "depositPercent": 30,
    "depositAmount": 540000,
    "remainingAmount": 1260000,
    "availableExtras": [
      { "code": "makeup", "label": "Trang điểm chuyên nghiệp", "requiresStaffRole": "makeup" },
      { "code": "costume", "label": "Thuê lễ phục tốt nghiệp", "requiresStaffRole": null }
    ],
    "includes": [
      "2 giờ chụp tại studio",
      "30 ảnh chỉnh sửa chi tiết",
      "Toàn bộ file gốc chất lượng cao"
    ]
  }
}
```

### Error Responses

- **`404 Not Found`** — Package does not exist:
  ```json
  {
    "error": {
      "code": "NOT_FOUND",
      "message": "Package 'pkg_unknown' was not found.",
      "details": []
    }
  }
  ```

### Example

```http
GET /api/catalog/packages/pkg_grad_premium HTTP/1.1
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "package": {
    "id": "pkg_grad_premium",
    "name": "Gói Tốt nghiệp Premium",
    "serviceType": "Tốt nghiệp cá nhân",
    "durationMinutes": 120,
    "makeupIncluded": true,
    "editedPhotoLimit": 30,
    "price": 1800000,
    "priceUnit": "per_booking",
    "depositPercent": 30,
    "depositAmount": 540000,
    "remainingAmount": 1260000,
    "availableExtras": [
      { "code": "makeup", "label": "Trang điểm chuyên nghiệp", "requiresStaffRole": "makeup" },
      { "code": "costume", "label": "Thuê lễ phục tốt nghiệp", "requiresStaffRole": null }
    ],
    "includes": [
      "2 giờ chụp tại studio",
      "30 ảnh chỉnh sửa chi tiết",
      "Toàn bộ file gốc chất lượng cao"
    ]
  }
}
```

---

## `GET /api/catalog/gallery`

Retrieve sample portfolio images displayed on the homepage and service catalog. The public catalogue uses local illustrations or licensed assets, served by the client, and each item includes descriptive `alt` text.

- **Allowed Roles:** Public (unauthenticated)
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `serviceType` | `string` | No | Filter sample photos by service category, max 80 chars |
| `limit` | `integer` | No | Min `1`, max `50`, default `12` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "items": [
    {
      "id": "gal_01",
      "title": "Tốt nghiệp cá nhân — Studio Phòng B",
      "serviceType": "Tốt nghiệp cá nhân",
      "imageUrl": "/assets/gallery/grad-solo-01.jpg",
      "alt": "Minh họa buổi chụp tốt nghiệp cá nhân trong studio",
      "photographerName": "Tuấn"
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Out-of-range `limit`:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid query parameters.",
      "details": [
        { "field": "limit", "message": "limit must be an integer between 1 and 50." }
      ]
    }
  }
  ```

### Example

```http
GET /api/catalog/gallery?limit=6 HTTP/1.1
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "items": [
    {
      "id": "gal_01",
      "title": "Tốt nghiệp cá nhân — Studio Phòng B",
      "serviceType": "Tốt nghiệp cá nhân",
      "imageUrl": "/assets/gallery/grad-solo-01.jpg",
      "alt": "Minh họa buổi chụp tốt nghiệp cá nhân trong studio",
      "photographerName": "Tuấn"
    },
    ...
  ]
}
```

---

## `GET /api/catalog/reviews`

Retrieve verified customer reviews displayed on the public landing page.

- **Allowed Roles:** Public (unauthenticated)
- **Path Parameters:** None

### Query Parameters

| Parameter | Type | Required | Constraints |
| :--- | :--- | :--- | :--- |
| `limit` | `integer` | No | Min `1`, max `30`, default `6` |

### Request Body

None

### Success Response (`200 OK`)

```json
{
  "averageRating": 4.9,
  "totalReviews": 48,
  "reviews": [
    {
      "id": "rev_01",
      "customerName": "Trần Minh Anh",
      "packageName": "Gói Tốt nghiệp Premium",
      "rating": 5,
      "comment": "Ekip hỗ trợ nhiệt tình, make-up tự nhiên và ảnh chỉnh màu rất đẹp.",
      "createdAt": "2026-10-10T08:30:00Z"
    },
    ...
  ]
}
```

### Error Responses

- **`400 Bad Request`** — Invalid `limit`:
  ```json
  {
    "error": {
      "code": "VALIDATION_ERROR",
      "message": "Invalid query parameters.",
      "details": [
        { "field": "limit", "message": "limit must be an integer between 1 and 30." }
      ]
    }
  }
  ```

### Example

```http
GET /api/catalog/reviews?limit=3 HTTP/1.1
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{
  "averageRating": 4.9,
  "totalReviews": 48,
  "reviews": [
    {
      "id": "rev_01",
      "customerName": "Trần Minh Anh",
      "packageName": "Gói Tốt nghiệp Premium",
      "rating": 5,
      "comment": "Ekip hỗ trợ nhiệt tình, make-up tự nhiên và ảnh chỉnh màu rất đẹp.",
      "createdAt": "2026-10-10T08:30:00Z"
    },
    ...
  ]
}
```

---

## Additional validation example

```http
GET /api/catalog/gallery?limit=1.5 HTTP/1.1

```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{
  "error": {
    "code": "VALIDATION_ERROR",
    "message": "Invalid query parameters.",
    "details": [
      {
        "field": "limit",
        "message": "limit must be an integer between 1 and 50."
      }
    ]
  }
}
```

Malformed package IDs receive 400; a well-formed unknown package ID keeps the documented 404. Repeated scalar query keys and object/array values are rejected per README section 8.

---

## Changes

- 2026-12-13 — Align the fractional-limit example's top-level message with the existing gallery/reviews error responses: `Invalid query parameters.` Field-specific explanations remain in `error.details`; validation rules and status codes are unchanged.

- 2026-12-12 — State independent public fresh-seed execution, make the 80-character service filter bound explicit and add a fractional-limit refusal. Preserve catalogue prices and public assets while distinguishing private previews, for PA#4 validation and S4.
