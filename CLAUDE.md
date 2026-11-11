# GradStudio — PA#2 project rules

## Team
- GradStudio PA#2 — CSC13008

## Stack
- Tailwind CSS, built once with the Tailwind CLI and committed as a static file.
  Command: `npx @tailwindcss/cli -i input.css -o tailwind.css`
- NEVER use the Tailwind CDN `<script>` tag (`cdn.tailwindcss.com`). It builds CSS
  in the browser via JavaScript, so with JS off the page has no styles at all.
  Every page must link the built `tailwind.css` with `<link rel="stylesheet">`.
- No other CSS framework. No JavaScript framework (React/Vue/etc.) — this is PA#2,
  static HTML only.
- No build step required to open the pages: `tailwind.css` must already be committed
  to the repo, not generated at request time.
- Do not add any new npm package, library, font, icon set, or CDN resource beyond
  Tailwind without discussing with the team first.

## Pages
- Three pages only: `index.html`, `studio.html`, `booking.html`.
- `index.html` is the entry point / first screen.
- Every link or button that moves along the main flow is a real `<a href="...">`
  pointing to a relative file name (`studio.html`, not `/studio.html`, not a folder).
  A form that moves to another page uses `action="next.html"` on its submit button.
  NEVER use `onclick` for navigation — it does nothing with JavaScript off.
- Content is static and hard-coded into the HTML. No lorem ipsum — use realistic
  Vietnamese placeholder data matching the GradStudio brief's example (Linh, GS-1024,
  24/10/2026, Gói Tốt nghiệp Premium, 1.800.000đ / cọc 540.000đ / còn lại 1.260.000đ).
  Keep this example consistent across all three pages.
- Include at least one long item (long Vietnamese name or long package title) on
  some page, to prove the layout survives it without breaking.

## Responsive — mobile first
- Must work with no horizontal scroll at 360px, 768px and 1280px wide.
- Breakpoints: Tailwind's default scale only — `sm` (640px), `md` (768px),
  `lg` (1024px). No custom breakpoints.
- No fixed pixel widths on containers. No images without `max-width: 100%`.
- Tap targets (buttons, standalone links) must be at least 44px tall at 360px.
  Do not trust Tailwind's default `py-2` sizing — check actual rendered height.
- Tables or wide content get their own `overflow-x: auto` wrapper; the page body
  itself must never scroll sideways.
- Layout should reflow at each breakpoint (e.g. one column at 360px, more columns
  at 1280px) — not a phone-width column stretched across a laptop screen.

## Semantic & accessible HTML
- Use `<header>`, `<nav>`, `<main>`, `<footer>` landmarks appropriately.
- Exactly one `<h1>` per page. No skipped heading levels.
- Every `<input>` has a real, associated `<label>` (clicking the label text must
  focus the input) — not just a `placeholder`.
- Every `<img>` has meaningful `alt` text (or `alt=""` if purely decorative).
- Every action that navigates is an `<a href>`; every action that does something
  on the page (that isn't wired up yet) is a disabled `<button>` with a short
  visible note explaining it's not available yet — never a link to `#`.
- Must pass the W3C validator (validator.w3.org/nu) with 0 errors (warnings OK).

## Design system
- One consistent spacing scale (Tailwind's default spacing scale) — avoid arbitrary
  values like `p-[13px]` except in rare, justified cases.
- Body text 16px or larger.
- Body text and buttons must pass 4.5:1 contrast ratio.
- No `!important` in any custom CSS we write (Tailwind's own output doesn't count).
- Each page should have one clear visual focal point / primary action.

## Fix these (from the GradStudio brief — must NOT appear in our pages)
- No real identifiable people in photos — use illustrations or initials.
- No demo controls (no "Màn 1/2/3", no "Đặt lại demo", no simulate buttons).
- Actions with no next page (e.g. "Thanh toán cọc 30%", sending a chat message)
  must be disabled buttons with a visible note — not links to `#` or dead ends.
- Each page shows exactly ONE state (since pages are static) — follow the brief's
  "fix these" section for which state each screen should show.
- Status label names must match the brief exactly:
  - Conversations: Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành
  - Bookings: Chờ cọc 30%, Đã đặt lịch, Hoàn thành
- Chat box and any floating form must not cover content at 360px.
- Any calendar / schedule labels must be fully readable at every width — no
  truncated text like "Linh · yê…".
- Links/buttons that lead nowhere in PA#2 scope (Lịch studio, Tài nguyên, Nhân sự,
  etc.) must be removed or clearly marked as "not available yet" — never a dead `#`.
- Role transitions (customer → staff/admin, admin → customer) must say explicitly
  who continues, e.g. "Studio staff: mở hội thoại này" — not a generic nav item.
- Keep the same story (names, times, package, prices, booking code) consistent
  across all three pages — no alternate paths that contradict the example.

## Never
- Never use the Tailwind CDN `<script>` tag.
- Never use `onclick` for page navigation.
- Never link to `#` for an unfinished action — disable the control with a note instead.
- Never use lorem ipsum.
- Never use fixed pixel widths on containers.
- Never skip a heading level or use more than one `<h1>`.
- Never add a new dependency without team agreement.
- Never leave a real, identifiable person's photo in any page.
- Never let a link/button on the main flow lead somewhere inconsistent with the
  example story (Linh / GS-1024).

## Checking before marking yourself done
Before claiming a criterion is done, actually check it:
1. DevTools → Ctrl+Shift+P → Disable JavaScript → reload → confirm all content
   is still visible.
2. DevTools device toolbar at 360 / 768 / 1280px → run in Console:
   `document.documentElement.scrollWidth > document.documentElement.clientWidth`
   → must print `false` at every width.
3. Run the overflow check in Console:
   `[...document.querySelectorAll('body *')].filter(e => e.getBoundingClientRect().right > document.documentElement.clientWidth)`
   → must print `[]`.
4. Run every page through validator.w3.org/nu (File upload) → save result in `checks/`.
5. DevTools → Elements → Accessibility pane → check landmarks, heading outline,
   labels, alt text.