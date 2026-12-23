# GradStudio — PA#4 project rules

## Scope and sources
- PA#4 builds the real Express back end for the existing PA#3 React client. Main-flow actions must work through the real API and persist across restarts.
- Read the GradStudio final project brief, the PA#4 rubric, `docs/api/README.md`, the relevant endpoint specs, and this file before implementing a feature. The assignment documents define requirements; this file defines our workflow.
- The supplied assignment sources are currently `GradStudio-final-project-brief.md` and `PA4-rubric-express-back-end.md`. These are local reference locations, not runtime dependencies. If unavailable, report that rather than invent rules.
- PA#4's explicit rules take precedence over PA#3 mock-only behavior. Preserve existing compatible UI and contract behavior; document necessary API changes before implementing them. Do not silently resolve a genuine product ambiguity.
- Product Owner decisions clarify behavior, not marks, deadlines or removal of required flow steps. Cite any relied-on public decision in `BACKEND.md`.
- Work only within the user's requested scope. Updating this rules file alone does not authorize starting the entire back end or changing other documents.

## Stack and layout
- Keep React + Vite, React Router with BrowserRouter, and bundled Tailwind CSS in `client/`. No Next.js, Remix framework mode or Tailwind CDN script.
- Back end target: Node.js 22, Express, JavaScript ES modules in `server/`. Use PostgreSQL 17 with parameterized queries through `pg` as the default. MongoDB 8 is allowed by the rubric, but do not switch databases silently.
- Planned server libraries: `express`, `pg`, `bcryptjs`, `jsonwebtoken`, `zod`, `multer`, `nodemailer`, and `dotenv`; use Node's test runner and `supertest` for HTTP tests. These are project defaults, not claims of installed packages.
- A PA#4 implementation request authorizes the listed baseline libraries. Explain and obtain team agreement before introducing alternatives or extra packages, fonts, icon sets or remote assets. The selected payment provider is VNPay sandbox PAY 2.1.0, using server-verified HMAC-SHA512 browser returns as specified in `docs/api/06-payments.md`. The implementer confirmed the deposit and final-payment sandbox flow complete on 2026-12-23; see BACKEND.md section 8 for the source and scope of acceptance. Provider selection or local test signatures alone are not integration-success evidence.
- Never add a package that requires an install script to function. The server must install with `npm ci --ignore-scripts`; avoid native bcrypt, sharp, better-sqlite3 and tooling that downloads an engine during installation.
- Commit `server/package.json` and `server/package-lock.json`. Split `server/src/` into configuration, routes, middleware, services and data access. Keep schema/migrations in the repository and tests in `server/test/`.
- Keep app creation separate from listening so HTTP tests can start and stop the app cleanly. Read environment variables in one configuration module.
- Listen on `PORT` on all interfaces, not only localhost; serve API under `/api`.
- `mock/` may remain for front-end development. Keep its built-in-Node-only design and do not modify it merely to satisfy the real server's tests. Mock results are not PA#4 completion evidence.

## Contract first
- `docs/api/` defines endpoints, field names, validation, statuses and examples. Implement every endpoint listed in `docs/api/README.md`.
- Before implementing a necessary API change, update the relevant spec and examples, add date/what/why to its `## Changes`, and commit that change before the implementation. Do not invent undocumented endpoints or response shapes.
- Never change a test, contract or seed merely to make a failure pass. Report the mismatch. A legitimate requirement change must be explained and recorded in the contract and `AI-LOG.md` before changing affected expectations.
- A step requiring a provider-signed payment result may demonstrate refusals in a contract file; explicitly state that limitation. Verify actual payment success separately through the sandbox.
- Validate body, path and query values before use. Missing required fields, wrong types/limits and malformed JSON return 400, not 500. Unknown fields must be rejected or ignored, never mass-assigned into persistent data. A nonexistent resource ID returns 404; optional fields remain optional.
- Use one application error handler and the existing contract envelope: `{ "error": { "code": "...", "message": "...", "details": [] } }`. Field errors are `{ "field": "...", "message": "..." }`, one per invalid field on 400. Never return stack traces or secrets.
- Each contract file and BACKEND.md check must run independently from a fresh seed. Include prerequisite API requests in that file/check; document the setup under ## Changes.

