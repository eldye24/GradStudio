# PA#3 brief

## Prompt 1
Write the API contract in `docs/api/` BEFORE writing any front-end code or setting up a mock server. This step must be completed and committed first; do not touch any React code or mock implementations until then.

PROJECT CONTEXT:
GradStudio is a photography booking website with four user roles: Superadmin, Customer, Admin, and Staff. Main Flow (G1–G11):
- G1: Visitors view the homepage and service catalog (packages, prices, sample photos, reviews) - no login required.
- G2: Log in/log out; each role returns to its own homepage.
- G3: Customers chat with the studio or submit booking requests (service type, desired date and time, extras such as makeup costume rental).
- G4: Admin views the list of conversations by status (Unanswered, In consultation, Schedule confirmed, Completed), opens and replies.
- G5: Check for scheduling conflicts by staff member and room for a given time slot. If a conflict occurs, the system must return the reason (e.g., "Staff member 'Mai' is busy from 08:00–12:00") and suggest alternative available slots; Admins can propose times within the chat.
- G6: Customers can accept or decline proposed times via the chat. A booking can only be created once the customer agrees; the Admin then creates a booking linked to the conversation, with an initial status of "Awaiting 30% Deposit."
- G7: Customers can view their "My Bookings" page (showing the package, confirmed time, total price, 30% deposit, and the remaining 70% balance). Customers make the deposit payment via a test payment gateway: if successful, the status updates to "Booked"; if it fails, the status remains "Awaiting 30% Deposit" along with the reason for the failure. - Clients can view a list of scheduled reminders, including the status of email notifications.
- G8: Staff can view assigned tasks (time, location, and nature of the task), update task statuses, and add preview images to a booking.
- G9: Clients select images for editing (up to the limit allowed by their package—e.g., 30 photos), pay the remaining 70% balance, and click "Receive Photos" once the final file link is provided—updating the booking status to "Completed."
- G10: Admins can monitor the payment status of bookings, modify or cancel bookings (requiring a schedule conflict check for any new time slots), and add links to the final image files.
- G11: Superadmins manage Admin accounts (viewing the list and creating new accounts) and configure system settings (such as operating hours and the timing for sending automated reminders before a scheduled session).

The following sample data MUST be used consistently throughout all examples:
- Client: Nguyễn Thúy Linh, email: linh@gradstudio.test
- Admin: Thảo
- Make-up Artist: Mai (unavailable from 08:00–12:00 on October 24, 2026)
- Photographer: Tuấn; Studio: Room B
- Booking ID: GS-1024; Package: "Premium Graduation Package" (2 hours, 30 final photos); Type: "Individual Graduation"; Price: 1,800,000 VND; Deposit: 30% (540,000 VND); Remaining Balance: 1,260,000 VND.
- Confirmed Schedule: Saturday, October 24, 2026—Make-up with Mai from 13:00–14:00, followed by the photoshoot with Tuấn from 14:00–16:00 in Room B (the client initially requested a 09:00 slot, but this conflicted with Mai’s schedule). 


Structure for `docs/api/`:

1. Create `docs/api/README.md` containing:
- Base path: `/api`
- Authentication method: `Authorization: Bearer <token>` header
- A SINGLE, unified error format used across the entire API (with a clearly defined JSON structure)
- A list of HTTP status codes to be used (e.g., 200, 400, 401, 403, 404, 409, etc.)
- A table listing ALL endpoints, including: method, path, authorized roles, and the corresponding documentation filename

2. Create individual files for each resource, for example:
- `docs/api/auth.md` (login, retrieve current user information)
- `docs/api/catalog.md` (services, packages, sample images, reviews – for G1)
- `docs/api/chat.md` (conversations, messages, booking requests – for G3, G4)
- `docs/api/schedule.md` (checking for scheduling conflicts, suggesting available time slots – for G5)
- `docs/api/bookings.md` (creating/modifying/canceling bookings, status updates, payments – for G6, G7, G9, G10)
- `docs/api/staff.md` (assigned tasks, status updates, uploading previews – for G8)
- `docs/api/reminders.md` (list of reminders, email delivery status – for G7)
- `docs/api/admin.md` (admin account management, system settings – for G11)
- `docs/api/payments.md` (test payment gateway, including mock routes for success/failure scenarios)

Prefix each filename with a sequence number (e.g., `01-auth.md`, `02-catalog.md`, etc.) to reflect the required initialization order for a mock server. ...ensure that the examples can be executed sequentially (e.g., the authentication endpoint must come first, as all other requests require a token).

