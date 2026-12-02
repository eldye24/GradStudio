# GradStudio — PA#3 project rules

## Stack
- React app built with Vite, in `client/`.
- React Router (`react-router-dom`), with BrowserRouter. No other JS framework
  (no Next.js, no Remix framework mode).
- Tailwind CSS (carried over from PA#2), bundled into the build via Vite's normal
  pipeline — NOT the CDN script tag.
- Mock API server: `mock/server.mjs`, Node built-in modules ONLY — no npm
  dependency may be added to it. It must run with `node mock/server.mjs`, no
  `npm install` required.
- Do not add any new npm package, library, font, icon set, or CDN resource
  without discussing with the team first.

## The contract comes first — ALWAYS
- `docs/api/` is the single source of truth for what the API does. Before
  writing or changing ANY code that calls an endpoint, the endpoint and its
  example(s) must already exist in `docs/api/`.
- NEVER call an endpoint that is not documented in `docs/api/`. If a screen
  needs data or an action that has no matching endpoint yet, STOP and say so —
  do not invent one in the mock and do not guess at a shape. Ask first.
- NEVER edit `docs/api/` or `mock/server.mjs` / `mock/data/` to make a failing
  screen "work" unless explicitly asked to. If the front end and the mock
  disagree, report the mismatch instead of silently changing either side.
- Any time `docs/api/*.md` is genuinely changed (field added/removed, status
  changed, etc.), add a line to that file's `## Changes` section: date, what
  changed, why.
- The front end calls ONLY relative paths (`/api/bookings`), never
  `http://localhost:3001/...` directly.

## React app rules
- Nothing on a main-flow screen is hard-coded into a component. All data
  (packages, conversations, bookings, staff, photos...) comes from the API.
- Every screen that loads data must render three states: loading, error (with
  a retry action), and empty (no items) — distinct from each other.
- Auth state (current user + token) lives in ONE shared context, read through
  a hook (e.g. `useAuth()`). Every authenticated request carries
  `Authorization: Bearer <token>`.
- A protected route, when visited while signed out, redirects to sign-in and
  returns to the original path after sign-in succeeds.
- A route opened directly (typed URL, or page reload) must work exactly like
  navigating to it by click — including showing the correct state from the API.
- Moving between screens uses router links (`<a href>` via `<Link>`) or a
  form's submit handler — never `onClick` doing a manual URL change with no
  real link underneath, and never a plain `<div onClick>` standing in for a
  button or link.
- After an action (sending a message, creating a booking, paying...), update
  the screen from the API's response — no full page reload.
- Forms: validate against the contract's required fields/limits before
  sending; show one error message per field, tied to that field, after the
  first failed attempt; a 400 from the API maps its field errors onto the
  matching fields; what the user typed must survive an error; submit buttons
  must not be double-clickable while a request is in flight.

## Pages / Routes
- Keep a Routes table up to date in `FRONTEND.md`: path, role, which step(s)
  G1–G11 it serves, which endpoints it calls.
- Content follows the GradStudio brief's example consistently across the whole
  app: Linh, GS-1024, 24/10/2026, Gói Tốt nghiệp Premium, 1.800.000đ / cọc
  540.000đ / còn lại 1.260.000đ, Admin Thảo, make-up Mai, photographer Tuấn,
  Phòng B.
- Each role sees only its own screens; a role trying another role's route is
  turned away.

## Responsive — mobile first (carried over from PA#2, still applies)
- Must work with no horizontal scroll at 360px, 768px and 1280px wide.
- Breakpoints: Tailwind's default scale only — `sm` (640px), `md` (768px),
  `lg` (1024px). No custom breakpoints.
- No fixed pixel widths on containers. No images without `max-width: 100%`.
- Tap targets (buttons, standalone links) must be at least 44px tall at 360px.
- Tables or wide content (schedule/calendar grids especially) get their own
  `overflow-x: auto` wrapper; the page body itself must never scroll sideways.
- Layout should reflow at each breakpoint, not a phone-width column stretched
  across a laptop screen.

## Semantic & accessible HTML (carried over from PA#2, still applies)
- Use `<header>`, `<nav>`, `<main>`, `<footer>` landmarks appropriately.
- Exactly one `<h1>` per page. No skipped heading levels.
- Every `<input>` has a real, associated `<label>`.
- Every `<img>` has meaningful `alt` text (or `alt=""` if purely decorative).
- Every action that navigates is a real link (`<Link>`/`<a href>`); every other
  action is a `<button>`.
- Must pass the W3C validator (validator.w3.org/nu) with 0 errors on the
  rendered HTML (copy from DevTools, since React renders client-side).

## Fix these (from the GradStudio brief — must NOT appear anywhere in the app)
- No real identifiable people in photos — use illustrations or initials.
- No demo controls of any kind. Switching role = signing out and signing in as
  someone else, never a shortcut button.
- Every main-flow action must actually work end to end through the mock. A
  disabled button is only acceptable where the flow itself disables it (e.g.
  "Tạo booking" before the customer has agreed), with the reason shown on screen.
- Status label names must match the brief exactly:
  - Conversations: Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành
  - Bookings: Chờ cọc 30%, Đã đặt lịch, Hoàn thành
- Chat box and any floating form must not cover content at 360px.
- Any calendar / schedule labels must be fully readable at every width — no
  truncated text like "Linh · yê…", and a schedule clash must never be shown
  by colour alone — always say the reason in words too.
- Links/buttons with no destination (Lịch studio, Tài nguyên, Nhân sự, footer
  links, etc.) must be removed or clearly marked "not available yet" — never a
  dead `#`.
- Role transitions must say explicitly who continues next.
- Keep the same story (names, times, package, prices, booking code) consistent
  across the whole app.

## Never
- Never call an endpoint not documented in `docs/api/`.
- Never edit `docs/api/` or `mock/` to match broken front-end code without
  being told to, and never do it silently (always log it in `## Changes`).
- Never hard-code data that should come from the API into a component.
- Never fetch an absolute URL (`http://localhost:3001/...`) from the front end.
- Never use the Tailwind CDN `<script>` tag.
- Never use `onClick`/JS-only navigation in place of a real `<Link>`/`<a href>`.
- Never link to `#` for an unfinished action — disable the control with a
  visible note instead.
- Never use lorem ipsum, or a status label that doesn't match the brief.
- Never add a new npm dependency without team agreement.
- Never leave a real, identifiable person's photo in any page.
- Never let a route break on direct load or on page reload.
- Never skip a heading level or use more than one `<h1>`.

## Checking before marking yourself done
Before claiming a criterion is done, actually check it:
1. `node mock/server.mjs`, restart it, run `node tools/contract-check.mjs` → must
   show every example PASS (ignore `note` lines about timestamps/tokens).
2. Restart the mock in each `MOCK_MODE` (`slow`, `error`, `empty`) and reload
   each data screen → confirm loading / error+retry / empty states all show
   correctly, and Retry actually recovers once the mock is back to `normal`.
3. `npm run build && npx vite preview` → open every route in `FRONTEND.md`'s
   Routes table directly by URL (not by clicking from home) at 360 / 768 /
   1280px.
4. DevTools device toolbar at each width → run in Console:
   `document.documentElement.scrollWidth > document.documentElement.clientWidth`
   → must print `false` at every width.
5. Sign in as each demo account, confirm it lands on its own home and cannot
   open another role's route.
6. Run the rendered HTML of each main screen through validator.w3.org/nu → 0
   errors.
7. Check the mock's printed request log while clicking through G1–G11 — one
   request per thing loaded, no silent repeats, and nothing calling an
   undocumented endpoint.
   