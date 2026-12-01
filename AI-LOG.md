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
