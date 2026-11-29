Build the three static HTML pages for my team's PA#2 project (GradStudio).
Read CLAUDE.md first for the full rules — follow it exactly. Summary below.

## Context
GradStudio is a photo studio booking website. Three pages, three different users:

1. index.html — Customer browses services and chats with the studio.
   Customer "Linh" asks in chat: "Gói tốt nghiệp có makeup còn lịch 24/10 lúc 09:00 không?"
   and gets the reply "Để mình kiểm tra lịch cho bạn nhé". Show 3 service cards:
   Kỷ yếu lớp (từ 350.000đ/người), Tốt nghiệp (từ 1.800.000đ), Chân dung/CV (từ 690.000đ).

2. studio.html — Admin "Thảo" handles the booking. Show the state AFTER Linh has
   agreed to a new time: conversation list, chat thread with Linh (status "Đã chốt lịch"),
   a "Booking mới" form below the chat (already filled: khách hàng Nguyễn Thuý Linh,
   loại buổi chụp Tốt nghiệp cá nhân, gói Gói Tốt nghiệp Premium · 2 giờ · 30 ảnh chính,
   ngày 24/10/2026, giờ bắt đầu 14:00, dịch vụ thêm Makeup, nhân sự Mai (makeup) +
   Tuấn (chụp), phòng Phòng B, giá 1.800.000đ), and a "Tạo booking" button that is
   enabled (not disabled) since Linh already agreed. A resource calendar on the side
   shows Thứ Bảy 24/10 with Mai busy 08:00–12:00 (so 09:00 is noted as clashed) and
   the agreed slot: Makeup 13:00–14:00 (Mai), Chụp 14:00–16:00 (Tuấn, Phòng B).

3. booking.html — Customer Linh reviews her booking and pays the deposit.
   Booking GS-1024, status "Đã thống nhất lịch · Chờ cọc 30%", package Gói Tốt
   nghiệp Premium, ngày Thứ Bảy 24/10/2026, bắt đầu 13:00 (makeup), giá 1.800.000đ,
   cọc 30% 540.000đ, còn lại 70% 1.260.000đ. A "Thanh toán cọc 30%" button — DISABLED
   with a short note like "Thanh toán sẽ hoạt động ở milestone sau", since there's no
   payment page yet in PA#2.

The same story (Linh, GS-1024, 24/10/2026, Gói Tốt nghiệp Premium, 1.800.000đ /
540.000đ / 1.260.000đ) must stay consistent across all three pages.

## Hard constraints (do not break these)
- Tailwind CSS only, built via CLI into a committed tailwind.css file — NEVER the
  Tailwind CDN <script> tag (it needs JavaScript to generate styles, and pages must
  work with JavaScript off).
- No React, Vue, or any JS framework. No build step required to just open the pages.
- Every navigation action is a real <a href="relative-file.html">. Never onclick for
  navigation. A form that submits to another page uses action="next.html" on its
  submit button.
- Mobile-first, no horizontal scroll at 360px, 768px, or 1280px. No fixed pixel
  widths. Tap targets (buttons/standalone links) at least 44px tall at 360px.
  Wide content (tables, calendars) gets its own overflow-x: auto wrapper.
- Semantic HTML: <header>/<nav>/<main>/<footer> landmarks, exactly one <h1> per
  page, no skipped heading levels, every <input> has a real associated <label>
  (not just a placeholder), every <img> has meaningful alt text.
- Zero W3C validator errors (warnings OK) — validator.w3.org/nu.
- No photos of real identifiable people — use simple illustrations, icons, or
  initials-based avatars instead.
- No demo controls of any kind (no "Màn 1/2/3" tabs, no "Đặt lại demo" button, no
  simulate-response buttons). Each page shows exactly one fixed state.
- Any action with no page to go to yet (sending a chat message, "Thanh toán cọc
  30%") must be a visibly DISABLED <button> with a short note — never a link to "#".
- Status labels must be exactly:
  - Conversations: Chưa trả lời, Đang tư vấn, Đã chốt lịch, Hoàn thành
  - Bookings: Chờ cọc 30%, Đã đặt lịch, Hoàn thành
- Links/buttons to features outside PA#2 scope (Lịch studio, Tài nguyên, Nhân sự,
  Xem đường đi, Ảnh đã chọn, footer links) must be removed, or clearly marked
  "chưa khả dụng" — never a dead "#" link.
- One consistent spacing scale (Tailwind defaults), body text >= 16px, body text
  and buttons must pass 4.5:1 contrast, no !important in any custom CSS.
- Include at least one deliberately long piece of text (a long Vietnamese name or
  long package title) somewhere, to prove the layout doesn't break with it.

## What to deliver
- index.html, studio.html, booking.html at the repo root.
- Link each page to the shared tailwind.css (relative path).
- After building, tell me the exact Tailwind CLI build command to run so I can
  regenerate tailwind.css myself whenever I change classes.

Ask me if anything above is ambiguous before you start — don't guess silently on
layout, colour palette, or content details not specified here.