## Database, configuration and seed
- Connect to the database only through `DATABASE_URL`. No cloud database, repository database file or in-memory substitute for persistent records.
- `npm run seed` creates the schema and restores the same starting state both on an empty database and when repeated. Do not run seed automatically at startup or erase user-created records on restart. Tests use a dedicated DB.
- Seed at least `linh`, `customer2`, `thao`, `mai`, `tuan`, `staff3`, `superadmin`, with the specified roles. customer2 has their own conversation or booking; staff3 is not assigned to GS-1024. Preserve useful PA#3 fixtures without introducing conflicts with the accepted afternoon example.
- Keep Linh, GS-1024, 24/10/2026, Gói Tốt nghiệp Premium, 2-hour shoot, 30 edited photos, 1,800,000 VND total, 540,000 deposit and 1,260,000 balance; Thảo, Mai, Tuấn and Phòng B consistent in seed, API, tests and UI.
- Follow README's independent fresh-seed fixtures. GS-1024 is created through the documented requests, not seeded as confirmed. GS-1027's editing task is dated 25/10/2026, the same day as its shoot; Tuấn's date-filtered list includes both photography and locked editing, with null editing start/end/location as specified in 08.
- Every environment variable read by the server must appear in `server/.env.example` and be explained in `BACKEND.md`. Include `PORT`, `DATABASE_URL`, `JWT_SECRET`, `UPLOAD_DIR`, `APP_NOW`, `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM`, `VNP_TMN_CODE`, `VNP_HASH_SECRET`, `VNP_URL` and `VNP_RETURN_URL`; include `CORS_ORIGIN` only if used. Use the sandbox payment URL and exact localhost return URL from 06. Secrets are server-only and must not appear in client code, API responses, checkout URLs or logs.
- Secrets in examples are placeholders. Non-secret example values must work in grading. Never default JWT_SECRET to a hard-coded value: missing or empty JWT_SECRET stops startup with a clear message.
- Keep business time separate from real time. Only booking/schedule/reminder business rules and timestamps use APP_NOW when configured, with a story-compatible explicit-offset example such as `2026-10-23T14:00:00+07:00`. JWT issuance/expiry and payment creation/processing/expiry use real time. Format VNPay CreateDate/ExpireDate in GMT+7 using those real instants and the contract's 15-minute window; changing APP_NOW or restarting never extends a JWT or checkout. API payment timestamps serialize in UTC; provider PayDate does not override expiry.
- Interpret studio schedules in `Asia/Ho_Chi_Minh`; serialize UTC timestamps as specified by the contract. Store money as integer VND.

## Authentication and security — S1 to S5
- Passwords are stored hashed with bcryptjs (or a documented approved option), never plaintext. Wrong password and unknown email get the same login answer.
- Issue JWT signed with JWT_SECRET and exp no more than 24 hours ahead. Verify signatures, expiry and an explicit allowed algorithm; reject missing, expired, edited, wrong-secret and alg:none tokens with 401. jwt.decode alone is not authentication. Roles come from verified tokens, never request bodies.
- Every protected request also loads the token's account and requires it to exist and be active; otherwise return 401 UNAUTHORIZED, even with a valid unexpired JWT. Locking an Admin takes effect immediately; unlocking permits an otherwise valid unexpired JWT again. Logout clears client token/profile, including when the API is unavailable. Do not introduce a JWT denylist or refresh-token endpoint; a copied JWT for an active account remains valid until expiry or secret change, as documented in 01/09.
- S1: Parameterize every request-derived query value. Never interpolate or concatenate request data into SQL. Allowlist dynamic sort/filter identifiers. Injection-like values must not bypass auth, widen results or cause 500.
- S2: Never commit .env, marking.env, actual gateway credentials, JWT keys or credential-bearing connection strings. Check all branches/history as well as the working tree. Do not rewrite history without explicit authorization.
- S3: Prefer same-origin proxying with no CORS middleware. Never use bare cors(), wildcard origins or reflection of arbitrary origins. If needed, allow only the configured CORS_ORIGIN; attacker.example must not be allowed.
- S4: Enforce role AND ownership/assignment in the server for every read, mutation, list and private image request. customer2 cannot access Linh's booking/chat/payment/photos; staff3 cannot modify GS-1024 jobs or uploads. Customers cannot perform Admin operations; only Superadmin creates Admins or changes system settings. Unauthorized access returns contract 403/404, or 401 without valid authentication, and changes nothing.
- S5: Use Multer with the contract's current limits: `photos`, 1–10 files, JPEG/PNG/WebP, each 1 byte through 5 MiB (5,242,880 bytes), filename length 1–120. Check file signatures, not just extension or client MIME type. Reject oversized files and disguised HTML with 400/413 in the error envelope, storing no rejected upload. Generate safe filenames within UPLOAD_DIR, outside server/src; never use client filenames as paths. A genuine image named ../../index.js must remain safely inside UPLOAD_DIR under a new name.
- Private previews require authorization when opened. Do not expose them via unprotected static middleware. Serve accepted images with an image content type, never HTML; clean temporary files after rejection.

