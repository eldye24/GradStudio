# GradStudio — Backend PA#4

Hướng dẫn chạy và kiểm tra backend PA#4. API contract nằm trong [docs/api/README.md](docs/api/README.md); quy tắc làm việc nằm trong [AGENTS.md](AGENTS.md). Prompt và nhật ký sử dụng AI được lưu riêng tại `brief.md` và `AI-LOG.md`.

## 1. Thành viên

| Họ tên | Mã số sinh viên |
| --- | --- |
| Nguyễn Hoàng Nam | 24120097 |

## 2. Cách chạy

### Môi trường và cấu trúc

- Node.js 22, Express 5, JavaScript ES modules; PostgreSQL 17, kết nối qua `pg`.
- `src/app.js` tạo ứng dụng; `src/server.js` kiểm tra kết nối DB và mở cổng trên `0.0.0.0` theo `PORT`.
- `src/config/env.js` tập trung đọc cấu hình; routes, services, middleware và data access nằm trong `src/`.
- Schema nằm trong `server/db/migrations/`; dữ liệu mẫu nằm trong `server/db/fixtures/`; test nằm trong `server/test/`.
- Endpoint hiện có: auth (01), catalog (02), chat/proposals (03), schedule (04), booking (05), payment checkout/callback/session (06), GET reminders và SMTP command (07), Staff list/update và upload/đọc preview riêng tư G8 (08), quản lý tài khoản Admin và cài đặt Superadmin (09). Booking bao gồm chọn ảnh, đổi/hủy và giao nhận ảnh. Các giới hạn kiểm chứng và thông tin còn thiếu được liệt kê ở mục 10.

### Cài đặt, seed và khởi động

Chạy từ thư mục repository, với PostgreSQL 17 đang hoạt động và một database riêng đã được tạo:

```powershell
Set-Location server
npm.cmd ci --ignore-scripts
# Chỉ copy khi chưa có .env; sau đó điền DATABASE_URL và JWT_SECRET cục bộ.
if (!(Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
npm.cmd run seed
npm.cmd start
```

Trên hệ điều hành khác dùng `npm` thay `npm.cmd` và lệnh chuyển thư mục tương ứng. Dùng Node 22 theo môi trường chấm; đường dẫn cài Node trên máy phát triển không phải điều kiện của dự án.

`npm run seed` áp dụng migrations 001/002 và khôi phục cùng trạng thái demo trên database trống hoặc đã seed. **Dừng server trước khi seed; seed sẽ thay dữ liệu ứng dụng**, không dùng lệnh này để nâng cấp một database cần giữ các booking mới. Startup không tự seed/reset. Thay đổi migration đã áp dụng bị từ chối theo checksum; nâng cấp schema phải thêm migration mới.

Seed chỉ reset các bảng GradStudio được quản lý, không dùng CASCADE; dữ liệu hoặc FK ngoài phạm vi có thể làm seed từ chối và rollback. File preview mẫu được lưu trong namespace riêng có marker. Database và filesystem không có transaction chung; sự cố đúng lúc commit có thể cần phục hồi storage thủ công.

### Chạy test

Trong một terminal khác, từ `server/`:

```powershell
npm.cmd test
```

Test dùng PostgreSQL thật, tự chuẩn bị schema/fixture và không cần seed thủ công. Nếu không có `DATABASE_URL` từ môi trường ngoài, test dùng URL local trong `.env` với tên database thêm `_test`; cần tạo database đó trước. Nếu có `DATABASE_URL` từ môi trường ngoài, test dùng đúng URL được cấp, không yêu cầu hậu tố tên. **URL truyền cho test phải trỏ database dùng riêng cho kiểm thử**, vì một số test reset dữ liệu ứng dụng. Không chạy nhiều suite đồng thời trên cùng database. Test dùng storage tạm riêng.

### Biến môi trường

`server/.env` được đọc theo vị trí module. Giá trị từ môi trường ngoài ưu tiên hơn `.env`. Không commit `.env` hoặc credentials thật.

| Biến trong `.env.example` | Ý nghĩa và trạng thái |
| --- | --- |
| `PORT` | Cổng HTTP, số nguyên 1–65535; mặc định 3001 nếu thiếu. API dưới `/api`. |
| `DATABASE_URL` | Bắt buộc; URL PostgreSQL gồm host và tên database, nguồn duy nhất để kết nối DB. Thay credential placeholder trước khi chạy. |
| `JWT_SECRET` | Bắt buộc, không rỗng hoặc chỉ khoảng trắng; không có secret mặc định. |
| `UPLOAD_DIR` | Seed và API dùng chung thư mục private; đường dẫn tương đối tính từ `server/`, mặc định runtime `uploads`, phải ngoài `src/` (kiểm tra cả realpath). Seed yêu cầu khai báo biến, dùng namespace `gradstudio-managed/`; API dùng `batch-<random>/` và tên file UUID. Không expose static. |
| `APP_NOW` | Timestamp ISO có offset, ví dụ `2026-10-23T14:00:00+07:00`; dùng cho timestamp chat/proposal/booking và due/sentAt reminder. Bỏ trống dùng thời gian thật. Attempt audit dùng clock_timestamp thực; JWT và createdAt/expiresAt/processedAt của payment dùng thời gian thực; schedule không cấm ngày quá khứ/cùng ngày. |
| `VNP_TMN_CODE` | Mã merchant sandbox được cấp, đúng 8 ký tự chữ/số; checkout snapshot vào session. Điền credential thật chỉ trong `.env` cục bộ. |
| `VNP_HASH_SECRET` | Khóa HMAC-SHA512 server-only, giữ nguyên UTF-8 được cấp, không fallback. Không đưa vào URL, JSON hoặc log. |
| `VNP_URL` | Bắt buộc chính xác `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html`. |
| `VNP_RETURN_URL` | Bắt buộc chính xác `http://localhost:4173/payment/vnpay-return`; khác đường dẫn kết quả local của booking. |
| `SMTP_HOST` | SMTP host; ví dụ Mailpit local `127.0.0.1`. Chỉ runner yêu cầu; thiếu SMTP không chặn các API khác. |
| `SMTP_PORT` | Cổng SMTP 1–65535; Mailpit `1025`. Cổng 465 dùng TLS ngay; các cổng khác dùng STARTTLS khi server hỗ trợ. |
| `SMTP_USER` | Tài khoản SMTP; để trống cùng SMTP_PASS cho Mailpit không yêu cầu đăng nhập. |
| `SMTP_PASS` | Mật khẩu server-only; khai báo cùng SMTP_USER hoặc bỏ cả hai. Không ghi credential vào log/response. |
| `MAIL_FROM` | Địa chỉ người gửi, ví dụ `GradStudio <reminders@gradstudio.test>`; runner yêu cầu giá trị không rỗng và không chứa CR/LF. |

Không có CORS middleware nên không đọc `CORS_ORIGIN`. SMTP được đọc tập trung trong config, validate khi chạy command.

### HTTP và frontend

Lỗi dùng chung envelope `{ "error": { "code": "...", "message": "...", "details": [] } }`; lỗi theo field có `{field,message}` trong `details`. JSON hỏng trả 400, JSON vượt 100 KiB trả 413, route không tồn tại trả 404; lỗi nội bộ không trả stack trace. Startup kiểm tra DB trước khi listen; SIGINT/SIGTERM đóng HTTP và pool có thời hạn.

Client gọi `/api` tương đối. Vite dev/preview hiện proxy tới `http://localhost:3001`; chạy Express ở cổng này và không chạy mock chiếm cùng cổng. Từ `client/`, chạy dev bằng `npm.cmd run dev`, hoặc build/preview bằng `npm.cmd run build` rồi `npm.cmd run preview`; mở `http://localhost:4173`. Cả dev và preview dùng cổng 4173 với `strictPort: true`, không chạy đồng thời; nếu cổng bận, Vite báo lỗi và không tự chuyển cổng. Không tự dừng process khác đang chiếm cổng. Phiên đăng nhập ở localhost:5173 không được chia sẻ với localhost:4173; cần đăng nhập lại. Luồng thanh toán frontend được mô tả trong FRONTEND.md; các việc còn lại được ghi ở mục 10.

## 3. Tài khoản demo

Các tài khoản dưới đây được seed với mật khẩu **`password123`**; database chỉ lưu hash bcrypt. Đây là tài khoản demo, không phải thông tin sandbox thanh toán.