3. EACH endpoint in the resource files must include the following:
- Authorized roles (who can call it)
- Path and query parameters
- Request body: specify the data type for each field, whether it is mandatory, and any constraints (length, format, etc.)
- Successful response (status code + sample body)
- ALL potential error responses: 400 (with specific error messages for each invalid field), 401, 403, 404, and 409—include these wherever applicable.
- At least one practical example: a request block followed by a response block, both enclosed in ```http code blocks, using the sample data mentioned above (Linh, Thao, Mai, Tuan, GS-1024, etc.).
- If an endpoint requires a token, include `Authorization: Bearer {{token:linh}}` (or `{{token:thao}}`, `{{token:mai}}`, etc.). The names must match the "Demo accounts" table provided in `FRONTEND.md`: linh (customer), thao (admin), mai and tuan (staff), and superadmin.
- Use `...` to represent values ​​or elements that do not need to be fully written out.

4. The payment endpoint (`payments.md`) MUST simulate a test payment gateway by returning an INTERNAL route within the React application (rather than an actual external gateway). It should account for two scenarios—success and failure—and demonstrate the redirect/callback flow, mimicking the behavior of a real payment gateway so that only the target destination needs to be updated for PA#4.

5. At the end of EACH resource file, add a "## Changes" section (leave it empty, but include a comment explaining that this section will be updated whenever the contract is modified following a code implementation that calls the corresponding endpoint).

6. Ensure that ALL actions from G1–G11 (listed above) are covered—no endpoints required for the main workflow should be omitted.

7. Maintain internal consistency: field names and status names (e.g., "Unanswered," "Consulting," "Scheduled," "Completed" for conversations; "Awaiting 30% Deposit," "Booked," "Completed" for bookings) must be used identically across all files; do not use alternative names.

Once completed, provide the following: (a) a full list of all created endpoints and the corresponding G-steps (G1–G11) they support, and (b) an indication of whether any G-steps (G1–G11) lack a corresponding endpoint.

DO NOT write React code, DO NOT create a mock server, and DO NOT create any files outside of the `docs/api/` directory at this stage. (All content must be in English and contained within the `.md` files.) If you require additional documentation to proceed, please ask; do not make assumptions or write content without clarification.

# Prompt 2
Continuing the GradStudio API documentation update: please UPDATE `docs/api/03-chat.md` and `docs/api/04-schedule.md`—without rewriting them from scratch or altering existing structures/field names (unless there is a direct conflict)—and keep all error codes consistent with `docs/api/README.md`.

IMPORTANT REGARDING SCOPE:
- This is PA#3; the mock server only needs to return static, fixed data—no actual computation is required.
- For rules describing *how* things are calculated (e.g., automatic state inference or conflict checks), simply document the *shape* of the response for those scenarios (which fields, statuses, error codes, or sample messages are returned). Do NOT include "implementation logic" or "pseudocode".
- Do NOT generate mock data in `mock/data/`, do NOT write/modify any React code, and do NOT write/modify `mock/server.mjs`.

SPECIFIC REQUIREMENTS:

1. `docs/api/03-chat.md` (conversations & scheduling proposals):
- Define `status` transitions:
  - `"Unanswered"` → `"In Consultation"` automatically when the Admin sends the first reply.
  - `"In Consultation"` → `"Schedule Confirmed"` when the client accepts a proposal.
  - `"Schedule Confirmed"` → `"Completed"` automatically when the associated booking reaches the `"Completed"` state.
  - If a booking is canceled, the conversation status remains `"Schedule Confirmed"` (no specific transition).
- Add a new message routing rule:
  - A client may have at most one open conversation that does not yet have an associated booking.
  - Messages sent from the service page (without selecting a specific conversation) should be appended to the most recent non-`"Completed"` conversation; if none exists, a new conversation should be created.
  - Within a conversation: If a booking already exists, subsequent messages are appended to the existing thread; however, a new scheduling request always initiates a new conversation.
- Add/update the `proposals` endpoint:
  - A new proposal overwrites any previous one (the old proposal immediately becomes invalid; if a client attempts to respond to an expired proposal, the system returns a `PROPOSAL_EXPIRED` error).
  - If a client has already accepted a proposal but the Admin sends a new one before the booking is created, the previously accepted proposal becomes invalid, and the conversation status reverts to `"In Consultation"` / `"Consulting"` (keep status naming consistent with existing file).
- Include an example response for the scenario where a proposal is declined (the conversation status remains `"In Consultation"` / `"Consulting"`).

2. `docs/api/04-schedule.md` (scheduling conflict checks):
- Clarify conflict check scope:
  - Conflict checks are performed only based on assigned personnel (makeup artists, photographers) and the studio/room.
  - If no makeup artist is selected for a booking, the makeup artist availability check is skipped.
  - Time slots follow a half-open interval—`[start, end)`—meaning if one session ends at `14:00`, the next session can begin at `14:00` without requiring a buffer period; this is not considered a conflict.
- Add business hour settings (referencing `09-admin.md`):
  - Requests made outside the hours configured by the Admin/Superadmin (with distinctions between weekdays, Mon–Fri, and weekends, Sat–Sun) will trigger an `OUTSIDE_BUSINESS_HOURS` error, accompanied by a message specifying the valid operating hours.
- Add a note: There are no restrictions preventing bookings for past dates or last-minute (same-day) bookings.

# Prompt 3
Continuing the GradStudio PA#3 API documentation update: please UPDATE `docs/api/05-bookings.md` and `docs/api/06-payments.md`—without rewriting them from scratch or altering existing structures/field names (unless there is a direct conflict)—and keep all error codes consistent with `docs/api/README.md`.

IMPORTANT REGARDING SCOPE:
- This is PA#3; the mock server only needs to return static, fixed data—no actual computation is required.
- For rules describing *how* things are calculated (e.g., race conditions between two clients, 15-minute timeout countdowns, or automatic state inference), simply document the *shape* of the response for those scenarios (which fields, statuses, error codes, or sample messages are returned). Do NOT describe underlying server-side concurrent/processing algorithms or include "pseudocode".
- Do NOT generate mock data in `mock/data/`, do NOT write/modify any React code, and do NOT write/modify `mock/server.mjs`.

SPECIFIC REQUIREMENTS:

1. `docs/api/05-bookings.md` (booking lifecycle):
- Add pricing & extras rules:
  - The total price and the 30% deposit are always calculated by the server; there is no field for Admins to manually override the price.
  - For `"Class Yearbook"` packages, a mandatory `soLuongNguoi` (number of people) field is required (an integer, minimum threshold e.g., ≥ 1). Total price = unit price × `soLuongNguoi`.
  - `soLuongNguoi` can only be modified when a booking is in the `"Awaiting 30% Deposit"` state (the server recalculates the price and deposit amount). This field becomes locked once the deposit has been paid (attempts to modify it return a `409` error).
  - Extras (e.g., makeup, costume rental) are represented as boolean fields; there are no separate price fields for them, as the total booking price is always equal to the package price.
- Add `"Cancelled"` state to the booking status enum.
- Add `PATCH /bookings/{id}` endpoint (for rescheduling):
  - Permitted only if status is `"Awaiting 30% Deposit"` or `"Scheduled"`, AND the `"Photoshoot"` task is not currently `"In Progress"`. Violations return `409 INVALID_STATE_TRANSITION`.
  - If an active payment transaction exists (not yet timed out), return `409 PENDING_PAYMENT_BLOCK`, including the transaction's expiration timestamp in the message.
- Add cancellation endpoint:
  - Follows the same status and `PENDING_PAYMENT_BLOCK` conditions above. Attempting to cancel a `"Completed"` booking returns a `409` error.
  - Note: The system does not manage refunds; it only updates the booking status to `"Cancelled"`, releases the scheduled slot, cancels any unsent reminders, and tags the associated task as `"Booking Cancelled"`.
- Add `selected-photos` endpoint:
  - Allows selecting between `1` and the maximum number of photos permitted by the chosen package.
  - If `0` photos are selected, return `400 PHOTO_SELECTION_EMPTY`.
  - If a user attempts to modify the selection after the 70% payment has been made, return `409 PHOTO_SELECTION_LOCKED`.
  - The 70% payment can only be initiated if the `"Photo Shoot"` task is marked as `"Completed"` AND a valid list of photos has been saved. If these conditions are not met, the `GET booking` response must include fields explaining why the 70% payment option is locked (e.g., `"remainingPaymentLocked": true`, `"remainingPaymentLockReason"`).
- Add `final-delivery` endpoint:
  - Accessible only when the 70% payment has been completed AND the `"Photo Editing"` task is marked as `"Completed"`; otherwise, returns `409 DELIVERY_LOCKED`.
- Add `confirm-delivery` endpoint:
  - Can only be invoked once the 70% payment has been made and the final photo link is available.
  - Upon success, the booking is marked as `"Completed"` (and the associated conversation is also automatically marked as `"Completed"`—refer to `03-chat.md`).

2. `docs/api/06-payments.md`:
- Add a transaction timeout field (suggested: 15 minutes) and an `expiresAt` field to the payment session creation response.
- Document the session expiration scenario: if a session expires without a result, the session is marked as `"Failed"`, and any late callbacks received after expiration are rejected with `409 PAYMENT_WINDOW_EXPIRED`.
- Document duplicate payment handling: attempting to re-process a payment that has already succeeded returns `409 DUPLICATE_PAYMENT`.
- Document the deposit slot race condition (response shape only, no concurrent algorithms): if two clients attempt to place a deposit for the same slot and a callback succeeds after the slot has already been claimed, the booking remains in `"Awaiting 30% Deposit"`, while the payment session is marked as `"Paid"`. In this case, the `GET booking` response includes a field explaining the reason (e.g., `"depositHeldReason": "schedule-taken-by-other-booking"`).
- Document post-cancellation callback scenario (response shape only): if a successful callback arrives after the Admin has already cancelled the booking, the payment is recorded as `"Paid"`, while the booking remains `"Cancelled"`.

# Prompt 4
Continuing the GradStudio PA#3 API documentation update: please UPDATE `docs/api/07-reminders.md`, `docs/api/08-staff.md`, and `docs/api/09-admin.md`—without rewriting them from scratch or altering existing structures/field names (unless there is a direct conflict)—and keep all error codes consistent with `docs/api/README.md`.

IMPORTANT REGARDING SCOPE:
- This is PA#3; the mock server only needs to return static, fixed data—no actual computation is required.
- For rules describing *how* things are calculated (e.g., workers sending scheduled emails or automatic state inference), simply document the *shape* of the response for those scenarios (which fields, statuses, error codes, or sample messages are returned). Do NOT include "implementation logic" or "pseudocode".
- Do NOT generate mock data in `mock/data/`, do NOT write/modify any React code, and do NOT write/modify `mock/server.mjs`.

SPECIFIC REQUIREMENTS:

1. `docs/api/08-staff.md`:
- Add an enum for task statuses: `"Not Started"`, `"In Progress"`, and `"Completed"`.
- Staff members may freely transition between these three statuses, with two hard-coded exceptions:
  a) `"Makeup & Photography"` becomes locked (`409 TASK_LOCKED`) once the client has paid at least 70% of the total.
  b) `"Photo Editing"` becomes locked (`409 TASK_LOCKED`) once the Admin has attached the link to the final photos.
- Add a note: Updating a task status does not automatically trigger a change in the booking status.

2. `docs/api/07-reminders.md`:
- Add reference time rule: The reference time for calculating reminders is the earliest scheduled event for the booking (if makeup is included, it starts from the makeup time; otherwise, it starts from the photography time).
- Specify mandatory vs. optional content fields:
  - Mandatory: booking code, date, and earliest reference time.
  - Optional: staff name and room/studio.
- Document rescheduling behavior:
  - If a previously scheduled reminder has not yet been sent, it is cancelled and recalculated.
  - If a reminder has already been sent, a new one is created (the original sent reminder is retained to preserve history).
- Define email statuses enum: `"Not Sent"`, `"Sent"`, and `"Failed"`.
- Add past-due reminder rule: If a reminder's scheduled time falls in the past (due to a last-minute booking or a schedule change), it is still created—not skipped—and appears immediately in the account.
- Add configuration rule: Changes to the "reminder lead time" configuration (defined in `09-admin.md`) apply only to reminders created or recalculated *after* the change; existing reminders remain unaffected.

3. `docs/api/09-admin.md`:
- Add settings fields:
  - Separate opening hours for weekdays (Mon–Fri) and weekends (Sat–Sun).
  - Reminder lead time (e.g., `reminderHoursBefore`, defaulting to `24`).
- Add rule note: Changes to settings do NOT apply retroactively to existing bookings or reminders.
- Clarify Admin accounts scope:
  - Only `"list"` and `"create"` endpoints are mandatory; editing or deleting accounts is NOT supported (no endpoints required).
  - Account locking/unlocking is optional—if included, clearly mark it as optional (not required for grading).

# Prompt 5
Tôi đang làm mock server cho GradStudio theo rubric PA#3. Đính kèm docs/api/README.md duy nhất (chứa base path, auth, error format chung, bảng status, bảng mã lỗi, và bảng liệt kê toàn bộ 35 endpoint với role/flow/file tương ứng).

Hãy viết PHẦN KHUNG của mock server — CHƯA cần biết chi tiết field/body của từng endpoint (tôi sẽ làm ở các phiên riêng theo từng file 01–09). Yêu cầu:

1. mock/server.mjs — dùng node:http thuần, không npm install. Parse URL + method, match route qua mảng {method, pattern (regex), handler}, đọc MOCK_MODE từ env, lắng nghe PORT (mặc định 3001). Không khớp route nào → trả 404 NOT_FOUND theo error envelope ở mục 4 README.md.

2. mock/lib/errors.mjs — hàm tạo error envelope đúng format mục 4: { error: { code, message, details: [] } }. Export sẵn các hằng mã lỗi trong bảng "Canonical error.code Registry" (VALIDATION_ERROR, UNAUTHORIZED, FORBIDDEN, NOT_FOUND, SCHEDULE_CONFLICT, PROPOSAL_EXPIRED, PROPOSAL_NOT_ACCEPTED, BOOKING_ALREADY_EXISTS, INVALID_STATE_TRANSITION, PENDING_PAYMENT_BLOCK, PAYMENT_WINDOW_EXPIRED, DUPLICATE_PAYMENT, PHOTO_SELECTION_LOCKED, DELIVERY_LOCKED, TASK_LOCKED, EMAIL_ALREADY_EXISTS, OUTSIDE_BUSINESS_HOURS, PHOTO_SELECTION_EMPTY, PHOTO_LIMIT_EXCEEDED, INVALID_CREDENTIALS, INTERNAL_ERROR) kèm status code mặc định tương ứng, để các route sau gọi createError(code, message, details) mà không phải tra bảng lại.

3. mock/lib/mode.mjs — 4 mode theo mục cuối README.md: normal (~150ms delay), slow (~2s delay), error (mọi request trả 500 INTERNAL_ERROR theo error envelope, TRỪ POST /api/auth/login), empty (duyệt đệ quy response trước khi gửi, convert mọi array thành [], kể cả array lồng trong object — giữ nguyên object đơn lẻ).

4. mock/lib/respond.mjs — hàm sendJson(res, status, body, req) set header JSON, áp mode "empty" nếu cần, log 1 dòng "<method> <path> <status>" ra console. Mọi route phải dùng hàm này.

5. mock/lib/auth.mjs — đọc header Authorization: Bearer <token>, token có dạng cố định qua restart (ví dụ token-<userId>), tra user trong mock/data/users.json (sẽ tạo ở phiên sau, tạm để placeholder nếu file chưa có), hàm requireAuth(allowedRoles) trả middleware gắn req.user hoặc trả 401 UNAUTHORIZED / 403 FORBIDDEN theo đúng registry lỗi.

6. Dựa vào bảng 35 endpoint ở mục 6 README.md, tạo sẵn các file mock/routes/*.mjs rỗng theo đúng 9 spec file (auth.mjs, catalog.mjs, chat.mjs, schedule.mjs, bookings.mjs, payments.mjs, reminders.mjs, staff.mjs, admin.mjs), mỗi file export 1 object/array TODO liệt kê đúng path + method sẽ cần implement (lấy từ bảng mục 6), CHƯA viết logic nghiệp vụ — tôi sẽ điền ở phiên riêng kèm file spec chi tiết tương ứng.

7. Gắn toàn bộ route TODO đó vào server.mjs (tạm handler trả 501 "not implemented" để tôi biết endpoint nào chưa làm).

Chưa cần tạo mock/data/*.json ở phiên này — tôi sẽ làm ở phiên seed data riêng.

# Prompt 6
Đính kèm docs/api/README.md (mục "7. Sequential Example Fixtures" là phần quan trọng nhất ở đây) và mock/lib/ + server.mjs đã dựng ở phiên trước.

Hãy tạo mock/data/*.json với dữ liệu khởi tạo (seed) khớp đúng bảng fixtures trong README.md:

- Tài khoản demo đúng bảng mục 2: linh, han (cả 2 Customer), thao (Admin), mai + tuan (Staff), superadmin — email đúng như bảng, mật khẩu demo tự đặt đơn giản.
- conv_1024 / prop_1024_1 / GS-1024: Linh, chưa có thread mở nào lúc khởi tạo cho case này — các example sẽ TỰ TẠO ra nó tuần tự (không seed sẵn), chỉ cần đảm bảo data nền (Mai bận 08:00–12:00 ngày 2026-10-24) đã có sẵn để check trùng lịch đúng.
- conv_1022 / prop_1022_1: thread riêng của Hân, status "Đang tư vấn", có 1 proposal đang chờ (dùng cho ví dụ từ chối).
- GS-1023 / conv_1023: booking đã "Đã đặt lịch" của Linh, ngày KHÔNG trùng GS-1024, điều ảnh đã xong, đã đóng cọc, chưa đóng 70% còn lại, chưa chọn ảnh, conversation liên kết có status "Đã chốt lịch", inquiry: null, có sẵn previews prv_01 và prv_02.
- GS-1025: booking đã thanh toán đủ của Linh, đã hoàn thành chụp + chỉnh ảnh, có conversation liên kết, đã có selection ảnh, CHƯA có finalFileUrl, task_1025_shoot của Tuấn vẫn tồn tại ở trạng thái khoá (locked).
- GS-1027: booking đã "Đã đặt lịch", không có payment session đang active, chưa bắt đầu chụp, ngày 2026-10-25 (sẽ dời sang 2026-10-26 rồi huỷ trong ví dụ sau).
- Mỗi reminder mới tạo mặc định "Chưa gửi".
- Có sẵn 1 file ảnh PNG mẫu dùng làm fixture cho ví dụ upload preview (ghi chú rõ đường dẫn file này trong code, tôi sẽ bổ sung file ảnh thật sau).

Đừng tự thêm field nào không được nhắc tới ở các file 01–09 — nếu cần field nào mà README.md không đủ chi tiết để biết tên chính xác, hãy để TODO comment trong JSON thay vì đoán, tôi sẽ xác nhận lại ở phiên tương ứng file đó.

# Prompt 7
Đây là `docs/api/README.md` + `docs/api/01-auth.md` + `docs/api/02-catalog.md`, và mock hiện có (`lib/`, `server.mjs`, `data/` đã seed). Thực hiện đồng thời cả 2 module `auth` và `catalog` theo đúng tài liệu đặc tả:

1. Viết `mock/routes/auth.mjs`

Implement đúng 3 endpoint trong `01-auth.md`:

- `POST /api/auth/login` (public)
- `GET /api/auth/me` (mọi role đã đăng nhập)
- `POST /api/auth/logout` (mọi role đã đăng nhập)

LƯU Ý:

- Đăng nhập KHÔNG bị chặn bởi `MOCK_MODE=error` (xem lại `lib/mode.mjs`).
- Token phải ổn định qua restart (dạng `token-<userId>`), vì toàn bộ 8 file sau đều dựa vào các token `{{token:linh}}`, `{{token:han}}`, `{{token:thao}}`, `{{token:mai}}`, `{{token:tuan}}`, `{{token:superadmin}}` đúng như bảng mục 2 `README.md`.
- Sai mật khẩu/email → `401 INVALID_CREDENTIALS` (không phải `UNAUTHORIZED`, đây là 2 mã khác nhau trong registry).
- Thiếu/sai token ở `/auth/me`, `/auth/logout` → `401 UNAUTHORIZED`.

2. Viết `mock/routes/catalog.mjs`

Implement đúng 4 endpoint public (không cần `Authorization` header, theo mục 2 `README.md`):

- `GET /api/catalog/services`
- `GET /api/catalog/packages/{packageId}`
- `GET /api/catalog/gallery`
- `GET /api/catalog/reviews`

LƯU Ý:

- Đây là endpoint PUBLIC nhưng `README.md` ghi *"The client sends its Bearer token whenever signed in, including on public reads"* — nghĩa là route KHÔNG được bắt buộc có token, nhưng nếu có token hợp lệ đi kèm thì vẫn phải xử lý bình thường, không được lỗi vì có token dư thừa.
- `{packageId}` không tồn tại → `404 NOT_FOUND`.

3. Tích hợp & Kiểm thử

- Gắn cả `mock/routes/auth.mjs` và `mock/routes/catalog.mjs` vào `server.mjs`, thay thế các route TODO cũ tương ứng.
- Cho tôi các lệnh `curl` mẫu để test:
  - **Auth:** Đúng theo ví dụ trong `01-auth.md` cho cả 6 tài khoản demo (`linh`, `han`, `thao`, `mai`, `tuan`, `superadmin`) và test case sai mật khẩu.
  - **Catalog:** Khớp với `02-catalog.md`, bao gồm cả trường hợp có và không có token.

# Prompt 8
Đây là docs/api/README.md + docs/api/03-chat.md + docs/api/04-schedule.md, và mock hiện có (sau khi xong auth + catalog) — đính kèm toàn bộ.

Hãy thực hiện đồng thời 2 phần sau:

Phần 1: Viết mock/routes/chat.mjs
Implement 6 endpoint:
- POST /api/conversations (Customer)
- GET /api/conversations (Customer, Admin)
- GET /api/conversations/{conversationId} (Customer, Admin)
- POST /api/conversations/{conversationId}/messages (Customer, Admin)
- POST /api/conversations/{conversationId}/proposals (Admin)
- POST /api/conversations/{conversationId}/proposals/{proposalId}/respond (Customer)

LƯU Ý QUAN TRỌNG VỀ THỨ TỰ FIXTURE (mục 7 README.md):

- Các ví dụ trong 03-chat.md phải chạy ĐÚNG THỨ TỰ từ trên xuống trên 1 mock mới khởi động — chúng TẠO RA conv_1024/prop_1024_1 (Linh chưa có thread mở nào lúc start, booking GS-1024 sẽ được tạo ở file 05 dựa trên kết quả này).
- conv_1022/prop_1022_1 là thread của Hân, dùng cho ví dụ TỪ CHỐI proposal (PROPOSAL_EXPIRED khi phản hồi vào proposal cũ sau khi có proposal mới hơn).
- GS-1023/conv_1023 đã seed sẵn inquiry: null và tin nhắn mới nhất của Linh — ví dụ gửi text đầu tiên trong file này phải route vào đúng conversation này, không tạo mới.
- Đừng tạo thêm conversation nào ngoài các ID đã nêu.

Quy tắc trạng thái & lỗi:
- Trạng thái conversation chuyển TỰ ĐỘNG theo mục 3 README.md, Admin không được sửa tay:
Chưa trả lời → Đang tư vấn (Admin reply/đề xuất giờ, hoặc gửi proposal mới đè lên proposal cũ) → Đã chốt lịch (khách đồng ý) → Hoàn thành (khi booking liên kết Hoàn thành — sẽ nối ở phiên bookings).
- Lỗi cần xử lý đúng mã: PROPOSAL_EXPIRED (409, phản hồi vào proposal đã bị thay thế), FORBIDDEN (403, không phải chủ cuộc hội thoại), NOT_FOUND (404), VALIDATION_ERROR (400, thiếu field).

Phần 2: Viết mock/routes/schedule.mjs
Implement 2 endpoint (Admin only):
- POST /api/schedule/check
- GET /api/schedule/availability

LƯU Ý:
- Mai bận ngày 2026-10-24 từ 08:00–12:00 (đã seed) — check 09:00 phải trả về SCHEDULE_CONFLICT (409) với lý do bằng chữ, check giờ chiều (14:00, 15:00) phải trả về trống.
- Interval kiểm tra là half-open [startTime, endTime) theo đúng định nghĩa SCHEDULE_CONFLICT trong registry — tức là giờ kết thúc ca này trùng giờ bắt đầu ca kia thì KHÔNG coi là trùng.
- Endpoint này sẽ được GỌI LẠI ở phiên 05-bookings.md cho bước đổi lịch (G10) — viết hàm logic check trùng lịch (ví dụ checkScheduleConflict(date, slots)) tách riêng trong mock/lib hoặc export từ routes/schedule.mjs để routes/bookings.mjs tái sử dụng được, tránh viết trùng lặp.

Tích hợp & Kiểm thử
- Gắn cả routes/chat.mjs và routes/schedule.mjs vào server.mjs.
- Cho tôi curl mẫu test:
  - ĐÚNG THỨ TỰ như các ví dụ trong 03-chat.md.
  - Khớp với 04-schedule.md, bao gồm cả case trùng (09:00) và case trống (14:00, 15:00, 25/10).

# Prompt 9
Đây là docs/api/README.md + docs/api/05-bookings.md + docs/api/06-payments.md, và mock hiện có (sau khi xong schedule) — đính kèm toàn bộ.
Hãy thực hiện đồng thời 2 phần sau:

Phần 1: Viết mock/routes/bookings.mjs
Implement 8 endpoint:
- POST /api/bookings (Admin)
- GET /api/bookings (Customer, Admin)
- GET /api/bookings/{bookingId} (Customer, Admin, Staff — xử lý quyền xem khác nhau theo role trong CÙNG 1 route)
- PATCH /api/bookings/{bookingId} (Admin)
- POST /api/bookings/{bookingId}/cancel (Admin)
- PUT /api/bookings/{bookingId}/selected-photos (Customer)
- PATCH /api/bookings/{bookingId}/final-delivery (Admin)
- POST /api/bookings/{bookingId}/confirm-delivery (Customer)

LƯU Ý VỀ FIXTURE (mục 7 README.md), test phải chạy đúng thứ tự:
- GS-1024 được tạo trong file này từ prop_1024_1 đã accept ở file 03. Trước khi accept → PROPOSAL_NOT_ACCEPTED (409) nếu Admin thử tạo booking sớm. Nếu conversation đã có booking liên kết → BOOKING_ALREADY_EXISTS (409).
- GS-1023: đã Đã đặt lịch, previews prv_01/prv_02 đã sẵn, ví dụ ở đây sẽ CHỌN prv_01 và prv_02 qua PUT selected-photos.
- GS-1025: đã thanh toán đủ, đã có selection, CHƯA có finalFileUrl — ví dụ ở đây ATTACH final link qua PATCH final-delivery rồi customer confirm-delivery.
- GS-1027: dời lịch (PATCH, gọi lại check trùng lịch từ routes/schedule.mjs) từ 25/10 sang 26/10, rồi HUỶ (POST cancel).

Quy tắc trạng thái & lỗi:
- Áp đúng các mã lỗi: VALIDATION_ERROR, FORBIDDEN, NOT_FOUND, SCHEDULE_CONFLICT (khi đổi lịch trùng), INVALID_STATE_TRANSITION (ví dụ sửa soLuongNguoi sau khi đã cọc, huỷ booking đã Hoàn thành, dời lịch khi task Chụp ảnh đang Đang làm), PENDING_PAYMENT_BLOCK (có payment session Chờ thanh toán còn hiệu lực), PHOTO_SELECTION_EMPTY, PHOTO_LIMIT_EXCEEDED (vượt editedPhotoLimit), PHOTO_SELECTION_LOCKED (sửa selection sau khi đã thanh toán 70%), DELIVERY_LOCKED (gắn finalFileUrl trước khi đủ điều kiện thanh toán 70% + task Chỉnh ảnh Hoàn thành).
- Trạng thái booking chuyển đúng mục 3: Chờ cọc 30% → Đã đặt lịch (nối với phiên payments) → Hoàn thành; hoặc → Đã hủy.

Phần 2: Viết mock/routes/payments.mjs
Implement 3 endpoint:
- POST /api/payments/checkout (Customer)
- POST /api/payments/callback (Customer, test gateway)
- GET /api/payments/{sessionId} (Customer, Admin)

LƯU Ý VỀ FIXTURE:
- GS-1024: ví dụ có 1 lần thanh toán cọc THẤT BẠI rồi RETRY thành công — sau khi thành công, mock phải TỰ TẠO ra Mai + Tuấn assignments (tasks) và 1 reminder mới (emailStatus: "Chưa gửi"), và booking chuyển Chờ cọc 30% → Đã đặt lịch.
- GS-1023: ví dụ thanh toán nốt 70% còn lại.
- Session hết hạn sau 15 phút kể từ lúc tạo (dùng clock thật của mock, không dùng timestamp cố định trong ví dụ — "a session created during grading stays usable for 15 minutes from creation").
- Mỗi lần tạo payment attempt mới phải có ID riêng biệt (không tái dùng sessionId cũ).

Quy tắc trạng thái & lỗi:
- Áp đúng mã lỗi: PENDING_PAYMENT_BLOCK (đã có session Chờ thanh toán chưa hết hạn, không cho tạo checkout mới), PAYMENT_WINDOW_EXPIRED (callback tới sau khi hết 15 phút), DUPLICATE_PAYMENT (trả tiền 1 giai đoạn đã trả rồi), NOT_FOUND.
- Status Payment Session đúng mục 3: Chờ thanh toán → Đã thanh toán / Thất bại.
- Đây chính là "cổng thanh toán test" mà PA#3 rubric yêu cầu — route này KHÔNG redirect ra ngoài, chỉ trả data để React tự dựng trang test-payment nội bộ với 2 nút giả lập thành công/thất bại gọi /api/payments/callback.

Tích hợp & Kiểm thử
- Gắn cả routes/bookings.mjs và routes/payments.mjs vào server.mjs.
- Không lưu file script test tạm (.sh/.ps1) vào docs/api/ để giữ đồng nhất cấu trúc repo; xuất trực tiếp các lệnh curl mẫu test ĐÚNG THỨ TỰ như ví dụ trong 05-bookings.md và 06-payments.md, bao gồm cả case thanh toán thất bại rồi retry.

# Prompt 10
Đây là `docs/api/README.md`, `docs/api/07-reminders.md`, `docs/api/08-staff.md`, `docs/api/09-admin.md` và mã nguồn `mock` hiện có (sau khi xong `payments`) — đính kèm toàn bộ.

Hãy thực hiện tuần tự cả 3 phần dưới đây trên cùng codebase `mock`, gắn đầy đủ vào `mock/server.mjs` và cung cấp bộ lệnh `curl` mẫu tương ứng cho từng phần:

Phần 1: `mock/routes/reminders.mjs` (theo `docs/api/README.md` + `docs/api/07-reminders.md`)

Viết `mock/routes/reminders.mjs`, implement:
- `GET /api/reminders` (`Customer`, `Admin`)

**Lưu ý:**
- Reminder của `GS-1024` được tạo tự động ở phiên `payments` (sau khi deposit thành công), bắt đầu ở trạng thái `"Chưa gửi"` — ví dụ trong file này đọc lại danh sách đó, không tạo mới.
- `emailStatus` có 4 giá trị theo mục 3 của `07-reminders.md`: `Chưa gửi`, `Đã gửi`, `Gửi lỗi`, `Đã hủy` (khi booking bị dời lịch hoặc huỷ — nối lại với case `GS-1027` đã huỷ ở phiên `bookings`, reminder liên quan nếu có phải chuyển `Đã hủy`).
- `Customer` chỉ thấy reminder của chính mình; `Admin` thấy theo quyền quản lý (xem rõ trong `07-reminders.md`).
- Gắn vào `mock/server.mjs` và xuất `curl` mẫu test khớp với `07-reminders.md`.

Phần 2: `mock/routes/staff.mjs` (theo `docs/api/README.md` + `docs/api/08-staff.md`)

Viết `mock/routes/staff.mjs`, implement 3 endpoint (`Staff` only):
- `GET /api/staff/tasks`
- `PATCH /api/staff/tasks/{taskId}`
- `POST /api/bookings/{bookingId}/previews`

**Lưu ý về fixture:**
- `GS-1024`: Tuấn hoàn thành `task_1024_shoot`, rồi thử bắt đầu `task_1024_edit` TRƯỚC KHI có photo selection + thanh toán 70% → phải trả `TASK_LOCKED` (`409`). Sau đó Tuấn upload 1 preview qua `POST` previews.
- `GS-1025`: `task_1025_shoot` của Tuấn vẫn tồn tại nhưng ở trạng thái KHOÁ (`TASK_LOCKED`) vì booking đã hoàn thành / final-delivery đã gắn — test case Staff cố sửa task này phải bị chặn.
- Preview upload dùng `multipart/form-data` theo mục 1 `README.md`, nhưng mock CÓ THỂ bỏ qua xử lý file thật (*"An uploaded file may be ignored"* — theo rubric), chỉ cần ghi nhận đã nhận file và trả response đúng field.
- File PNG mẫu dùng cho ví dụ upload đã có trong `mock/data` (từ phiên seed) — dùng đúng tên đó.

**Trạng thái & mã lỗi:**
- Status Staff Task đúng mục 3 của `08-staff.md`: `Chưa bắt đầu` → `Đang làm` → `Hoàn thành`.
- Lỗi: `TASK_LOCKED`, `FORBIDDEN` (không phải task của mình), `NOT_FOUND`, `VALIDATION_ERROR`.
- Gắn vào `mock/server.mjs` và xuất `curl` mẫu test ĐÚNG THỨ TỰ như ví dụ trong `08-staff.md`.

Phần 3: `mock/routes/admin.mjs` (theo `docs/api/README.md` + `docs/api/09-admin.md`)

Viết `mock/routes/admin.mjs`, implement 5 endpoint:
- `GET /api/admin/accounts` (`Superadmin`)
- `POST /api/admin/accounts` (`Superadmin`)
- `PATCH /api/admin/accounts/{accountId}/status` (`Superadmin` — optional theo bảng mục 6, làm nếu `09-admin.md` có mô tả)
- `GET /api/admin/settings` (`Superadmin`, `Admin` — cả 2 role đọc được)
- `PUT /api/admin/settings` (chỉ `Superadmin` sửa được)

**Lưu ý:**
- Tạo account trùng email → `EMAIL_ALREADY_EXISTS` (`409`).
- `GET /api/admin/settings` cho phép `Admin` đọc nhưng không cho `Admin` sửa — `PUT` phải chặn `Admin` bằng `FORBIDDEN` (`403`), chỉ `Superadmin` mới `PUT` được.
- Settings bao gồm giờ mở cửa (dùng bởi `OUTSIDE_BUSINESS_HOURS` validation ở các phiên trước — kiểm tra lại logic đó có đọc đúng từ đây không, nếu trước đó hardcode giờ thì sửa lại cho đọc từ settings) và thời gian nhắc trước shoot.
- Gắn vào `mock/server.mjs` và xuất `curl` mẫu test khớp với `09-admin.md`.

# Prompt 11
Sửa lỗi dưới đây được phát hiện bởi tools/contract-check.mjs, chạy trên mock/server.mjs so với docs/api/*.md. Đọc kỹ scope bên dưới, chỉ sửa đúng những gì được yêu cầu, không tự ý đổi gì khác.

RÀNG BUỘC CHUNG (áp dụng cho mọi thay đổi):
- KHÔNG sửa bất kỳ file nào ngoài: mock/server.mjs, mock/data/* (và docs/api/04-schedule.md chỉ khi thực sự cần, theo quy tắc bên dưới)
- KHÔNG đổi format của file .md (vẫn giữ nguyên các khối ```http request/answer đúng chuẩn mà contract-check.mjs đọc được)
- KHÔNG đổi đường dẫn endpoint, method, hay cấu trúc bảng trong docs/api/README.md
- Sau khi sửa xong, nếu có thay đổi NỘI DUNG trong bất kỳ file docs/api/*.md nào, PHẢI thêm một dòng mới vào mục "## Changes" ở cuối đúng file đó, ghi rõ: ngày 2026-12-02, mô tả thay đổi, và lý do (vd: "phát hiện khi chạy contract-check.mjs")
- Nếu một fail là do MOCK sai logic nghiệp vụ so với đặc tả đã viết đúng trong contract, hãy sửa MOCK, không sửa contract
- Nếu một fail là do CONTRACT thiếu field mà mock trả về đúng và field đó hợp lý về nghiệp vụ, hãy sửa CONTRACT (thêm field vào ví dụ answer) và ghi Changes
- Giữ nguyên toàn bộ dữ liệu ví dụ khác (tên, thời gian, mã booking GS-1024...) không đổi trừ khi lỗi yêu cầu

LỖI — docs/api/04-schedule.md, dòng 122, POST /api/schedule/check:

Hiện tại mock trả về status 409 kèm field "error" khi phát hiện trùng lịch. Nhưng theo đặc tả đúng (brief GradStudio, mục 3 và màn hình Screen 2): khi có trùng lịch, API phải trả về status 200 kèm danh sách "suggestedSlots" gợi ý giờ trống, KHÔNG phải lỗi — vì đây là một kết quả hợp lệ của việc kiểm tra lịch (có clash → trả về gợi ý), không phải một exception.

Yêu cầu sửa trong mock/server.mjs (route POST /api/schedule/check):
- Khi phát hiện trùng lịch (ví dụ: yêu cầu giờ 09:00 ngày 24/10/2026, nhân sự Mai bận 08:00–12:00), trả về HTTP 200, body gồm:
  - trùng lịch = true (hoặc field tương đương đã định nghĩa trong contract)
  - lý do trùng bằng chữ (vd: "Mai đã có lịch 08:00–12:00")
  - "suggestedSlots": mảng các khung giờ gợi ý thay thế

Dữ liệu gợi ý phải khớp đúng với ví dụ trong brief và trong docs/api/04-schedule.md dòng 122: make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B — đây phải là suggestedSlots[0]. Kiểm tra lại dữ liệu lịch bận của Mai/Tuấn trong mock/data/ để đảm bảo logic tính giờ trống ra đúng kết quả này, không lệch giờ (hiện đang lệch 1 tiếng: mock trả 12:00–13:00/13:00–15:00 thay vì 13:00–14:00/14:00–16:00).

Nếu hiện tại mock trả về 3 suggestedSlots nhưng ví dụ chỉ viết 1, và ví dụ dùng "…" (open list) để cho phép nhiều hơn 1 item — không cần sửa gì về SỐ LƯỢNG, chỉ cần đảm bảo item đầu tiên (suggestedSlots[0]) đúng dữ liệu nêu trên.

SAU KHI SỬA XONG:
1. Restart mock (node mock/server.mjs)
2. Chạy lại: node tools/contract-check.mjs --base http://localhost:3001
3. Xác nhận lỗi (docs/api/04-schedule.md, dòng 122, POST /api/schedule/check) đã PASS (các dòng "note" về timestamp khác biệt là bình thường, không phải lỗi, không cần sửa)
4. Báo lại kết quả chạy, không tự ý commit — tôi sẽ tự kiểm tra diff trước khi commit

# Prompt 12
Sửa 2 lỗi dưới đây được phát hiện bởi tools/contract-check.mjs, chạy trên mock/server.mjs so với docs/api/*.md. Đọc kỹ scope bên dưới, chỉ sửa đúng những gì được yêu cầu, không tự ý đổi gì khác.

RÀNG BUỘC CHUNG (áp dụng cho mọi thay đổi):
- KHÔNG sửa bất kỳ file nào ngoài: docs/api/05-bookings.md (chỉ đọc mock/server.mjs hoặc gọi endpoint thực tế từ mock đang chạy để lấy đúng dữ liệu response, không sửa code mock hay file nào khác)
- KHÔNG đổi format của file .md (vẫn giữ nguyên các khối ```http request/answer đúng chuẩn mà contract-check.mjs đọc được)
- KHÔNG đổi đường dẫn endpoint, method, hay cấu trúc bảng trong docs/api/README.md
- Sau khi sửa xong, nếu có thay đổi NỘI DUNG trong bất kỳ file docs/api/*.md nào, PHẢI thêm một dòng mới vào mục "## Changes" ở cuối đúng file đó, ghi rõ: ngày 2026-12-02, mô tả thay đổi, và lý do (vd: "phát hiện khi chạy contract-check.mjs")
- Nếu một fail là do MOCK sai logic nghiệp vụ so với đặc tả đã viết đúng trong contract, hãy sửa MOCK, không sửa contract
- Nếu một fail là do CONTRACT thiếu field mà mock trả về đúng và field đó hợp lý về nghiệp vụ, hãy sửa CONTRACT (thêm field vào ví dụ answer) và ghi Changes
- Giữ nguyên toàn bộ dữ liệu ví dụ khác (tên, thời gian, mã booking GS-1024...) không đổi trừ khi lỗi yêu cầu

LỖI 1 — docs/api/05-bookings.md, dòng 453, GET /api/bookings/GS-1024:

Mock đang trả về field "proposalId" trong object "booking" (liên kết booking với đề xuất/proposal đã được khách đồng ý trong hội thoại), nhưng ví dụ answer trong contract hiện tại KHÔNG khai báo field này.

Field này hợp lý về nghiệp vụ (brief yêu cầu booking phải "linked to the conversation" nơi khách đã đồng ý giờ). Yêu cầu sửa:
- Thêm field "proposalId" vào object "booking" trong khối answer của ví dụ dòng 453, với giá trị khớp đúng dữ liệu thật mock trả về cho GS-1024 (kiểm tra response thật của mock để lấy đúng giá trị, đừng đoán)
- Ghi dòng Changes vào cuối docs/api/05-bookings.md

LỖI 2 — docs/api/05-bookings.md, dòng 619, PATCH /api/bookings/GS-1027:

Mock đang trả về 3 field trong "booking.paymentSummary" mà contract chưa khai báo:
- remainingPaymentLocked
- remainingPaymentLockReason
- lastPaymentError

Các field này hợp lý về nghiệp vụ (khoá thanh toán 70% còn lại, lý do khoá, lỗi thanh toán gần nhất — phục vụ G7/G9 trong rubric PA#3). Yêu cầu sửa:
- Thêm cả 3 field vào object "paymentSummary" trong khối answer của ví dụ dòng 619, lấy đúng giá trị thật mock trả về cho GS-1027 ở bước PATCH này (kiểm tra response thật, đừng đoán giá trị)
- Ghi dòng Changes vào cuối docs/api/05-bookings.md (có thể gộp chung với dòng Changes của Lỗi 2 nếu cùng ngày)

SAU KHI SỬA XONG:
1. Đảm bảo mock đang chạy (node mock/server.mjs)
2. Chạy lại: node tools/contract-check.mjs --base http://localhost:3001
3. Xác nhận 45/45 PASS (các dòng "note" về timestamp khác biệt là bình thường, không phải lỗi, không cần sửa)
4. Báo lại kết quả chạy, không tự ý commit — tôi sẽ tự kiểm tra diff trước khi commit

# Prompt 13
Bạn đang làm việc trong thư mục client/ của dự án GradStudio (Vite + React + React Router).
Hợp đồng API đã có sẵn ở docs/api/ — hãy đọc docs/api/README.md và docs/api/auth.md trước khi code.

KHÔNG được sửa bất kỳ file nào trong docs/api/ hoặc mock/. Nếu thấy thiếu endpoint hoặc thiếu thông tin
trong contract, hãy dừng lại và báo cho tôi biết, đừng tự đoán hoặc tự thêm.

Nhiệm vụ: tạo AuthContext quản lý đăng nhập dùng chung cho toàn app.

1. Tạo file client/src/context/AuthContext.jsx:
   - State: user (object {id, name, role}), token (string), loading (boolean — true trong lúc khôi phục
     phiên đăng nhập cũ lúc app khởi động).
   - Khi khởi tạo, đọc lại token + user từ localStorage (key: "gradstudio_auth") nếu có, để F5 không mất
     đăng nhập.
   - Hàm login(email, password): gọi đúng endpoint trong docs/api/auth.md bằng apiFetch, nếu thành công
     thì lưu token + user vào state VÀ localStorage, trả về user. Nếu lỗi thì throw lỗi kèm message lấy
     từ response của API (theo format lỗi chung mô tả trong docs/api/README.md).
   - Hàm logout(): xóa token, user khỏi state và localStorage.
   - Export hook useAuth() để lấy { user, token, loading, login, logout } ở bất kỳ component nào.
   - Bọc <AuthProvider> quanh toàn app trong main.jsx hoặc App.jsx.

2. Tạo/cập nhật file client/src/api/apiFetch.js (nếu đã có từ trước thì sửa, đừng tạo file trùng):
   - Hàm apiFetch(path, options) gọi fetch tới path tương đối bắt đầu bằng "/api/..." — TUYỆT ĐỐI không
     được hardcode "http://localhost:3001" ở bất kỳ đâu trong code front-end.
   - Tự động đọc token hiện tại (từ localStorage, vì AuthContext cũng đọc từ đó) và gắn header
     "Authorization: Bearer <token>" nếu có token, trừ khi gọi endpoint không cần auth.
   - Parse response: nếu không phải 2xx, throw Error chứa message lỗi theo đúng format lỗi chung trong
     docs/api/README.md (bao gồm cả lỗi theo từng field nếu có, giữ nguyên cấu trúc đó trong object lỗi
     ném ra, đừng chỉ throw string).
   - Nếu response trả về 401, hãy gọi một callback có thể đăng ký từ bên ngoài (ví dụ apiFetch.onUnauthorized)
     để AuthContext có thể tự logout khi token hết hạn — đừng tự import AuthContext vào file này để tránh
     phụ thuộc vòng.

Không cần code bất kỳ màn hình UI nào trong task này — chỉ làm phần logic auth + fetch.
Sau khi xong, liệt kê ngắn gọn: bạn đã tạo/sửa những file nào, và endpoint nào trong docs/api/auth.md
bạn đã dùng.

# Prompt 14
Bạn đang làm việc trong client/ của dự án GradStudio. AuthContext (client/src/context/AuthContext.jsx)
đã có sẵn, export hook useAuth() với { user, token, loading, login, logout }. Đọc file đó trước để biết
đúng tên field và hàm.

KHÔNG được sửa docs/api/ hoặc mock/. KHÔNG được sửa AuthContext.jsx trong task này.

Nhiệm vụ: dựng khung routing cho toàn bộ ứng dụng với 4 vai trò: customer, admin, staff, superadmin.

1. Tạo client/src/components/ProtectedRoute.jsx:
   - Nhận props: children, allowedRoles (mảng string, optional — nếu không truyền thì chỉ cần đăng nhập
     là đủ, không cần đúng role).
   - Dùng useAuth() để lấy user, loading.
   - Nếu loading === true, hiển thị 1 đoạn text "Đang tải..." (chưa quyết định gì vội, tránh nháy về
     login trong lúc đang khôi phục phiên).
   - Nếu không có user, redirect (<Navigate>) tới "/login", và LƯU LẠI đường dẫn hiện tại (dùng
     location.pathname qua useLocation, truyền vào state của Navigate, ví dụ state={{ from: location }})
     để trang Login có thể đọc lại và quay về đúng chỗ sau khi đăng nhập thành công.
   - Nếu có user nhưng user.role không nằm trong allowedRoles (khi allowedRoles được truyền), hiển thị
     1 trang/thông báo "Bạn không có quyền truy cập trang này" kèm link về home của role đó — ĐỪNG chỉ
     render màn hình trắng.
   - Nếu hợp lệ, render children.

2. Tạo layout riêng cho từng role (ví dụ client/src/layouts/CustomerLayout.jsx,
   AdminLayout.jsx, StaffLayout.jsx, SuperadminLayout.jsx):
   - Mỗi layout có 1 header/nav đơn giản hiển thị tên user đang đăng nhập + nút "Đăng xuất" (gọi
     logout() từ useAuth() rồi điều hướng về "/login").
   - Dùng <Outlet /> của react-router-dom để render route con bên trong.
   - Chưa cần CSS đẹp, chỉ cần cấu trúc HTML semantic: <header>, <nav>, <main> bọc <Outlet />.

3. Tạo các trang placeholder (mỗi trang chỉ cần render <h1>Tên trang</h1> tạm thời, CHƯA cần logic thật):
   - Public: trang chủ "/" 
   - "/login"
   - Customer: "/customer" (home), "/customer/chat", "/customer/bookings",
     "/customer/bookings/:bookingId/gallery"
   - Admin: "/admin" (home), "/admin/conversations", "/admin/conversations/:conversationId",
     "/admin/bookings"
   - Staff: "/staff" (home, danh sách công việc được giao)
   - Superadmin: "/superadmin" (home, quản lý admin + settings)
   - Route not-found: path="*" hiển thị "404 - Không tìm thấy trang"
   Đặt tất cả các file trang placeholder trong client/src/pages/, chia theo thư mục con theo role
   (pages/customer/, pages/admin/, pages/staff/, pages/superadmin/, pages/public/).

4. Cập nhật client/src/App.jsx (hoặc file khai báo route chính) để:
   - Bọc mỗi nhóm route theo role trong layout tương ứng + ProtectedRoute với allowedRoles đúng
     (ví dụ route /admin/* bọc trong <ProtectedRoute allowedRoles={['admin']}>).
   - Route "/" và "/login" KHÔNG cần ProtectedRoute.
   - Dùng BrowserRouter (không dùng HashRouter) — nếu bạn thấy lý do kỹ thuật nên dùng HashRouter thì
     dừng lại và hỏi tôi trước, đừng tự quyết định đổi.

CHƯA làm trang Login thật (sẽ làm ở task sau) — route "/login" trong task này chỉ cần placeholder.

Sau khi xong, liệt kê toàn bộ route đã tạo dưới dạng bảng: path | role yêu cầu | file component.

# Prompt 15
Bạn đang làm việc trong client/ của dự án GradStudio. AuthContext đã có hàm login(email, password)
(xem client/src/context/AuthContext.jsx). ProtectedRoute đã lưu đường dẫn gốc vào state.from khi redirect
tới "/login" (xem client/src/components/ProtectedRoute.jsx để biết chính xác cấu trúc state).
Đọc docs/api/auth.md để biết chính xác field nào cần gửi khi đăng nhập (email hay username, tên field
password) và cấu trúc lỗi trả về khi sai thông tin đăng nhập.

KHÔNG sửa docs/api/, mock/, AuthContext.jsx, hoặc ProtectedRoute.jsx trong task này.

Nhiệm vụ: viết trang Login thật tại client/src/pages/public/Login.jsx (thay thế placeholder).

1. Form có 1 input email/username và 1 input password, MỖI input phải có <label> thật gắn với input
   qua htmlFor/id (không dùng placeholder thay cho label).
2. Khi submit:
   - Validate cơ bản trước khi gửi (không rỗng).
   - Disable nút submit trong lúc đang gọi API, tránh bấm 2 lần.
   - Gọi useAuth().login(email, password).
   - Nếu lỗi, hiển thị message lỗi rõ ràng ngay trên form (lấy từ Error mà apiFetch ném ra), KHÔNG xóa
     giá trị người dùng đã nhập.
   - Nếu thành công, lấy user.role vừa đăng nhập được và điều hướng:
     - Nếu có location.state?.from (đường dẫn được ProtectedRoute lưu lại trước khi redirect),
       điều hướng (navigate) về đúng đường đó.
     - Nếu không có, điều hướng về home mặc định theo role: customer -> "/customer",
       admin -> "/admin", staff -> "/staff", superadmin -> "/superadmin".
3. Dùng useNavigate và useLocation của react-router-dom để lấy state.from.

Sau khi xong, mô tả ngắn gọn: bạn gọi đúng field nào (tên biến gửi lên API) theo docs/api/auth.md, và
cách bạn map role -> route mặc định.

# Prompt 16
Đọc docs/api/README.md và toàn bộ 9 file trong docs/api/ (01-auth.md đến 09-admin.md) 
trước khi làm bất cứ việc gì.

Bối cảnh: app React (client/) đã có màn hình đăng nhập và context lưu user/token. 
Bây giờ cần dựng khung điều hướng cho toàn bộ luồng chính, chưa code nội dung chi 
tiết từng màn hình.

Yêu cầu:
1. Dùng React Router (giữ nguyên context auth/token đã có, không viết lại từ đầu).
2. Tạo đúng các route sau, không tự đổi tên hay thêm bớt:

/                      - public
/login                 - public
/chat                  - customer, admin (danh sách hội thoại)
/chat/:conversationId  - admin (chi tiết 1 hội thoại)
/my-bookings           - customer
/my-bookings/:id       - customer
/payment/test          - customer (chỉ nên truy cập được sau khi đã có booking)
/staff/jobs            - staff
/staff/jobs/:id        - staff
/gallery/:bookingId    - customer
/admin/bookings        - admin
/admin/bookings/:id    - admin
/admin/accounts        - superadmin
/admin/settings        - superadmin

3. Mỗi route cần route guard:
   - route có role cụ thể: chưa đăng nhập → chuyển tới /login, sau khi đăng nhập xong 
     quay lại đúng route vừa định vào
   - đăng nhập nhưng sai role → hiện trang rõ ràng "không có quyền truy cập trang này", 
     không im lặng chuyển hướng về trang chủ
   - / và /login: không cần đăng nhập
4. Route không khớp cái nào ở trên → hiện trang not-found.
5. Mỗi route tạm thời chỉ render placeholder dạng:
   <h1>[path] — [role được phép]</h1>
   để tôi test điều hướng + phân quyền trước khi làm nội dung thật.
6. Điều hướng dùng <Link>/<a href> của React Router, không dùng onClick gọi navigate() 
   cho link thường — chỉ navigate() sau khi submit form thành công.
7. Không sửa bất kỳ file nào trong docs/api/ hoặc mock/. Nếu thấy cần endpoint nào 
   không có trong 9 file trên, liệt kê ra và dừng lại hỏi tôi, đừng tự thêm.

Sau khi xong, cho tôi biết:
- Cấu trúc thư mục client/src/ bạn dùng (pages/, components/, hooks/, lib/...)
- File nào định nghĩa route guard, để tôi review trước khi sang bước tiếp theo

# Prompt 17
Đọc docs/api/02-catalog.md trước khi làm bất cứ việc gì.

Tôi đính kèm file client cũ từ PA#2 (HTML/CSS tĩnh): index.html — đây CHỈ là tham 
khảo bố cục, class Tailwind, và nội dung tiếng Việt. Không copy nguyên, không giữ 
lại bất kỳ dữ liệu cứng nào (text giá, tên gói, review) từ file này.

Nhiệm vụ: làm route "/" (đã có khung từ bước trước, giờ thay placeholder bằng nội 
dung thật), phục vụ bước G1.

Yêu cầu:
1. Gọi đúng endpoint trong 02-catalog.md để lấy:
   - danh sách dịch vụ/gói (Kỷ yếu lớp, Tốt nghiệp, Chân dung/CV) kèm giá
   - ảnh mẫu
   - review khách hàng
   Không viết cứng bất kỳ giá trị nào trong các component — mọi text/số hiện lên 
   phải đến từ response của API.

2. Hiện 3 trạng thái cho mỗi khối dữ liệu:
   - đang tải: hiện skeleton/spinner, không được để trống trơn
   - lỗi: hiện thông báo lỗi + nút "Thử lại", bấm vào gọi lại API không reload trang
   - rỗng (API trả mảng []): hiện thông báo kiểu "Hiện chưa có gói dịch vụ nào", 
     không phải khoảng trắng và không phải thông báo lỗi

3. Giữ bố cục Tailwind gần giống index.html cũ, nhưng BẮT BUỘC sửa các lỗi sau 
   (đây là lỗi đã biết từ brief, không được lặp lại):
   - không dùng ảnh người thật chưa rõ nguồn gốc quyền → thay bằng khối màu có 
     chữ cái đầu, icon, hoặc minh họa
   - bỏ hoàn toàn mọi nút/control demo nếu còn sót (Màn 1/2/3, Đặt lại demo...)
   - link nào hiện chưa có trang đích thật (ví dụ "Xem đường đi", "Tư vấn trực tiếp 
     trên web" nếu chưa làm) → làm nút disabled kèm dòng chữ nhỏ giải thích, 
     TUYỆT ĐỐI không dùng href="#"
   - nút "Chat với studio" / "Xem gói chụp" dẫn sang đúng route đã định (/chat, 
     hoặc cuộn xuống phần dịch vụ trong cùng trang)

4. Trang này không cần đăng nhập mới xem được (route công khai, đã khai báo ở 
   bước trước).

5. Semantic: đúng 1 thẻ <h1> trong toàn trang, dùng <header>/<nav>/<main>, không 
   nhảy cấp heading (không có h3 khi chưa có h2).

6. Responsive: không có scroll ngang ở 360px, 768px, 1280px; nút/link cao tối 
   thiểu 44px ở 360px.

7. Không sửa bất kỳ file nào trong docs/api/ hoặc mock/. Nếu endpoint cần dùng 
   không có trong 02-catalog.md, liệt kê ra và dừng lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method + path) bạn đã gọi, để tôi 
đối chiếu với contract và log của mock server.

# Prompt 18
Đọc docs/api/03-chat.md, docs/api/04-schedule.md và docs/api/05-bookings.md trước 
khi làm bất cứ việc gì.

Tôi đính kèm studio.html (file PA#2 cũ, màn Admin) làm tham khảo bố cục 3 cột: 
danh sách hội thoại / chat + form Booking mới / lịch tài nguyên. CHỈ tham khảo bố 
cục và nhãn tiếng Việt, KHÔNG copy dữ liệu cứng, không copy nguyên cấu trúc chia 
cột nếu nó gây ra lỗi responsive.

Nhiệm vụ: route /chat (danh sách) và /chat/:conversationId (chi tiết) cho role 
Admin, phục vụ G4, G5, và phần "Admin tạo booking" của G6.

Yêu cầu:
1. Danh sách hội thoại, mỗi cái hiện đúng 1 trong 4 trạng thái: Chưa trả lời, 
   Đang tư vấn, Đã chốt lịch, Hoàn thành (lấy nguyên văn từ API, không tự dịch 
   hay đổi chữ).
2. Mở 1 hội thoại, xem được nội dung, trả lời được (dùng lại cùng cơ chế gửi tin 
   nhắn đã làm ở G3, không viết trùng logic).
3. Form "kiểm tra trùng lịch" (clash check):
   - chọn ngày/giờ, người (staff), phòng
   - gọi đúng endpoint trong 04-schedule.md
   - kết quả hiện RÕ BẰNG CHỮ (không chỉ dùng màu sắc hay gạch chéo): có trùng 
     hay không, lý do cụ thể (ví dụ "Mai bận 08:00–12:00 nên 09:00 bị trùng"), 
     và gợi ý giờ trống thay thế nếu API trả về
4. Admin đề xuất 1 giờ cụ thể ngay trong khung chat — gọi endpoint tạo đề xuất 
   trong 03-chat.md, hiện ngay trong chat sau khi gửi.
5. Nút "Tạo booking":
   - chỉ enable khi API báo khách đã đồng ý giờ đề xuất (đọc trạng thái này từ 
     API, KHÔNG tự suy luận ở front-end bằng cách đếm số tin nhắn hay gì khác)
   - khi đang disable, hiện dòng chữ giải thích lý do ngay cạnh nút
   - khi bấm (đã enable): gọi API tạo booking trong 05-bookings.md, booking được 
     link với đúng conversation này, trạng thái khởi tạo "Chờ cọc 30%"
   - sau khi tạo thành công, hiện kết quả (mã booking, trạng thái) ngay, không 
     reload trang
6. Lịch tài nguyên (resource calendar): tên người/loại dịch vụ hiển thị đầy đủ, 
   KHÔNG được cắt chữ (ví dụ không để kiểu "Linh · yê…") ở bất kỳ độ rộng màn hình 
   nào — đây là lỗi brief đã nêu, bắt buộc không được lặp lại.
7. Form clash-check và form tạo booking: có <label> cho mọi input, validate trước 
   khi gửi, lỗi 400 từ API hiện đúng field, không mất dữ liệu đã nhập.
8. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: clash 
check, đề xuất giờ, tạo booking.

# Prompt 19
Đọc docs/api/03-chat.md, docs/api/04-schedule.md và docs/api/05-bookings.md trước 
khi làm bất cứ việc gì.

Tôi đính kèm studio.html (file PA#2 cũ, màn Admin) làm tham khảo bố cục 3 cột: 
danh sách hội thoại / chat + form Booking mới / lịch tài nguyên. CHỈ tham khảo bố 
cục và nhãn tiếng Việt, KHÔNG copy dữ liệu cứng, không copy nguyên cấu trúc chia 
cột nếu nó gây ra lỗi responsive.

Nhiệm vụ: route /chat (danh sách) và /chat/:conversationId (chi tiết) cho role 
Admin, phục vụ G4, G5, và phần "Admin tạo booking" của G6.

Yêu cầu:
1. Danh sách hội thoại, mỗi cái hiện đúng 1 trong 4 trạng thái: Chưa trả lời, 
   Đang tư vấn, Đã chốt lịch, Hoàn thành (lấy nguyên văn từ API, không tự dịch 
   hay đổi chữ).
2. Mở 1 hội thoại, xem được nội dung, trả lời được (dùng lại cùng cơ chế gửi tin 
   nhắn đã làm ở G3, không viết trùng logic).
3. Form "kiểm tra trùng lịch" (clash check):
   - chọn ngày/giờ, người (staff), phòng
   - gọi đúng endpoint trong 04-schedule.md
   - kết quả hiện RÕ BẰNG CHỮ (không chỉ dùng màu sắc hay gạch chéo): có trùng 
     hay không, lý do cụ thể (ví dụ "Mai bận 08:00–12:00 nên 09:00 bị trùng"), 
     và gợi ý giờ trống thay thế nếu API trả về
4. Admin đề xuất 1 giờ cụ thể ngay trong khung chat — gọi endpoint tạo đề xuất 
   trong 03-chat.md, hiện ngay trong chat sau khi gửi.
5. Nút "Tạo booking":
   - chỉ enable khi API báo khách đã đồng ý giờ đề xuất (đọc trạng thái này từ 
     API, KHÔNG tự suy luận ở front-end bằng cách đếm số tin nhắn hay gì khác)
   - khi đang disable, hiện dòng chữ giải thích lý do ngay cạnh nút
   - khi bấm (đã enable): gọi API tạo booking trong 05-bookings.md, booking được 
     link với đúng conversation này, trạng thái khởi tạo "Chờ cọc 30%"
   - sau khi tạo thành công, hiện kết quả (mã booking, trạng thái) ngay, không 
     reload trang
6. Lịch tài nguyên (resource calendar): tên người/loại dịch vụ hiển thị đầy đủ, 
   KHÔNG được cắt chữ (ví dụ không để kiểu "Linh · yê…") ở bất kỳ độ rộng màn hình 
   nào — đây là lỗi brief đã nêu, bắt buộc không được lặp lại.
7. Form clash-check và form tạo booking: có <label> cho mọi input, validate trước 
   khi gửi, lỗi 400 từ API hiện đúng field, không mất dữ liệu đã nhập.
8. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: clash 
check, đề xuất giờ, tạo booking.

# Prompt 20
Đọc docs/api/05-bookings.md, docs/api/06-payments.md và docs/api/07-reminders.md 
trước khi làm bất cứ việc gì.

Tôi đính kèm booking.html (file PA#2 cũ) làm tham khảo bố cục màn "Lịch chụp của 
tôi" — chỉ tham khảo bố cục/nhãn, không copy dữ liệu cứng.

Nhiệm vụ: route /my-bookings (danh sách) và /my-bookings/:id (chi tiết), cho role 
Customer, phục vụ G7. Route /payment/test cũng làm trong bước này.

Yêu cầu:
1. /my-bookings: danh sách booking của khách đang đăng nhập, mỗi cái hiện đúng 
   1 trong các trạng thái: Chờ cọc 30% (có thể hiện kèm "Đã thống nhất lịch · 
   Chờ cọc 30%"), Đã đặt lịch, Hoàn thành — lấy nguyên văn từ API.

2. /my-bookings/:id: chi tiết 1 booking — gói, các mốc giờ đã thống nhất (ví dụ 
   makeup 13:00–14:00, chụp 14:00–16:00), giá, tiền cọc 30%, tiền còn lại 70%. 
   Tất cả lấy từ API, không hardcode số nào.

3. Nút "Thanh toán cọc 30%" chỉ hiện (không disable) khi trạng thái đang là Chờ 
   cọc 30%. Bấm vào: gọi đúng endpoint tạo payment trong 06-payments.md, rồi điều 
   hướng sang /payment/test theo đúng format response (ví dụ nếu response trả về 
   paymentId thì truyền qua query hoặc param, đọc kỹ contract để biết).

4. Route /payment/test:
   - hiện rõ ràng dòng chữ "Đây là trang thanh toán thử nghiệm (test gateway)"
   - có 2 nút: "Thanh toán thành công" / "Thanh toán thất bại"
   - bấm 1 trong 2 → gọi đúng endpoint xác nhận kết quả thanh toán trong 
     06-payments.md, rồi điều hướng về lại đúng /my-bookings/:id
   - nếu thành công: booking chuyển trạng thái "Đã đặt lịch" (đọc từ response, 
     không tự gán ở front-end)
   - nếu thất bại: booking vẫn "Chờ cọc 30%", hiện thông báo lỗi rõ ràng trên 
     trang chi tiết booking

5. Trong /my-bookings/:id, hiện thêm danh sách nhắc lịch (reminders) của booking 
   này từ 07-reminders.md: thời điểm gửi, kênh gửi, trạng thái email (ví dụ 
   "Đã gửi") — lấy đúng từ API.

6. Đủ 3 trạng thái cho mọi khối dữ liệu: đang tải, lỗi + nút Thử lại (không reload 
   trang), rỗng (chưa có booking nào / chưa có nhắc lịch nào).

7. Route /payment/test không cần có trong menu điều hướng chính — chỉ vào được 
   bằng cách bấm nút thanh toán từ booking, vì nó là route "chỉ tồn tại sau G7" 
   (nếu gõ URL trực tiếp mà không có paymentId hợp lệ, hiện thông báo rõ ràng, 
   không phải màn trắng).

8. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: tạo 
payment, xác nhận kết quả payment, lấy danh sách reminders.

# Prompt 21
Đọc docs/api/08-staff.md và phần liên quan trong docs/api/05-bookings.md (gallery/
preview) trước khi làm bất cứ việc gì.

Nhiệm vụ: route /staff/jobs (danh sách việc được giao) và /staff/jobs/:id (chi tiết 
1 việc), cho role Staff, phục vụ G8.

Yêu cầu:
1. /staff/jobs: danh sách công việc được giao cho nhân viên đang đăng nhập (ví dụ 
   Mai hoặc Tuấn) — khi nào, ở đâu, làm việc gì (trang điểm/chụp/edit), lấy từ 
   đúng endpoint trong 08-staff.md.

2. /staff/jobs/:id: chi tiết 1 việc. Có control cập nhật trạng thái công việc (ví 
   dụ: chưa bắt đầu → đang làm → xong), gọi đúng endpoint, cập nhật UI ngay sau 
   khi API trả lời thành công, không reload trang.

3. Form thêm ảnh preview vào gallery của booking:
   - có <label> cho input file
   - kiểm tra loại file và kích thước TRƯỚC KHI gửi, theo đúng giới hạn ghi trong 
     contract (ví dụ chỉ nhận .jpg/.png, tối đa X MB) — nếu sai, hiện lỗi ngay, 
     không gửi request
   - sau khi gửi thành công, ảnh mới hiện ngay trong danh sách preview của booking 
     đó (từ response API, không cần gọi lại toàn bộ danh sách nếu response đã trả 
     về đủ dữ liệu)
   - nút gửi disable trong lúc đang chờ API, không cho gửi 2 lần

4. Đủ 3 trạng thái cho mọi khối dữ liệu: đang tải, lỗi + nút Thử lại (không reload 
   trang), rỗng (chưa có việc nào được giao).

5. Chỉ nhân viên được giao đúng việc đó mới xem/sửa được — nếu cố mở /staff/jobs/:id 
   của người khác (không phải mình), hiện thông báo không có quyền, không hiện dữ 
   liệu của người khác.

6. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: lấy danh 
sách việc, cập nhật trạng thái việc, thêm ảnh preview.

# Prompt 22
Đọc docs/api/05-bookings.md (phần gallery/photo selection) và docs/api/06-payments.md 
trước khi làm bất cứ việc gì.

Nhiệm vụ: route /gallery/:bookingId cho role Customer, phục vụ G9. Tái sử dụng 
route /payment/test đã làm ở bước G7, không viết lại từ đầu.

Yêu cầu:
1. Hiện danh sách ảnh preview (do Staff đã thêm ở bước G8) trong booking này, lấy 
   từ API — không hardcode bất kỳ ảnh nào.

2. Cho khách chọn ảnh để edit (tick chọn/bỏ chọn), GIỚI HẠN đúng số lượng mà gói 
   cho phép — số này (ví dụ 30 với Gói Tốt nghiệp Premium) phải đọc từ API, không 
   viết cứng số 30 trong code. Khi đã chọn đủ số tối đa, các ảnh chưa chọn bị 
   disable kèm ghi chú "đã chọn đủ X/X ảnh".

3. Nút "Xác nhận chọn ảnh" gọi đúng endpoint lưu lựa chọn, cập nhật trạng thái 
   ngay sau khi API trả lời, không reload trang.

4. Sau khi đã chọn ảnh, hiện nút "Thanh toán 70% còn lại" — bấm vào dẫn tới cùng 
   cơ chế /payment/test đã làm ở G7 (gọi API tạo payment cho khoản 70%, điều 
   hướng sang /payment/test, xử lý thành công/thất bại y như đã làm, không viết 
   lại logic mới).

5. Khi API báo đã có link file cuối (do Admin thêm ở bước G10 sau này — ở bước 
   này bạn chỉ cần đọc trường đó từ response, không cần tạo link), hiện nút 
   "Nhận ảnh". Trước khi có link file cuối, nút này disabled kèm ghi chú lý do.

6. Bấm "Nhận ảnh" → gọi đúng endpoint, booking chuyển trạng thái "Hoàn thành" 
   (đọc từ response API).

7. Đủ 3 trạng thái cho mọi khối dữ liệu: đang tải, lỗi + nút Thử lại, rỗng (chưa 
   có ảnh preview nào — hiện thông báo "Studio chưa thêm ảnh preview", không phải 
   màn trắng).

8. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: lấy ảnh 
preview, lưu ảnh đã chọn, lấy link file cuối, xác nhận nhận ảnh.

# Prompt 23
Đọc docs/api/05-bookings.md và docs/api/04-schedule.md trước khi làm bất cứ việc gì.

Nhiệm vụ: route /admin/bookings (danh sách) và /admin/bookings/:id (chi tiết), cho 
role Admin, phục vụ G10. Tái sử dụng logic clash-check đã làm ở bước G5 (route 
/chat/:conversationId của Admin) — không viết lại component/logic clash-check từ 
đầu, trích ra thành component dùng chung nếu hợp lý.

Yêu cầu:
1. /admin/bookings: danh sách toàn bộ booking, mỗi cái hiện trạng thái (Chờ cọc 
   30%, Đã đặt lịch, Hoàn thành) và trạng thái thanh toán (đã cọc/chưa cọc/đã 
   thanh toán đủ) — lấy nguyên văn từ API.

2. /admin/bookings/:id: chi tiết 1 booking — thông tin khách, gói, giờ, giá, trạng 
   thái thanh toán.

3. Sửa booking (đổi giờ):
   - khi Admin chọn giờ mới, BẮT BUỘC gọi lại API clash-check (dùng lại component/
     logic đã có từ G5) trước khi cho xác nhận lưu
   - nếu giờ mới bị trùng, hiện rõ bằng chữ lý do trùng, chặn không cho lưu
   - nếu giờ mới hợp lệ, cho xác nhận → gọi API cập nhật booking, hiện kết quả 
     ngay không reload trang

4. Hủy booking: nút hủy có xác nhận (ví dụ dialog "bạn chắc chắn muốn hủy?"), gọi 
   đúng endpoint, cập nhật trạng thái ngay sau khi API trả lời.

5. Thêm link file cuối:
   - input dạng URL, validate đúng định dạng URL trước khi gửi
   - gọi đúng endpoint lưu link file cuối vào booking
   - sau khi lưu, hiện ngay link đó trong trang chi tiết

6. Đủ 3 trạng thái cho mọi khối dữ liệu: đang tải, lỗi + nút Thử lại, rỗng (chưa 
   có booking nào).

7. Form sửa booking và form thêm link: có <label> mọi input, validate trước khi 
   gửi, lỗi 400 từ API hiện đúng field, dữ liệu đã nhập không mất khi lỗi.

8. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: cập nhật 
booking (đổi giờ), hủy booking, thêm link file cuối.

# Prompt 24
Đọc docs/api/09-admin.md trước khi làm bất cứ việc gì.

Nhiệm vụ: route /admin/accounts và /admin/settings, cho role Superadmin, phục vụ 
G11.

Yêu cầu:
1. /admin/accounts:
   - danh sách tài khoản Admin hiện có, lấy từ đúng endpoint trong 09-admin.md
   - form tạo tài khoản Admin mới: tên, email, password — validate theo đúng giới 
     hạn trong contract TRƯỚC khi gửi (định dạng email, độ dài password tối thiểu...)
   - có <label> cho mọi input
   - nếu API trả lỗi 400, hiện lỗi đúng field, dữ liệu đã nhập không mất
   - sau khi tạo thành công, tài khoản mới hiện ngay trong danh sách, không reload 
     trang
   - nút gửi disable trong lúc đang chờ API, không cho gửi 2 lần

2. /admin/settings:
   - form hiện giá trị hiện tại lấy từ API: giờ mở cửa (ví dụ từ-đến), thời điểm 
     gửi nhắc lịch (bao nhiêu giờ trước buổi chụp sớm nhất)
   - validate trước khi lưu (ví dụ giờ đóng phải sau giờ mở, số giờ nhắc lịch phải 
     là số dương)
   - lưu qua đúng endpoint, hiện thông báo lưu thành công, giá trị cập nhật ngay 
     trên form

3. Đủ 3 trạng thái cho mọi khối dữ liệu: đang tải, lỗi + nút Thử lại, rỗng (chưa 
   có tài khoản Admin nào ngoài chính Superadmin).

4. Chỉ role Superadmin truy cập được 2 route này — route guard đã có từ Bước 1, 
   kiểm tra lại nó vẫn hoạt động đúng ở đây.

5. Không sửa file trong docs/api/ hoặc mock/. Nếu thiếu endpoint, liệt kê và dừng 
   lại hỏi tôi.

Sau khi xong, cho tôi biết chính xác endpoint (method+path) bạn gọi cho: lấy danh 
sách admin, tạo admin mới, lấy cài đặt hệ thống, lưu cài đặt hệ thống.

# Prompt 25
Fix a bug in `client/` where clicking the site name/logo ("GradStudio") to return to the home route (`/`) after logging in causes the header to revert to showing the "Đăng nhập" button, even though the user's session (`user` and `token` in `AuthContext`) is still active and navigating to protected role routes still works.

Investigate and fix the root cause:
1. Check the Header/Navbar component, the Home page (`/`), and `AuthContext`:
   - Ensure the Home page (`/`) uses the exact same shared Header/layout connected to `useAuth()` rather than a separate unauthenticated header.
   - Ensure clicking the brand/site name uses React Router's `<Link to="/">` (renders `<a href="/">` without a full page reload) instead of a raw anchor tag or `window.location`.
   - Ensure `AuthContext` reliably exposes the authenticated `user` and `token` on public routes like `/` as well as protected routes (including after a direct reload).
2. When logged in, the header on `/` must display the current user's name/role, navigation link(s) to their role home, and the "Đăng xuất" action—matching all other screens.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Keep semantic HTML and responsive rules intact (at 360px, 768px, and 1280px, no horizontal scroll, interactive header links/buttons >= 44px tall on mobile).
- Keep the diff minimal and focused only on fixing this header/auth state issue.

# Prompt 26
Fix a UI compliance issue in `client/` per the GradStudio "Fix these" rules ("Things that lead nowhere"): remove the non-functional "Xem đường đi" button/link on the right side of the Footer.

Requirements:
1. Locate the Footer component (and any shared layout where it renders) and completely remove the non-working "Xem đường đi" button/link on the right side.
2. While in the Footer (and any studio location card), check for any other dead links (`href="#"`, empty `onClick`, or links/buttons that lead nowhere) and remove them or replace them with plain static text if informational, so zero dead links remain.
3. Adjust the footer's flex/grid spacing so the remaining content stays clean, aligned, and balanced across 360px, 768px, and 1280px viewports with no horizontal scroll.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Maintain valid semantic HTML (`<footer>`, no skipped heading levels, interactive items >= 44px tall at 360px).
- Keep the diff minimal and focused only on this fix.

# Prompt 27
Fix a CSS color-contrast bug in `client/` on the Admin Bookings Management screen ("Quản lý lịch đặt", `/admin/bookings` — covering both the bookings list view and the booking detail view/panel): when the user's device/browser is set to Dark Mode (`prefers-color-scheme: dark`), global CSS rules turn headings, customer names, and text into a near-white color even though the page and card backgrounds remain light, making the text nearly invisible.

Requirements:
1. Inspect global stylesheets (`client/src/index.css`, `client/src/App.css`, and any shared/component CSS) as well as the Admin Bookings list and detail components for `prefers-color-scheme: dark` or `color-scheme: light dark` rules overriding text or heading colors.
2. Standardize the app on a light color scheme (`color-scheme: light`) and remove or override dark-mode text color rules so headings, customer names, metadata, and table/card text never switch to light/white text on light surfaces.
3. Explicitly ensure high-contrast dark text colors on `/admin/bookings` (both the bookings list and the booking detail view) so every heading, customer name, status, and label is clearly readable whether the OS is in light mode or dark mode.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Keep all existing routes, API calls, state logic, semantic HTML, and responsive layouts (360px, 768px, 1280px) unchanged.
- Keep the diff minimal and focused only on fixing this CSS contrast/dark-mode issue.

# Prompt 28
Fix an authentication and logout flow bug in `client/` (`AuthContext`, route guards, and `Login` page):
Currently, clicking "Đăng xuất" does not redirect the user to the home page (`/`) and fails to cleanly terminate the session. Because the user remains on a protected route during logout, the route guard intercepts the unauthenticated state, redirects to `/login` with the old protected path stored in `location.state.from`, and then forces the next login back onto that previous route—causing either an unwanted jump back to the old screen (same account) or a 403/access-denied error when signing in as a different role.

Investigate and fix all parts of this flow:
1. Complete Session Cleanup on Logout (`AuthContext`):
   - Ensure `logout()` completely clears `user` and `token` in React state AND removes all persisted auth keys from `localStorage` / `sessionStorage` (so reloading or navigating never re-hydrates the old session). If `docs/api/` defines a logout endpoint, call it safely before/while clearing client state, without blocking local cleanup if it fails.
2. Redirect to `/` Immediately on Logout (Avoid Route-Guard Interception):
   - When the user clicks "Đăng xuất" from any page (including protected role routes), navigate directly to `/` (`navigate('/', { replace: true })`) cleanly without letting `ProtectedRoute` capture the previous route into `location.state.from`.
   - After logout, the user must land on `/` in a clean unauthenticated state (showing the "Đăng nhập" button in the header).
3. Safe Post-Login Redirect (`Login.jsx` & Route Guards):
   - When signing in normally from `/login` (with no pending deep-link), always redirect the user to the home route of their newly signed-in role.
   - Preserve the rubric requirement where an unauthenticated visitor opening a protected URL directly is sent to `/login` and returned after sign-in—EXCEPT add a role compatibility check: if `location.state?.from` belongs to a role that the newly signed-in user does NOT have permission to access, ignore `from` and redirect to the new user's own role home instead of sending them into a 403 access-denied screen.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Ensure every request after sign-in attaches `Authorization: Bearer <token>`, and no request after logout sends a stale token.
- Keep semantic HTML and responsive rules intact across 360px, 768px, and 1280px.
- Keep the diff minimal and focused only on fixing this logout/session/redirect bug.

# Prompt 29
Fix a post-login redirect bug in `client/` (`Login.jsx` and route guard / role routing config):
Currently, when an unauthenticated user opens a customer-only route like `/my-bookings`, gets redirected to `/login`, and then signs in with an Admin account (`thao`), the app redirects them back to `/my-bookings` and displays "Bạn không có quyền truy cập trang này" instead of sending them to the Admin destination (`/admin/bookings`).

Requirements:
1. Check how `ProtectedRoute` / route guards pass the intended destination to `Login.jsx` (e.g., `location.state?.from` or search params) and how role-to-route permissions are defined across the app.
2. Before redirecting to the saved `from` path after a successful login, verify whether the newly authenticated user's `role` is permitted to access that path:
   - If the `from` path IS allowed for the user's role (e.g., visiting `/my-bookings` while signed out and then signing in as `customer` `linh`), redirect to that `from` path as required by G2.
   - If there is no `from` path OR the `from` path is NOT allowed for the user's role (e.g., visiting `/my-bookings` while signed out and then signing in as `admin` `thao`), ignore the incompatible `from` path and redirect directly to that role's default home route (for `admin`, redirect to `/admin/bookings`).
3. Ensure the Admin role's default landing/home route is consistently `/admin/bookings` across `Login.jsx` and role-redirect helpers.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Keep semantic HTML, existing API calls, and responsive rules (360px, 768px, 1280px) intact.
- Keep the diff minimal and focused only on fixing this role-aware post-login redirect logic.

# Prompt 30
Fix a low-severity UI messaging bug in `client/` on the Staff job detail page:
When opening a Staff job detail route directly while the mock server is running in `MOCK_MODE=empty`, the API returns HTTP `200` with an empty list (`[]`), and the page currently displays "Bạn không có quyền xem hoặc cập nhật công việc này." This misleads the user into thinking they lost permissions when the list is simply empty.

Requirements:
1. Inspect the Staff job detail component (and any related hook/API call for staff jobs) to see how it handles the API response and resolves the requested job ID.
2. Distinguish between actual permission errors, empty responses, and missing items:
   - **HTTP 403 from the API**: Keep displaying the permission error message ("Bạn không có quyền xem hoặc cập nhật công việc này.").
   - **HTTP 200 with an empty list (`MOCK_MODE=empty`, e.g., 0 jobs returned)**: Render a clear Empty State message (e.g., "Hiện chưa có công việc nào được giao." / "Danh sách công việc hiện đang trống.") instead of a permission error, along with a `<Link>` back to the Staff jobs list.
   - **HTTP 200 with a non-empty list where the requested job ID is not found (or HTTP 404 from the API)**: Render a clear Not-Found message (e.g., "Không tìm thấy công việc yêu cầu.") with a `<Link>` back to the Staff jobs list, rather than a permission error.
3. Preserve all existing `loading` and `error` (with Retry button) states when `MOCK_MODE=slow` or `MOCK_MODE=error` is active.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Maintain valid semantic HTML (single `<h1>`, `<Link>`/`<a href>` for navigation, `<button>` for actions) and responsive layouts at 360px, 768px, and 1280px.
- Keep the diff minimal and focused only on this fix.

# Prompt 31
Make two targeted UI/semantic refinements in `client/`:

1. Responsive (`Admin` conversation list preview text):
   - In the Admin chat/conversation list sidebar/panel, remove the two-line clamp (`line-clamp-2` / `-webkit-line-clamp: 2` / height truncation) on the message preview snippet so the preview text wraps and displays in full without truncation across desktop (`1280px`) and other breakpoints (`768px`, `360px`), with no horizontal overflow.

2. Semantic landmarks (`/login` page):
   - On the `/login` screen, wrap the "Về trang chủ" link (`<Link to="/">`) inside a `<nav aria-label="...">` landmark (within `<header>` or above `<main>`), ensuring the `/login` page includes `<header>`, `<nav>`, and `<main>` landmarks while keeping a single `<h1>` and `>= 44px` tap target height at `360px`.

Constraints (strict):
- Do NOT modify anything in `docs/api/` or `mock/`.
- Do NOT install any new packages.
- Keep all existing routes, auth logic, and API calls unchanged.
- Keep the diff minimal and focused only on these two changes.