## Server business rules — R1 to R9
- Enforce every rule on direct HTTP requests. Hidden buttons are not security.
- R1: Check each person's required time interval and the room, using the contract's half-open intervals. Mai on 24/10/2026 at 09:00 conflicts with 08:00–12:00; name Mai and that interval and suggest a free alternative. Mai 13:00–14:00, Tuấn/Phòng B 14:00–16:00 must be available in the example. Confirmed bookings block resources; Chờ cọc 30% bookings do not.
- R2: Refuse booking creation before the customer accepts the active proposal with 409. After agreement, create a conversation-linked Chờ cọc 30% booking.
- R3: Read package prices and compute deposit/balance on the server. Reject or ignore client-supplied monetary overrides; use server amounts at the gateway.
- R4: On verified deposit success, recheck people and room. Only if free, transition to Đã đặt lịch, assign staff and schedule the reminder. If taken, keep Chờ cọc 30% and explain why. Failed payments change no booking state. Use transactions and suitable locking/constraints to prevent simultaneous confirmations from claiming the same resource.
- R5: Only the booking's customer chooses previews from that booking, within its package limit (30 in the example); enforce contract selection constraints.
- R6: Permit the remaining 70% only after the shoot and photo choice. Nhận ảnh requires full payment and a final file link, then makes the booking Hoàn thành. Enforce the contract's task/delivery prerequisites; reject illegal booking transitions with 409 instead of accepting arbitrary status assignments.
- R7: Admin rescheduling repeats R1 checks at the new time and updates related work/reminders. Refuse clashes with reasons. Cancellation releases resources and cancels pending reminders, respecting documented state restrictions.
- Keep booking PATCH's required date/shoot-slot schema, including when updating soLuongNguoi. Do not add count-only PATCH or loosen its payment/state guards without a documented contract change.
- R8: Use VNPay sandbox for both deposit and final payment. Server verifies the browser return's HMAC-SHA512 checksum and persisted merchant/reference/amount/transaction binding; follow 06's canonicalization, validation order, application error codes and settlement/reconciliation rules. No IPN/webhook or querydr dependency is introduced. Never trust unsigned status=success or a customer-submitted outcome. Both verified ResponseCode and TransactionStatus must be 00 with a nonzero transaction ID before success is eligible; provider review/reversal states follow 06, not ordinary success/failure assumptions. Apply results once, including across restart; check processed results before current expiry so a valid identical replay returns the stored 200 without duplicate payments/state/jobs/reminders. Conflicting verified results return the contract's 409, never 500. Failed/cancelled attempts change no booking state. Preserve genuine capture/reconciliation evidence without incorrectly holding a slot or charging the same phase again.
- R9: Deliver due reminders through configurable SMTP and list the same reminder in the customer's account. Email names booking, time and place. Anchor on the earliest milestone, using Superadmin's advance setting (24 hours by default). Implement `npm run reminders`, not a scheduler: each invocation attempts each due current Chưa gửi/Gửi lỗi occurrence at most once, using locking/atomic claiming against concurrent runs. Retry failures on a later invocation; never resend successes. Check booking cancellation and isCurrent immediately before sending. Preserve all prior occurrences/send-attempt history on reschedule, mark them isCurrent false, retain sent status/sentAt, cancel unsent/failed ones and create exactly one new current occurrence. Cancellation creates no replacement; unpaid bookings get their first reminder only on confirmation. Follow 07 for response fields and business-clock delivery checks.

## VNPay browser integration
- Configure `VNP_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html` and `VNP_RETURN_URL=http://localhost:4173/payment/vnpay-return`. The fixed provider return route is distinct from the local `/booking/{bookingId}/payment-result` destination. Do not allow arbitrary client return origins.
- The client forwards the original query without its leading `?` as `vnpayReturnQuery` to relative `POST /api/payments/callback`, with Bearer JWT. Do not reconstruct/normalize signed values, drop duplicate keys or append booking/session fields to the signed query. The server resolves the session from verified vnp_TxnRef and checks the authenticated owner.
- Follow 06's exact decoding/sorting/encoding and HMAC rules; reject malformed/duplicate query keys, missing/incorrect signatures and mismatched bindings. Create a unique persisted provider reference per attempt. Database amounts remain integer VND; VNPay wire amounts are the server's immutable session amount multiplied by 100.
- Direct return/reload and login recovery must preserve the original query. Display payment status from the API only. Browser close/no return is not verified cancellation; this browser-only design cannot discover unreturned captures in the background. Preserve that limitation and document actual sandbox evidence rather than claim webhook or polling recovery.
- Never use public demo merchant credentials or locally generated test-key signatures as proof of real VNPay payment success. Verify actual sandbox checkout, return field variations, both payment phases, tampering and replay separately. Actual credentials belong only in local .env and separately submitted marking.env, not Git or the ZIP.

