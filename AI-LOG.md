# AI Log — PA#2 GradStudio Prototype

## 2026-11-04 — Setup repository rules and stack constraints

Tool: Claude
Asked for: Create the root AGENTS.md rules file containing stack constraints, mobile-first breakpoints (360px, 768px, 1280px), semantic HTML guidelines, and a never list for the assistant.
Kept: The structure of rules, landmark requirements, single h1 constraint, and relative link rules.
Changed: Updated the CSS framework specification to strictly require Tailwind CLI static build (`npx @tailwindcss/cli`) instead of runtime CDN script to ensure styles load when JavaScript is disabled.
Rejected: None.

## 2026-11-11 — Main flow links correction & index.html cleanup

Tool: Claude
Asked for: Fix index.html main-flow navigation links (make service buttons and nav point directly to chat section instead of booking.html), add explicit staff role-transition link to studio.html, and remove stale pre-filled chat input values.
Kept: Relative linking strategy and hero section structure.
Changed: Redirected direct service links from `booking.html` back to the internal `#chat` anchor on `index.html` to respect the natural customer flow; added visible link `Studio staff: Open this conversation` pointing to `studio.html`.
Rejected: Navigating directly from `index.html` to `booking.html` before the conversation/clash resolution step.

## 2026-11-11 — studio.html responsive layout & header fix

Tool: Claude
Asked for: Resolve header layout overflow in studio.html at 768px width.
Kept: Three-column layout structure for desktop view.
Changed: Applied `flex-1`, `min-w-0`, and `shrink-0` Tailwind flex utilities on header containers, and shortened status badge label text to prevent horizontal overflow on tablet screens (768px).
Rejected: Hiding overflowing header components with `overflow: hidden`, which would obscure staff profile details.

## 2026-11-11 — booking.html navigation & header responsiveness pass

Tool: Claude
Asked for: Fix navigation flow in booking.html, add return button, resolve header text overflow at 768px, and fix hidden username elements.
Kept: Timeline layout and deposit card structure (`GS-1024`).
Changed: Added a return link back to previous steps, restored visibility for truncated username labels, and adjusted header container padding to prevent layout clipping at 768px.
Rejected: Using fixed pixel widths on top-bar elements that caused mobile horizontal scrolling.

## 2026-11-11 — W3C Validator & responsive screenshot audit

Tool: Claude
Asked for: Run W3C markup validator checks across all pages and generate full-page responsive screenshots at 360px, 768px, and 1280px with JavaScript disabled.
Kept: Generated image formats and validator success output files.
Changed: Added missing `alt` attributes on user avatars and connected missing `<label for="...">` elements on input fields to reach 0 W3C errors.
Rejected: Taking screenshots while JavaScript was enabled.

## PA#3

## 2026-12-01 — Write initial API contract specification (`docs/api/`)

Tool: Claude
Asked for: Write the complete API contract in `docs/api/` (`README.md` and `01-auth.md` through `09-admin.md`) covering main flow steps G1–G11 with consistent sample data (Linh, Thảo, Mai, Tuấn, Room B, `GS-1024`), unified error format, `{{token:...}}` placeholders, sequential ```http examples, and empty `## Changes` sections, without touching React or mock code.
Kept: Sequential file numbering (`01-` to `09-`), unified error JSON shape, and sample data consistency across all request/response blocks.
Changed: Reviewed all generated contract files and split them into 5 logical commits (`README.md` base contract, G1–G2 auth/catalog, G3–G6 chat/schedule, G6–G10 bookings/payments, and G7–G11 reminders/staff/admin) after manual verification against the PA#3 rubric and PA#2 screens.
Rejected: N/A

## 2026-12-01 — Update chat proposal & schedule conflict specs (`03-chat.md`, `04-schedule.md`)

Tool: Claude
Asked for: Update `docs/api/03-chat.md` and `docs/api/04-schedule.md` to specify conversation status transitions, single-open-conversation routing rules, proposal overwriting/expiration (`PROPOSAL_EXPIRED`) and decline responses, `[start, end)` half-open interval conflict checks for assigned staff and rooms, and weekday/weekend business hour validation (`OUTSIDE_BUSINESS_HOURS`), documenting only response shapes without server-side algorithms.
Kept: Existing endpoint paths, sample identifiers, and sequential HTTP example formatting in `03-chat.md` and `04-schedule.md`.
Changed: Added status transition rules (`Unanswered` → `In Consultation` → `Schedule Confirmed` → `Completed`), added declined/expired proposal response shapes, clarified optional makeup-artist conflict skipping, and documented business-hour error responses referencing `09-admin.md`.
Rejected: Including backend concurrency/matching pseudocode or blocking past/same-day booking requests.

## 2026-12-01 — Update booking lifecycle & payment window specs (`05-bookings.md`, `06-payments.md`)

Tool: Claude
Asked for: Update `docs/api/05-bookings.md` and `docs/api/06-payments.md` to cover server-calculated pricing (`soLuongNguoi` for Class Yearbook, boolean extras), `"Cancelled"` status, `PATCH /bookings/{id}` rescheduling and cancellation endpoints (`INVALID_STATE_TRANSITION`, `PENDING_PAYMENT_BLOCK`), `selected-photos`, `final-delivery`, and `confirm-delivery` endpoints with lock fields, plus 15-minute payment `expiresAt` timeouts, `PAYMENT_WINDOW_EXPIRED`, `DUPLICATE_PAYMENT`, and response shapes for slot race conditions (`depositHeldReason`) and post-cancellation callbacks.
Kept: Existing booking resource schema, deposit/remaining payment split structure, and sequential flow examples.
Changed: Added the new lifecycle endpoints and lock/error response shapes (`PHOTO_SELECTION_EMPTY`, `PHOTO_SELECTION_LOCKED`, `DELIVERY_LOCKED`) in `05-bookings.md`, and documented expired-window, duplicate-payment, and late-callback response states in `06-payments.md`.
Rejected: N/A

## 2026-12-01 — Update reminders, staff task locks & admin settings specs (`07-reminders.md`, `08-staff.md`, `09-admin.md`)

Tool: Claude
Asked for: Update `docs/api/07-reminders.md`, `docs/api/08-staff.md`, and `docs/api/09-admin.md` to define staff task statuses (`Not Started`, `In Progress`, `Completed`) and hard-coded lock rules (`TASK_LOCKED`), reminder reference-time calculation, reschedule history retention, email statuses (`Not Sent`, `Sent`, `Failed`), past-due immediate creation, non-retroactive weekday/weekend opening hours and `reminderHoursBefore` settings, and list/create-only admin account scope.
Kept: Existing resource file boundaries (`07-` through `09-`), field naming conventions, and `## Changes` sections.
Changed: Documented the two `409 TASK_LOCKED` boundary conditions in `08-staff.md`, specified mandatory/optional reminder fields and rescheduling/past-due behavior in `07-reminders.md`, and added weekday/weekend hours, `reminderHoursBefore` (default `24`), and mandatory-vs-optional admin account endpoints in `09-admin.md`.
Rejected: N/A

## 2026-12-01 — Scaffold PA#3 Node.js mock server skeleton (`mock/`)

Tool: Claude
Asked for: Scaffold the zero-dependency `node:http` mock server architecture (`mock/server.mjs`), shared helper modules (`mock/lib/errors.mjs`, `mode.mjs`, `respond.mjs`, `auth.mjs`), and 9 route stubs (`mock/routes/*.mjs`) covering all 35 endpoints from `docs/api/README.md` with `501 Not Implemented` placeholder handlers, without seeding `mock/data/*.json` or writing endpoint business logic.
Kept: Strict `node:http` zero-npm-dependency constraint, unified `{ error: { code, message, details } }` envelope, canonical error code registry with default HTTP statuses, deterministic `token-<userId>` Bearer auth lookup, and all 4 `MOCK_MODE` behaviors (`normal`, `slow`, `error` bypassing `POST /api/auth/login`, and recursive `empty` array stripping).
Changed: Organized route registration as a central `{ method, pattern, handler }` regex dispatch table wired to 9 modular route files mirroring `01-auth.md` through `09-admin.md`, with safe fallback handling when `mock/data/users.json` is not yet seeded.
Rejected: N/A

## 2026-12-01 — Seed initial mock fixtures aligned with README (`mock/data/`)

Tool: Claude
Asked for: Generate `mock/data/*.json` seed fixtures matching Section 7 ("Sequential Example Fixtures") of `docs/api/README.md`, including demo accounts (`linh`, `han`, `thao`, `mai`, `tuan`, `superadmin`), baseline schedule occupancy (Mai booked `08:00–12:00` on `2026-10-24`), active thread `conv_1022` with pending `prop_1022_1`, pre-seeded bookings (`GS-1023` with `prv_01`/`prv_02`, `GS-1025` fully paid with locked `task_1025_shoot` and no `finalFileUrl`, `GS-1027` scheduled on `2026-10-25`), default `"Chưa gửi"` reminder status, and a documented sample PNG fixture path, leaving explicit `TODO` markers for unconfirmed schema fields instead of guessing.
Kept: Exact fixture identifiers (`conv_1022`, `prop_1022_1`, `GS-1023`, `GS-1025`, `GS-1027`, `prv_01`, `prv_02`), role emails from Section 2, and unseeded state for `conv_1024`/`GS-1024` so sequential API examples can create them cleanly.
Changed: Seeded modular JSON stores in `mock/data/` with baseline schedule conflicts, locked task states, and `TODO` annotations for resource-specific fields deferred to the `01`–`09` route implementation sessions.
Rejected: Pre-creating `conv_1024` or `GS-1024` records and inventing undocumented field names not confirmed in `README.md`.

## 2026-12-01 — Implement auth & catalog mock routes (`mock/routes/auth.mjs`, `catalog.mjs`)

Tool: Claude
Asked for: Implement the 3 authentication endpoints (`POST /api/auth/login`, `GET /api/auth/me`, `POST /api/auth/logout`) in `mock/routes/auth.mjs` and the 4 public catalog endpoints (`GET /api/catalog/services`, `/packages/{packageId}`, `/gallery`, `/reviews`) in `mock/routes/catalog.mjs`, wire both modules into `mock/server.mjs` replacing their TODO stubs, and provide `curl` verification commands across all 6 demo accounts and error/optional-token cases.
Kept: All generated route handlers in `mock/routes/auth.mjs` and `mock/routes/catalog.mjs`, deterministic `token-<userId>` session handling, `MOCK_MODE=error` login bypass, `401 INVALID_CREDENTIALS` vs. `401 UNAUTHORIZED` error mapping, optional Bearer token acceptance on public catalog routes, `404 NOT_FOUND` handling for unknown `packageId`, and `mock/server.mjs` route wiring—all passed verification tests without manual edits.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement chat proposals & schedule conflict mock routes (`mock/routes/chat.mjs`, `schedule.mjs`)