| Tên trong ví dụ | Email | Vai trò / dữ liệu |
| --- | --- | --- |
| `linh` | linh@gradstudio.test | Customer — Nguyễn Thúy Linh |
| `customer2` | customer2@gradstudio.test | Customer khác, có hội thoại riêng |
| `han` | han@gradstudio.test | Customer — Hân, có đề xuất pending riêng |
| `thao` | thao@gradstudio.test | Admin — Thảo |
| `mai` | mai@gradstudio.test | Staff — makeup; bận 24/10/2026, 08:00–12:00 |
| `tuan` | tuan@gradstudio.test | Staff — photography và editing |
| `staff3` | staff3@gradstudio.test | Staff không được giao các booking mẫu của Linh |
| `superadmin` | superadmin@gradstudio.test | Superadmin |

Seed có GS-1023, GS-1025 và GS-1027 với các trạng thái độc lập theo [README mục 7](docs/api/README.md#7-independent-example-fixtures). GS-1024, conv_1024 và prop_1024_1 chưa tồn tại trên seed mới; tạo theo các request prerequisite trong contract 05: Linh inquiry → Thảo proposal → Linh accepted → Thảo POST booking. HTTP test đã chứng minh tạo GS-1024 và đọc lại qua app/pool mới, không seed lại.

## 4. Mô hình dữ liệu

Schema `gradstudio` gồm 20 bảng nghiệp vụ; `schema_migrations` lưu version/checksum. Chi tiết cột, FK, CHECK và index nằm trong [001_initial.sql](server/db/migrations/001_initial.sql) và [002_package_extras.sql](server/db/migrations/002_package_extras.sql).

| Bảng | Trường chính và quan hệ |
| --- | --- |
| `users` | `id`, `full_name`, `email`, `password_hash`, `role`, `active`, `staff_specialties`; email duy nhất không phân biệt hoa thường. |
| `services` | `id`, `service_type`, `starting_price`, `price_unit`, `sort_order`. |
| `packages` | Thuộc service; giá, thời lượng, số ảnh chỉnh, phần trăm cọc, `includes`, `available_extras` JSONB có thứ tự. |
| `gallery_items` | Thuộc service; URL ảnh portfolio công khai, tiêu đề, alt và tên người chụp. |
| `reviews` | Thuộc package; tên khách, rating, comment và thời điểm. |
| `resources` | Tài nguyên nhân viên qua `staff_user_id`, hoặc phòng qua `room_name`. |
| `studio_settings` | Một hàng; giờ thường/cuối tuần và số giờ nhắc trước lịch. |
| `conversations` | Thuộc customer; trạng thái, inquiry hiện tại, timestamps; tối đa một thread Chưa trả lời/Đang tư vấn mỗi customer. |
| `messages` | Thuộc conversation và sender; loại text/inquiry/proposal, snapshot inquiry, proposal ID và thứ tự tin nhắn. |
| `schedule_proposals` | Thuộc conversation; lịch makeup/chụp, nhân viên/phòng, note, trạng thái và phản hồi; tối đa một proposal pending/accepted mỗi conversation. |
| `bookings` | Duy nhất theo conversation/proposal; snapshot gói/giá/lịch, người được giao, trạng thái và thông tin giao ảnh. |
| `resource_intervals` | Tài nguyên, ngày, giờ bắt đầu/kết thúc; lịch bận độc lập hoặc reservation gắn booking và segment. |
| `staff_tasks` | Thuộc booking và assignee; makeup/photography/editing, lịch và trạng thái. Editing không có giờ/phòng. |
| `preview_photos` | Thuộc booking; storage key, tên gốc, MIME, kích thước, người tải và thứ tự hiển thị. |
| `photo_selections` | Booking và ảnh được chọn; FK ghép buộc ảnh thuộc đúng booking, lưu position. |
| `payment_sessions` | Booking/phase, reference VNPay, merchant, số tiền, trạng thái, hạn và kết quả xử lý lưu lại; tối đa một session pending mỗi booking. |
| `payment_evidence` | Booking/session/phase, nguồn bằng chứng, dữ liệu provider và số tiền áp dụng; ngăn áp dụng trùng phase/transaction. |
| `reminders` | Booking, occurrence, người nhận, mốc sớm nhất, giờ gửi, nội dung, `is_current` và trạng thái email. |
| `reminder_attempts` | Thuộc reminder; run ID, thời điểm thử, outcome và SMTP message ID. |
| `id_counters` | Namespace và số tiếp theo; chat cấp ID trong transaction, bỏ qua ID fixture đã tồn tại. |

Tiền lưu số nguyên VND; ngày/giờ lịch theo `Asia/Ho_Chi_Minh`, giờ không có giây; timestamp lưu `timestamptz`. Dữ liệu thanh toán đã trả và email đã gửi trong seed là lịch sử demo được khai báo, không chứng minh tích hợp VNPay/SMTP.

## 5. Quy tắc và cách kiểm chứng

Mỗi kiểm tra C1–C13 bắt đầu bằng seed mới, không chạy nối tiếp trên dữ liệu của kiểm tra trước. Dừng server trước khi seed rồi khởi động lại. Dùng base URL `http://localhost:3001`. Đường dẫn `src/` và file test trong bảng tính từ `server/` và `server/test/`.

Các request có `{{token:ten}}` dùng JWT thật lấy từ đăng nhập tài khoản tương ứng ở mục 3. Thay placeholder trước khi gửi; không gửi nguyên dấu ngoặc. Phản hồi lỗi dùng dạng `{ "error": { "code": "...", "message": "...", "details": [] } }`.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{"email":"linh@gradstudio.test","password":"password123"}
```

Kỳ vọng 200; lưu trường `token` thành `{{token:linh}}`. Đăng nhập các vai trò khác bằng cùng request và đổi email.

Bảng dưới dẫn tới các bước kiểm tra ngay sau bảng. Test tự động chạy bằng `npm test` trên database riêng theo mục 2.

| Quy tắc | Nơi thực thi / trạng thái hiện tại | Test chứng minh | Request hoặc kiểm tra |
| --- | --- | --- | --- |
| R1 — Trùng lịch | `src/services/schedule.js`, `src/db/schedule.js`; chat dùng lại kiểm tra này. Kiểm tra từng người/phòng với khoảng nửa mở; chờ cọc/hủy không chặn lịch, reservation đã xác nhận có chặn. | `schedule.test.js`: `R1 Mai at 09:00 and contract example 1 name the busy interval and include the afternoon alternative`; `R1 confirmed booking intervals block, waiting/cancelled do not; exclusion affects only its booking`. | C1; các ví dụ độc lập trong contract 04. |
| R2 — Khách đồng ý trước tạo booking | `src/services/bookings.js`, `src/db/bookings.js`: proposal active accepted, conversation duy nhất; transaction theo lock order customer/conversation/proposal của chat. | `bookings.test.js`: `R2 R3 S1 S4 booking create/read on isolated PostgreSQL`. `bookings.test.js`: pending/rejected/expired/foreign proposal; accepted tạo GS-1024; hai thứ tự race với thay proposal; hai POST chỉ một thành công; rollback counter/liên kết. | C5; prerequisites và POST trong contract 05. |
| R3 — Server tính tiền | `src/services/bookings.js`, `src/db/bookings.js`; Booking snapshot gói/giá đọc từ PostgreSQL; BigInt tính tổng/cọc làm tròn VND/còn lại, từ chối vượt safe integer. Không có payment mutation. | `bookings.test.js`: `R3 full create/detail contract, ignored overrides and no slot/tasks/reminders/payments or history edits`. `bookings.test.js`: giá mẫu 1800000/540000/1260000, bỏ qua overrides, kỷ yếu/count/rounding, catalog đổi không sửa lịch sử, held/late payment evidence và lỗi thanh toán mới nhất. | C5; POST/list/detail contract 05. |
| R4 — Cọc mới giữ lịch | `src/services/payment-settlement.js`, `src/db/payment-settlement.js`; Callback xác nhận cọc trong transaction; khóa tài nguyên rồi đọc lại lịch; slot bị chiếm thì bảo lưu cọc, không giữ lịch/giao việc/tạo reminder. | `payment-callback.test.js`: `R4 R8 S1 S4 authenticated callback settlement on real PostgreSQL (local returns only)`. `payment-callback.test.js`: free/held deposit, hai owner tranh slot, quan sát resource-lock wait, replay và rollback. | C7 bên dưới; HTTP proof local PostgreSQL và nghiệm thu sandbox do người thực hiện xác nhận tại mục 8. |
| R5 — Chọn ảnh | `src/services/bookings.js`, `src/db/bookings.js`; `PUT /api/bookings/{bookingId}/selected-photos`. Customer sở hữu booking lưu danh sách preview có thứ tự trong giới hạn gói. Khóa lựa chọn khi khoản 70% đã áp dụng. | `photo-selection.test.js`: `R5 photo selection through HTTP on isolated PostgreSQL`. `photo-selection.test.js` kiểm tra API, checkout từ lựa chọn vừa lưu, rollback và hai thứ tự với settlement. | [C9](#c9--kiểm-tra-r5-từ-seed-mới) và contract 05. |
| R6 — Thứ tự hoàn thành | `src/services/bookings.js`, `src/db/bookings.js`, `src/services/staff.js`; Gắn link yêu cầu booking Đã đặt lịch, khoản 70% đã áp dụng và Chỉnh ảnh Hoàn thành. Khách sở hữu booking xác nhận nhận ảnh sau khi có link. Khi xác nhận, booking và hội thoại cùng chuyển Hoàn thành trong một transaction. | `final-delivery.test.js`: `R6 final delivery through Express and PostgreSQL`. `staff.test.js`, `preview-read.test.js` và `final-delivery.test.js` bao phủ điều kiện, quyền, khóa công việc, rollback và request đồng thời. | [C8](#c8--kiểm-tra-g8-từ-seed-mới) kiểm tra cập nhật công việc, C9 kiểm tra checkout 70%, C10 kiểm tra giao nhận ảnh. |
| R7 — Đổi/hủy | `src/services/bookings.js`, `src/db/booking-schedule.js`; PATCH và cancel chỉ cho Admin, kiểm tra trạng thái, cọc, phiên thanh toán theo thời gian thực và lịch R1. Transaction cập nhật reservation/task/reminder, giữ lịch sử và dữ liệu đối soát. | `booking-management.test.js`: `R7 Admin booking management on isolated PostgreSQL`. `booking-management.test.js` có test HTTP R7 với nhánh chưa cọc, đã xác nhận, cọc bảo lưu, cạnh tranh slot và rollback. | C11; contract 05/07/08. |
| R8 — VNPay sandbox | `src/services/vnpay.js`, `src/services/vnpay-return.js`, `src/services/payment-settlement.js`; Checkout ký HMAC-SHA512; callback verify raw return/binding, settlement/reconciliation và replay bền vững; GET session. | `payment-callback.test.js`: `R8 processed conflicting canonical result and transaction reuse are bounded 409 without writes`. `payments.test.js`, `payment-callback.test.js`: local key, oracle độc lập, malformed/tampered returns, outcomes, concurrency, rollback, app/pool recreation. | C6/C7 bên dưới; người thực hiện đã xác nhận hoàn tất VNPay sandbox cho cả cọc 30% và phần còn lại 70%, xem mục 8. |
| R9 — Nhắc lịch | `routes/reminders.js`, `db/reminders.js`, `services/reminders.js`, command `src/reminders.js`; dùng occurrence/R7 hiện có. | `reminders.test.js`: `R9/S4 reminder API, delivery and R7 history`; `reminder-command.test.js`: `R9 separate commands use real SMTP, concurrent claim, refusal, retry and cleanup`. | Contract 07, C12 dưới đây; SMTP Mailpit thực tế đã kiểm chứng. |
| S1 — Injection | Truy vấn tham số tại `src/db/users.js`, `catalog.js`, `schedule.js`, `chat.js`. Chỉ xác nhận phạm vi API hiện có. | `auth.test.js`: `S1 login uses database bcrypt hashes, case-insensitive email and real-time signed JWTs for all roles`; `catalog.test.js`: `S1 catalog injection-like parameters never widen results, mutate PostgreSQL or cause 500; positive controls succeed`; `schedule.test.js`: `S1 schedule injection-like values neither widen results nor mutate any table; reads are side-effect free`; `chat.test.js`: `S1 parameterized IDs, text and filters never broaden ownership or cause 500`. | C2; request injection và positive controls trong các test tương ứng. |
| S2 — Secrets | `src/config/env.js` từ chối thiếu/rỗng JWT_SECRET; secrets local không thuộc tài liệu. | `startup.test.js`: `S2 startup requires JWT_SECRET, with a working PostgreSQL and HTTP control`. Test startup không tự chứng minh toàn bộ Git history sạch secret. | C4 gồm kiểm tra lịch sử và startup thiếu secret. |
| S3 — CORS | `src/app.js` không gắn CORS middleware; dùng proxy cùng origin. | `catalog.test.js`: `S3 real catalog returns 200 and expected data without granting cross-origin access`; PostgreSQL thật, dữ liệu fixture và HTTP 200 với origin attacker/null; không có header cho phép origin/credentials. Giữ test 404 trong `http.test.js`. | C3; kiểm thử hồi quy cho hành vi đã có, không tuyên bố test-first. |
| S4 — Quyền truy cập | `src/routes/staff.js`, `src/services/staff.js` giới hạn task cho Staff được giao. `src/routes/bookings.js`, `src/services/previews.js` giới hạn upload cho Staff được giao và quyền đọc ảnh cho Customer chủ booking, Admin hoặc Staff được giao. | `staff.test.js` — `R6 S4 list includes locked editing with exact dates, nulls and assignee scope`. `preview-upload.test.js` — `S4 authorization and booking state are checked before upload storage`. `preview-read.test.js` — `S1 S4 wrong role/ownership, tokens, cross-booking IDs and malformed paths are denied`. | C2, C5 và [C8](#c8--kiểm-tra-g8-từ-seed-mới). |
| S5 — Upload | `src/services/preview-storage.js`, `src/services/previews.js` giới hạn multipart, kiểm tra chữ ký JPEG/PNG/WebP, sinh tên lưu UUID và dọn batch lỗi. `src/routes/bookings.js` bảo vệ đường đọc ảnh và trả `Cache-Control: private, no-store`. | `preview-upload.test.js` — `S5 PNG/JPEG/WebP bytes persist with safe generated paths and incremental galleries`, `S5 invalid batches leave existing files and metadata untouched`, `S5 multipart truncation and DB failure roll back full batches and clean disk`. `preview-read.test.js` — `S4 S5 each allowed reader receives exact uploaded and seeded bytes, private headers and no public bypass`. | [C8](#c8--kiểm-tra-g8-từ-seed-mới). |

### C1 — Kiểm tra R1

Đăng nhập Thảo trên seed mới; lưu token trả về làm `{{token:thao}}`:

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{"email":"thao@gradstudio.test","password":"password123"}
```

Kỳ vọng 200, có JWT thật. Sau đó gửi:

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date":"2026-10-24","makeupSlot":{"startTime":"09:00","endTime":"10:00","staffId":"usr_mai"},"shootSlot":{"startTime":"10:00","endTime":"12:00","staffId":"usr_tuan","roomId":"room_b"}}
```

Kỳ vọng 200, `hasConflict: true`, lý do `Mai bận 08:00–12:00`, có phương án Mai 13:00–14:00 và Tuấn/Phòng B 14:00–16:00. Gửi phương án chiều đó vào cùng endpoint phải trả `hasConflict: false`. JSON đầy đủ cho hai cặp request/response nằm trong [contract 04](docs/api/04-schedule.md#additional-r1-examples). `GET /api/schedule/availability?date=2026-10-24` với token Thảo trả timeline nhất quán và không giữ chỗ.

### C2 — Kiểm tra S1 và S4 trên dữ liệu seed

Positive control public: `GET /api/catalog/services` trả 200 và danh sách gói. Request sau trả 200 với `services: []`, không mở rộng kết quả:

```http
GET /api/catalog/services?serviceType=%27%20OR%20%271%27%3D%271 HTTP/1.1
```

Trên seed mới, đăng nhập Linh và customer2 bằng endpoint auth như C1, thay email tương ứng trong mục 3. Dùng token Linh gọi `GET /api/conversations/conv_1023` phải trả 200. Cùng tài nguyên với customer2:

```http
GET /api/conversations/conv_1023 HTTP/1.1
Authorization: Bearer {{token:customer2}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error":{"code":"FORBIDDEN","message":"You do not own this conversation.","details":[]}}
```

Bỏ token trả 401. Các API từ chối không thay đổi message/proposal/counter; test S1/S4 có snapshot hoặc positive controls tương ứng. Kiểm tra chat mới, supersede/accept/reject, routing đồng thời và URL encoding nằm trong `chat.test.js`, `chat-proposal-reopen.test.js`, `chat-routing-validation.test.js`; các test tự tạo prerequisites qua API khi cần.

### C3 — Kiểm tra S3

```http
GET /api/catalog/services HTTP/1.1
Origin: http://attacker.example
```

Kỳ vọng 200 với dữ liệu catalog; không có `Access-Control-Allow-Origin: *` và không phản chiếu origin trên. Việc request nhận 200 không đồng nghĩa trình duyệt origin khác được phép đọc response.

Tự động: `node --test --test-concurrency=1 test/catalog.test.js test/http.test.js` từ `server/`. Đã đạt 15/15 trên Node 22.24.0 và PostgreSQL 17.12, database riêng `gradstudio_dev_test`. Test S3 xác nhận ID dịch vụ và giá gói từ fixture, so sánh response với request không có Origin và kiểm tra không cấp CORS cho cả `http://attacker.example` lẫn `null`. Fixtures được rollback; không thay đổi cấu hình server, contract hay assertion cũ. Test bổ sung đạt ngay vì hành vi đã được triển khai từ trước.

### C4 — Kiểm tra S2

Từ thư mục repository, tìm commit có file cấu hình thật hoặc nhắc đến secret để rà soát; kết quả tìm kiếm chỉ là danh sách cần kiểm tra, không tự chứng minh có hoặc không có secret:

```powershell
git log --all --oneline -- .env server/.env marking.env server/marking.env
git log --all --oneline -G 'JWT_SECRET|DATABASE_URL|VNP_HASH_SECRET|SMTP_PASS' -- .
```

Kiểm tra các diff liên quan và mã nguồn, không đưa giá trị secret tìm thấy vào tài liệu. Để kiểm tra startup, mở terminal riêng trong `server/`, cung cấp `DATABASE_URL` local hợp lệ qua môi trường mà không ghi credential vào Git/log, rồi chạy:

```powershell
Remove-Item Env:JWT_SECRET -ErrorAction SilentlyContinue
node src/server.js --no-env-file
```

Kỳ vọng thoát khác 0, thông báo `JWT_SECRET is required and must not be blank`, không mở cổng. `--no-env-file` ngăn `.env` nạp lại secret. Test S2 tự tạo secret test và kiểm tra thêm positive control server/DB hoạt động.

### C5 — Tạo booking sau khi khách đồng ý (R2, R3, S4)

Từ seed mới, đăng nhập Linh, Thảo và customer2 theo hướng dẫn đầu mục 5. Gửi lần lượt:

```http
POST /api/conversations HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"packageId":"pkg_grad_premium","serviceType":"Tốt nghiệp cá nhân","preferredDate":"2026-10-24","preferredStartTime":"09:00","extras":["makeup"],"initialMessage":"Mình muốn chụp tốt nghiệp có makeup ngày 24/10 lúc 09:00."}
```

Kỳ vọng 201, conversation ID `conv_1024` trên seed mới.

```http
POST /api/conversations/conv_1024/proposals HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"shootDate":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","roomId":"room_b"},"note":"Trang điểm trước, chụp sau.","changeReason":"Mai bận 08:00–12:00"}
```

Kỳ vọng 201, proposal ID `prop_1024_1`. Thử tạo booking trước khi khách đồng ý:

```http
POST /api/bookings HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId":"conv_1024","proposalId":"prop_1024_1","packageId":"pkg_grad_premium","staffAssignments":{"makeupStaffId":"usr_mai","photographerStaffId":"usr_tuan","retoucherStaffId":"usr_tuan"},"price":1,"depositAmount":1}
```

Kỳ vọng 409 `PROPOSAL_NOT_ACCEPTED`. Sau đó Linh đồng ý:

```http
POST /api/conversations/conv_1024/proposals/prop_1024_1/respond HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"decision":"accepted"}
```

Kỳ vọng 200. Gửi lại POST booking ở trên: kỳ vọng 201, GS-1024 ở trạng thái Chờ cọc 30%, tổng 1.800.000đ, cọc 540.000đ, còn lại 1.260.000đ. Các giá trị tiền tự gửi không thay đổi giá server tính; chưa giữ tài nguyên hoặc tạo việc/nhắc lịch.

```http
GET /api/bookings/GS-1024 HTTP/1.1
Authorization: Bearer {{token:customer2}}
```

Kỳ vọng 403. Đổi sang token Linh hoặc Thảo nhận 200; bỏ token nhận 401. Response đầy đủ nằm trong [contract 05](docs/api/05-bookings.md#example-r3-server-controlled-overrides-are-ignored).

### C6 — Kiểm tra checkout và xem giao dịch

Bắt đầu từ seed mới. Thực hiện đầy đủ C5 trong chính lần kiểm tra này để tạo GS-1024; không dùng dữ liệu từ lần kiểm tra trước. Cấu hình sandbox hợp lệ trong .env cục bộ.

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"bookingId":"GS-1024","phase":"deposit","amount":1}
```

Kỳ vọng 201, session có amount 540000 và URL VNPay sandbox; giá trị amount do client gửi không được dùng để đổi tiền cọc. Lưu sessionId từ response.

```http
GET /api/payments/{{sessionId}} HTTP/1.1
Authorization: Bearer {{token:linh}}
```

Kỳ vọng 200 với giao dịch đang chờ và giờ hết hạn; API không cấp lại checkout URL. Cùng GET bằng Thảo được phép; customer2 nhận 403; không token nhận 401. Gửi lại POST checkout trong hạn nhận 409 PENDING_PAYMENT_BLOCK có deadline, không tạo giao dịch mới.

`payments.test.js` kiểm tra các request hợp lệ/từ chối, tiền từ server, chữ ký với test key, thời hạn, yêu cầu đồng thời và rollback. Đây là kiểm chứng local, không thay thế thanh toán sandbox thật. Xem C9 để kiểm tra checkout 70% từ lựa chọn đã lưu.

### C7 — Kiểm tra xác minh kết quả và giữ lịch

C7 chạy độc lập: seed mới, thực hiện C5 để tạo GS-1024, rồi POST checkout như C6. Thanh toán trên VNPay sandbox rồi lấy nguyên query từ Return URL, bỏ dấu ? đầu; dùng token của Linh gửi:

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"vnpayReturnQuery":"{{rawQueryFromSandbox}}"}
```

Query phải là kết quả thật có chữ ký của cổng, không dùng chuỗi placeholder làm dữ liệu chạy thử. Kỳ vọng với cọc thành công đúng hạn và lịch còn trống: depositPaid true, booking **Đã đặt lịch**, có công việc và bản ghi nhắc lịch. Email do command R9 gửi khi occurrence đến hạn; payment callback không gửi trực tiếp.

Các tình huống cần đối chiếu với response trong contract 06:

| Thử nghiệm | Kết quả cần có |
| --- | --- |
| Gửi lại cùng kết quả, kể cả sau khi tạo lại app/pool | Kết quả đã xử lý được giữ nguyên; không nhân đôi tiền, công việc hoặc nhắc lịch. |
| Sửa/bỏ chữ ký hoặc sửa số tiền | Bị từ chối theo mã lỗi hợp đồng; không áp dụng khoản tiền sai vào booking. |
| Hủy/thất bại đã xác minh | Booking, tài nguyên và tiền đã áp dụng không đổi. |
| Lịch bị chiếm trước lúc xác minh cọc | Bảo lưu cọc, giữ trạng thái chờ và nêu lý do; không tạo reservation/công việc/nhắc lịch. |
| Tiền xác minh sau hạn | Ghi nhận riêng để đối soát, không tính vào phần đã thanh toán của booking. |
| Trả 70% hợp lệ | Cập nhật remainingPaid, không tự hoàn thành booking. |

`payment-callback.test.js` kiểm tra các nhánh trên bằng HTTP/PostgreSQL với test key cục bộ, cùng tranh chấp tài nguyên và rollback khi DB lỗi. Fixture có kiểm soát chuẩn bị các trạng thái chưa có API. Các test này chứng minh xử lý local. Nghiệm thu giao dịch sandbox thật được người thực hiện xác nhận riêng tại mục 8; không suy ra mọi nhánh lỗi đã được thử trên sandbox từ kết quả test local.

### C8 — Kiểm tra G8 từ seed mới

Frontend Staff và Customer đã tích hợp đọc preview qua Bearer và blob URL. Kiểm chứng ngày 2026-12-22 trên Edge, Express và PostgreSQL 17 gồm cập nhật task, upload PNG, hiển thị sau reload, ảnh seed và phản hồi 403/401. API lưu lựa chọn và giao/nhận ảnh vẫn thuộc contract 05. Xem [kết quả kiểm tra frontend](FRONTEND.md#g8--công-việc-staff-và-ảnh-preview).

Sau khi seed và khởi động server, đăng nhập Tuấn, Linh, `customer2` và `staff3` theo request C1 với email tương ứng trong mục 3. Dùng token Tuấn để hoàn thành task chụp ảnh của GS-1027.

```http
PATCH /api/staff/tasks/task_1027_shoot HTTP/1.1
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{"status":"Hoàn thành"}
```

Kỳ vọng `200 OK`, `task.status` là `Hoàn thành` và `task.isLocked` là `false`. Đổi ID thành `task_1025_shoot` và gửi `{"status":"Đang làm"}` để kiểm tra công việc đã khóa. Kỳ vọng `409 Conflict` với `error.code` là `TASK_LOCKED`, vì GS-1025 đã trả phần 70%. Gửi `{"status":"Đang làm"}` cho `task_1027_edit` cũng trả `409 TASK_LOCKED` khi chưa chọn ảnh và chưa trả phần 70%.

Từ gốc repo, thay các placeholder bằng token và gửi ảnh mẫu. Trên Windows, dùng `curl.exe`.

```sh
curl -i 'http://localhost:3001/api/bookings/GS-1027/previews' -H 'Authorization: Bearer {{token:tuan}}' -F 'photos=@mock/data/preview-sample.png;type=image/png'
```

Kỳ vọng `201 Created`, `addedCount: 1` và `totalPreviewCount: 1`. Lấy `previewPhotos[0].id` làm `{{photo:uploaded}}`.

```http
GET /api/bookings/GS-1027/previews/{{photo:uploaded}} HTTP/1.1
Authorization: Bearer {{token:linh}}
```

Kỳ vọng `200 OK`, `Content-Type: image/png`, `Cache-Control: private, no-store` và bytes trùng ảnh mẫu. Gửi lại GET với `customer2` hoặc `staff3` sẽ trả `403 Forbidden`. Bỏ header `Authorization` sẽ trả `401 Unauthorized`. Lặp lại lệnh upload với token `staff3` cũng trả `403 Forbidden`.

Gửi thử nội dung Markdown với tên file và MIME của JPEG.

```sh
curl -i 'http://localhost:3001/api/bookings/GS-1027/previews' -H 'Authorization: Bearer {{token:tuan}}' -F 'photos=@client/README.md;filename=photo.jpg;type=image/jpeg'
```

Kỳ vọng `400 Bad Request` với `error.code` là `VALIDATION_ERROR` và `error.details[0].field` là `photos[0]`. Sau các request bị từ chối, chi tiết GS-1027 đọc bằng token Linh vẫn chỉ có ảnh mẫu vừa upload. Xem ví dụ file quá 5 MiB và tên file `../../index.js` trong [contract 08](docs/api/08-staff.md#s5-rejection-cases-same-fresh-seed-file-after-the-successful-upload).

Từ `server/`, chạy nhóm test sau. Test tự seed database test biệt lập và dùng thư mục tạm.

```sh
node --test --test-concurrency=1 test/staff.test.js test/preview-upload.test.js test/preview-read.test.js test/preview-regressions.test.js
```

### C9 — Kiểm tra R5 từ seed mới

1. Khởi động Express với PostgreSQL test đã seed. Đăng nhập Linh qua `POST /api/auth/login` với tài khoản mẫu trong mục 3. `GET /api/bookings/GS-1023` trả lựa chọn rỗng và khóa trả 70%.
2. Gửi `PUT /api/bookings/GS-1023/selected-photos` với Bearer của Linh và JSON `{"selectedPhotoIds":["prv_02","prv_01"]}`. Kỳ vọng 200, 2 ảnh đã lưu và giới hạn của booking là 30, `remainingPaymentLocked` là false và `remainingPaymentLockReason` là null. GET lại trả cùng thứ tự, `updatedAt` và điều kiện mở khóa.
3. Gửi `POST /api/payments/checkout` với `{"bookingId":"GS-1023","phase":"final"}`. Với cấu hình ký hợp lệ, kỳ vọng 201 và số tiền 1.260.000 VND. Khi phiên còn chờ, PUT lại với `{"selectedPhotoIds":["prv_02"]}` vẫn trả 200. GET trả đúng danh sách thay thế.
4. Để kiểm tra trạng thái đã thanh toán từ seed, gửi PUT tới GS-1025 với `{"selectedPhotoIds":["prv_1025_01"]}`. Kỳ vọng 409 PHOTO_SELECTION_LOCKED và GET vẫn trả ảnh đó.

R5 ghi toàn bộ lựa chọn và `updatedAt` trong một giao dịch theo thứ tự khóa tài khoản → booking như checkout và settlement. GET và PUT dùng cùng projection cho thứ tự và điều kiện mở thanh toán. Booking GET trả `photographyCompleted` từ trạng thái công việc Chụp ảnh, kể cả khi khách chưa lưu lựa chọn. Khoản 70% đến muộn hoặc chưa được áp dụng không đánh dấu đã trả.

Chạy `node --test test/photo-selection.test.js` từ `server/` trên database test. Bộ test kiểm tra `photographyCompleted` khi công việc đã hoàn thành, đang làm hoặc chưa được tạo. Các ca còn lại bao phủ giới hạn, validation, quyền, trạng thái, rollback và cả hai thứ tự tranh khóa. Callback ký bằng khóa test kiểm chứng xử lý local. Kiểm tra Edge trên bản build xác nhận thao tác ở thư viện và trạng thái nút 70%. Người thực hiện đã xác nhận hoàn tất luồng thanh toán VNPay sandbox, xem mục 8.

### C10 — Kiểm tra giao nhận ảnh R6 từ seed mới

1. Khởi động Express với PostgreSQL test đã seed. Đăng nhập Thảo và Linh qua `POST /api/auth/login` với tài khoản mục 3 và contract 01. GET chi tiết GS-1025 trả `Đã đặt lịch`, `remainingPaid: true`, `finalFileUrl: null` và `deliveryNote: null`.
2. Với Bearer của Thảo, gửi `PATCH /api/bookings/GS-1025/final-delivery` với `{"finalFileUrl":"/assets/deliveries/gs-1025-final.zip","deliveryNote":"Album mẫu GS-1025."}`. Kỳ vọng 200. GET lại booking trả link và ghi chú đã lưu. Booking vẫn Đã đặt lịch và hội thoại vẫn Đã chốt lịch. Nếu Tuấn lùi trạng thái `task_1025_edit`, API trả `409 TASK_LOCKED`.
3. Với Bearer của Linh, gửi `POST /api/bookings/GS-1025/confirm-delivery`. Kỳ vọng 200 với status Hoàn thành, link, `completedAt` và `conversationStatus: "Hoàn thành"`. GET booking và `/api/conversations/conv_1025` cùng trả Hoàn thành. Gửi lại POST nhận `409 INVALID_STATE_TRANSITION` và giữ nguyên `completedAt`.
4. Với bản production build, tải `/assets/deliveries/gs-1025-final.zip` qua Vite preview. ZIP mẫu chứa `README.txt` và một PNG minh họa có thể mở offline. Ảnh preview tiếp tục được đọc qua API có Bearer.

Hai API khóa owner → booking rồi đọc lại điều kiện từ PostgreSQL. Server chỉ kiểm tra định dạng URL. Xác nhận ghi booking và hội thoại trong một transaction, dùng cùng thời điểm nghiệp vụ cho `completed_at`, `updated_at` của booking và `updated_at` của hội thoại. Chạy `node --test test/final-delivery.test.js` trong `server/` để kiểm tra quyền, khoản chưa áp dụng hoặc phiên còn chờ, URL/note, khóa Chỉnh ảnh, rollback khi ghi hội thoại lỗi và xác nhận đồng thời. Khoản 70% lịch sử trong seed GS-1025 phục vụ nghiệm thu giao ảnh. Thanh toán trong seed không chứng minh sandbox; người thực hiện đã xác nhận sandbox 30%/70% tại mục 8.

### C11 — Đổi và hủy booking (R7)

Từ seed mới, đăng nhập Thảo. GS-1027 đã được xác nhận trong seed. Các GET availability dùng token Thảo và đường dẫn `/api/schedule/availability?date=YYYY-MM-DD`.

```http
PATCH /api/bookings/GS-1027 HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"shootDate":"2026-10-24","makeupSlot":{"startTime":"09:00","endTime":"10:00","staffId":"usr_mai"},"shootSlot":{"startTime":"10:00","endTime":"12:00","staffId":"usr_tuan","roomId":"room_b"}}
```

Kỳ vọng 409 `SCHEDULE_CONFLICT`, nêu Mai bận 08:00–12:00. Đổi makeup thành 13:00–14:00, shoot thành 14:00–16:00 rồi gửi lại: kỳ vọng 200. GET `/api/bookings/GS-1027` bằng token Thảo phải trả lịch mới. Availability ngày cũ giải phóng tài nguyên; ngày mới giữ người/phòng tương ứng.

```http
POST /api/bookings/GS-1027/cancel HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"cancelReason":"Khách cần hoãn lịch."}
```

Kỳ vọng 200, trạng thái Đã hủy; GET booking giữ lý do hủy, availability giải phóng lịch vừa đặt. Công việc vẫn còn nhưng bị khóa; reminder hiện hành không được gửi nữa. Các nhánh tranh lịch và rollback được kiểm tra trong `booking-management.test.js`.

### C12 — Email và thông báo nhắc lịch (R9)

Từ seed mới, cấu hình SMTP trỏ mail catcher, đặt `APP_NOW=2026-10-24T09:00:00+07:00` rồi khởi động server. Đăng nhập Linh và customer2. Từ `server/` chạy `npm run reminders`.

Kỳ vọng mail catcher nhận thư gửi Linh cho GS-1027, có thời gian và địa điểm. Chạy lại lệnh không gửi thêm thư.

```http
GET /api/reminders?bookingId=GS-1027 HTTP/1.1
Authorization: Bearer {{token:linh}}
```

Kỳ vọng 200, occurrence `rem_1027_1` có trạng thái Đã gửi. Đổi token thành customer2 nhận 403; bỏ token nhận 401. Hủy GS-1027 bằng request C11 rồi chạy reminders: không gửi thêm thư cho booking đã hủy.

Đã thử SMTP thật qua Mailpit, gồm gửi, chạy lặp, SMTP từ chối, retry và hủy. Test `reminder-command.test.js` kiểm tra các nhánh này và runner đồng thời. Nếu mất kết nối sau khi SMTP có thể đã nhận thư, runner ghi `unknown` và không tự gửi lại; cần đối soát mail catcher trước khi xử lý tiếp.

### C13 — Tài khoản Admin và cấu hình Superadmin

Từ seed mới, đăng nhập Superadmin và Thảo.

```http
POST /api/admin/accounts HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"fullName":"Lê Minh Quân","email":"quan@gradstudio.test","password":"password123"}
```

Kỳ vọng 201. Lấy `account.id` trả về thay `{{accountId}}` ở request sau:

```http
PATCH /api/admin/accounts/{{accountId}}/status HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"active":false}
```

Kỳ vọng 200. Đăng nhập email Quân bằng password123 phải trả 401. Đổi active thành true và gửi lại thì đăng nhập được.

```http
PUT /api/admin/settings HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"weekdayHours":{"openTime":"08:00","closeTime":"20:00"},"weekendHours":{"openTime":"08:00","closeTime":"20:00"},"reminderHoursBefore":25}
```

Kỳ vọng 200. GET `/api/admin/settings` bằng Superadmin trả lead 25 giờ. Gửi POST accounts hoặc PUT settings bằng Thảo phải trả 403. Khởi động lại server không seed: tài khoản mới và cấu hình vẫn còn. Request/response đầy đủ trong [contract 09](docs/api/09-admin.md).

### C14 — Kiểm tra trên trình duyệt và lưu dữ liệu

Đã kiểm tra catalogue, đăng nhập các vai trò, tư vấn, trùng lịch, đồng ý lịch, tạo GS-1024, công việc Staff, chọn ảnh, giao nhận ảnh và Superadmin trên Express/PostgreSQL. Restart không seed giữ booking, lựa chọn ảnh và cấu hình. Lần này dùng nhiều booking mẫu.

Sau đó Nguyễn Hoàng Nam tự thử thành công toàn bộ quy trình trên cùng một booking, gồm đóng trang rồi tiếp tục thanh toán, upload ảnh, trả 70% và nhận ảnh. Kết quả này được ghi theo xác nhận của Nam. Các nhánh lỗi sandbox, mất đăng nhập khi quay về cổng và restart trong lúc thanh toán chưa được thử đầy đủ.

## 6. Uploads

Đã triển khai upload và mở ảnh riêng tư theo contract 08, gồm cả preview seed trong `UPLOAD_DIR/gradstudio-managed/`. Không có public static route.

Đã thực thi theo [contract 08](docs/api/08-staff.md):

- Multipart field `photos`, 1–10 file; JPEG/PNG/WebP; mỗi file 1 byte đến 5 MiB (5.242.880 byte), tên gốc dài 1–120 ký tự.
- Dùng Multer, kiểm tra chữ ký bytes của file; không chỉ tin tên hoặc MIME do client khai báo. Từ chối file quá lớn/HTML giả ảnh và dọn file tạm.
- Server tự sinh tên lưu an toàn trong UPLOAD_DIR, ngoài src; không dùng tên client làm đường dẫn.
- Staff phải được giao booking mới được tải ảnh. Preview chỉ được đọc bởi Customer chủ booking, Admin hoặc Staff được giao; trả image content type.

Multer ghi từng file xuống đĩa trong thư mục batch riêng sau kiểm tra quyền/trạng thái ban đầu; nhận multipart và kiểm tra signature hoàn toàn ngoài transaction, không giữ DB client hoặc khóa owner/booking trong lúc chờ file. Sau đó transaction ngắn khóa owner → booking, kiểm tra lại assignment/state rồi ghi metadata; thứ tự khóa tương thích checkout/settlement. Batch bị từ chối (kể cả quyền/trạng thái đổi trong lúc nhận file) hoặc DB lỗi xóa toàn bộ file mới, rollback metadata, giữ ảnh cũ. Filesystem và PostgreSQL không có distributed transaction: process crash đúng giữa file write/DB commit có thể để lại orphan cần dọn thủ công; không có crash-recovery runner trong G8.

## 7. Đăng nhập

`POST /api/auth/login` kiểm tra email không phân biệt hoa thường và hash bcryptjs trong PostgreSQL. Sai mật khẩu, email không tồn tại hoặc account inactive nhận cùng 401 INVALID_CREDENTIALS. Server ký JWT HS256 với sub/role, iat/exp theo thời gian thật, hạn 24 giờ; không dùng APP_NOW.

Endpoint được bảo vệ xác minh chữ ký, thuật toán, hạn và payload; kiểm tra account tồn tại/active mỗi request. Vai trò lấy từ token đã xác minh; role/owner do body gửi không được tin cậy. Thiếu/sai token trả 401; role không phù hợp trả 403. Account bị khóa làm token hiện có bị từ chối ngay.

Frontend lưu token/profile trong `localStorage` tại khóa `gradstudio_auth` để giữ phiên qua reload, theo `client/src/context/AuthContext.jsx` và `client/src/api/apiFetch.js`. Đổi lại, JavaScript cùng origin đọc được token nên cần kiểm soát XSS. Request gửi Bearer token; logout xóa local session trước khi gọi API, kể cả API không khả dụng. Handler 401 xóa session tương ứng; chuyển trang và thông báo trên trình duyệt cần được kiểm chứng cùng frontend.

`POST /api/auth/logout` trả `{loggedOut:true,redirectRoute:"/"}`; không revoke JWT đã sao chép, không có refresh endpoint/denylist. Token của account active còn dùng được đến expiry hoặc khi secret thay đổi. `GET /api/auth/me` trả profile công khai, không trả hash mật khẩu.

## 8. Thanh toán và nhắc lịch

**Trạng thái: đã hoàn tất tích hợp VNPay sandbox. Người thực hiện xác nhận đã kiểm chứng thanh toán cọc 30% và phần còn lại 70% trên luồng thực tế (2026-12-23).** Thiết kế đã thống nhất trong contract:

| Nội dung | Cấu hình / yêu cầu |
| --- | --- |
| Gateway | VNPay sandbox PAY 2.1.0; checkout host `sandbox.vnpayment.vn`. Host ngân hàng/test bổ sung chưa được xác minh. |
| Return URL | `http://localhost:4173/payment/vnpay-return`; client chuyển nguyên query về `POST /api/payments/callback` có Bearer token của chủ booking. |
| Xác nhận | Callback kiểm tra HMAC-SHA512 và binding merchant/reference/amount/order/currency/transaction theo contract 06; lưu evidence và response replay trong PostgreSQL. Không phụ thuộc IPN/webhook. |
| Số tiền và thời gian | Lấy số tiền từ booking; 30%/70%. JWT và thời hạn checkout dùng thời gian thật, không dùng APP_NOW. |
| Thẻ/tài khoản test | Dùng thẻ NCB sandbox công khai của VNPay theo hướng dẫn bên dưới; không cần tài khoản ngân hàng thật. Thông tin merchant của nhóm cung cấp riêng trong `marking.env`. |
| Credentials nộp bài | Cần `marking.env` hoạt động, đính kèm riêng ngoài ZIP và không commit Git; hiện chưa có bằng chứng sẵn sàng. |
| Reminder | `cd server`, `npm run reminders`; gửi nhắc lịch hiện hành đến hạn theo APP_NOW, dùng nội dung/địa chỉ/lịch đã lưu. Chạy lệnh khi cần gửi; dự án không dùng scheduler nền. GET chỉ đọc; Customer chỉ thấy booking của mình, Admin có thể lọc bookingId. |
| SMTP | Nodemailer hiện có; SMTP không auth hoặc user/pass; Mailpit đã kiểm chứng gửi/lặp/lỗi/retry/đổi/hủy. Xem C12 và giới hạn crash bên dưới. |

Chi tiết kiểm tra provider, replay, sai chữ ký/tiền, reconciliation và retry nằm trong [contract 06](docs/api/06-payments.md) và [contract 07](docs/api/07-reminders.md). Payment evidence và reminder lịch sử trong seed không thay thế những kiểm tra này.

### Hướng dẫn thanh toán thử cho người chấm

Thông tin dưới đây là **thẻ giả lập công khai dành riêng cho sandbox**, theo [danh sách thẻ test chính thức của VNPay](https://sandbox.vnpayment.vn/apis/vnpay-demo/) và [tài liệu giới thiệu tích hợp](https://sandbox.vnpayment.vn/apis/docs/gioi-thieu/). Không sử dụng thẻ ngân hàng thật. Đây là thông tin thẻ test do VNPay công bố.

| Trường trên trang VNPay | Giá trị thử thành công |
| --- | --- |
| Phương thức | Thẻ ATM và tài khoản ngân hàng |
| Ngân hàng | NCB |
| Số thẻ | `9704198526191432198` |
| Tên chủ thẻ | `NGUYEN VAN A` |
| Ngày phát hành (MM/YY) | `07/15` |
| Mã OTP thử nghiệm | `123456` |

1. Cấu hình backend theo mục 2, bổ sung các biến VNPay từ `marking.env` vào `server/.env` rồi khởi động lại backend. Chạy bản build client qua Vite preview tại **`http://localhost:4173`**; giữ nguyên `VNP_RETURN_URL=http://localhost:4173/payment/vnpay-return`.
2. Đăng nhập khách hàng `linh@gradstudio.test`, mật khẩu demo `password123`. Tạo booking mới qua luồng tư vấn/đồng ý lịch/Admin tạo booking (prerequisites C6 hoặc contract 06), rồi mở chi tiết booking trong Lịch chụp của tôi. Booking mẫu có giá 1.800.000đ, cọc 540.000đ và còn lại 1.260.000đ.
3. Bấm **Thanh toán cọc 30%**. Trên cổng VNPay sandbox, chọn phương thức thẻ ATM/tài khoản ngân hàng, chọn **NCB** rồi nhập thông tin trong bảng. Nhập OTP khi cổng yêu cầu và xác nhận. Hoàn tất trong hạn phiên; không đóng trang trước khi quay về GradStudio.
4. Chờ trang `/payment/vnpay-return` xác minh kết quả với backend, sau đó mở lại booking. Nếu tài nguyên vẫn trống, booking chuyển thành **Đã đặt lịch**. Nếu tài nguyên bị chiếm, booking vẫn **Chờ cọc 30%** nhưng hiển thị đã nhận cọc/bảo lưu; không thanh toán cọc lần nữa.
5. Để thử phần 70%, hoàn tất công việc Trang điểm (nếu có) và Chụp ảnh bằng tài khoản nhân viên được giao; tải preview lên và đăng nhập Linh lưu lựa chọn ảnh hợp lệ. Khi nút thanh toán phần còn lại khả dụng, dùng lại thẻ sandbox trên để trả **1.260.000đ**. Kết quả phải hiển thị đã thanh toán đủ; booking chưa tự Hoàn thành cho tới bước giao/nhận ảnh.
6. Có thể thử hủy trên trang cổng, hoặc dùng thẻ NCB không đủ số dư `9704195798459170488` (cùng tên/ngày phát hành theo danh sách chính thức). Chỉ kết quả hủy/thất bại đã được server xác minh mới kết thúc phiên tương ứng; booking và tiền đã áp dụng không thay đổi. Các nhánh lỗi này chưa được thử lại trên sandbox.

Nếu đã có phiên chờ còn hạn, bấm **Tiếp tục thanh toán** để mở lại giao dịch đó. Đóng tab không tự hủy giao dịch. Nếu cổng báo HTTP 503, thử lại khi dịch vụ phục hồi, giữ nguyên host đã cấu hình. Danh sách host ngân hàng bổ sung vẫn cần ghi nhận từ lượt chạy thực tế nếu có.

### Nội dung `marking.env` đính kèm riêng

Tệp chứa cấu hình **merchant sandbox của nhóm**, không chứa số thẻ test hay tài khoản đăng nhập GradStudio. Dùng đúng tên biến server đang đọc:

```dotenv
VNP_TMN_CODE=REPLACE_WITH_YOUR_WORKING_SANDBOX_TMN_CODE
VNP_HASH_SECRET=REPLACE_WITH_YOUR_WORKING_SANDBOX_HASH_SECRET
VNP_URL=https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
VNP_RETURN_URL=http://localhost:4173/payment/vnpay-return
```

Hai giá trị đầu phải là cặp merchant code/hash secret thật của **cùng merchant sandbox** mà nhóm đã thử thành công; không nộp placeholder. Giữ nguyên khóa được VNPay cấp. Hai URL là cấu hình công khai, phải giữ đúng giá trị trên. Không cần gửi tài khoản/mật khẩu portal quản trị VNPay, `DATABASE_URL`, `JWT_SECRET` hoặc SMTP credentials: người chấm tự cấu hình database, JWT và mail catcher. Không sao chép toàn bộ `.env` vào `marking.env`.

Theo rubric, đính kèm `marking.env` **bên cạnh ZIP trên Classroom**, không nằm trong ZIP và không commit Git; `.gitignore` đã bỏ qua tên này. Người chấm thêm các dòng vào `server/.env`. Thay hai placeholder bằng thông tin merchant trước khi nộp.

### Nghiệm thu VNPay sandbox — 2026-12-23

- Nguyễn Hoàng Nam đã tự thử thành công thanh toán cọc 30% và phần còn lại 70% trên VNPay sandbox.
- Luồng: tạo booking → thanh toán cọc → hoàn thành việc chụp và lưu ảnh chọn → thanh toán phần còn lại. Với gói mẫu, các khoản tương ứng là 540.000đ và 1.260.000đ. Không dùng dữ liệu seed hay chữ ký test làm bằng chứng thanh toán sandbox.
- Khi thử đã gặp HTTP 503 trên trang cổng. Lỗi INTERNAL_ERROR sau đó được tái hiện do VNP_URL local trỏ sang sandbox.vnpaytest.vn; cấu hình đã được đưa về URL đúng trong bảng trên. Sau khi đổi cấu hình cần restart backend. Không đổi host để né lỗi 503 của cổng.
- Không lưu raw query có chữ ký, khóa merchant hoặc credentials riêng trong tài liệu này. Thẻ/OTP giả lập công khai được dẫn nguồn trong hướng dẫn ở trên; không phải bí mật merchant. Hồ sơ nộp vẫn cần marking.env riêng.
- Các nhánh hủy, thất bại, gửi lại kết quả, mất đăng nhập, hết hạn và restart được kiểm tra bằng test local; chưa thử đầy đủ trên sandbox.

### Quy tắc nghiệp vụ thanh toán

- Giá và số tiền thanh toán do server lấy từ booking; client không được quyết định số tiền.
- Cọc thành công chỉ giữ lịch khi server kiểm tra lại nhân viên/phòng và thấy còn trống. Khi đó booking thành **Đã đặt lịch**, tạo công việc và bản ghi nhắc lịch.
- Nếu lịch đã bị chiếm, cọc được bảo lưu, booking vẫn **Chờ cọc 30%** và không cho đóng cọc lại; chưa giữ tài nguyên hoặc tạo công việc/nhắc lịch.
- Trả 70% đòi hỏi cọc đã áp dụng, việc chụp hoàn thành và lựa chọn ảnh hợp lệ. Thanh toán không tự hoàn thành booking.
- Có phiên chờ còn hạn thì checkout mới bị từ chối với deadline. Hạn thanh toán dùng thời gian thật; APP_NOW chỉ phục vụ lịch nghiệp vụ.
- Server xác minh chữ ký và ràng buộc giao dịch/số tiền trước khi áp dụng. Cùng kết quả gửi lại không được thu nhận hoặc tạo công việc/nhắc lịch lần nữa.
- Hủy/thất bại đã xác minh không làm thay đổi booking. Đóng tab hoặc mất mạng không chứng minh giao dịch thất bại.
- Tiền thu sau hạn hoặc cần đối soát được tách khỏi tiền đã áp dụng vào booking và không tự giữ lịch. Quy tắc đối soát và ghi chú hoàn tiền theo contract 06; nguồn quyết định product owner cần bổ sung theo mục 9 và 10.

Frontend và luồng đăng nhập lại khi quay về cổng nằm trong [FRONTEND.md](FRONTEND.md#luồng-thanh-toán). Chi tiết validation, mã lỗi và xử lý kết quả nằm trong [contract 06](docs/api/06-payments.md).

### Tiếp tục giao dịch đang chờ

Customer chủ booking gọi `GET /api/payments/pending/{bookingId}/{phase}` với Bearer token, phase `deposit` hoặc `final`, không query/body. API mới cần thiết để tìm phiên khi khách không còn sessionId sau reload; GET session cũ có quyền Admin và không trả checkout URL. Xem contract 06 cho response đầy đủ, quyền 401/403/404, validation 400 và các lý do không thể tiếp tục. Response có `Cache-Control: private, no-store`.

API chỉ đọc PostgreSQL trong snapshot nhất quán, trả `session`, `bookingStatus`, `depositHeldReason`, `canCheckout`. Ưu tiên phiên đang chờ còn hạn; nếu không có thì đọc lần thử mới nhất. Phiên phù hợp có `checkoutUrl` nguyên bản đã lưu, `createdAt` và `expiresAt` UTC. Không tạo hoặc ký lại giao dịch, không đổi reference/amount/merchant/deadline, không ghi evidence hoặc gọi cổng. GET session/Admin, checkout 409 với deadline, callback verification, settlement và chống áp dụng lặp giữ nguyên. Quy tắc tiếp tục giao dịch còn hạn dựa trên câu trả lời PO ngày 26/11/2026 ở mục 9.

Không cần migration: migration 001 đã lưu checkout_url và các trường bất biến. Server đối chiếu URL lưu với merchant/reference/amount/currency/thời điểm/IP/order/return URL trước khi trả. Dữ liệu cũ thiếu URL hoặc không khớp trả `checkoutUrl: null`, `resumeUnavailableReason: checkout-unavailable`; tiếp tục bị chặn đến khi phiên hết hạn, không âm thầm tạo phiên mới. URL đã xử lý/hết hạn/không đủ điều kiện/cần đối soát cũng bị ẩn. Trình duyệt đóng hoặc mất mạng không ghi nhận cổng thất bại. URL GET chỉ là snapshot; callback vẫn quyết định kết quả khi có race, expiry hoặc settlement sau GET.

Kiểm thử: `payments.test.js` bao phủ quyền sở hữu, URL/thời hạn bất biến, hết hạn và tạo lại app/pool. Frontend có test reload, nhiều tab, lỗi mạng và chặn bấm lặp. Lượt triển khai ghi nhận 230/230 backend, 20/20 frontend, lint và build đạt trên Node 22.

## 9. Quyết định của product owner

Các quyết định dưới đây được PO trả lời ngày **26/11/2026**, theo ngày Nguyễn Hoàng Nam cung cấp. Bảng ghi nội dung quyết định và cách xử lý trong dự án.

| Nội dung PO xác nhận | Contract hiện có và phần cần đối chiếu |
| --- | --- |
| Đang có phiên 70% còn hạn thì chặn chuyển ngược cả Trang điểm/Chụp ảnh đã Hoàn thành, trả 409 kèm hạn; hết hạn/thất bại thì bỏ khóa tạm. | Contract 08 đã mô tả đầy đủ ở Pending final payment; `services/staff.js` đã có kiểm tra. |
| Xét hạn theo lúc server nhận kết quả đã xác minh; nhận sau hạn thì phiên Thất bại, tiền ghi riêng và hoàn ngoài hệ thống; kết quả đã xác minh trước hạn chỉ đọc lại. | Contract 06 đã có hạn theo thời gian thực, replay và evidence đối soát. Commit 3ed65d1 đã đưa khoản nhận sau hạn về Thất bại, giữ evidence đối soát và không áp dụng tiền vào booking; test hồi quy ở 563543a. |
| Một phiên chờ còn hạn cho cùng booking/đợt; tạo thêm trả 409 kèm hạn, UI cho tiếp tục giao dịch cũ. Hủy/thất bại phải được xác minh; đóng tab không tự hủy. Hạn khớp cổng, không bắt buộc mọi cổng 15 phút. | Contract 06 đã có chặn phiên trùng, deadline và kết quả xác minh; 15 phút là cấu hình VNPay của nhóm. Commit 37b1d16 đã bổ sung API owner-only tìm phiên cũ và nút Tiếp tục thanh toán; URL và hạn được giữ nguyên. Người thực hiện đã xác nhận đóng trang rồi tiếp tục thành công, xem C14. |
| Cọc thành công nhưng lịch bị chiếm thì bảo lưu tiền, booking Chờ cọc 30%, thông báo số tiền/đổi giờ và không đóng cọc lại. | Contract 05/06 đã có quy tắc cọc bảo lưu; không cần định nghĩa lại. |
| Chi tiết booking Admin phải có khoản nhận sau hạn, số tiền và ghi chú hoàn ngoài hệ thống; không cộng vào tiền đã trả; không cần màn riêng. | Contract 05 có paymentReconciliation và tách tiền áp dụng. Commit d6a7d48 đã hiển thị khoản nhận sau hạn với số tiền chính xác và ghi chú hoàn tiền ngoài hệ thống trong chi tiết Admin. PO không bắt buộc ghi chú chỉnh sửa được hoặc hoàn tiền tự động. |

Nguồn: [bài hỏi đáp của lớp](https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/). Nội dung quyết định đã được đối chiếu với bản hỏi đáp; chưa có link trực tiếp đến từng bình luận.

<a id="10-việc-còn-lại-trước-khi-nộp"></a>

## 10. Chưa hoàn thành

- Chưa thử đầy đủ các nhánh mất đăng nhập khi trở về cổng, hết hạn, gửi lại kết quả và restart trong lúc thanh toán trên sandbox. Các nhánh này có test local.
- Chưa chạy lại toàn bộ ví dụ contract độc lập và bản sao sạch sau các thay đổi cuối. Lượt triển khai gần nhất ghi nhận 230/230 backend và 20/20 frontend đạt.
