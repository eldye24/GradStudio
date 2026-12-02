# FRONTEND.md

## Team
- 24120097 - Nguyễn Hoàng Nam

## How to run it
```sh
# 1. Start the mock (terminal 1)
node mock/server.mjs

# 2. Install & run the React app (terminal 2)
cd client
npm ci
npm run dev

# Preview the production build
npm run build
npx vite preview
```

## Demo accounts

| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| linh | customer | linh@gradstudio.test | password123 |
| han | customer | han@gradstudio.test | password123 |
| thao | admin | thao@gradstudio.test | password123 |
| mai | staff | mai@gradstudio.test | password123 |
| tuan | staff | tuan@gradstudio.test | password123 |
| superadmin | superadmin | superadmin@gradstudio.test | password123 |

## Routes

| Path | Role | Bước | API |
|---|---|---|---|
| `/` | Công khai | G1 | `GET /api/catalog/services`, `GET /api/catalog/gallery`, `GET /api/catalog/reviews` |
| `/login` | Công khai | G2 | `POST /api/auth/login` |
| `/chat` | Customer | G3, G6 (phản hồi đề xuất lịch) | `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `GET /api/catalog/services`, `POST /api/conversations`, `POST /api/conversations/{conversationId}/messages`, `POST /api/conversations/{conversationId}/proposals/{proposalId}/respond` |
| `/chat` | Admin | G4 | `GET /api/conversations` |
| `/chat/:conversationId` | Admin | G4, G5, G6 (tạo booking) | `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `POST /api/conversations/{conversationId}/messages`, `GET /api/catalog/services`, `GET /api/schedule/availability`, `POST /api/schedule/check`, `POST /api/conversations/{conversationId}/proposals`, `GET /api/bookings`, `POST /api/bookings` |
| `/my-bookings` | Customer | G7 | `GET /api/bookings` |
| `/my-bookings/:id` | Customer | G7 | `GET /api/bookings/{id}`, `GET /api/bookings/{id}/reminders`, `POST /api/payments` |
| `/payment/test` | Customer | G7, G9 (chỉ tồn tại sau G7 — truy cập sau khi đã tạo payment) | `GET /api/payments/{paymentId}`, `POST /api/payments/{paymentId}/confirm` |
| `/staff/jobs` | Staff | G8 | `GET /api/staff/tasks` |
| `/staff/jobs/:id` | Staff | G8 | `GET /api/staff/tasks`, `PATCH /api/staff/tasks/{taskId}`, `GET /api/bookings/{bookingId}`, `POST /api/bookings/{bookingId}/previews` |
| `/gallery/:bookingId` | Customer | G9 | `GET /api/bookings/{bookingId}/photos`, `POST /api/bookings/{bookingId}/photos/select`, `POST /api/payments`, `POST /api/bookings/{bookingId}/receive` |
| `/admin/bookings` | Admin | G10 | `GET /api/bookings` |
| `/admin/bookings/:id` | Admin | G10 | `GET /api/bookings/{id}`, `PATCH /api/bookings/{id}`, `POST /api/schedule/check`, `DELETE /api/bookings/{id}`, `PATCH /api/bookings/{id}/final-link` |
| `/admin/accounts` | Superadmin | G11 | `GET /api/admin/accounts`, `POST /api/admin/accounts` |
| `/admin/settings` | Superadmin | G11 | `GET /api/admin/settings`, `PUT /api/admin/settings` |

## Product owner decisions
- https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/

## Libraries
- react-router-dom: for navigation between routes (BrowserRouter) and role-based route guards
- tailwindcss: to maintain consistency with the Tailwind-based UI used in PA#2

## Not done
- None — all of G1–G11 function exactly according to the rubric.