Tool: Claude
Asked for: Implement the 6 conversation and proposal endpoints (`POST /api/conversations`, `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `POST /api/conversations/{conversationId}/messages`, `POST /api/conversations/{conversationId}/proposals`, `POST /api/conversations/{conversationId}/proposals/{proposalId}/respond`) in `mock/routes/chat.mjs` and the 2 schedule endpoints (`POST /api/schedule/check`, `GET /api/schedule/availability`) in `mock/routes/schedule.mjs` with a reusable half-open `[startTime, endTime)` conflict helper, wire both into `mock/server.mjs`, and provide sequential verification commands matching `03-chat.md` and `04-schedule.md`.
Kept: All generated route handlers in `mock/routes/chat.mjs` and `mock/routes/schedule.mjs`, sequential fixture routing (`conv_1023` message append, `conv_1024`/`prop_1024_1` creation, `conv_1022`/`prop_1022_1` decline and `409 PROPOSAL_EXPIRED` handling), automatic conversation status transitions (`Chưa trả lời` → `Đang tư vấn` → `Đã chốt lịch`), reusable half-open `[startTime, endTime)` conflict detection (`409 SCHEDULE_CONFLICT` on Mai's `08:00–12:00` slot vs. clear afternoon slots), and `mock/server.mjs` integration—used as-is without manual edits.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement bookings & payments mock routes (`mock/routes/bookings.mjs`, `payments.mjs`)

Tool: Claude
Asked for: Implement the 8 booking lifecycle endpoints (`POST /api/bookings`, `GET /api/bookings`, `GET /api/bookings/{bookingId}`, `PATCH /api/bookings/{bookingId}`, `POST /api/bookings/{bookingId}/cancel`, `PUT /api/bookings/{bookingId}/selected-photos`, `PATCH /api/bookings/{bookingId}/final-delivery`, `POST /api/bookings/{bookingId}/confirm-delivery`) in `mock/routes/bookings.mjs` and the 3 payment gateway endpoints (`POST /api/payments/checkout`, `POST /api/payments/callback`, `GET /api/payments/{sessionId}`) in `mock/routes/payments.mjs`, wire both into `mock/server.mjs`, and output sequential `curl` test commands without adding temporary test scripts into `docs/api/`.
Kept: All generated route handlers in `mock/routes/bookings.mjs` and `mock/routes/payments.mjs`, role-based response filtering in `GET /api/bookings/{bookingId}`, shared schedule conflict checks during `PATCH` rescheduling, sequential fixture transitions (`GS-1024` creation from `prop_1024_1`, failed deposit retry auto-spawning Mai/Tuấn staff assignments and a `"Chưa gửi"` reminder, `GS-1023` photo selection and 70% balance payment, `GS-1025` final delivery/confirmation, `GS-1027` reschedule and cancellation), real-clock 15-minute `expiresAt` payment sessions with unique attempt IDs, all state/lock error codes (`PROPOSAL_NOT_ACCEPTED`, `BOOKING_ALREADY_EXISTS`, `INVALID_STATE_TRANSITION`, `PENDING_PAYMENT_BLOCK`, `PHOTO_SELECTION_EMPTY`, `PHOTO_LIMIT_EXCEEDED`, `PHOTO_SELECTION_LOCKED`, `DELIVERY_LOCKED`, `PAYMENT_WINDOW_EXPIRED`, `DUPLICATE_PAYMENT`), and inline `curl` verification commands.
Changed: N/A
Rejected: Saving temporary `.sh`/ test scripts inside `docs/api/` to preserve repository folder cleanliness.

## 2026-12-02 — Implement reminders, staff & admin mock routes (`mock/routes/reminders.mjs`, `staff.mjs`, `admin.mjs`)

Tool: Claude
Asked for: Implement the remaining mock routes across `mock/routes/reminders.mjs` (`GET /api/reminders`), `mock/routes/staff.mjs` (`GET /api/staff/tasks`, `PATCH /api/staff/tasks/{taskId}`, `POST /api/bookings/{bookingId}/previews`), and `mock/routes/admin.mjs` (`GET/POST /api/admin/accounts`, `PATCH /api/admin/accounts/{accountId}/status`, `GET/PUT /api/admin/settings`), wire them into `mock/server.mjs`, ensure business-hour validation reads dynamically from admin settings, and provide sequential `curl` test commands.
Kept: All route implementations in `mock/routes/reminders.mjs`, `mock/routes/staff.mjs`, and `mock/routes/admin.mjs`, `mock/server.mjs` integration, role-based reminder filtering and `"Đã hủy"` cancellation transitions (`GS-1027`), staff task status workflow and `409 TASK_LOCKED` checks (`task_1024_edit`, `task_1025_shoot`), `multipart/form-data` preview upload handling using the seeded PNG fixture, duplicate email (`409 EMAIL_ALREADY_EXISTS`) and `Admin` settings write-block (`403 FORBIDDEN`) validations, and dynamic business-hours lookup from admin settings.
Changed: N/A
Rejected: Extra file `docs/api/mock-curl-07-09.md` generated inside `docs/api/`—deleted it to keep the API specification directory clean and consistent with previous modules.

## 2026-12-02 — Fix schedule clash response & suggestedSlots alignment in mock (`mock/server.mjs`, `mock/data/`)

Tool: Claude
Asked for: Resolve discrepancy #1 flagged by `tools/contract-check.mjs` on `POST /api/schedule/check` (`docs/api/04-schedule.md`, line 122) without altering unrelated files, markdown block formats, or git commits: update `mock/server.mjs` and `mock/data/` so schedule clashes return HTTP `200` with conflict flag, text reason, and `suggestedSlots[0]` matching make-up `13:00–14:00` (Mai) and shoot `14:00–16:00` (Tuấn, Room B) instead of `409`, then verify with `contract-check.mjs`.
Kept: Existing HTTP example blocks in `docs/api/04-schedule.md`, endpoint paths/methods, sample fixture data (`24/10/2026`, Mai, Tuấn, Room B), and open-list (`…`) suggestion handling; updated `POST /api/schedule/check` in `mock/server.mjs` and baseline schedule data in `mock/data/` to return HTTP `200` with the exact `13:00–14:00` / `14:00–16:00` first suggestion slot, and verified the `POST /api/schedule/check` contract check passes.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Sync missing booking & paymentSummary fields in booking API contract (`docs/api/05-bookings.md`)

Tool: Claude
Asked for: Resolve discrepancies #2 and #3 flagged by `tools/contract-check.mjs` in `docs/api/05-bookings.md` without modifying mock code, unrelated files, markdown block formats, or git commits: (1) add `proposalId` to the `booking` object in the `GET /api/bookings/GS-1024` response example (line 453) matching the live mock response; (2) add `remainingPaymentLocked`, `remainingPaymentLockReason`, and `lastPaymentError` to `paymentSummary` in the `PATCH /api/bookings/GS-1027` response example (line 619) matching the live mock response; append a `## Changes` entry in `docs/api/05-bookings.md` and verify 45/45 `contract-check.mjs` passes.
Kept: Existing HTTP example blocks, endpoint paths/methods, and sample fixture data (`GS-1024`, `GS-1027`); updated `docs/api/05-bookings.md` examples for `GS-1024` (`proposalId`) and `GS-1027` (`paymentSummary` lock/error fields) using exact values from live mock responses, documented the update under `## Changes` in `docs/api/05-bookings.md`, and confirmed 45/45 `contract-check.mjs` checks passing.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement AuthContext and apiFetch helper (`client/src/context/AuthContext.jsx`, `client/src/api/apiFetch.js`, `client/src/main.jsx`)

Tool: Claude
Asked for: Read `docs/api/README.md` and `docs/api/auth.md` without modifying `docs/api/` or `mock/`, and implement shared authentication state and an API fetch wrapper in `client/` (without building UI screens): (1) create `client/src/context/AuthContext.jsx` managing `user`, `token`, and `loading` states persisted via `localStorage` (`gradstudio_auth`), exposing `login(email, password)`, `logout()`, and `useAuth()`, and wrap the app in `<AuthProvider>` (`main.jsx` or `App.jsx`); (2) create/update `client/src/api/apiFetch.js` using relative `/api/...` paths (no hardcoded localhost URL), automatically attaching `Authorization: Bearer <token>`, throwing structured `Error` objects matching the shared API error format (preserving field-level errors), and invoking an externally registered `apiFetch.onUnauthorized` callback on `401` responses to avoid circular dependencies.
Kept: All generated files and changes in `client/src/context/AuthContext.jsx`, `client/src/api/apiFetch.js`, and app root `<AuthProvider>` wrapping (`main.jsx`/`App.jsx`).
Changed: N/A
Rejected: Unrequested edits made by AI to `vite.config.js`

## 2026-12-02 — Scaffold role-based routing, ProtectedRoute, layouts, and placeholder pages (`client/src/App.jsx`, `client/src/components/ProtectedRoute.jsx`, `client/src/layouts/*`, `client/src/pages/*`)

Tool: Claude
Asked for: Scaffold application routing in `client/` for 4 roles (`customer`, `admin`, `staff`, `superadmin`) using `BrowserRouter` without modifying `docs/api/`, `mock/`, or `client/src/context/AuthContext.jsx`, and without building real Login screen logic yet: (1) create `client/src/components/ProtectedRoute.jsx` consuming `useAuth()` to render a loading indicator (`"Đang tải..."`), redirect unauthenticated users to `/login` with `state={{ from: location }}`, render an unauthorized message with a link back to the user's role home when `user.role` is not in `allowedRoles`, and render `children` when authorized; (2) create semantic role layouts (`CustomerLayout.jsx`, `AdminLayout.jsx`, `StaffLayout.jsx`, `SuperadminLayout.jsx`) with `<header>`, `<nav>` (displaying logged-in user name and a logout button calling `logout()` and navigating to `/login`), and `<main>` wrapping `<Outlet />`; (3) create placeholder pages organized under `client/src/pages/{public,customer,admin,staff,superadmin}/` for `/`, `/login`, `/customer` (home, `chat`, `bookings`, `bookings/:bookingId/gallery`), `/admin` (home, `conversations`, `conversations/:conversationId`, `bookings`), `/staff`, `/superadmin`, and `404` (`path="*"`); (4) configure `client/src/App.jsx` with `BrowserRouter`, wrapping each role route group in `ProtectedRoute` and its layout while keeping `/` and `/login` public.
Kept: All generated files (`client/src/components/ProtectedRoute.jsx`, `client/src/layouts/{CustomerLayout,AdminLayout,StaffLayout,SuperadminLayout}.jsx`, placeholder pages under `client/src/pages/{public,customer,admin,staff,superadmin}/`) and route definitions in `client/src/App.jsx`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Login page with validation, error handling, and role/redirect navigation (`client/src/pages/public/Login.jsx`)

Tool: Claude
Asked for: Read `client/src/context/AuthContext.jsx`, `client/src/components/ProtectedRoute.jsx`, and `docs/api/auth.md` without modifying `docs/api/`, `mock/`, `AuthContext.jsx`, or `ProtectedRoute.jsx`, and replace the placeholder at `client/src/pages/public/Login.jsx` with a functional Login screen: (1) build a form with credential and password inputs paired with explicit `<label htmlFor>` elements; (2) validate non-empty inputs on submit, disable the submit button while submitting, call `useAuth().login()`, display API error messages directly on the form while preserving user input on failure, and on success navigate to `location.state?.from` (saved by `ProtectedRoute`) or fall back to role-based home routes (`customer` -> `/customer`, `admin` -> `/admin`, `staff` -> `/staff`, `superadmin` -> `/superadmin`) using `useNavigate` and `useLocation`.
Kept: Form structure, input validation, API error handling, and role/redirect navigation logic in `client/src/pages/public/Login.jsx`.
Changed: Replaced the AI-generated plain CSS styling in `Login.jsx` (and removed unused CSS rules/files) with Tailwind CSS utility classes to match the project's styling setup.
Rejected: N/A

## 2026-12-02 — Scaffold main navigation routes, role-based route guards, and route placeholders (`client/src/App.jsx`, `client/src/components/*`, `client/src/pages/*`)

Tool: Claude
Asked for: Read `docs/api/README.md` and all 9 API contract files (`01-auth.md` through `09-admin.md`) without modifying `docs/api/` or `mock/`, and build the React Router navigation skeleton in `client/` on top of the existing auth/token context: (1) configure the exact 14 specified routes (`/`, `/login`, `/chat`, `/chat/:conversationId`, `/my-bookings`, `/my-bookings/:id`, `/payment/test`, `/staff/jobs`, `/staff/jobs/:id`, `/gallery/:bookingId`, `/admin/bookings`, `/admin/bookings/:id`, `/admin/accounts`, `/admin/settings`) plus a catch-all not-found route; (2) implement role-based route guards that redirect unauthenticated users to `/login` (preserving the intended path to return after login), render an explicit unauthorized screen when logged in with an unpermitted role, enforce booking-prerequisite access on `/payment/test`, and keep `/` and `/login` public; (3) render `<h1>[path] — [role được phép]</h1>` placeholders for each route and use React Router `<Link>` for standard navigation (reserving `navigate()` for post-form-submit redirects); (4) report the `client/src/` folder structure and route guard file location for review.
Kept: All generated route configurations, role-based route guard components, and route placeholder pages in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Build public landing page (route `/`) with live catalog API integration (`client/src/pages/public/Home.jsx`)

Tool: Claude
Asked for: Read `docs/api/02-catalog.md` and reference the attached static PA#2 `index.html` strictly for layout, Tailwind styling, and Vietnamese copy conventions without modifying `docs/api/` or `mock/` or keeping any hardcoded fixture data, and implement the public `/` landing page for step G1: (1) fetch service packages with prices, sample photos, and customer reviews from the `02-catalog.md` endpoints so all rendered text and numbers come dynamically from API responses; (2) implement loading (skeleton/spinner), error (error message + client-side "Thử lại" retry button without page reload), and empty-array states for each data section; (3) adapt the PA#2 Tailwind layout while fixing known brief issues—replacing unverified human portraits with colored monogram/icon blocks, removing all leftover demo controls, turning unimplemented links into disabled buttons with explanatory helper notes (no `href="#"`), and wiring "Chat với studio" / "Xem gói chụp" CTAs to `/chat` or smooth-scrolling to the services section; (4) keep the route publicly accessible with valid semantic HTML (`<header>`, `<nav>`, `<main>`, a single `<h1>`, no skipped heading levels) and responsive behavior across 360px, 768px, and 1280px (no horizontal overflow, minimum 44px touch targets at 360px); (5) report the exact HTTP methods and paths called for contract and mock log verification.
Kept: All generated landing page components, API data-fetching hooks/handlers, loading/error/empty UI states, and responsive Tailwind layout in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Admin chat workspace, clash check, proposal, and booking creation (`/chat`, `/chat/:conversationId`)

Tool: Claude
Asked for: Read `docs/api/03-chat.md`, `04-schedule.md`, and `05-bookings.md` and reference PA#2 `studio.html` strictly for layout and Vietnamese labels without modifying `docs/api/` or `mock/` or keeping hardcoded data, and build the Admin `/chat` and `/chat/:conversationId` views for G4, G5, and Admin booking creation (G6): (1) conversation list showing exact API statuses (`Chưa trả lời`, `Đang tư vấn`, `Đã chốt lịch`, `Hoàn thành`); (2) conversation detail reusing G3 message-sending logic; (3) schedule clash-check form (`04-schedule.md`) displaying explicit text results, conflict reasons, and suggested slots; (4) in-chat time proposal creation (`03-chat.md`); (5) "Tạo booking" button enabled strictly from API proposal-acceptance state (with an adjacent explanation when disabled), calling `05-bookings.md` to create a conversation-linked booking with initial status `Chờ cọc 30%` and showing the result without reloading; (6) resource calendar rendering full, untruncated staff/service names at all screen widths; (7) `<label>` elements on all form inputs, client-side validation, and field-level `400` error mapping without clearing inputs; (8) report exact HTTP methods and paths used.
Kept: Route wiring for `/chat` and `/chat/:conversationId`, chat detail workspace, clash-check form, proposal creation, booking creation controls, and resource calendar logic.
Changed: Added the missing login UI and fixed the horizontally overflowing/broken conversation list layout (`sửa giao diện danh sách hội thoại bị xé ngang`).
Rejected: N/A

## 2026-12-02 — Implement Admin chat workspace, clash check, proposal, and booking creation (`/chat`, `/chat/:conversationId`)

Tool: Claude
Asked for: Read `docs/api/03-chat.md`, `04-schedule.md`, and `05-bookings.md` and reference PA#2 `studio.html` strictly for layout and Vietnamese labels without modifying `docs/api/` or `mock/` or keeping hardcoded data, and build the Admin `/chat` and `/chat/:conversationId` views for G4, G5, and Admin booking creation (G6): (1) conversation list showing exact API statuses (`Chưa trả lời`, `Đang tư vấn`, `Đã chốt lịch`, `Hoàn thành`); (2) conversation detail reusing G3 message-sending logic; (3) schedule clash-check form (`04-schedule.md`) displaying explicit text results, conflict reasons, and suggested slots; (4) in-chat time proposal creation (`03-chat.md`); (5) "Tạo booking" button enabled strictly from API proposal-acceptance state (with an adjacent explanation when disabled), calling `05-bookings.md` to create a conversation-linked booking with initial status `Chờ cọc 30%` and showing the result without reloading; (6) resource calendar rendering full, untruncated staff/service names at all screen widths; (7) `<label>` elements on all form inputs, client-side validation, and field-level `400` error mapping without clearing inputs; (8) report exact HTTP methods and paths used.
Kept: All generated Admin chat list and detail views, reused G3 message-sending logic, clash-check form, in-chat proposal creation, conditional booking creation form, and responsive untruncated resource calendar in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Customer bookings list, booking detail with reminders, and test payment gateway (`/my-bookings`, `/my-bookings/:id`, `/payment/test`)

Tool: Claude
Asked for: Read `docs/api/05-bookings.md`, `06-payments.md`, and `07-reminders.md` and reference PA#2 `booking.html` strictly for layout and Vietnamese labels without modifying `docs/api/` or `mock/` or keeping hardcoded data, and build the Customer `/my-bookings`, `/my-bookings/:id`, and `/payment/test` routes for G7: (1) `/my-bookings` listing the logged-in customer's bookings with exact API statuses (`Chờ cọc 30%`, `Đã đặt lịch`, `Hoàn thành`); (2) `/my-bookings/:id` displaying dynamic package details, agreed schedule slots, total price, 30% deposit, and 70% remaining balance from the API; (3) an active "Thanh toán cọc 30%" button shown only when status is `Chờ cọc 30%`, calling the `06-payments.md` payment-creation endpoint and navigating to `/payment/test` per the response format; (4) `/payment/test` (excluded from main navigation and showing a clear fallback message if accessed directly without a valid `paymentId`) displaying `"Đây là trang thanh toán thử nghiệm (test gateway)"` with "Thanh toán thành công" and "Thanh toán thất bại" actions that call the `06-payments.md` payment-confirmation endpoint and redirect back to `/my-bookings/:id` reflecting the API-returned booking status (`Đã đặt lịch` on success, or remaining `Chờ cọc 30%` with a clear error message on failure); (5) a booking reminders section on `/my-bookings/:id` from `07-reminders.md` displaying send time, channel, and email status; (6) loading, error (with client-side retry), and empty states for all data blocks; (7) report exact HTTP methods and paths used.
Kept: All generated Customer bookings list, booking detail with reminders, and test payment gateway pages and API integrations in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Staff assigned jobs list, job detail status updates, and gallery preview upload (`/staff/jobs`, `/staff/jobs/:id`)

Tool: Claude
Asked for: Read `docs/api/08-staff.md` and the gallery/preview sections of `docs/api/05-bookings.md` without modifying `docs/api/` or `mock/`, and build the Staff `/staff/jobs` and `/staff/jobs/:id` routes for G8: (1) `/staff/jobs` listing jobs assigned to the currently logged-in staff member (schedule time, location, and role task such as makeup, shoot, or edit) via `08-staff.md`; (2) `/staff/jobs/:id` displaying job details with a status-update control (e.g., not started -> in progress -> done) that updates the UI immediately on API success without page reload; (3) a preview-photo upload form for the booking's gallery with an explicit `<label>` on the file input, pre-submit client-side file type and size validation per contract limits, disabled submit button during upload, and immediate rendering of the newly added preview photo from the API response; (4) loading, error (with client-side retry), and empty states for all data sections; (5) access enforcement on `/staff/jobs/:id` showing an unauthorized message without exposing another staff member's job data; (6) report exact HTTP methods and paths used.
Kept: All generated Staff job list, job detail with status update controls, gallery preview upload form with client-side validation, and ownership access checks in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Customer photo gallery selection, remaining 70% payment trigger, and final photo receipt (`/gallery/:bookingId`)

Tool: Claude
Asked for: Read `docs/api/05-bookings.md` (gallery/photo selection sections) and `docs/api/06-payments.md` without modifying `docs/api/` or `mock/`, and build the Customer `/gallery/:bookingId` route for G9 while reusing the existing `/payment/test` flow from G7: (1) fetch and display preview photos added by Staff dynamically from the API; (2) allow customers to select/deselect photos for editing up to the package's API-provided limit (no hardcoded counts), disabling unselected items with an `"đã chọn đủ X/X ảnh"` note once reached; (3) submit selections via `"Xác nhận chọn ảnh"` and update state immediately without page reload; (4) after photo selection, display `"Thanh toán 70% còn lại"` wired into the existing `/payment/test` payment creation and confirmation flow from G7; (5) render `"Nhận ảnh"` disabled with an explanatory note until the API indicates the final file link is available, and once clicked, call the receipt endpoint to update the booking status to `"Hoàn thành"` from the API response; (6) provide loading, error (with client-side retry), and empty states (`"Studio chưa thêm ảnh preview"`); (7) report exact HTTP methods and paths used.
Kept: All generated Customer gallery selection UI, dynamic package quota enforcement, reused `/payment/test` 70% balance payment integration, final photo receipt flow, and loading/error/empty states in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Admin bookings list, reschedule with shared clash-check, cancellation, and final file link delivery (`/admin/bookings`, `/admin/bookings/:id`)

Tool: Claude
Asked for: Read `docs/api/05-bookings.md` and `docs/api/04-schedule.md` without modifying `docs/api/` or `mock/`, and build the Admin `/admin/bookings` and `/admin/bookings/:id` routes for G10 while extracting and reusing the G5 schedule clash-check component/logic: (1) `/admin/bookings` listing all bookings with exact API booking statuses (`Chờ cọc 30%`, `Đã đặt lịch`, `Hoàn thành`) and payment statuses (`đã cọc`, `chưa cọc`, `đã thanh toán đủ`); (2) `/admin/bookings/:id` showing customer details, package, schedule, pricing, and payment status; (3) booking rescheduling that enforces a clash-check via the shared G5 component before saving, displays text conflict reasons and blocks submission on clash, or updates the booking immediately without page reload when valid; (4) booking cancellation with a confirmation prompt that updates status immediately upon API response; (5) final file delivery URL form with client-side URL validation, API submission, and immediate display of the saved link on the detail page; (6) loading, error (with client-side retry), and empty states for all data sections, plus explicit `<label>` elements, pre-submit validation, and field-level `400` error mapping without losing input values; (7) report exact HTTP methods and paths used.
Kept: All generated Admin bookings list and detail views, extracted/reused clash-check component, reschedule/cancel/final-link handlers, form validation, and loading/error/empty states in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Implement Superadmin admin-account management and system settings (`/admin/accounts`, `/admin/settings`)

Tool: Claude
Asked for: Read `docs/api/09-admin.md` without modifying `docs/api/` or `mock/`, and build the Superadmin `/admin/accounts` and `/admin/settings` routes for G11: (1) `/admin/accounts` fetching and listing existing Admin accounts from `09-admin.md`, providing an Admin creation form (name, email, password) with explicit `<label>` elements, pre-submit contract validation (email format, minimum password length), disabled submit button during requests, field-level `400` error mapping without losing entered input, and immediate list update on creation without page reload; (2) `/admin/settings` loading current system settings (opening/closing hours and reminder lead-time hours before the earliest shoot slot), validating inputs before saving (closing hour after opening hour, positive reminder lead time), saving via the contract endpoint with a success notice and immediate form state update; (3) loading, error (with client-side retry), and empty states for all data sections; (4) verify existing Superadmin-only route guard enforcement on both routes; (5) report exact HTTP methods and paths used.
Kept: All generated Superadmin account management and system settings views, form validation, API handlers, loading/error/empty states, and route guard verification in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Fix authenticated header state on Home route (`/`) when navigating via site logo (`client/src/`)

Tool: Claude
Asked for: Investigate and fix the bug in `client/` where clicking the "GradStudio" site name/logo to return to `/` after logging in reverts the header to showing `"Đăng nhập"` despite an active `AuthContext` session: (1) ensure the Home page (`/`) uses the shared Header/layout connected to `useAuth()` rather than a separate unauthenticated header; (2) ensure the brand/site name uses React Router's `<Link to="/">` without triggering a full page reload; (3) ensure `AuthContext` reliably exposes `user` and `token` on public routes like `/` as well as protected routes (including after direct reload); (4) when logged in, display the current user's name/role, navigation link(s) to their role home, and `"Đăng xuất"` in the header on `/` matching all other screens, while keeping semantic HTML, responsive rules (no horizontal scroll at 360px/768px/1280px, interactive header controls >= 44px on mobile), and minimal diff without modifying `docs/api/` or `mock/` or installing new packages.
Kept: Fixes connecting the Home route (`/`) to the shared authenticated Header/layout via `useAuth()`, using React Router `<Link to="/">` for the site brand, and displaying user info and role home navigation links when logged in.
Changed: Added the missing `"Đăng xuất"` (logout) button to the header on the Home route (`/`).
Rejected: N/A

## 2026-12-02 — Remove non-functional "Xem đường đi" button and dead links from Footer (`client/src/`)

Tool: Claude
Asked for: Fix a UI compliance issue in `client/` per the GradStudio "Fix these" rules ("Things that lead nowhere") without modifying `docs/api/` or `mock/` or installing new packages: (1) locate the Footer component (and any shared layout where it renders) and completely remove the non-working `"Xem đường đi"` button/link on the right side; (2) audit the Footer and any studio location card for other dead links (`href="#"`, empty `onClick`, or links/buttons leading nowhere) and remove them or replace them with plain static text so zero dead links remain; (3) adjust flex/grid spacing so remaining footer content stays aligned and balanced across 360px, 768px, and 1280px viewports without horizontal scroll while keeping valid semantic HTML (`<footer>`, no skipped heading levels, interactive items >= 44px tall at 360px) and a minimal diff.
Kept: Removal of the non-functional `"Xem đường đi"` button and dead links in the Footer/location card, updated responsive flex/grid spacing, and semantic HTML compliance in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Fix dark-mode CSS color-contrast override on Admin Bookings Management (`/admin/bookings`) (`client/src/`)

Tool: Claude
Asked for: Fix a CSS color-contrast bug in `client/` on the Admin Bookings Management screen (`"Quản lý lịch đặt"`, `/admin/bookings`, covering both the bookings list and booking detail views) where `prefers-color-scheme: dark` or `color-scheme: light dark` rules turn headings, customer names, and text near-white on light backgrounds: (1) inspect global stylesheets (`client/src/index.css`, `client/src/App.css`, and shared/component CSS) and Admin Bookings components for dark-mode color overrides; (2) standardize the app on `color-scheme: light` and remove or override dark-mode text color rules so text never switches to near-white on light surfaces; (3) ensure high-contrast dark text colors across headings, customer names, statuses, and labels in `/admin/bookings` regardless of OS theme, keeping routes, API calls, state logic, semantic HTML, responsive layouts (360px, 768px, 1280px), `docs/api/`, and `mock/` untouched with a minimal diff.
Kept: All generated fixes standardizing `color-scheme: light`, removing/overriding `prefers-color-scheme: dark` light text rules in global/component stylesheets, and enforcing high-contrast dark text colors on `/admin/bookings` list and detail views in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Fix logout session cleanup, immediate redirect to `/`, and role-compatible post-login navigation (`client/src/`)

Tool: Claude
Asked for: Investigate and fix the authentication and logout flow bug in `client/` (`AuthContext`, route guards, and `Login` page) where clicking `"Đăng xuất"` leaves the user on a protected route, triggers `ProtectedRoute` to redirect to `/login` with `location.state.from` set to the old route, and forces subsequent logins onto an unwanted screen or a 403 error, without modifying `docs/api/` or `mock/` or installing new packages: (1) update `logout()` in `AuthContext` to clear `user` and `token` in React state and remove all persisted auth keys from `localStorage`/`sessionStorage` (safely calling any contract-defined logout endpoint without blocking local cleanup) so no stale token is ever re-hydrated or sent; (2) navigate directly to `/` (`navigate('/', { replace: true })`) on logout from any page without `ProtectedRoute` capturing the previous route into `location.state.from`, landing on `/` in a clean unauthenticated state showing `"Đăng nhập"`; (3) update `Login.jsx` and route guards so normal logins route to the signed-in role's home, while direct protected deep-links still return after sign-in only if `location.state?.from` is compatible with the newly signed-in user's role (falling back to the user's own role home otherwise instead of a 403 screen), maintaining semantic HTML, responsive layouts (360px, 768px, 1280px), and a minimal diff.
Kept: All generated fixes in `AuthContext`, route guards, header logout handlers, and `Login.jsx` ensuring complete session/storage cleanup on logout, immediate navigation to `/`, and role-checked post-login redirects in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Fix role-aware post-login redirect and Admin default route (`client/src/`)

Tool: Claude
Asked for: Fix a post-login redirect bug in `client/` (`Login.jsx` and route guard / role routing config) where an unauthenticated visitor opening a customer-only route (e.g., `/my-bookings`), getting redirected to `/login`, and then signing in with an Admin account (`thao`) gets redirected back to `/my-bookings` with an access-denied message instead of `/admin/bookings`, without modifying `docs/api/` or `mock/` or installing new packages: (1) inspect how `ProtectedRoute` / route guards pass the intended destination (`location.state?.from` or search params) to `Login.jsx` and how role-to-route permissions are defined; (2) check whether the newly authenticated user's `role` is permitted to access the saved `from` path before redirecting—honoring `from` when permitted (e.g., signing in as `customer` `linh` for `/my-bookings`) and ignoring `from` to redirect to the role's default home route when missing or unpermitted; (3) ensure the `admin` role's default landing/home route is consistently `/admin/bookings` across `Login.jsx` and role-redirect helpers while keeping semantic HTML, existing API calls, responsive rules (360px, 768px, 1280px), and a minimal diff.
Kept: All generated updates to `Login.jsx`, route guards, and role-routing helpers enforcing role-compatible `from` redirect checks and setting `/admin/bookings` as the consistent default Admin home route in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Distinguish empty and not-found responses from 403 permission errors on Staff job detail (`client/src/`)

Tool: Claude
Asked for: Fix a low-severity UI messaging bug in `client/` on the Staff job detail page where opening a Staff job detail route under `MOCK_MODE=empty` (HTTP `200` returning an empty list `[]`) displays `"Bạn không có quyền xem hoặc cập nhật công việc này."` instead of an empty state, without modifying `docs/api/` or `mock/` or installing new packages: (1) inspect the Staff job detail component and related staff job hooks/API handlers to see how API responses and requested job IDs are resolved; (2) separate actual HTTP `403` permission errors (keep `"Bạn không có quyền xem hoặc cập nhật công việc này."`) from HTTP `200` empty-list responses (render a clear Empty State message such as `"Hiện chưa có công việc nào được giao."` with a `<Link>` back to the Staff jobs list) and missing job IDs / HTTP `404` responses (render a clear Not-Found message such as `"Không tìm thấy công việc yêu cầu."` with a `<Link>` back to the Staff jobs list); (3) preserve existing `loading` and `error` (with Retry button) states under `MOCK_MODE=slow` and `MOCK_MODE=error`, maintaining valid semantic HTML (single `<h1>`, `<Link>`, `<button>`), responsive layouts across 360px, 768px, and 1280px, and a minimal diff.
Kept: All generated updates in the Staff job detail component/hooks distinguishing HTTP `403` forbidden errors, HTTP `200` empty-list states, and missing-ID / `404` not-found states with navigation links back to the Staff jobs list while preserving loading and retry error states in `client/src/`.
Changed: N/A
Rejected: N/A

## 2026-12-02 — Remove conversation preview line clamping and add semantic `<nav>` landmark on Login (`client/src/`)

Tool: Claude
Asked for: Make two targeted UI/semantic refinements in `client/` without modifying `docs/api/` or `mock/`, installing new packages, or altering existing routes, auth logic, or API calls: (1) in the Admin chat/conversation list sidebar/panel, remove the two-line clamp (`line-clamp-2` / `-webkit-line-clamp: 2` / height truncation) on the message preview snippet so the preview text wraps and displays in full across `1280px`, `768px`, and `360px` without horizontal overflow; (2) on the `/login` page, wrap the `"Về trang chủ"` link (`<Link to="/">`) inside a `<nav aria-label="...">` landmark (within `<header>` or above `<main>`) so `/login` includes `<header>`, `<nav>`, and `<main>` landmarks while maintaining a single `<h1>` and `>= 44px` tap target height at `360px`, keeping the diff minimal.
Kept: All generated changes removing line clamping on the Admin conversation list preview text and adding the `<nav>` landmark around `"Về trang chủ"` on `/login` in `client/src/`.
Changed: N/A
Rejected: N/A

## PA#4

## 2026-12-12 — Review and update API contracts and project docs for PA#4 (`docs/api/`, `AGENT.md`, `brief.md`, `AI-LOG.md`)

Tool: Claude
Asked for: Review `AGENT.md`, `docs/api/`, the final project brief, and the PA#4 rubric, then apply minimal updates to `docs/api/` (with `## Changes` logs), `AGENT.md`, `brief.md`, and `AI-LOG.md` (`## PA#4`) without touching `mock/`, `client/`, tests, backend code, dependencies, or git commits: specify VNPay sandbox PAY 2.1.0 (30%/70% payments via browser return to `/payment/vnpay-return` forwarded to `POST /api/payments/callback`, server-side HMAC-SHA512 verification without IPN, server-decided amounts, edge-case handling, and clear separation between real sandbox evidence and local fixtures); separate `APP_NOW` (bookings/schedule/reminders) from real time (JWTs, payment sessions, GMT+7 VNPay timestamps); detail `npm run reminders` retries, reschedule invalidation, and concurrency locking; switch to signed expiring JWTs with per-request active-account checks; preserve existing booking PATCH schemas, R1–R9 rules, and Tuấn's same-day locked GS-1027 editing task on `25/10/2026`; and ensure standalone seed-runnable examples (`customer2`/`staff3` authorization checks), uniform error envelopes, and a post-edit consistency report.
Kept: Targeted contract and documentation updates in `docs/api/`, `AGENT.md`, `brief.md`, and `AI-LOG.md` matching the finalized PA#4 decisions.
Changed: N/A
Rejected: N/A

## 2026-12-12 — Sync `AGENT.md` with finalized PA#4 API contracts (`AGENT.md`)

Tool: Claude
Asked for: Read `AGENT.md` and `docs/api/` and update only `AGENT.md`—without modifying contracts, code, tests, other docs, dependencies, or git—to align with finalized PA#4 decisions (VNPay sandbox PAY 2.1.0 browser-return flow and env vars, `APP_NOW` vs. real-time separation, JWT active-account checks, `npm run reminders`, existing booking PATCH/GS-1027 fixture rules, and requiring real verification for VNPay/SMTP) while preserving existing workflow guardrails.
Kept: Updated `AGENT.md` aligned with the PA#4 contracts and existing workflow guardrails.
Changed: N/A
Rejected: N/A

## 2026-12-12 — Scaffold Express backend foundation and S2 startup checks for PA#4 (`server/`, `BACKEND.md`, `AI-LOG.md`, `brief.md`)

Tool: Claude
Asked for: Inspect repo rules (`AGENT.md`/`AGENTS.md`/`CLAUDE.md`), `docs/api/`, brief, rubric, and `server/` setup, then scaffold the PA#4 Express backend foundation (Node.js 22, ESM, `pg`) without modifying contracts, rules, `client/`, `mock/`, or business schemas/endpoints: centralize env validation (`PORT`, `DATABASE_URL`, mandatory `JWT_SECRET` without fallback), PostgreSQL pool (`SELECT 1` readiness check, bounded failure exit, `SIGINT`/`SIGTERM` cleanup), `/api` `express.json` middleware, and unified error-envelope handling (400 malformed JSON, 404, 500, no extra `/health` or CORS). Follow a test-first workflow (commit failing S2 missing-`JWT_SECRET` startup test first, then implement and pass S2 plus isolated DB/HTTP 404/malformed-JSON/500 tests), run verification checks (`npm ci --ignore-scripts`, `npm test`, `npm start`, `git diff --check`), and update `BACKEND.md`, `AI-LOG.md` (`## PA#4`), and `brief.md`.
Kept: Express backend foundation, S2 startup validation, HTTP error-handling tests, and updated project documentation/logs.
Changed: N/A
Rejected: N/A

## 2026-12-13 — Design PostgreSQL 17 database schema and idempotent seed plan for GradStudio PA#4 (design proposal only)

Tool: Claude
Asked for: Review repo rules, `docs/api/`, the project brief, and the PA#4 rubric, then propose a scoped PostgreSQL 17 database schema and idempotent seed plan in Vietnamese in chat—without modifying files, writing SQL/scripts, installing packages, changing the database, or committing—covering tables, columns, keys/constraints/indexes, Mermaid ERD, endpoint and R1–R9/S1–S5 traceability, DB vs. transaction/application enforcement (scheduling overlap and payment idempotency), demo/fixture seeding (with `GS-1024` created via API rather than pre-seeded), standalone contract-file isolation, and open contract ambiguities.
Kept: Core 10-section PostgreSQL 17 schema and idempotent seed plan aligned with the PA#4 API contracts.
Changed: Refined six schema and concurrency details upon review: added `UNIQUE (id, conversation_id)` on `schedule_proposals` to support composite FK `(proposal_id, conversation_id)` from `bookings`; enforced composite FK `(proposal_id, conversation_id)` on `messages`; enforced composite FK `(session_id, booking_id, phase)` to `payment_sessions` for session-linked payment evidence while allowing nullable sessions for historical evidence; specified `READ COMMITTED` isolation with fixed-order resource locking followed by a dedicated overlap query; clarified VNPay transaction uniqueness at the session level so multiple valid evidences can belong to the same session; and standardized `messages` type values (`text`, `booking_inquiry`, `schedule_proposal`).
Rejected: N/A

## 2026-12-13 — Implement PostgreSQL 17 schema, idempotent seed, and schema/seed tests (`server/`, `BACKEND.md`)

Tool: Claude
Asked for: Implement the approved PostgreSQL 17 schema/migration and `npm run seed` (with hashed demo account passwords) targeting `DATABASE_URL`—without adding business endpoints or modifying `client/`, `mock/`, or contracts: verify the target DB without exposing credentials, add schema and idempotent seed tests (following failing-test → commit → implement for R/S-coded tests), run the full test suite, update `BACKEND.md`, and create clean scoped local commits without pushing or rewriting history.
Kept: PostgreSQL 17 schema/migration, idempotent `npm run seed` with hashed passwords, schema/seed tests, and updated `BACKEND.md`.
Changed: N/A
Rejected: N/A

## 2026-12-13 — Implement real JWT authentication endpoints and auth/role middleware (`server/`, `BACKEND.md`, `AI-LOG.md`, `brief.md`)

Tool: Claude
Asked for: Read `AGENT.md`, `docs/api/README.md`, `docs/api/01-auth.md`, account rules in `docs/api/09-admin.md`, and the existing schema/seed/tests, then implement real authentication for PA#4 (`login`, `me`, `logout` endpoints and auth/role-check middleware) without business endpoints or UI changes: validate PostgreSQL accounts with `bcryptjs` (uniform failure response for wrong password or unknown email), issue real-time signed JWTs (`exp <= 24h`, rejecting missing/malformed/expired/tampered/wrong-secret/`alg:none` tokens with 401), enforce per-request active-account checks using parameterized queries without leaking sensitive fields, and follow a strict test-first workflow (commit failing HTTP tests first, implement, run full tests, update `BACKEND.md`, `AI-LOG.md`, and `brief.md`, and commit implementation separately).
Kept: Real JWT authentication endpoints (`login`, `me`, `logout`), auth and role-checking middleware, HTTP auth test suite, and updated project documentation/logs.
Changed: N/A
Rejected: N/A

## 2026-12-13 — Implement public catalog APIs (`services`, `packages/{packageId}`, `gallery`, `reviews`) and test-first suite (`server/`, `BACKEND.md`, `AI-LOG.md`, `brief.md`)

Tool: Claude
Asked for: Read `AGENT.md`, `docs/api/README.md`, `docs/api/02-catalog.md`, brief, rubric, and existing server code, then implement the four public PostgreSQL-backed catalog endpoints (`GET /api/catalog/services`, `GET /api/catalog/packages/{packageId}`, `GET /api/catalog/gallery`, `GET /api/catalog/reviews`) without touching `client/`, `mock/`, schema/migrations, seed, auth, or contracts: enforce contract response shapes, parameterized SQL with allowlisted dynamic fields, and unified 400/404 error envelopes; follow a strict test-first workflow on an isolated empty database (covering valid responses, filters/limits, invalid inputs, missing packages, empty results, and `S1` injection tests with positive controls—committing failing tests before implementation); verify with `npm test` on Node 22 and `git diff --check`; commit code separately; and update `brief.md`, `AI-LOG.md` (`## PA#4`), and `BACKEND.md` unstaged for review.
Kept: Core implementation of the four public catalog endpoints, parameterized queries, error handling, and project documentation updates.
Changed: Post-review identified two follow-up fixes needed before sign-off: (1) relax the `_test` database suffix requirement in `server/test/catalog.test.js` (line 35) and `server/test/catalog-extras.test.js` (line 25) so grading environments passing an arbitrary `DATABASE_URL` (e.g., `grading`) work while preserving local test DB isolation, logging the rationale; and (2) reconcile the outer 400 error message discrepancy on `GET /api/catalog/gallery?limit=1.5` (`"Invalid query parameters."` vs. `"limit must be an integer between 1 and 50."` in `docs/api/02-catalog.md` line 399), logging `## Changes` if the contract is updated and adding exact message assertions.
Rejected: N/A

## 2026-12-13 — Implement schedule check and availability endpoints (R1) with test-first suite (`server/`, `BACKEND.md`, `AI-LOG.md`, `brief.md`)

Tool: Claude
Asked for: Implement `POST /api/schedule/check` and `GET /api/schedule/availability` with a shared service per `docs/api/04-schedule.md` using a test-first workflow on real PostgreSQL without sub-agents or out-of-scope changes
Kept: Implemented both schedule endpoints across route, service, and data-access layers using a single-`SELECT` PostgreSQL snapshot covering half-open intervals, per-segment staff/room checks, resource-holding bookings and exclusions, `Asia/Ho_Chi_Minh` operating hours, up to three re-validated slot suggestions, and `staff_user_id`-to-resource mapping without reading `APP_NOW`. Added self-contained, rollback-only HTTP tests covering R1 cases (Mai 09:00 conflict, afternoon suggestions, availability, per-resource status, adjacent intervals, waiting/confirmed/cancelled bookings, exclusions, operating hours, validation), S1 injection, S4 role/active-account checks, and read-only table snapshots. Verified on Node `v22.24.0` against `gradstudio_dev_test`: baseline passed `42/42` (`9.247s`), failing red tests (`0/10` returning `404` before implementation) were committed at `fe0f90f`, and the full suite passed `52/52` (`9.972s`) with clean `git diff -- server/test` and `git diff --check`, committed at `a41722b` while leaving `brief.md`, `BACKEND.md`, and `AI-LOG.md` unstaged.
Changed: Re-ran the baseline test suite outside the sandbox after hitting `EACCES` on `localhost`; fixed an unclosed template literal (`SyntaxError`) in `endTime` validation during the first implementation run; and built `shootSlot` response objects from validated inputs with resource names so field order matched `JSON.stringify` test assertions (bringing tests from `8/10` to `10/10`) without altering tests, schema, or seed.
Rejected: N/A

## 2026-12-13 — Implement conversations, chat, and schedule proposals per contract 03 with test-first suite (`server/`, `BACKEND.md`, `AI-LOG.md`, `brief.md`)

Tool: Claude
Asked for: Implement the six chat and schedule-proposal endpoints from `docs/api/03-conversations-chat.md` backed by real PostgreSQL, auth/ownership checks, the existing schedule service, transaction locking, and `APP_NOW` using a strict red-test → commit-test → implement workflow without sub-agents or out-of-scope changes, and update documentation (`BACKEND.md`, `AI-LOG.md`, `brief.md`).
Kept: Committed only the self-contained failing HTTP test suite (`server/test/chat.test.js`, `0/12` red, `1.865s`) at `24b11dd`, covering positive controls, S1/S4 denials, routing, inquiry snapshots, proposal/response state transitions (verifying no bookings, resources, tasks, or reminders are created on proposal acceptance), multi-connection concurrency races, and forced message-insert rollbacks. Kept the generated chat router, service, data-access layers, `APP_NOW` env wiring (with aggregated `initialMessage` validation, post-lock timestamps, and segment-specific conflict mapping), and unstaged updates to `BACKEND.md`, `AI-LOG.md`, and `brief.md` uncommitted pending product clarification—verified on Node `v22.24.0` outside the sandbox at `64/64` passing tests (`11.584s`), clean `git diff --check`, and zero test edits after `24b11dd`.
Changed: N/A
Rejected: Held back from committing the implementation or inventing a product rule/schema change for a detected conflict between superseding an accepted conversation `A` back to `"Đang tư vấn"` when the customer already has an open inquiry `B` (`conversations_one_open`).

## 2026-12-13 — Resolve accepted-conversation supersede conflict and complete contract 03 implementation (`docs/api/03-chat.md`, `server/`, `BACKEND.md`)

Tool: Claude
Asked for: Resume the pending contract 03 implementation by finalizing the conflict rule when an Admin sends a new schedule proposal in an accepted conversation (`"Đã chốt lịch"`, no booking) while the same customer has another open conversation (`"Chưa trả lời"` or `"Đang tư vấn"`): return `409 INVALID_STATE_TRANSITION` without altering A/B, proposals, messages, counters, or expiring old proposals, while still allowing proposal replacement when no open conversation B exists. Update `docs/api/03-chat.md` (including `## Changes`) before code, add isolated regression tests in a separate file (covering the 409 block, positive control, unchanged state, and concurrent B-creation vs. A-proposal race) committed red before implementing the fix under existing transaction/locking rules without modifying `24b11dd` tests, verify with `npm test` on Node 22 and `git diff --check`, commit implementation separately, and update `BACKEND.md`.
Kept: Updated `docs/api/03-chat.md`, regression test suite, transaction-safe contract 03 implementation, and `BACKEND.md` documentation without modifying schema, seed, frontend, mock, dependencies, or pre-existing user changes.
Changed: Post-implementation HTTP verification uncovered two bugs from the initial build, resolved via a contract-first regression flow (`9f4fda0` contract update, `3e3dd99` red regression tests in `server/test/chat-routing-validation.test.js`, `ed4f8f4` fix, passing `77/77` tests on Node `v22.24.0`): updated `routeConversation` to compute `order_no` as a per-customer append rank under the customer row lock to break tied timestamps under fixed `APP_NOW` without mutating business timestamps or schema, and added `URIError` handling in the chat router (preserving auth-first `401` checks) to map malformed `conversationId`/`proposalId` path encodings to `400` instead of `500`.
Rejected: N/A

## 2026-12-14 — Implement booking create/read per contract 05 and verify commit hashes (`server/`, `docs/api/05-bookings.md`, `docs/api/06-payments.md`, `BACKEND.md`)

Tool: Claude
Asked for: Implement `POST /api/bookings`, `GET /api/bookings`, and `GET /api/bookings/{bookingId}` per contract 05 (R2/R3/S1/S4) via sequential test-first HTTP tests on real PostgreSQL without sub-agents or payment mutations.
Kept: Booking route/service/data-access modules (server-derived customer, accepted proposal schedule, BigInt pricing/snapshots, schedule recheck, `APP_NOW` timestamps, ownership/assignment checks, and Admin reconciliation projection leaving bookings in `Chờ cọc 30%` without payment, locks, tasks, or reminders) plus `BACKEND.md` updates—passing `99/99` tests (`28.727s`) on Node `v22.24.0` and PostgreSQL 17, including concurrent `201/409` creates, proposal-replacement races, and forced `AFTER INSERT` rollbacks.
Changed: Started `gradstudio-postgres` outside the sandbox for baseline (`77/77`); updated contracts (`e337893`), then fixed `lastPaymentError` (`3ac4898`) to clear on later processed success; fixed fixture setup (`d04991f`) after initial red tests (`da92f60`) and added red regressions (`0fc5251`) for duplicate field and stale payment errors before implementation (`f7fba8f`).
- Rejected: N/A

## 2026-12-14 — Implement payment checkout and session lookup per contract 06 (`server/`, `BACKEND.md`)

Tool: Claude
Asked for: Implement `POST /api/payments/checkout` (deposit/final) and `GET /api/payments/{sessionId}` per contract 06 via sequential test-first HTTP tests on Node 22 and real PostgreSQL without sub-agents, browser checkout, dev seeding, or out-of-scope changes (callback/settlement, resources, tasks, reminders, frontend, schema, seed, dependencies).
Kept: Payment router/service/data-access modules, VNPay helpers, and centralized `VNP_*` config (BigInt ×100 up to 12 digits, `encodeURIComponent`/space→`+`, HMAC-SHA512, 15-min UTC/GMT+7 deadlines, owner→booking→session locks with post-lock reread, active-pending/duplicate-phase blocks, timeout retry history, and read-only allowlisted GET) committed at `4d94049`, plus unstaged `BACKEND.md` updates—passing `114/114` tests (`31.751s`) on Node `v22.24.0` and PostgreSQL 17, including concurrent `201/409` races, `pg_stat_activity` lock-wait rereads, forced trigger rollbacks, and fresh app/pool reads with clean `git diff --check`.
Changed: N/A
Rejected: N/A

## 2026-12-14 — Implement verified payment callback and atomic settlement per contract 06 (`server/`, `BACKEND.md`, `AI-LOG.md`)

Tool: Claude
Asked for: Implement `POST /api/payments/callback` per contract 06 via sequential test-first HTTP tests on Node 22 and real PostgreSQL without sub-agents or out-of-scope changes (frontend, schema/seed, dependencies, other APIs), covering raw-query HMAC-SHA512 verification, durable idempotency, atomic deposit/final settlement, resource recheck/reservations/tasks/reminder creation, held deposits, and failure/cancel/incomplete/reconciliation handling.
Kept: Implemented the callback route, `services/vnpay-return.js`, `services/payment-settlement.js`, and `db/payment-settlement.js` (`0460a8a`: single-pass form decode, HMAC-SHA512 `timingSafeEqual`, merchant/reference/owner/currency/BigInt amount checks, canonical fingerprint idempotency, `owner → booking → session → advisory provider binding → sorted resources` locks, atomic capture/reservations/tasks/reminder/reconciliation persistence, and `APP_NOW` vs. real-time separation) plus `BACKEND.md` updates—passing `150/150` tests (`42.189s`) on Node `v22.24.0` and PostgreSQL 17, including concurrent duplicate/slot-contention callbacks, `pg_stat_activity` lock-wait rereads, post-expiry/app+pool replays, and forced trigger rollbacks with clean `git diff --check`.
Changed: N/A
Rejected: N/A

## 2026-12-14 — Pin frontend dev and preview to port 4173 (`client/vite.config.js`, `client/README.md`, `FRONTEND.md`, `BACKEND.md`)

Tool: Claude
Asked for: Configure Vite `dev` and `preview` servers on port `4173` with `strictPort`, preserve existing proxies, plugins, and relative `/api` calls, update run and origin/re-login docs (`client/README.md`, `FRONTEND.md`, `BACKEND.md`), build and verify runtime without stopping existing processes, commit only scoped files, and leave `AI-LOG.md` uncommitted without duplicating the prompt in `brief.md`.
Kept: Set `port: 4173` and `strictPort: true` for both Vite modes in `client/vite.config.js` (preserving `/api` and `/assets/previews` proxies to `http://localhost:3001` and React/Tailwind plugins) and updated `client/README.md`, `FRONTEND.md`, and `BACKEND.md` with `http://localhost:4173` setup, Windows commands, port-conflict behavior, and post-`5173` re-login notes. Verified `npm.cmd run build` (`67` modules), resolved Vite config assertions, sequential HTTP `200` checks on `4173` (plus occupied-port rejection on a second instance, closing all test servers cleanly), and clean `git diff --check` / `server/test` diffs—committed only those four files at `d81b6be`.
Changed: N/A
Rejected: N/A

## 2026-12-16 — Connect React checkout and VNPay return flow to Express backend (`client/`, `FRONTEND.md`, `BACKEND.md`, `AI-LOG.md`)

Tool: Claude
Asked for: Integrate the React deposit/final checkout and signed VNPay return flow with the Express backend—supporting login recovery, backend-driven outcomes, scoped tests, and updated docs (including relocating backend verification notes from `BACKEND.md`).
Kept: Replaced local mock checkout redirects with allowlisted full-page VNPay sandbox navigation, added the `/payment/vnpay-return` route with in-flight request coalescing, preserved raw query parameters across Router login recovery state, displayed server-driven paid/held/reconciliation outcomes with fresh booking/gallery links, and removed the mock route from production routing without touching backend settlement, schema, seeds, or dependencies. Verified with initial failing Node tests followed by `4/4` passing checks (3 pure logic + 1 controlled HTTP transport check), and backend callback verification/sandbox boundary notes (`150/150` tests).
Changed: N/A
Rejected: N/A

## 2026-12-22 — G8 Staff tasks and private preview storage/read APIs

Tool: Claude
Asked for: Implement the four G8 endpoints from contract 08 with PostgreSQL, real Multer uploads, staff/task/payment locks, private image reads, test-first commits and verification.
Kept: Implemented GET/PATCH staff tasks, POST booking previews, and GET protected preview bytes reusing JWT/active-account middleware, booking/payment projections, and owner → booking → session/task locking. Uploads use diskStorage outside src, bounded multipart parsing, signature checks, atomic DB metadata, and batch cleanup; reads enforce owner/Admin/assigned Staff access, exact bytes, image MIME, and private/no-store headers (including seed previews). Initial checks precede storage, while multipart reception and file validation run outside DB transactions before a short owner → booking write/recheck transaction. Booking router decodes raw bookingId/photoId segments independently with auth-first handling. Passed 172/172 tests on Node 22.24.0 + PostgreSQL 17 (41.646 s) and 168/168 on Node 24.15.0 prior to the regression fix (18/18 G8 + 16/16 upload/read/regression checks, contract 08 HTTP sequence, and git diff --check). No frontend, dependency, migration, seed, or payment code changes.
Changed: Clarified contract 08 (user request) that completed makeup/photography cannot regress during an unexpired pending final session (PENDING_PAYMENT_BLOCK with deadline). Fixed initial sandbox EACCES (via authorized local DB run) and test fixtures (8-char merchant code, cancel_reason, final_file_url). Post-review fixes (checkpoint e7ada9a; red tests 7f8b9a5 → fix f757bc9) shortened upload locking and separated malformed bookingId/photoId errors, documented in BACKEND.md with no contract changes. 
Rejected: N/A

## 2026-12-22 — G8 frontend integration and private preview images

Tool: Claude
Asked for: Integrate the Staff tasks/upload screens and Customer gallery with Express, load private previews via Bearer authentication, verify both roles and reload behavior.
Kept: Shared preview component validates relative API paths, forbids redirects, accepts JPEG/PNG/WebP, creates object URLs per image, and aborts requests / revokes blob URLs on cleanup. Staff upload keeps the photos multipart field, surfaces server validation/state errors, and merges added photos by ID; existing AuthContext handles 401. Passed 8/8 client tests on Node 22.24.0 (ced79dc), plus lint, production build, and git diff --check, with server/test untouched. Verified end-to-end on Vite preview + Express + fresh PostgreSQL 17: Tuấn completed GS-1027 shoot task, saw the locked editing reason, uploaded a real PNG, saw a single decoded image after reload, and leaving aborted the request/revoked the blob URL; Linh saw the upload after reload plus GS-1023 seed images; another Customer got 403; missing photo returned 404 with its own error; expired token on image GET triggered 401 login redirect; delayed 401 from prior session left the new login active. Evidence recorded in 3b03259.
Changed: Red-first tests in b7cdd9c (3 intended failures: redirect mode, URL rejection, MIME handling) followed by implementation in ced79dc. Fixed the initial restricted-run DB/loopback VNPay fetch failure via an authorized local run, removed a redundant regex escape flagged by ESLint (ced79dc), and scoped the temporary Edge headless harness to target the test tab and Staff submit button. No backend changes were needed.
Rejected: N/A

## 2026-12-22 — G8 frontend integration and private preview images

Tool: Claude
Asked for: Integrate the Staff tasks/upload screens and Customer gallery with Express, load private previews via Bearer authentication, verify both roles and reload behavior.
Kept: Shared preview component validates relative API paths, forbids redirects, accepts JPEG/PNG/WebP, creates object URLs per image, and aborts requests / revokes blob URLs on cleanup. Staff upload keeps the photos multipart field, surfaces server validation/state errors, and merges added photos by ID; existing AuthContext handles 401. Passed 8/8 client tests on Node 22.24.0 (ced79dc), plus lint, production build, and git diff --check, with server/test untouched. Verified end-to-end on Vite preview + Express + fresh PostgreSQL 17: Tuấn completed GS-1027 shoot task, saw the locked editing reason, uploaded a real PNG, saw a single decoded image after reload, and leaving aborted the request/revoked the blob URL; Linh saw the upload after reload plus GS-1023 seed images; another Customer got 403; missing photo returned 404 with its own error; expired token on image GET triggered 401 login redirect; delayed 401 from prior session left the new login active. Evidence recorded in 3b03259.
Changed: Red-first tests in b7cdd9c (3 intended failures: redirect mode, URL rejection, MIME handling) followed by implementation in ced79dc. Fixed the initial restricted-run DB/loopback VNPay fetch failure via an authorized local run, removed a redundant regex escape flagged by ESLint (ced79dc), and scoped the temporary Edge headless harness to target the test tab and Staff submit button. In e297696: Both galleries now use one IntersectionObserver to start authenticated preview requests within 300 px of the viewport. In Edge with a 100-photo fixture, initial requests fell from 100 per gallery to 12 for Customer and 8 for Staff. Scrolling to the last row loaded its previews, and scrolling back sent no duplicate requests. Updated both outdated notes in FRONTEND.md to distinguish completed G8 checks from pending G1–G11 acceptance.
Rejected: N/A

## 2026-12-22 — R5 photo selection and the G9 customer gallery

Tool: Claude
Asked for: Implement the selected-photos endpoint and gallery save flow, verify 70% checkout reads the saved selection, update handoff docs, and remove the gallery's dependency on payment-lock reason wording (contract commit before implementation).
Kept: PUT validates active account, Customer role, ownership, booking/photography state, applied final-payment evidence, and gallery membership/count, replacing the ordered selection and updating the booking timestamp under owner → booking locks. The gallery displays server errors, restores saved choices on reload, refreshes from GET on PHOTO_SELECTION_LOCKED (hiding stale draft marks/counts until GET succeeds), and gates editability via booking GET's typed photographyCompleted boolean instead of reason text. Final verification passed: R5 HTTP 9/9 and server npm test 182/182 (up from 181/181) on isolated PostgreSQL 17, client tests 8/8, ESLint, production build, and git diff --check. Edge checks confirmed Linh's GS-1023 save/reload/edit flow (final-payment button enabled only when saved), locked GS-1025 selection, GS-1027 incomplete-photography state, Retry recovery after PUT PHOTO_SELECTION_LOCKED + GET 503, and wording-independent behavior on controlled mock routes.
Changed: Red HTTP tests (a257bb7, missing-route 404s) → added missing vnp_BankCode NCB in callback fixture (eb4c9cd, assertions preserved) → R5 implementation and BACKEND.md C9 / FRONTEND.md G9 docs (053d325). Follow-up P2 fix (294be21) hid stale draft marks/counts when lock-refresh GET fails. Follow-up P3 contract-first fix: contract added GET-only photographyCompleted boolean (75e3188) → red R5 test (a970977) → updated 3 create-then-read assertions to expect GET-only photographyCompleted: false while keeping exact equality on prior fields and POST assertions → implementation across Express, mock GET, and gallery (d211aeb).
Rejected: N/A

## 2026-12-22 — R6 final delivery, G9 confirmation and G10 Admin form

Tool: Claude
Asked for: Implement both delivery endpoints and wire them to the Admin and Customer pages. Verify GS-1025 from a fresh seed on Express and PostgreSQL, provide an offline sample ZIP and document the result.
Kept: Commit 28d0d25 implements both endpoints using existing booking/chat fields and applied payment evidence. Owner → booking locks serialize delivery with payment and Staff changes; confirmation updates booking and conversation in one transaction. Admin keeps input on failed submissions, and Customer can confirm delivery and download the ZIP after reload while preview reads retain Bearer auth. Server npm test passed 193/193 on Node 22.24.0 + PostgreSQL 17.12 (10 new R6 cases), frontend tests 8/8, ESLint, Vite production build, and git diff --check. On Edge with Vite preview, Express, and freshly seeded PostgreSQL, Thảo saw validation errors with input retained and saved the ZIP link/note across reload; Linh confirmed GS-1025, reloaded, downloaded the byte-exact sample ZIP (archive check passed), and saw the linked conversation marked Hoàn thành.
Changed: Contract 7bd4405 documents GET-only deliveryNote and PATCH omission/clearing → red HTTP tests 6d975ec (fixed pending-checkout setup route pre-commit and cancelled-row cancel_reason post-commit); added deliveryNote: null to 3 create-then-read GET assertions (exact equality, prior fields, and create assertions preserved; diff checked against red commit) and ran the loopback frontend test with local network permission. Follow-up review fixes (contract 5310425 adding GET-only editingCompleted → red regression 82cdf32 → implementation b367825): expanded those 3 booking GET expectations with editingCompleted: false, exposed editingCompleted on Express and mock booking detail, updated Admin to show the editing prerequisite before entering a link, and updated Customer gallery to refresh booking detail after confirmation 409, network/5xx errors, or incomplete success (GET-only retry; API still returns 409 on duplicates). Used dedicated Express/Vite ports for final Edge checks (after the regular preview port hit a separate instance): Thảo saw the editing lock while Tuấn's task was in progress and saved after completion; Linh confirmed from a stale tab and saw the final link after refresh.
Rejected: N/A

## 2026-12-22 — R7 booking rescheduling/cancellation and G10 Admin controls

Tool: Claude
Asked for: Implement Admin PATCH /api/bookings/{bookingId} and POST /api/bookings/{bookingId}/cancel, update related reservations/tasks/reminder data atomically, integrate the existing Admin forms.
Kept: Checkpoint 3c05a60 → contract c7a2425 (structured slot suggestions on PATCH SCHEDULE_CONFLICT) → red HTTP tests 4ab75d2 (8 original subtests failed on missing routes) → implementation 0aa2c17. Adds Admin-only guards, real-time pending-payment deadlines, R1 checks excluding own reservations, stored unit-price recalculation for unpaid class counts, and owner → booking → sessions/resources locking. Reuses schedule-confirmation logic with deposit settlement, locks old/new resources in sorted order, preserves task IDs/status/description/creation time and editing null times/location, confirms held deposits without new payment, and retains payment evidence/conversation status on cancellation. Reminder history retains prior schedule, sent status/sentAt, and attempts/errors, disabling old occurrences and creating one current occurrence on confirmation/reschedule (none on cancel). Admin pulls staff/room options from availability, sends full schedule payloads, exposes eligible class counts/reason, retains drafts/errors, blocks duplicate sends, and merges successful responses. Server npm test passed 205/205 on Node 22.24.0 + PostgreSQL gradstudio_dev_test (~57s, 10 R7 subtests + parent), frontend tests 13/13, ESLint, production build, and git diff --check. Initial Edge acceptance (Express port 4187, fresh seed): Thảo saw Mai busy 08:00–12:00 on 24/10/2026, picked suggested makeup 13:00–14:00 / shoot 14:00–16:00, saved/reloaded, then cancelled with a reason and reloaded Đã hủy.
Changed: Fixed setup errors in two R7 subtests in d2e31ed (GS-1025 delivery link prerequisite, stable now() instead of two clock_timestamp() calls violating the 15-minute constraint, and 24/02 controlled failure pair; all 108 original assertions from 4ab75d2 and pre-task tests preserved). Added 2 post-implementation concurrency/rollback subtests (no red-first claim), resolved initial sandbox EACCES via authorized local DB run, and repeated full verification on Node 22.24.0 after initial Node 24.15.0 run. Follow-up browser acceptance completed the remaining R7/G10 controls on 0aa2c17 (no code/test edits; recorded in BACKEND.md C11 and FRONTEND.md G10, commit 0548674, separate Edge window): changed GS-1027 to Staff 3, Phòng thử R7, and Hà thử R7 (DB/API confirmed stable task IDs, unchanged editing assignee, released old resources, 3 new reservations, 1 new reminder); tested unpaid class count (rejected 1001, saved 35 → 12,250,000 / 3,675,000 / 8,575,000 VND; double-click Save sent 1 PATCH; after deposit expiry saved 36 → 12,600,000 / 3,780,000 / 8,820,000 VND); verified all 4 deposit/final PATCH and cancel attempts returned PENDING_PAYMENT_BLOCK with exact expiry, retained inputs, and unchanged row SHA-256 fingerprints; after aging sessions past expiry, GS-1023 PATCH showed task-state refusal and cancel succeeded with retained reason/history.
Rejected: N/A

## 2026-12-23 — R9 reminder API, SMTP command and Customer history

Tool: Claude
Asked for: Implement R9 from docs/api/07-reminders.md (GET /api/reminders, npm run reminders, Nodemailer SMTP, Customer display) with isolated PostgreSQL/Mailpit verification and concurrency/history/retry/crash limits.
Kept: Starting tree 50efaa0 → red HTTP tests 959ce70 (404 vs 200) → SMTP peer/process tests 15e4101 (lost DATA ACK misclassified as error) → implementation 7933be8. Adds Customer/Admin reminder listing with scalar filter validation and ownership, centralized lazy SMTP config, bounded Nodemailer transport, command stats/exit codes, global runner advisory lock, owner → booking locks compatible with R7, durable pre-SMTP unknown attempts, and current/history text plus shared subject/content in CustomerBookingDetailPage. Retry retains occurrence ID, successful mail never resends, and cancellation/current checks run under booking lock. BACKEND.md C12 and FRONTEND.md document evidence, config, harness, and limits. Passed backend npm test 216/216 (~60.5s) on Node 22.24.0 + PostgreSQL gradstudio_dev_test, frontend 13/13, ESLint, Vite build, git diff --check, and offline npm ci (125 packages). Controlled SMTP peer verified refusal, lost ACK, timeout/cleanup, two separate runner processes, and DB write failure leaving durable unknown. Real Mailpit acceptance (fresh seed GS-1027) confirmed send, no-duplicate repeat, reschedule new occurrence, port-1 refusal (Gửi lỗi, null sentAt), retry on restore, and cancel blocking delivery (mailbox counts 2→3→3→3→4→4). Edge check on isolated preview 4174/API 3002 showed sent history, GMT+7 timestamps, and matching subject/content across reload. No schema/seed/R7/payment changes or new dependencies.
Changed: Fixed initial bad join (bookings.customer_id → conversation join), detected Nodemailer CONN lost-ACK via discarded-text 354 logger (marking ambiguous failures unknown), reran multi-file tests serially (test-concurrency=1), moved Mailpit harness/preview to isolated ports (after first two runs hit dev API 3001), added guaranteed fault-injection function/trigger cleanup in test DB, and resolved local-network/Docker EACCES via approved runs (original assertions preserved; 3 added regression subtests). Follow-up P2 fix (slow 4.2s SMTP made concurrent cancel/reschedule hit 3s DB deadline and return 500 at 3021ms/3026ms): contract-first 76c088e defines 503 RESOURCE_BUSY with Retry-After: 2 and rollback → red regression be030de (500 vs 503) → implementation 3e557a6 sets PostgreSQL lock_timeout=2000ms in createPool and maps SQLSTATE 55P03 in shared error handler to a fixed Vietnamese retry message (query/statement timeouts stay 3000ms; owner → booking locks still held through SMTP). Follow-up passed 219/219 backend (~76s; 503 at 2013ms/2024ms, unchanged snapshots, single SMTP send, retry 200), frontend 13/13, lint, build, and git diff --check; documented in BACKEND.md (Admin formError retains drafts via source inspection; no browser/Mailpit rerun).
Rejected: N/A

## 2026-12-23 — G11 Superadmin account management and studio settings

Tool: Claude
Asked for: Implement the five contract 09 endpoints, integrate the existing Superadmin screens, prove both slices with test-first commits, and document isolated database and browser verification.
Kept: Accounts use the existing bcrypt/JWT stack and active-account middleware; the case-insensitive unique index resolves concurrent creates, and the admin counter increments inside the insert transaction. Settings update the existing row in a single query; schedule checks and later reschedules read saved values while existing bookings, reservations, tasks, and reminder history survive updates. Frontend shows create and lock/unlock results in the current session with shared 401 handling; original contract and migrations needed no changes. Passed all 4 G11 HTTP tests (incl. independent fresh-seed contract), final initial full run 223/223 (~76s; an earlier chat proposal reopening load flake passed 6/6 standalone), client tests 13/13, ESLint, production build, and git diff --check. Isolated Express restart on port 43011 (no reseed) preserved the created Admin account, login, and settings. Edge confirmed list/create/reload on production preview with Express and test DB before browser access became unavailable (remaining steps documented via HTTP in BACKEND.md C13).
Changed: Red account test 666889e (GET 404 vs 200) → implementation 4a5a74a; red settings test f3f6b2f (GET 404 vs 200) → implementation 9051d79; commit 0f26fff integrates both screens, shares login validators, and adds post-implementation coverage (contract examples, malformed IDs, expired tokens, settings, reschedule, reminder history). Corrected an initial schedule assertion to expect OUTSIDE_BUSINESS_HOURS 400 and reran DB/HTTP checks with local network access after loopback EACCES. Follow-up review fix for bcrypt Unicode truncation and stale lock/unlock feedback: contract 16fa500 specifies the 72 UTF-8 byte max for Admin creation → red HTTP test f748e15 (73-byte password returned 201 instead of 400) → fix 78f5791 checks bcryptjs truncation before hashing, validates UTF-8 bytes on the client (removed maxlength so the form shows an explicit byte-limit error), and clears prior success messages when submitting a status change (existing hashes/login unaffected). Follow-up passed 224/224 server tests on isolated PostgreSQL (73/96 bytes rejected, 72 bytes accepted/logged in, altered final char rejected), client tests 13/13, lint, build, and git diff --check (status feedback verified by source/build; no browser retest).
Rejected: N/A

## 2026-12-23 — Frontend update and PA3 UI audit, retaining PA4

Tool: Claude
Asked for: Change UI theme, add lightweight UI animations and audit the frontend against PA3 UI requirements while keeping all PA4 behavior intact.
Kept: Existing PA4 APIs, VNPay checkout/callback, protected preview paths, and business guards with no new dependencies. Replaced the indigo/slate theme with a shared warm cream and olive palette across public, Customer, Admin, Staff, and Superadmin screens. Bundled Noto Sans and Noto Serif with Vietnamese support, standardized page alignment, spacing, cards, inputs, and primary/secondary/destructive buttons, and refined desktop/mobile layouts. Added finite CSS hero/section/hover/tab/dialog motion with reduced-motion opt-out and IntersectionObserver cleanup. Hero reuses the existing gallery request; package extras fetch the documented package-detail endpoint with loading/error/retry/empty states. Fixed login heading order, 44px back/footer/preview-retry targets, denied-route layout, and a heading-less section wrapper. Passed 192 production mock checks (16 screens × 3 widths × 4 modes), 48 production/Express checks, and 48 dev localhost checks across all 4 roles; verified reduced motion (0 animations, auto scroll), intended-route recovery, reload, wrong-role denial, logout, field errors/retained input, single POST on double submit, and in-place retry recovery. Frontend tests 13/13, ESLint, build, and rendered production HTML (Nu Html Checker 26.12.22: 0 errors/0 warnings) passed; docs/api, mock, and server/test diffs stayed unchanged.
Changed: N/A
Rejected: N/A

## 2026-12-23 — Resume pending VNPay transaction

Tool: Claude
Asked for: Implement Resume payment for 30%/70% phases while preserving valid pending transactions (contract-first, red-tests-first), enforcing ownership and settlement guards without resetting the dev DB.
Kept: Contract cc39363 → red tests bf684c1 (HTTP 404 across 3 new groups; 4 frontend tests reported missing createPaymentCheckout). Added GET /api/payments/pending/{bookingId}/{phase} restricted to the booking's Customer owner (no-store, read-only snapshot, returns exact saved URL, checks binding and expiry; no migrations or re-signing). UI re-fetches before opening, handles 409 via GET (no repeated POST), includes loading/error/retry, displays Vietnam time, prevents double clicks, and refreshes on reload/focus/pageshow/expiry. Incomplete legacy sessions return checkout-unavailable. Preserved settlement/verification, held-deposit rules, and existing Admin-only GET session endpoint response/permissions. Final checks passed: backend 230/230 on Node 22.24.0 (~79s, isolated _test DB; previously 229/229 and 55/55 focused payment tests), frontend 20/20, ESLint, production build, and git diff --check. Staged only the task addenda in BACKEND.md/FRONTEND.md while preserving pre-existing user changes and client/dist outside the commit.
Changed: N/A
Rejected: N/A

## PA#5

## 2026-12-29 — Add the PA#5 formatter configuration

Tool: Codex
Asked for: Add a pinned root-level Prettier formatter/check, preserve existing work, and prepare formatter verification for PA#5.
Kept: Prettier 3.6.2, root package.json/package-lock.json, .prettierrc.json, .prettierignore, and format:check/format scripts, committed in f7c64f1. Formatter commands and scope are documented in AGENTS.md, committed in 6200748. Application logic, contracts and test expectations remain unchanged.
Changed: N/A
Rejected: N/A

## 2026-12-29 — Prepare independent GitHub Actions gates
Tool: Codex
Asked for: Configure PA#5 GitHub Actions on push, pull requests, and manual dispatch using the local formatter, lint, frontend test/build, and backend test commands on Node 22 with isolated PostgreSQL 17.
Kept: The new .github/workflows/ci.yml (four independent jobs: formatter, frontend-lint, frontend-tests-build, and backend-tests on ubuntu-24.04 with Node 22, contents: read, checkout/setup-node v7, disabled credential persistence, scoped npm caches, 10-minute timeouts, disposable postgres:17 service, and public job-only DATABASE_URL/JWT_SECRET fixtures) and kept all existing lockfiles, Prettier 3.6.2 config (f7c64f1), rules (6200748), app/test/contract/schema/seed files, assignment briefs, and source untouched.
Changed: N/A
Rejected: N/A


## 2026-12-30 — Clarify the PA#4 G11 AI-log revision

Tool: Codex (clarification); Codex and Claude (G11 work).
Asked for: Record the reason for the G11 log revision in 85a3715.
Kept: The earlier entries remain unchanged by this clarification.
Changed: During PA#4, before submission, I changed Tool from Codex to Claude for consistency with preceding entries and Rejected to N/A because switching tools produced different outputs. Both tools were used.
Rejected: N/A

## 2027-01-02 — Admin booking list completion

Tool: Codex
Asked for: Audit and complete all five UI improvements, split into small commits.
Kept: Existing responsive table/cards and weekly calendar from 43ba05a, API contracts and filters.
Changed: d68f4f2 adds seven explicit desktop columns and toggleable waiting/confirmed shortcuts inside the toolbar. Related spacing and the in-scope detail draft are pending separate commits.
Rejected: Extra dependencies, schema/seed/payment changes and claiming the older gates-final.txt as a current run.
Checks: booking-list.test.mjs 2/2 passed; git diff --check passed. Browser and final frontend gates pending. The first documentation append command failed before writing; this entry records the actual commit.

## 2027-01-02 — Red journey regression

Tool: Codex
Asked for: Server-driven customer next action and Admin detail progression.
Kept: Contract 05 and existing guidance tests unchanged.
Changed: Added booking-journey.test.mjs covering held deposits, cancellation, completion, photography prerequisites, selection/payment locks, editing and receipt.
Rejected: Deriving photography completion from dates or preview presence.
Checks: New test failed as intended because bookingJourney/adminBookingAction exports do not exist yet. No implementation added before this run. Test committed separately; initial detail draft remains separate.

## 2027-01-02 — Customer next action and journey

Tool: Codex
Asked for: Put the next customer action above booking details with six server-driven milestones.
Kept: Existing checkout controller, gallery operations, shared auth and all contract prerequisites.
Changed: Added actionable next-step banner and reusable progress component; handles held deposits, previews pending, saved selections, final-payment locks, editing, delivery and cancellation.
Rejected: New status/schema and date-based guesses; gallery CTA routes to existing protected controls.
Checks: New journey regression plus ui-review tests 7/7 passed after implementation; ESLint and diff check passed. Red test is a30ba30. Browser acceptance remains pending.

## 2027-01-02 — Admin detail completion

Tool: Codex
Asked for: Complete existing two-column detail draft, main content and contextual actions.
Kept: Initial in-scope uncommitted layout draft, reschedule/cancel guards, payment reconciliation readout and delivery form.
Changed: Main column now shows assigned retoucher, server-driven progress, protected lazy preview gallery/selection markers and delivery. Sidebar shows current booking/payment status, one contextual primary action and separate management controls. Mobile stacks columns.
Rejected: Making payment or task changes from UI guesses; initial checks/gates-final.txt remains untouched.
Checks: Journey and private-preview tests 7/7 passed; ESLint and diff check passed; test diffs reviewed unchanged. Browser verification pending.

## 2027-01-02 — Red chat layout regression

Tool: Codex / Playwright
Asked for: Three simultaneous Admin chat regions on wide screens and three mobile tabs.
Kept: Controlled GET-only API fixtures; no database or conversation mutations.
Changed: Added checks/ui-chat.js, executable by the browser tool with an existing Playwright page; tests side-by-side geometry, related package/proposal/booking, mobile tabs, retained composer input, keyboard and overflow.
Rejected: Treating fixture UI checks as real backend evidence.
Checks: After correcting test harness route matching, check fails at the intended assertion: Desktop must show schedule beside chat. Current implementation hides it. No chat implementation changes yet.

## 2027-01-02 — Admin chat regions

Tool: Codex / Playwright
Asked for: Simultaneous conversation list, messages/composer and context on wide screens; tabs on mobile.
Kept: Existing send/propose/create controllers, duplicate-submit locks and mounted forms to preserve drafts.
Changed: At 1280px+ all three regions appear together; narrower screens use Hội thoại / Trò chuyện / Lịch & đặt chỗ with arrow/Home/End keys. Context includes package, latest proposal status and linked booking. Tools/list scroll independently on wide screens.
Rejected: New API/dependency, actual chat sends in tests.
Checks: checks/ui-chat.js now passes all six browser fixture groups after red commit c40537b; ESLint/diff check passed; no API writes. Existing tests/gates not weakened.

## 2027-01-02 — Red homepage regression

Tool: Codex / Playwright
Asked for: Comparable package metrics, hero portfolio and policy FAQ.
Kept: Current public catalog schema and approved-contract policy facts.
Changed: Added checks/ui-home.js with two distinct package fixtures, per-package inquiry destinations, supplied portfolio switching, three FAQs and mobile width.
Rejected: Fetching or inventing licensed photography; tests use local fixture SVG and make no API mutations.
Checks: Browser regression fails at intended missing server duration display. Home implementation unchanged before this check.

## 2027-01-02 — Homepage comparison and policy FAQ

Tool: Codex / Playwright
Asked for: More prominent portfolio, comparable package cards and FAQ based on settled policy.
Kept: Current local catalog images; no new photo assets, permissions claim or invented delivery/refund deadline.
Changed: Selectable three-image hero from the supplied portfolio, consistent duration/photo/deposit/makeup metrics, correct inquiry link per package and three FAQs from contract 05.
Rejected: Routing every package to the first package; adding stock images without permission evidence.
Checks: checks/ui-home.js passes five fixture groups after red 3d45108; all frontend Node tests 29/29, ESLint and diff check pass. Root formatter reports only generated .playwright-mcp YAML snapshots (including pre-existing ones); source passes targeted formatting. Will exclude generated browser output consistently with formatter rules in a separate tooling commit. Browser fixtures are not integration evidence.

## 2027-01-02 — Exclude generated browser snapshots from formatting

Tool: Codex
Asked for: Verify UI work with the root formatter gate.
Kept: Formatter version, source/test/config coverage and existing checks.
Changed: Excluded only **/.playwright-mcp/ generated browser snapshots/logs, consistent with the existing generated-output boundary.
Rejected: Formatting historical snapshots or excluding application source to pass the gate.
Checks: Root format:check now passes on Node 22.24.0; earlier failure was generated YAML only. This is a documented tooling exception, not a suppressed source failure.

## 2027-01-02 — Red linked-package context regression

Tool: Codex / Playwright
Asked for: Finish all UI work and verify with the running API.
Kept: Real API data unchanged; production preview on 4187 and existing dev/API listeners remain separate.
Changed: Extended chat regression for a text-only conversation with a linked booking; parameterized browser checks to use the currently open local origin so they can run on production preview.
Rejected: Treating current GS-1023 preview 404s as a reason to reseed preserved data.
Checks: Production fixture regression fails as intended when inquiry is null: Existing text-only consultation must use linked booking package. Real API reads confirmed four bookings and three chat regions; two GS-1023 preview routes return NOT_FOUND, an existing data/storage limitation. New fallback not implemented yet.

## 2027-01-02 — Red held-deposit progress regression

Tool: Codex
Asked for: Server-derived, understandable booking progress.
Kept: Existing held-deposit action and no-repeat-payment guard.
Changed: Added assertions that a server-recorded held deposit is shown as paid while scheduling is the current issue.
Rejected: Showing an already received deposit as the outstanding milestone.
Checks: Node 22 regression observed current !== done on deposit milestone (2/3 tests passed). Progress implementation not yet changed. Text-only chat fallback and Admin copy changes are pending separately.

## 2027-01-02 — Finish context and held-deposit copy

Tool: Codex / Playwright
Asked for: Complete findings from production review.
Kept: API contracts and payment evidence as the authority.
Changed: Text-only chat context falls back to its linked booking package/service; Admin next-step copy addresses the operator; held deposits show Cọc done and Chốt lịch current.
Rejected: Claiming a held deposit is still unpaid or asking Admin to perform the customer's selection.
Checks: Journey 3/3 and lint pass on Node 22.24.0; production build succeeds. Chat and booking browser fixture suites pass. The fallback browser check now waits for its separately loaded booking heading before asserting content; the original missing-fallback expectation is retained. Test reds are 02aa376 and f6d2a92.

## 2027-01-02 — Browser checks and red next-action navigation

Tool: Codex / Playwright
Asked for: Verify actual desktop/mobile workflows, including next-action destinations.
Kept: Existing browser assertions and application gates; moved browser scripts into client/test/browser so test source is covered by root formatting rather than the evidence-only checks exclusion.
Changed: Added booking workspace coverage and optional live-readonly smoke check; new assertions require next-action links to scroll to the relevant gallery/schedule controls.
Rejected: Passing a hash-only URL change as usable navigation.
Checks: All original fixture groups passed on production preview; optional real Express smoke saw 4 bookings and customer selection step, with 2 known GS-1023 preview 404s. New gallery scrolling assertion times out as intended before navigation implementation. Fixed the test timeout argument position and supplied the gallery pending-payment GET fixture; no payment POST.

## 2027-01-02 — Usable next-action anchors

Tool: Codex / Playwright
Asked for: Finish the customer next-action workflow.
Kept: Existing gallery selection, payment and receipt controllers and permissions.
Changed: Gallery scrolls/focuses its requested known section after booking data renders; same-page schedule action uses a native anchor.
Rejected: Changing URL fragments without bringing the relevant controls into view.
Checks: New scrolling regression in bea26a5 now passes on production preview together with all booking workspace assertions; lint/build pass on Node 22.24.0. No API mutations in fixture checks. Test expectations retained.

## 2027-01-02 — Production build and final UI gates

Tool: Codex / Node 22.24.0 / Playwright
Asked for: Complete all five improvements in reviewable commits.
Kept: Backend/schema/seed/locks and all existing tests/gates; preserved initial checks/gates-final.txt outside these commits.
Changed: Refreshed tracked production JS/CSS/index to match source; frontend setup and evidence documentation updated separately.
Rejected: Claiming backend/provider/ZIP acceptance or replacing the existing missing preview files with test fixtures.
Checks: Root formatter, frontend lint, 29/29 Node tests, production build and diff check all exit 0. Final production browser fixture checks for home/chat/bookings and optional real Express read smoke pass for their stated assertions; GS-1023 two preview files still return 404. Actual output is checks/ui-gates-2027-01-02.txt. No database reset, external notifications or financial actions.

## 2027-01-02 — Final UI documentation and evidence

Tool: Codex
Asked for: Report what existed, complete the remaining five UI areas and commit in small parts.
Kept: Original logs/prompts, user data, initial historical gates-final.txt and API contracts.
Changed: FRONTEND/HARNESS now describe final responsive behavior, browser-check invocation, actual verification and limits; current gate output retained separately. Source is through f3529a6; production build is f703958.
Rejected: Claiming actual photo permission, successful missing-file reads, rerun backend/provider tests or whole-submission ZIP acceptance.
Checks: 29/29 frontend tests; format/lint/build/diff passed on Node 22.24.0; production home/chat/booking fixtures and optional real Express read smoke completed. Test/gate diffs reviewed with no skips, weakened expectations or CI disables. Only the pre-existing untracked checks/gates-final.txt is intended to remain outside task commits.

## 2027-01-02 — Red package consultation alignment regression

Tool: Codex / Playwright
Asked for: Fix misaligned Tư vấn gói này links shown in the user's screenshot and make package comparison more visual.
Kept: Existing package data, prices, per-package inquiry links and unrelated historical gates-final.txt.
Changed: Added browser layout regression with three cards and unequal feature counts, desktop/tablet/mobile geometry, hover stability and package destinations.
Rejected: Equalizing feature content or hard-coding card heights to hide the layout defect.
Checks: The new regression fails as intended at 1920px: Consultation buttons must align despite different feature counts. No implementation changes before this run.

## 2027-01-02 — Align and clarify package cards

Tool: Codex / Node 22.24.0 / Playwright
Asked for: Fix the uneven consultation row in the supplied screenshot and make package cards more visual.
Kept: Catalog prices, limits, descriptions, features and package-specific inquiry URLs; no backend/data/API changes.
Changed: Flexible package body pins full-width consultation buttons to the card bottom; time/photo metrics have clear visual tiles and icons, included features use checkmarks, and card hover keeps its position. Refreshed production assets.
Rejected: Fixed card heights, filler features, invented recommended-package labels and adding dependencies.
Checks: Red regression 59c7d71 now passes at 1920/1440/1024/768/390/320px and on hover, on dev and production. Existing home browser suite passes; real catalog screenshot confirms three identical button top coordinates/heights. Formatter, lint, 29/29 frontend tests, build and diff check pass on Node 22.24.0. Existing tests/CI gates unchanged.

## 2027-01-02 — Package layout evidence

Tool: Codex
Asked for: Complete screenshot feedback with a reviewable fix.
Kept: Previous logs and historical checks unchanged.
Changed: Documented red regression 59c7d71, source/build 2b35d82, six-width browser verification and actual catalog measurements in HARNESS/FRONTEND.
Rejected: Claiming a new backend/provider acceptance from visual checks.
Checks: All current formatter/lint/29 frontend tests/build and both relevant browser checks passed; no existing tests/CI were weakened. Final worktree should retain only the initial untracked gates-final.txt.

## 2027-01-02 — GradStudio camera favicon

Tool: Codex
Asked for: Changed GradStudio web icon.
Kept: The template favicon with a small two-color camera SVG; added a descriptive favicon URL version to refresh cached icons; rebuilt tracked client/dist assets.
Changed: N/A
Rejected: N/A

## 2027-01-02 — Private ZIP delivery

Tool: Codex
Asked for: Downloading final photos as ZIP, agreed old links should keep working and old bookings could receive ZIPs.
Kept: Private ZIP upload/download endpoints, nullable migration 003 and explicit migration CLI, Admin ZIP/link controls, Customer authenticated download with retry, regression tests and production assets. The accepted implementation uses private generated storage paths, a 100 MiB limit, structural ZIP validation and stored SHA-256 checks while supporting legacy delivery URLs.
Changed: Expanded the contract, which initially listed the ZIP routes without their detailed specifications, to document requests/responses, validation, permissions, migration/storage behavior, errors and binary examples.
Rejected: N/A 

## 2027-01-02 — Remove delivery links from the UI
Tool: Codex 
Asked for: Remove link delivery controls after uploading ZIPs for old bookings.
Kept: ZIP upload/download, authentication, payment/editing/receipt prerequisites, retained inputs, duplicate-submit protection and retry. Existing backend URL API/fields, seed and stored bookings remain compatible. Removed Admin URL form/PATCH callback and Customer URL fallback, updated current setup documentation and rebuilt production assets. Browser regression now checks absence of URL mode/input and URL fallback, plus minimal receipt response matching the server.
Changed: N/A
Rejected: N/A