## Test-first workflow and Git evidence
- Before each assistant implementation task, inspect git status and preserve the preceding work in an honest checkpoint commit with the actual author's configured identity. Never include unrelated user changes or secrets.
- For each R1–R9 and S1–S5: write an HTTP test, run it and observe failure for the intended reason, commit the failing test, then implement and commit the passing code separately. Contract changes are committed before implementation.
- Prefix test names with the rule ID, e.g. `R3 deposit comes from package`. Include allowed-success requests alongside denial checks so a nonexistent endpoint or default-missing CORS header cannot make a security test pass.
- After every assistant implementation task, inspect `git diff -- server/test` and untracked test files. Reject unauthorized assertion changes. Never weaken, delete, skip or mark todo a test to make implementation pass; no .only left.
- At least one real HTTP test per rule/flaw. npm test creates its own schema and fixtures on an empty database from DATABASE_URL, without a prior seed or outside network; close database pools, servers and timers on completion. Payment and SMTP tests may use controlled local doubles, but do not claim those prove a successful real sandbox payment or Mailpit delivery.
- Keep one meaningful commit per resource/rule; never fabricate test-first history by splitting or rebuilding commits after implementation is finished.
- Keep brief.md as actual PA#4 prompts in order, not a retrospective summary. PA#3's version remains in Git history. Under AI-LOG.md's `## PA#4`, preserve earlier entries and record each task's tool, request, kept/changed/rejected output, checks and relevant commits. Record real mistakes and corrections; never invent mistakes or claim checks that were not run.

## Existing client rules retained
- Client requests use relative `/api` paths, never a hard-coded backend origin. Vite dev/preview proxy targets are infrastructure configuration, not fetch URLs. Keep private preview routing compatible with the grading proxy, documenting necessary changes first. Remove PA#3 simulated payment controls from real flow; navigate to the verified checkout URL returned by the server.
- Main-flow business data comes from the API, not hard-coded React components. Preserve separate loading, error+retry and empty states, field error mapping, retained form input after errors and disabled duplicate submissions.
- Keep one shared AuthContext and Bearer-token request handling. The current client persists auth in localStorage; document its XSS trade-off and rationale in BACKEND.md rather than silently changing storage. Logout clears auth. A 401 from an expired/refused session clears stale auth and redirects to login with a visible message. Return to the intended route only if the role allows it.
- Direct URLs/reloads work. Keep FRONTEND.md's route/role/G1–G11/API table current. Refresh affected data from API responses after mutations, without reloading the whole app (gateway navigation/return is a separate flow).

## Verification and delivery
- Run from a clean copy: `npm ci --ignore-scripts`, `.env.example → .env`, `npm test`, `npm run seed && npm start`.
- Verify offline operation, startup within 30 seconds and tests within 5 minutes.
- Rebuild client/dist/, verify G1–G11 against the real server, restart without seed to confirm data persists.
- Set the VNPay return URL to `http://localhost:4173/payment/vnpay-return`; document observed sandbox/bank hosts, actual test card/account instructions and credential variable names in BACKEND.md. Verify real-time payment deadlines while APP_NOW remains the story clock, repeated results after restart/expiry, owner/login recovery, and captured-funds reconciliation. Verify reminder success, repeat invocation, SMTP-failure retry and cancellation against Mailpit. Do not claim these checks passed until actually run.
- Check the rubric's required documents and ZIP contents, including .git, before zipping; attach marking.env separately (never in Git/ZIP).

## Never
- Never commit secrets or use a hard-coded secret fallback.
- Never use bare cors() or build queries from request-derived strings.
- Never trust body roles, client prices, unsigned payment results or filenames.
- Never expose another user's private records or previews.
- Never change tests, the contract or seed just to force a passing result.
- Never replace persistent storage with arrays or reset data at server startup.
- Never call undocumented endpoints or silently change the agreed API.
- Never substitute a mock payment or mock check for real PA#4 verification.
- Never invent Product Owner decisions, AI-log events, test runs or Git history.
