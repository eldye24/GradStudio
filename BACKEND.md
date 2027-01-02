# GradStudio — Backend PA#4

Hướng dẫn theo PA#4, cập nhật cho migration 003 và giao ảnh ZIP. API contract: [docs/api/README.md](docs/api/README.md); quy tắc: [AGENTS.md](AGENTS.md). Prompt và lịch sử dùng AI được giữ tại `brief.md`, `AI-LOG.md`; bằng chứng harness ở `HARNESS.md`. Các response dưới đây là kết quả kỳ vọng theo contract/mã nguồn, không phải kết quả chạy lại trong đợt chỉnh tài liệu ngày 03/01/2027.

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

`npm run seed` áp dụng các migrations hiện có (001/002/003) và khôi phục cùng trạng thái demo trên database trống hoặc đã seed. **Dừng server trước khi seed; seed sẽ thay dữ liệu ứng dụng**, không dùng lệnh này để nâng cấp một database cần giữ các booking mới. Startup không tự seed/reset. Thay đổi migration đã áp dụng bị từ chối theo checksum; nâng cấp schema phải thêm migration mới.

Seed chỉ reset các bảng GradStudio được quản lý, không dùng CASCADE; dữ liệu hoặc FK ngoài phạm vi có thể làm seed từ chối và rollback. File preview mẫu được lưu trong namespace riêng có marker. Database và filesystem không có transaction chung; sự cố đúng lúc commit có thể cần phục hồi storage thủ công.

### Nâng cấp database cần giữ dữ liệu

Sao lưu database và private uploads, dừng server, kiểm tra đúng database mục tiêu rồi chạy từ gốc repository:

```powershell
npm.cmd --prefix server run migrate
npm.cmd --prefix server start
```

Migration `003_final_archive.sql` chỉ thêm bốn cột nullable và constraint cho ZIP, giữ booking/URL hiện có. Runner áp dụng version/checksum và chạy lại được; startup không tự migrate. Không dùng seed để nâng cấp dữ liệu cần giữ. Migration/schema thay đổi tiếp theo phải được đánh giá theo ranh giới human gates.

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

Client gọi `/api` tương đối. Vite dev/preview hiện proxy tới `http://localhost:3001`; chạy Express ở cổng này và không chạy mock chiếm cùng cổng. Từ `client/`, chạy dev bằng `npm.cmd run dev`, hoặc build/preview bằng `npm.cmd run build` rồi `npm.cmd run preview`; mở `http://localhost:4173`. Cả dev và preview dùng cổng 4173 với `strictPort: true`, không chạy đồng thời. Vite không tự đổi cổng; thay origin/cổng cần đăng nhập lại. Luồng thanh toán frontend được mô tả trong FRONTEND.md; các việc còn lại được ghi ở mục 10.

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

Schema `gradstudio` gồm 20 bảng nghiệp vụ; `schema_migrations` lưu version/checksum. Chi tiết cột, FK, CHECK và index nằm trong [001_initial.sql](server/db/migrations/001_initial.sql), [002_package_extras.sql](server/db/migrations/002_package_extras.sql) và [003_final_archive.sql](server/db/migrations/003_final_archive.sql).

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
| `bookings` | Duy nhất theo conversation/proposal; snapshot gói/giá/lịch, người được giao, trạng thái, URL giao ảnh và metadata ZIP nullable: storage key, filename, byte size, SHA-256; key/checksum không trả ra API. |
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

Mỗi kiểm tra C1–C13 bắt đầu bằng seed mới trên database kiểm thử riêng, không phụ thuộc dữ liệu của kiểm tra trước. Dừng server trước khi seed rồi khởi động lại; khi một check dẫn đến C5/C6, thực hiện prerequisite trong chính lần seed đó, không seed giữa chừng. Dùng base URL `http://localhost:3001`. Đường dẫn `src/` và file test trong bảng tính từ `server/` và `server/test/`.

Các request có `{{token:ten}}` dùng JWT thật lấy từ đăng nhập tài khoản tương ứng ở mục 3. Thay placeholder trước khi gửi; không gửi nguyên dấu ngoặc. Phản hồi lỗi dùng dạng `{ "error": { "code": "...", "message": "...", "details": [] } }`.

```http
POST /api/auth/login HTTP/1.1
Content-Type: application/json

{"email":"linh@gradstudio.test","password":"password123"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"token":"…","tokenType":"Bearer","user":{"id":"usr_linh","fullName":"Nguyễn Thúy Linh","email":"linh@gradstudio.test","role":"Customer","homeRoute":"/booking"}}
```

Kỳ vọng 200; lưu trường `token` thành `{{token:linh}}`. Đăng nhập các vai trò khác bằng cùng request và đổi email.

Các giá trị `…` trong response là token/ID/timestamp/URL sinh tại runtime theo contract; lấy giá trị thực từ response trước khi gửi request tiếp theo. JSON được viết gọn để giữ đủ các trường mà không lặp phần giải thích schema. Request binary/provider được ghi riêng. Bảng dưới dẫn tới các bước kiểm tra ngay sau bảng. Test tự động chạy bằng `npm test` trên database riêng theo mục 2.

| Quy tắc | Nơi thực thi / trạng thái hiện tại | Test chứng minh | Request hoặc kiểm tra |
| --- | --- | --- | --- |
| R1 — Trùng lịch | `src/services/schedule.js`, `src/db/schedule.js`; chat dùng lại kiểm tra này. Kiểm tra từng người/phòng với khoảng nửa mở; chờ cọc/hủy không chặn lịch, reservation đã xác nhận có chặn. | `schedule.test.js`: `R1 Mai at 09:00 and contract example 1 name the busy interval and include the afternoon alternative`; `R1 confirmed booking intervals block, waiting/cancelled do not; exclusion affects only its booking`. | C1; các ví dụ độc lập trong contract 04. |
| R2 — Khách đồng ý trước tạo booking | `src/services/bookings.js`, `src/db/bookings.js`: proposal active accepted, conversation duy nhất; transaction theo lock order customer/conversation/proposal của chat. | `bookings.test.js`: `R2 R3 S1 S4 booking create/read on isolated PostgreSQL`. `bookings.test.js`: pending/rejected/expired/foreign proposal; accepted tạo GS-1024; hai thứ tự race với thay proposal; hai POST chỉ một thành công; rollback counter/liên kết. | C5; prerequisites và POST trong contract 05. |
| R3 — Server tính tiền | `src/services/bookings.js`, `src/db/bookings.js`; Booking snapshot gói/giá đọc từ PostgreSQL; BigInt tính tổng/cọc làm tròn VND/còn lại, từ chối vượt safe integer. Không có payment mutation. | `bookings.test.js`: `R3 full create/detail contract, ignored overrides and no slot/tasks/reminders/payments or history edits`. `bookings.test.js`: giá mẫu 1800000/540000/1260000, bỏ qua overrides, kỷ yếu/count/rounding, catalog đổi không sửa lịch sử, held/late payment evidence và lỗi thanh toán mới nhất. | C5; POST/list/detail contract 05. |
| R4 — Cọc mới giữ lịch | `src/services/payment-settlement.js`, `src/db/payment-settlement.js`; Callback xác nhận cọc trong transaction; khóa tài nguyên rồi đọc lại lịch; slot bị chiếm thì bảo lưu cọc, không giữ lịch/giao việc/tạo reminder. | `payment-callback.test.js`: `R4 R8 S1 S4 authenticated callback settlement on real PostgreSQL (local returns only)`. `payment-callback.test.js`: free/held deposit, hai owner tranh slot, quan sát resource-lock wait, replay và rollback. | C7 bên dưới; HTTP proof local PostgreSQL và nghiệm thu sandbox do người thực hiện xác nhận tại mục 8. |
| R5 — Chọn ảnh | `src/services/bookings.js`, `src/db/bookings.js`; `PUT /api/bookings/{bookingId}/selected-photos`. Customer sở hữu booking lưu danh sách preview có thứ tự trong giới hạn gói. Khóa lựa chọn khi khoản 70% đã áp dụng. | `photo-selection.test.js`: `R5 photo selection through HTTP on isolated PostgreSQL`. `photo-selection.test.js` kiểm tra API, checkout từ lựa chọn vừa lưu, rollback và hai thứ tự với settlement. | [C9](#c9--kiểm-tra-r5-từ-seed-mới) và contract 05. |
| R6 — Thứ tự hoàn thành | `src/services/bookings.js`, `src/db/bookings.js`, `src/services/staff.js`; Giao URL legacy yêu cầu booking Đã đặt lịch; upload ZIP cho booking Đã đặt lịch/Hoàn thành. Cả hai yêu cầu khoản 70% đã áp dụng và Chỉnh ảnh Hoàn thành. UI chỉ nhận ảnh khi có metadata ZIP; API confirm giữ tương thích URL. Khi xác nhận, booking và hội thoại cùng chuyển Hoàn thành trong một transaction. | `final-delivery.test.js`: `R6 final delivery through Express and PostgreSQL`; `final-archive.test.js`: `private ZIP delivery preserves legacy bookings and enforces receipt and ownership`. `staff.test.js`, `preview-read.test.js` và `final-delivery.test.js` bao phủ điều kiện, quyền, khóa công việc, rollback và request đồng thời. | [C8](#c8--kiểm-tra-g8-từ-seed-mới) kiểm tra cập nhật công việc, C9 kiểm tra checkout 70%, C10 kiểm tra giao nhận ảnh. |
| R7 — Đổi/hủy | `src/services/bookings.js`, `src/db/booking-schedule.js`; PATCH và cancel chỉ cho Admin, kiểm tra trạng thái, cọc, phiên thanh toán theo thời gian thực và lịch R1. Transaction cập nhật reservation/task/reminder, giữ lịch sử và dữ liệu đối soát. | `booking-management.test.js`: `R7 Admin booking management on isolated PostgreSQL`. `booking-management.test.js` có test HTTP R7 với nhánh chưa cọc, đã xác nhận, cọc bảo lưu, cạnh tranh slot và rollback. | C11; contract 05/07/08. |
| R8 — VNPay sandbox | `src/services/vnpay.js`, `src/services/vnpay-return.js`, `src/services/payment-settlement.js`; Checkout ký HMAC-SHA512; callback verify raw return/binding, settlement/reconciliation và replay bền vững; GET session. | `payment-callback.test.js`: `R8 processed conflicting canonical result and transaction reuse are bounded 409 without writes`. `payments.test.js`, `payment-callback.test.js`: local key, oracle độc lập, malformed/tampered returns, outcomes, concurrency, rollback, app/pool recreation. | C6/C7 bên dưới; người thực hiện đã xác nhận hoàn tất VNPay sandbox cho cả cọc 30% và phần còn lại 70%, xem mục 8. |
| R9 — Nhắc lịch | `src/routes/reminders.js`, `src/db/reminders.js`, `src/services/reminders.js`, command `src/reminders.js`; dùng occurrence/R7 hiện có. | `reminders.test.js`: `R9/S4 reminder API, delivery and R7 history`; `reminder-command.test.js`: `R9 separate commands use real SMTP, concurrent claim, refusal, retry and cleanup`. | Contract 07, C12 dưới đây; SMTP Mailpit thực tế đã kiểm chứng. |
| S1 — Injection | Truy vấn tham số tại `src/db/users.js`, `catalog.js`, `schedule.js`, `chat.js`. Chỉ xác nhận phạm vi API hiện có. | `auth.test.js`: `S1 login uses database bcrypt hashes, case-insensitive email and real-time signed JWTs for all roles`; `catalog.test.js`: `S1 catalog injection-like parameters never widen results, mutate PostgreSQL or cause 500; positive controls succeed`; `schedule.test.js`: `S1 schedule injection-like values neither widen results nor mutate any table; reads are side-effect free`; `chat.test.js`: `S1 parameterized IDs, text and filters never broaden ownership or cause 500`. | C2; request injection và positive controls trong các test tương ứng. |
| S2 — Secrets | `src/config/env.js` từ chối thiếu/rỗng JWT_SECRET; secrets local không thuộc tài liệu. | `startup.test.js`: `S2 startup requires JWT_SECRET, with a working PostgreSQL and HTTP control`. Test startup không tự chứng minh toàn bộ Git history sạch secret. | C4 gồm kiểm tra lịch sử và startup thiếu secret. |
| S3 — CORS | `src/app.js` không gắn CORS middleware; dùng proxy cùng origin. | `catalog.test.js`: `S3 real catalog returns 200 and expected data without granting cross-origin access`; PostgreSQL thật, dữ liệu fixture và HTTP 200 với origin attacker/null; không có header cho phép origin/credentials. Giữ test 404 trong `http.test.js`. | C3; kiểm thử hồi quy cho hành vi đã có, không tuyên bố test-first. |
| S4 — Quyền truy cập | `src/routes/staff.js`, `src/services/staff.js` giới hạn task cho Staff được giao. `src/routes/bookings.js`, `src/services/previews.js` giới hạn upload cho Staff được giao và quyền đọc ảnh cho Customer chủ booking, Admin hoặc Staff được giao. | `staff.test.js` — `R6 S4 list includes locked editing with exact dates, nulls and assignee scope`. `preview-upload.test.js` — `S4 authorization and booking state are checked before upload storage`. `preview-read.test.js` — `S1 S4 wrong role/ownership, tokens, cross-booking IDs and malformed paths are denied`; ZIP được bảo vệ trong `src/services/final-archive.js`, có regression quyền ở `final-archive.test.js`. | C2, C5, [C8](#c8--kiểm-tra-g8-từ-seed-mới) và C10. |
| S5 — Upload | ZIP: `src/services/final-archive.js`, `src/services/zip-archive.js` và `final-archive.test.js` kiểm tra cấu trúc, giới hạn và private download. Preview: `src/services/preview-storage.js`, `src/services/previews.js` giới hạn multipart, kiểm tra chữ ký JPEG/PNG/WebP, sinh tên lưu UUID và dọn batch lỗi. `src/routes/bookings.js` bảo vệ đường đọc ảnh và trả `Cache-Control: private, no-store`. | `preview-upload.test.js` — `S5 PNG/JPEG/WebP bytes persist with safe generated paths and incremental galleries`, `S5 invalid batches leave existing files and metadata untouched`, `S5 multipart truncation and DB failure roll back full batches and clean disk`. `preview-read.test.js` — `S4 S5 each allowed reader receives exact uploaded and seeded bytes, private headers and no public bypass`. | [C8](#c8--kiểm-tra-g8-từ-seed-mới) và C10 cho ZIP. |

### C1 — Kiểm tra R1

Từ seed mới, đăng nhập Thảo theo mục 5. Request đầu nêu rõ Mai bận 08:00–12:00; request tiếp theo xác nhận phương án chiều còn trống. Cả hai chỉ đọc, không giữ tài nguyên.

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date":"2026-10-24","makeupSlot":{"startTime":"09:00","endTime":"10:00","staffId":"usr_mai"},"shootSlot":{"startTime":"10:00","endTime":"12:00","staffId":"usr_tuan","roomId":"room_b"}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"date":"2026-10-24","dayType":"weekend","studioHours":{"openTime":"08:00","closeTime":"20:00"},"hasConflict":true,"conflicts":[{"resourceType":"staff","resourceId":"usr_mai","resourceName":"Mai","conflictStart":"08:00","conflictEnd":"12:00","reason":"Mai bận 08:00–12:00"}],"suggestedSlots":[{"date":"2026-10-24","makeupSlot":{"startTime":"12:00","endTime":"13:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"13:00","endTime":"15:00","staffId":"usr_tuan","roomId":"room_b","staffName":"Tuấn","roomName":"Phòng B"}},{"date":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","roomId":"room_b","staffName":"Tuấn","roomName":"Phòng B"}},{"date":"2026-10-24","makeupSlot":{"startTime":"14:00","endTime":"15:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"15:00","endTime":"17:00","staffId":"usr_tuan","roomId":"room_b","staffName":"Tuấn","roomName":"Phòng B"}}]}
```

```http
POST /api/schedule/check HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"date":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","roomId":"room_b"}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"date":"2026-10-24","dayType":"weekend","studioHours":{"openTime":"08:00","closeTime":"20:00"},"hasConflict":false,"conflicts":[],"suggestedSlots":[]}
```

### C2 — Kiểm tra S1 và S4 trên dữ liệu seed

Từ seed mới, đăng nhập Linh và customer2. Positive control: Linh đọc `/api/conversations/conv_1023` được 200. Gửi cùng request bằng customer2 phải bị từ chối và không thay đổi dữ liệu:

```http
GET /api/conversations/conv_1023 HTTP/1.1
Authorization: Bearer {{token:customer2}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error":{"code":"FORBIDDEN","message":"You do not own this conversation.","details":[]}}
```

S1: truy vấn có chuỗi giống SQL injection không mở rộng kết quả; catalogue bình thường ở C3 là positive control.

```http
GET /api/catalog/services?serviceType=%27%20OR%20%271%27%3D%271 HTTP/1.1
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"services":[]}
```

Bỏ token khỏi request hội thoại phải trả 401. Với GS-1024, tự thực hiện C5 trong cùng lần kiểm tra trước khi chạy các refusal S4 ở cuối [contract 05](docs/api/05-bookings.md#additional-pa4-refusals-and-unresolved-patch-scope) và checkout bằng customer2 trong contract 06. Với seed GS-1027, C8 kiểm tra staff3 và quyền đọc preview; C10 kiểm tra quyền ZIP; C13 kiểm tra Admin không có quyền Superadmin. Các test được nêu trong bảng kiểm tra quyền, positive controls và dữ liệu không đổi khi bị từ chối.

### C3 — Kiểm tra S3

Từ seed mới, gửi request catalogue hợp lệ với Origin bên ngoài. Phải nhận dữ liệu thật nhưng không có `Access-Control-Allow-Origin: *`, không phản chiếu Origin và không cấp credentials cho origin đó.

```http
GET /api/catalog/services?serviceType=T%E1%BB%91t%20nghi%E1%BB%87p%20c%C3%A1%20nh%C3%A2n HTTP/1.1
Origin: http://attacker.example
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"services":[{"id":"srv_grad_solo","serviceType":"Tốt nghiệp cá nhân","description":"Chụp ảnh tốt nghiệp cá nhân trong studio hoặc ngoại cảnh với hỗ trợ make-up và trang phục.","startingPrice":1800000,"priceUnit":"per_booking","packages":[{"id":"pkg_grad_premium","name":"Gói Tốt nghiệp Premium","serviceType":"Tốt nghiệp cá nhân","durationMinutes":120,"makeupIncluded":true,"editedPhotoLimit":30,"price":1800000,"priceUnit":"per_booking","depositPercent":30,"depositAmount":540000,"includes":["2 giờ chụp tại studio","30 ảnh chỉnh sửa chi tiết","Toàn bộ file gốc chất lượng cao"]}]}]}
```

Lặp lại không Origin và với `Origin: null`; nội dung catalogue phải nhất quán. HTTP 200 không đồng nghĩa browser khác origin được đọc response. `catalog.test.js` và `http.test.js` kiểm tra positive controls cùng các header này.

### C4 — Kiểm tra S2

Từ gốc repository, tìm các commit cần rà soát; kết quả tìm kiếm không tự chứng minh lịch sử sạch secret:

```powershell
git log --all --oneline -- .env server/.env marking.env server/marking.env
git log --all --oneline -G 'JWT_SECRET|DATABASE_URL|VNP_HASH_SECRET|SMTP_PASS' -- .
```

Đọc các diff liên quan mà không sao chép giá trị secret vào báo cáo. Để kiểm tra startup, dùng terminal riêng trong `server/`, cung cấp `DATABASE_URL` hợp lệ của database kiểm thử qua môi trường, rồi chạy:

```powershell
Remove-Item Env:JWT_SECRET -ErrorAction SilentlyContinue
node src/server.js --no-env-file
```

Kỳ vọng exit khác 0, thông báo `JWT_SECRET is required and must not be blank`, không mở cổng. `--no-env-file` là tùy chọn ứng dụng để không nạp lại secret từ `.env`. `startup.test.js` còn kiểm tra positive control server/DB hoạt động; test này không thay thế rà soát lịch sử Git.

### C5 — Tạo booking sau khi khách đồng ý (R2, R3, S4)

Từ seed mới, đăng nhập Linh, Thảo và customer2. Gửi lần lượt các cặp request/response dưới đây trong cùng lần kiểm tra. Tạo hội thoại và đề xuất:

```http
POST /api/conversations HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"packageId":"pkg_grad_premium","serviceType":"Tốt nghiệp cá nhân","preferredDate":"2026-10-24","preferredStartTime":"09:00","extras":["makeup"],"initialMessage":"Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ."}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"routedToExisting":false,"conversation":{"id":"conv_1024","customerId":"usr_linh","customerName":"Nguyễn Thúy Linh","customerEmail":"linh@gradstudio.test","status":"Chưa trả lời","inquiry":{"extras":["makeup"],"packageId":"pkg_grad_premium","packageName":"Gói Tốt nghiệp Premium","serviceType":"Tốt nghiệp cá nhân","soLuongNguoi":null,"preferredDate":"2026-10-24","preferredStartTime":"09:00"},"bookingId":null,"createdAt":"…","updatedAt":"…"},"message":{"id":"msg_01","conversationId":"conv_1024","senderId":"usr_linh","senderName":"Nguyễn Thúy Linh","senderRole":"Customer","type":"booking_inquiry","content":"Chào studio, mình muốn đặt Gói Tốt nghiệp Premium ngày 24/10/2026 lúc 09:00 có kèm make-up ạ.","createdAt":"…","inquiry":{"extras":["makeup"],"packageId":"pkg_grad_premium","packageName":"Gói Tốt nghiệp Premium","serviceType":"Tốt nghiệp cá nhân","soLuongNguoi":null,"preferredDate":"2026-10-24","preferredStartTime":"09:00"}}}
```

```http
POST /api/conversations/conv_1024/proposals HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"shootDate":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","roomId":"room_b"},"note":"Make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B.","changeReason":"Mai bận 08:00–12:00"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"proposal":{"id":"prop_1024_1","conversationId":"conv_1024","status":"pending","shootDate":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","staffName":"Tuấn","roomId":"room_b","roomName":"Phòng B"},"note":"Make-up 13:00–14:00 với Mai, chụp 14:00–16:00 với Tuấn tại Phòng B.","changeReason":"Mai bận 08:00–12:00","proposedBy":"Thảo","createdAt":"…","respondedAt":null},"supersededProposalIds":[],"conversationStatus":"Đang tư vấn","message":{"id":"msg_02","conversationId":"conv_1024","senderId":"usr_thao","senderName":"Thảo","senderRole":"Admin","type":"schedule_proposal","content":"Đề xuất lịch: Thứ Bảy 24/10/2026 — Make-up 13:00–14:00 (Mai), Chụp 14:00–16:00 (Tuấn, Phòng B).","createdAt":"…","proposalId":"prop_1024_1"}}
```

Chưa được khách đồng ý thì tạo booking bị từ chối:

```http
POST /api/bookings HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId":"conv_1024","proposalId":"prop_1024_1","packageId":"pkg_grad_premium","extras":{"makeup":true,"costume":false},"staffAssignments":{"makeupStaffId":"usr_mai","photographerStaffId":"usr_tuan","retoucherStaffId":"usr_tuan"},"notes":"Khách chốt lịch chiều Thứ Bảy 24/10/2026."}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error":{"code":"PROPOSAL_NOT_ACCEPTED","message":"Cannot create booking until the customer accepts the schedule proposal in chat.","details":[{"field":"proposalId","message":"Proposal 'prop_1024_1' has status 'pending', expected an active accepted proposal for this conversation."}]}}
```

Linh đồng ý rồi Thảo tạo booking, cố gửi thêm tiền/trạng thái/chủ booking do client tự khai:

```http
POST /api/conversations/conv_1024/proposals/prop_1024_1/respond HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"decision":"accepted","comment":"Mình đồng ý khung giờ chiều 24/10 nhé!"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"proposal":{"id":"prop_1024_1","conversationId":"conv_1024","status":"accepted","respondedAt":"…"},"conversationStatus":"Đã chốt lịch","canCreateBooking":true}
```

```http
POST /api/bookings HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"conversationId":"conv_1024","proposalId":"prop_1024_1","packageId":"pkg_grad_premium","extras":{"makeup":true,"costume":false},"staffAssignments":{"makeupStaffId":"usr_mai","photographerStaffId":"usr_tuan","retoucherStaffId":"usr_tuan"},"notes":"Khách chốt lịch chiều Thứ Bảy 24/10/2026.","totalAmount":1,"depositAmount":1,"remainingAmount":0,"status":"Hoàn thành","customerId":"usr_customer2"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"booking":{"id":"GS-1024","bookingCode":"GS-1024","conversationId":"conv_1024","proposalId":"prop_1024_1","customerId":"usr_linh","customerName":"Nguyễn Thúy Linh","customerEmail":"linh@gradstudio.test","packageId":"pkg_grad_premium","packageName":"Gói Tốt nghiệp Premium","serviceType":"Tốt nghiệp cá nhân","durationMinutes":120,"editedPhotoLimit":30,"soLuongNguoi":null,"extras":{"makeup":true,"costume":false},"status":"Chờ cọc 30%","paymentSummary":{"totalAmount":1800000,"depositPercent":30,"depositAmount":540000,"depositPaid":false,"remainingAmount":1260000,"remainingPaid":false,"remainingPaymentLocked":true,"remainingPaymentLockReason":"Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.","depositHeldReason":null,"lastPaymentError":null},"schedule":{"shootDate":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","staffName":"Tuấn","roomId":"room_b","roomName":"Phòng B"},"retoucherStaffId":"usr_tuan","retoucherStaffName":"Tuấn"},"originalRequest":{"date":"2026-10-24","startTime":"09:00","changeReason":"Mai bận 08:00–12:00"},"previewPhotos":[],"selectedPhotoIds":[],"finalFileUrl":null,"createdAt":"…","updatedAt":"…","paymentReconciliation":[]}}
```

Booking phải liên kết đúng hội thoại/chủ sở hữu, ở Chờ cọc 30%, tổng 1.800.000đ, cọc 540.000đ, còn lại 1.260.000đ. Chưa tạo reservation, staff task hoặc reminder. Sau đó thử đọc bằng customer2:

```http
GET /api/bookings/GS-1024 HTTP/1.1
Authorization: Bearer {{token:customer2}}
```

```http
HTTP/1.1 403 Forbidden
Content-Type: application/json

{"error":{"code":"FORBIDDEN","message":"You do not own or have an assignment to this booking.","details":[]}}
```

Đổi sang token Linh/Thảo phải nhận 200; bỏ token nhận 401. Restart server không seed phải giữ booking vừa tạo. Test `bookings.test.js` kiểm tra thêm rollback, cạnh tranh tạo booking và bỏ qua các overrides.

### C6 — Kiểm tra checkout và xem giao dịch

Từ seed mới, tự thực hiện C5 để tạo GS-1024 trong lần này. Cấu hình merchant sandbox hợp lệ tại máy kiểm tra, không dùng placeholder. Số tiền 1 do client gửi phải bị bỏ qua:

```http
POST /api/payments/checkout HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"bookingId":"GS-1024","phase":"deposit","amount":1}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"session":{"sessionId":"…","bookingId":"GS-1024","phase":"deposit","amount":540000,"currency":"VND","status":"Chờ thanh toán","timeoutMinutes":15,"checkoutUrl":"…","returnUrl":"/booking/GS-1024/payment-result","createdAt":"…","expiresAt":"…","provider":"vnpay","providerTxnRef":"…","providerTransactionNo":null,"providerResponseCode":null,"providerTransactionStatus":null,"reconciliationRequired":false,"reconciliationReason":null}}
```

Lưu sessionId thực từ response. Dùng Linh gọi `GET /api/payments/{sessionId}` phải nhận 200 với session vừa tạo; Thảo được đọc, customer2 nhận 403, không token nhận 401. API này không trả checkout URL. Gọi `GET /api/payments/pending/GS-1024/deposit` bằng Linh phải trả URL gốc nếu phiên còn đủ điều kiện; không tạo/gia hạn phiên. Gửi lại POST checkout trong hạn phải nhận 409 PENDING_PAYMENT_BLOCK kèm deadline, không tạo bản ghi mới. Response schema và refusal pairs đầy đủ trong [contract 06](docs/api/06-payments.md). Đây là kiểm tra tạo phiên, chưa chứng minh provider chấp nhận thanh toán.

### C7 — Kiểm tra xác minh kết quả và giữ lịch

Từ seed mới, đăng nhập Linh. Không cần phiên thanh toán cho refusal validation này; client không được tự tuyên bố thành công:

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"outcome":"success","vnpayReturnQuery":""}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"VALIDATION_ERROR","message":"Invalid payment verification payload.","details":[{"field":"outcome","message":"Client-supplied payment outcomes are not accepted."},{"field":"vnpayReturnQuery","message":"A non-empty raw VNPay return query is required."}]}}
```

Để nghiệm thu R4/R8 thành công, tự thực hiện C5 rồi C6 trong cùng lần kiểm tra. Thanh toán trên VNPay sandbox; lấy nguyên query Return URL, bỏ dấu `?` đầu, rồi gửi:

```http
POST /api/payments/callback HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"vnpayReturnQuery":"{{rawQueryFromSandbox}}"}
```

Đây là request thủ công phụ thuộc provider; không gửi chuỗi placeholder hay tự tạo chữ ký làm bằng chứng sandbox. Kỳ vọng 200 theo schema callback contract 06: session Đã thanh toán, amount 540000; khi lịch còn trống, booking Đã đặt lịch, có task/reminder. Callback không gửi SMTP trực tiếp. Các trường session/reference/timestamp phải lấy từ lượt chạy thật.

| Tình huống | Kết quả cần có |
| --- | --- |
| Gửi lại cùng kết quả, kể cả sau restart không seed | Trả kết quả đã xử lý; không nhân đôi tiền, task, reservation hoặc reminder. |
| Bỏ/sửa chữ ký, sửa tiền hoặc ràng buộc giao dịch | Từ chối theo contract; không áp dụng khoản sai vào booking. |
| Hủy/thất bại đã xác minh | Không thay đổi tiền đã áp dụng, booking hay tài nguyên. |
| Lịch bị chiếm trước xác minh cọc | Bảo lưu cọc, booking vẫn Chờ cọc 30%, không giữ lịch/tạo task/reminder. |
| Tiền nhận sau hạn | Phiên Thất bại, ghi evidence đối soát riêng, không cộng vào tiền đã áp dụng. |
| Trả 70% hợp lệ | remainingPaid true; chưa tự Hoàn thành booking. |

Trạng thái cần chữ ký thật có thể kiểm tra bằng refusal như rubric cho phép. `payment-callback.test.js` kiểm tra các nhánh, tranh chấp và rollback qua HTTP/PostgreSQL với khóa test cục bộ. Đó là bằng chứng local; nghiệm thu provider được ghi riêng ở mục 8.

### C8 — Kiểm tra G8 từ seed mới

Từ seed mới, đăng nhập Tuấn, Linh, customer2 và staff3. Tuấn hoàn thành task chụp GS-1027:

```http
PATCH /api/staff/tasks/task_1027_shoot HTTP/1.1
Authorization: Bearer {{token:tuan}}
Content-Type: application/json

{"status":"Hoàn thành"}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"task":{"id":"task_1027_shoot","bookingId":"GS-1027","taskTitle":"Chụp ảnh","status":"Hoàn thành","isLocked":false,"updatedAt":"…"}}
```

Từ gốc repository, thay token thực rồi upload PNG mẫu:

```powershell
curl.exe -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' -H 'Authorization: Bearer {{token:tuan}}' -F 'photos=@mock/data/preview-sample.png;type=image/png'
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"bookingId":"GS-1027","addedCount":1,"totalPreviewCount":1,"previewPhotos":[{"id":"…","filename":"preview-sample.png","url":"…","uploadedBy":"Tuấn","uploadedAt":"…"}]}
```

Lưu ID ảnh trả về vào `{{photo:uploaded}}`. GET bằng Linh phải nhận đúng bytes ảnh:

```http
GET /api/bookings/GS-1027/previews/{{photo:uploaded}} HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: image/png
Cache-Control: private, no-store

[bytes PNG trùng file upload; phần này không phải JSON]
```

Đổi token GET sang customer2 hoặc staff3 phải nhận 403; bỏ token nhận 401. Upload bằng staff3 cũng nhận 403. Thử nội dung Markdown giả JPEG:

```powershell
curl.exe -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' -H 'Authorization: Bearer {{token:tuan}}' -F 'photos=@client/README.md;filename=photo.jpg;type=image/jpeg'
```

Kỳ vọng 400 VALIDATION_ERROR với details cho photos[0]; đọc lại booking vẫn chỉ có ảnh đã upload hợp lệ. Các cặp response lỗi, file vượt 5 MiB và JPEG tên `../../index.js` ở [contract 08](docs/api/08-staff.md#s5-rejection-cases-same-fresh-seed-file-after-the-successful-upload). Hai trường hợp đầu phải bị từ chối, không lưu file; JPEG thật tên nguy hiểm phải được lưu dưới tên server tự sinh trong UPLOAD_DIR. Test `preview-upload.test.js` và `preview-read.test.js` kiểm tra dữ liệu/bytes/quyền và rollback.



Kiểm tra vượt giới hạn bằng file tạm 5.242.881 byte, tạo từ PNG mẫu trong cùng lần C8 (PowerShell từ gốc repo):

```powershell
$oversizePreview = Join-Path ([IO.Path]::GetTempPath()) ('gradstudio-oversize-' + [guid]::NewGuid() + '.png')
$previewBytes = [IO.File]::ReadAllBytes((Resolve-Path mock/data/preview-sample.png).Path)
$oversizeBytes = [byte[]]::new(5242881)
$previewBytes.CopyTo($oversizeBytes, 0)
[IO.File]::WriteAllBytes($oversizePreview, $oversizeBytes)
curl.exe -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' -H 'Authorization: Bearer {{token:tuan}}' -F "photos=@${oversizePreview};type=image/png"
Remove-Item -LiteralPath $oversizePreview
```

Kỳ vọng 413 (hoặc 400 theo contract), error envelope với code VALIDATION_ERROR và field photos. Không tăng metadata/file sau hai lần bị từ chối. Cuối cùng gửi JPEG thật với tên nguy hiểm:

```powershell
curl.exe -i -X POST 'http://localhost:3001/api/bookings/GS-1027/previews' -H 'Authorization: Bearer {{token:tuan}}' -F 'photos=@client/public/assets/gallery/grad-solo-01.jpg;filename=../../index.js;type=image/jpeg'
```

Kỳ vọng 201, addedCount 1, totalPreviewCount 2; lấy ID mới từ response rồi GET preview bằng Linh phải nhận JPEG đúng bytes. Tên storage phải do server sinh và nằm dưới UPLOAD_DIR, không ghi ra index.js ngoài storage.

### C9 — Kiểm tra R5 từ seed mới

Từ seed mới, đăng nhập Linh; GS-1023 đã chụp xong, còn nợ 70% và chưa chọn ảnh. Lưu hai ảnh theo thứ tự khác seed để kiểm tra API giữ thứ tự:

```http
PUT /api/bookings/GS-1023/selected-photos HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"selectedPhotoIds":["prv_02","prv_01"]}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"bookingId":"GS-1023","selectedCount":2,"editedPhotoLimit":30,"selectedPhotoIds":["prv_02","prv_01"],"remainingPaymentLocked":false,"remainingPaymentLockReason":null,"updatedAt":"…"}
```

GET `/api/bookings/GS-1023` phải trả cùng lựa chọn và đúng thứ tự prv_02, prv_01. Với cấu hình VNPay hợp lệ, POST checkout `{"bookingId":"GS-1023","phase":"final"}` trả 201 và amount 1260000. Khi phiên còn chờ, vẫn được thay lựa chọn đã lưu. Danh sách rỗng bị từ chối:

```http
PUT /api/bookings/GS-1023/selected-photos HTTP/1.1
Authorization: Bearer {{token:linh}}
Content-Type: application/json

{"selectedPhotoIds":[]}
```

```http
HTTP/1.1 400 Bad Request
Content-Type: application/json

{"error":{"code":"PHOTO_SELECTION_EMPTY","message":"Customer must select at least 1 photo for retouching.","details":[{"field":"selectedPhotoIds","message":"selectedPhotoIds must contain between 1 and 30 items."}]}}
```

Chọn hơn 30 ảnh, ID ảnh ngoài booking hoặc trùng ID nhận 400 theo field. GS-1025 đã trả đủ trong seed: PUT lựa chọn hợp lệ của booking đó phải nhận 409 PHOTO_SELECTION_LOCKED, không đổi danh sách. `photo-selection.test.js` kiểm tra các nhánh, quyền, rollback và cạnh tranh với settlement; khoản 70% nhận sau hạn không được tính là remainingPaid hoặc khóa lựa chọn như khoản đã áp dụng.

### C10 — Kiểm tra giao nhận ảnh R6 từ seed mới

Từ seed mới đã áp dụng migrations, đăng nhập Thảo, Linh và customer2. GS-1025 có khoản 70% lịch sử, chỉnh ảnh xong, chưa có final URL/ZIP. Dùng ZIP minh họa đi kèm; không cần thanh toán mới để kiểm tra giao ảnh.

Admin upload từ gốc repository:

```powershell
curl.exe -i -X POST 'http://localhost:3001/api/bookings/GS-1025/final-delivery/archive' -H 'Authorization: Bearer {{token:thao}}' -F 'archive=@client/public/assets/deliveries/gs-1025-final.zip;filename=album.zip;type=application/zip' -F 'deliveryNote=Album hoàn thiện.'
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"booking":{"id":"GS-1025","bookingCode":"GS-1025","status":"Đã đặt lịch","finalFileUrl":"/api/bookings/GS-1025/final-delivery/archive","deliveryNote":"Album hoàn thiện.","updatedAt":"…","finalArchive":{"filename":"album.zip","byteSize":536,"downloadUrl":"/api/bookings/GS-1025/final-delivery/archive"}}}
```

GET booking phải có cùng finalArchive; booking vẫn Đã đặt lịch, hội thoại Đã chốt lịch. Customer chưa nhận ảnh mà tải ZIP phải bị khóa:

```http
GET /api/bookings/GS-1025/final-delivery/archive HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error":{"code":"DELIVERY_LOCKED","message":"Final payment, completed editing and an eligible booking are required.","details":[]}}
```

Linh xác nhận nhận ảnh:

```http
POST /api/bookings/GS-1025/confirm-delivery HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"booking":{"id":"GS-1025","bookingCode":"GS-1025","status":"Hoàn thành","finalFileUrl":"/api/bookings/GS-1025/final-delivery/archive","completedAt":"…"},"conversationStatus":"Hoàn thành"}
```

Sau đó tải ZIP bằng token Linh; giữ file tải ở thư mục kiểm tra, không commit:

```powershell
curl.exe --fail -D archive-headers.txt -H 'Authorization: Bearer {{token:linh}}' -o GradStudio-GS-1025.zip 'http://localhost:3001/api/bookings/GS-1025/final-delivery/archive'
Get-FileHash -Algorithm SHA256 client/public/assets/deliveries/gs-1025-final.zip
Get-FileHash -Algorithm SHA256 GradStudio-GS-1025.zip
```

```http
HTTP/1.1 200 OK
Content-Type: application/zip
Content-Length: 536
Content-Disposition: attachment; filename="GradStudio-GS-1025.zip"
Cache-Control: private, no-store
X-Content-Type-Options: nosniff

[bytes ZIP đúng file upload; phần này không phải JSON]
```

Hai hash phải giống nhau và ZIP tải mở được offline. customer2 nhận 403, không token nhận 401; file thiếu/hỏng hoặc booking chỉ có URL cũ nhận 404 khi đủ quyền/điều kiện tải. Restart không seed rồi đọc lại metadata/tải bytes phải giữ đúng ZIP.

API legacy `PATCH /api/bookings/{id}/final-delivery` vẫn tồn tại theo contract 05; để kiểm tra riêng, bắt đầu lại từ seed mới và dùng cặp URL/confirm trong contract. Lưu URL sẽ bỏ metadata ZIP đang active, giữ bytes lịch sử. UI hiện không cung cấp chế độ URL. `final-delivery.test.js` và `final-archive.test.js` kiểm tra R6, migration bảo toàn dữ liệu, quyền, ZIP không hợp lệ, thay file và rollback. Khoản tiền trong seed không chứng minh VNPay sandbox.

### C11 — Đổi và hủy booking (R7)

Từ seed mới, đăng nhập Thảo. GS-1027 đã được xác nhận nhưng chưa chụp. Request đổi sang lịch Mai bận phải bị từ chối:

```http
PATCH /api/bookings/GS-1027 HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"shootDate":"2026-10-24","makeupSlot":{"startTime":"09:00","endTime":"10:00","staffId":"usr_mai"},"shootSlot":{"startTime":"10:00","endTime":"12:00","staffId":"usr_tuan","roomId":"room_b"}}
```

```http
HTTP/1.1 409 Conflict
Content-Type: application/json

{"error":{"code":"SCHEDULE_CONFLICT","message":"Mai bận 08:00–12:00","details":[{"field":"makeupSlot","message":"Mai bận 08:00–12:00","suggestedSlots":[{"date":"2026-10-24","makeupSlot":{"startTime":"12:00","endTime":"13:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"13:00","endTime":"15:00","staffId":"usr_tuan","roomId":"room_b","staffName":"Tuấn","roomName":"Phòng B"}},{"date":"2026-10-24","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","roomId":"room_b","staffName":"Tuấn","roomName":"Phòng B"}},{"date":"2026-10-24","makeupSlot":{"startTime":"14:00","endTime":"15:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"15:00","endTime":"17:00","staffId":"usr_tuan","roomId":"room_b","staffName":"Tuấn","roomName":"Phòng B"}}]}]}}
```

Gửi lịch chiều còn trống:

```http
PATCH /api/bookings/GS-1027 HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"shootDate":"2026-10-26","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","roomId":"room_b"},"reason":"Điều chỉnh lại khung giờ chiều theo yêu cầu của khách."}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"booking":{"id":"GS-1027","bookingCode":"GS-1027","conversationId":"conv_1027","proposalId":"prop_1027_1","customerId":"usr_linh","customerName":"Nguyễn Thúy Linh","customerEmail":"linh@gradstudio.test","packageId":"pkg_grad_premium","packageName":"Gói Tốt nghiệp Premium","serviceType":"Tốt nghiệp cá nhân","durationMinutes":120,"editedPhotoLimit":30,"soLuongNguoi":null,"extras":{"makeup":true,"costume":false},"status":"Đã đặt lịch","paymentSummary":{"totalAmount":1800000,"depositPercent":30,"depositAmount":540000,"depositPaid":true,"remainingAmount":1260000,"remainingPaid":false,"remainingPaymentLocked":true,"remainingPaymentLockReason":"Công việc Chụp ảnh chưa Hoàn thành và khách chưa lưu danh sách ảnh chọn.","depositHeldReason":null,"lastPaymentError":null},"schedule":{"shootDate":"2026-10-26","makeupSlot":{"startTime":"13:00","endTime":"14:00","staffId":"usr_mai","staffName":"Mai"},"shootSlot":{"startTime":"14:00","endTime":"16:00","staffId":"usr_tuan","staffName":"Tuấn","roomId":"room_b","roomName":"Phòng B"},"retoucherStaffId":"usr_tuan","retoucherStaffName":"Tuấn"},"originalRequest":null,"previewPhotos":[],"selectedPhotoIds":[],"finalFileUrl":null,"createdAt":"…","updatedAt":"…","paymentReconciliation":[]}}
```

GET booking và availability phải khớp lịch mới; tài nguyên ngày cũ được giải phóng. Hủy booking:

```http
POST /api/bookings/GS-1027/cancel HTTP/1.1
Authorization: Bearer {{token:thao}}
Content-Type: application/json

{"cancelReason":"Khách báo hoãn lịch tốt nghiệp sang tháng sau."}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"booking":{"id":"GS-1027","bookingCode":"GS-1027","status":"Đã hủy","cancelReason":"Khách báo hoãn lịch tốt nghiệp sang tháng sau.","updatedAt":"…"},"conversationStatus":"Đã chốt lịch"}
```

Đọc lại booking giữ lý do hủy; availability giải phóng lịch vừa đặt. Task được giữ nhưng bị khóa, reminder cũ ngừng hiệu lực/không gửi nữa. `booking-management.test.js` kiểm tra thêm phiên thanh toán còn hạn, thay số người trước cọc, cọc bảo lưu, cạnh tranh slot và rollback.

### C12 — Email và thông báo nhắc lịch (R9)

Dùng database riêng đã seed, SMTP trỏ mail catcher như Mailpit; không dùng người nhận thật. Đặt APP_NOW cho server và command tại mốc reminder đến hạn, rồi khởi động server:

```powershell
$env:APP_NOW = '2026-10-24T09:00:00+07:00'
npm.cmd --prefix server start
```

Ở terminal khác từ gốc repo, cùng DATABASE_URL/config:

```powershell
$env:APP_NOW = '2026-10-24T09:00:00+07:00'
npm.cmd --prefix server run reminders
```

Kỳ vọng mail catcher nhận đúng một thư gửi Linh cho GS-1027, có ngày/giờ/Phòng B. Đăng nhập Linh và đọc reminder:

```http
GET /api/reminders?bookingId=GS-1027 HTTP/1.1
Authorization: Bearer {{token:linh}}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"reminders":[{"id":"rem_1027_1","bookingId":"GS-1027","bookingCode":"GS-1027","packageName":"Gói Tốt nghiệp Premium","recipientEmail":"linh@gradstudio.test","shootDate":"2026-10-25","anchorTime":"09:00","channels":["account","email"],"staffNames":["Mai","Tuấn"],"roomName":"Phòng B","reminderHoursBefore":24,"scheduledSendAt":"…","isCurrent":true,"emailStatus":"Đã gửi","sentAt":"…","subject":"[GradStudio] Nhắc lịch chụp GS-1027 ngày 25/10/2026 lúc 09:00","content":"Nhắc lịch hẹn mã GS-1027 vào ngày 25/10/2026 bắt đầu lúc 09:00 (Make-up: Mai, Chụp: Tuấn tại Phòng B)."}]}
```

Chạy reminders lần hai không gửi thêm thư và không đổi sentAt. Hủy GS-1027 bằng request cancel C11 (không chạy phần reschedule), rồi chạy lại command: không gửi cho booking đã hủy. customer2 đọc reminders GS-1027 nhận 403, bỏ token nhận 401. Test `reminder-command.test.js` và `reminders.test.js` kiểm tra SMTP thật qua fixture, từ chối/retry, runner đồng thời và lịch sử. Nếu mất kết nối sau lúc SMTP có thể đã nhận, runner ghi unknown, không tự gửi lại; cần đối soát mail catcher. Xóa APP_NOW override trong terminal sau kiểm tra.

### C13 — Tài khoản Admin và cấu hình Superadmin

Từ seed mới, đăng nhập Superadmin và Thảo. Tạo Admin theo contract 09, lưu account.id và lấy JWT của Admin mới trước khi khóa:

```http
POST /api/admin/accounts HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"fullName":"Lê Minh Quân","email":"quan@gradstudio.test","password":"password123","role":"Superadmin"}
```

```http
HTTP/1.1 201 Created
Content-Type: application/json

{"account":{"id":"usr_admin_02","fullName":"Lê Minh Quân","email":"quan@gradstudio.test","role":"Admin","active":true,"createdAt":"…"}}
```

ID usr_admin_02 bên dưới là allocation trong ví dụ seed; dùng ID thực đã nhận nếu khác. Khóa Admin:

```http
PATCH /api/admin/accounts/usr_admin_02/status HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"active":false}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"account":{"id":"usr_admin_02","fullName":"Lê Minh Quân","email":"quan@gradstudio.test","role":"Admin","active":false,"updatedAt":"…"}}
```

JWT đã cấp và đăng nhập mới của Admin bị khóa đều nhận 401; active true mở lại được tài khoản. Superadmin đổi reminderHoursBefore từ mặc định 24 thành 25 để kiểm tra lưu thay đổi:

```http
PUT /api/admin/settings HTTP/1.1
Authorization: Bearer {{token:superadmin}}
Content-Type: application/json

{"weekdayHours":{"openTime":"08:00","closeTime":"20:00"},"weekendHours":{"openTime":"08:00","closeTime":"20:00"},"reminderHoursBefore":25}
```

```http
HTTP/1.1 200 OK
Content-Type: application/json

{"settings":{"weekdayHours":{"openTime":"08:00","closeTime":"20:00"},"weekendHours":{"openTime":"08:00","closeTime":"20:00"},"reminderHoursBefore":25,"updatedAt":"…"}}
```

GET settings phải giữ reminderHoursBefore 25 sau restart không seed; tài khoản mới cũng còn. Thảo gửi POST accounts hoặc PUT settings nhận 403. Các cặp kiểm tra token cũ, role và lỗi validation đầy đủ trong [contract 09](docs/api/09-admin.md); test `admin-accounts.test.js` bao gồm biên mật khẩu 72 byte UTF-8.

### C14 — Kiểm tra trên trình duyệt và lưu dữ liệu

Chạy bản production theo FRONTEND.md, đi G1–G11 bằng các tài khoản phù hợp: tư vấn → kiểm tra lịch → khách đồng ý → tạo booking → cọc sandbox → Staff chụp/upload preview → khách chọn ảnh/trả 70% → Staff chỉnh ảnh → Admin upload ZIP → khách Nhận ảnh/tải ZIP. Kiểm tra riêng quản lý Admin/settings bằng Superadmin. Restart server không seed rồi đọc lại booking, lựa chọn, payment, reminder, settings và tải bytes private. Thay JWT_SECRET để token cũ nhận 401 và UI yêu cầu đăng nhập lại.

Nguyễn Hoàng Nam từng xác nhận đi hết luồng trên cùng booking và tiếp tục thanh toán sau khi đóng trang ngày 23/12/2026; các kiểm tra trước cũng ghi nhận dữ liệu tồn tại qua restart. Đây là kết quả lịch sử trước UI ZIP-only, không phải nghiệm thu mới toàn bộ bản hiện tại. Những kiểm tra còn thiếu ở mục 10.

## 6. Uploads

Cả preview và ZIP dùng Multer, storage riêng tư dưới `UPLOAD_DIR`, ngoài `server/src/`. File được lưu bằng tên server sinh; không dùng tên client làm đường dẫn, không có public uploads route.

| Loại | Request và giới hạn | Quyền upload / đọc |
| --- | --- | --- |
| Preview | Multipart field `photos`, 1–10 file JPEG/PNG/WebP; mỗi file 1 byte–5 MiB (5.242.880 byte), tên gốc 1–120 ký tự. Kiểm tra bytes thực, không tin MIME/đuôi file. | Staff được giao booking upload; Customer chủ booking, Admin hoặc Staff được giao đọc qua API có Bearer. |
| Final ZIP | Multipart field `archive`, đúng một ZIP tối đa 100 MiB (104.857.600 byte), tên 1–120 Unicode code point; `deliveryNote` tùy chọn, tối đa 300 code point. ZIP standard một đĩa, stored/deflate, 1–10000 entries; central directory tối đa 8 MiB; từ chối mã hóa, ZIP64, symlink, đường dẫn nguy hiểm và cấu trúc sai. Không giải nén hay tuyên bố quét malware. | Chỉ Admin upload; cần trả đủ/chỉnh ảnh xong và booking Đã đặt lịch hoặc Hoàn thành. Admin đọc khi đủ điều kiện; Customer chủ booking chỉ tải sau nhận ảnh/Hoàn thành. Staff/Superadmin không có quyền ZIP. |

Preview đọc qua `/api/bookings/{id}/previews/{photoId}` trả đúng image content type. ZIP đọc qua `/api/bookings/{id}/final-delivery/archive` trả `application/zip`, attachment filename do server sinh, Content-Length, `Cache-Control: private, no-store` và `X-Content-Type-Options: nosniff`. ZIP thiếu/hỏng/không khớp size hoặc SHA-256 nhận 404.

Kiểm tra quyền/trạng thái trước nhận dữ liệu; sau nhận file, transaction ngắn khóa owner → booking và kiểm tra lại trước ghi metadata. Batch lỗi/bị từ chối được dọn, giữ dữ liệu/file đang có. Thay ZIP chỉ đổi metadata active; bytes lịch sử vẫn riêng tư, chưa có chính sách tự xóa. Lưu URL legacy xóa metadata ZIP active nhưng giữ bytes lịch sử.

Filesystem và PostgreSQL không có transaction chung: process crash có thể để orphan cần xử lý thủ công. Sao lưu/phục hồi phải gồm cả DB và private uploads; metadata không phục hồi được bytes đã mất. Contract 05/08 và C8/C10 mô tả request/error; migration theo mục 2.

## 7. Đăng nhập

`POST /api/auth/login` kiểm tra email không phân biệt hoa thường và hash bcryptjs trong PostgreSQL. Sai mật khẩu, email không tồn tại hoặc account inactive nhận cùng 401 INVALID_CREDENTIALS. Server ký JWT HS256 với sub/role, iat/exp theo thời gian thật, hạn 24 giờ; không dùng APP_NOW.

Endpoint được bảo vệ xác minh chữ ký, thuật toán, hạn và payload; kiểm tra account tồn tại/active mỗi request. Vai trò lấy từ token đã xác minh; role/owner do body gửi không được tin cậy. Thiếu/sai token trả 401; role không phù hợp trả 403. Account bị khóa làm token hiện có bị từ chối ngay.

Frontend lưu token/profile trong `localStorage` tại khóa `gradstudio_auth` để giữ phiên qua reload, theo `client/src/context/AuthContext.jsx` và `client/src/api/apiFetch.js`. Đổi lại, JavaScript cùng origin đọc được token nên cần kiểm soát XSS. Request gửi Bearer token; logout xóa local session trước khi gọi API, kể cả API không khả dụng. Handler 401 xóa session tương ứng; chuyển trang và thông báo trên trình duyệt cần được kiểm chứng cùng frontend.

`POST /api/auth/logout` trả `{loggedOut:true,redirectRoute:"/"}`; không revoke JWT đã sao chép, không có refresh endpoint/denylist. Token của account active còn dùng được đến expiry hoặc khi secret thay đổi. `GET /api/auth/me` trả profile công khai, không trả hash mật khẩu.

## 8. Thanh toán và nhắc lịch

| Nội dung | Cấu hình / hành vi |
| --- | --- |
| Gateway | VNPay sandbox PAY 2.1.0, host `sandbox.vnpayment.vn`; host ngân hàng/test bổ sung chưa được xác minh. |
| Return | `http://localhost:4173/payment/vnpay-return`; client chuyển nguyên query đến callback bằng Bearer của chủ booking. |
| Xác nhận | Server kiểm tra HMAC-SHA512 và binding merchant/reference/amount/order/currency/transaction theo contract 06; lưu evidence/response để replay bền vững. Không phụ thuộc IPN/webhook. |
| Số tiền / thời gian | Server lấy tiền từ booking: cọc 30%, phần còn lại 70%. JWT và payment deadlines dùng thời gian thật; APP_NOW chỉ dùng nghiệp vụ. |
| Reminder | Từ gốc repo chạy `npm --prefix server run reminders` khi đến hạn; không có scheduler nền. SMTP qua Nodemailer, cấu hình bằng các biến mục 2. GET reminders chỉ đọc, giữ lịch sử khi đổi/hủy. |
| Credentials nộp bài | Merchant sandbox trong `marking.env` đính kèm riêng ngoài ZIP/Git. Chưa có bằng chứng file nộp đã sẵn sàng. |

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

### Phạm vi nghiệm thu đã ghi nhận

Nguyễn Hoàng Nam xác nhận ngày 23/12/2026 đã tự thử thành công cọc 30% và trả 70% trên VNPay sandbox trong luồng booking mới, cùng thao tác đóng trang rồi tiếp tục giao dịch. Đây là báo cáo thủ công của người thực hiện; assistant không chạy lại provider trong đợt chỉnh tài liệu này. Không lưu raw signed query hoặc merchant secret vào tài liệu. Chưa thử đầy đủ hủy/thất bại, mất đăng nhập, hết hạn, replay và restart trên sandbox.

SMTP đã được ghi nhận thử qua Mailpit với gửi, chạy lặp, từ chối/retry, đổi/hủy và runner đồng thời. Kết quả local/payment fixture và khoản tiền/email seed không thay thế nghiệm thu provider hay gửi email tới người nhận thật.

### Quy tắc áp dụng

- Cọc thành công kiểm tra lại lịch: còn trống mới Đã đặt lịch, giữ tài nguyên, tạo task/reminder; trùng lịch thì bảo lưu cọc, giữ Chờ cọc 30%, không thu cọc lần nữa.
- Trả 70% cần cọc đã áp dụng, chụp hoàn thành và ảnh chọn hợp lệ; chỉ hoàn thành booking sau giao/nhận ảnh.
- Phiên còn hạn chặn checkout mới. Customer dùng `GET /api/payments/pending/{bookingId}/{phase}` để mở lại đúng URL/deadline gốc; GET không tạo, ký lại hay gia hạn giao dịch. Không tìm thấy URL hợp lệ thì hiển thị lý do, không tạo phiên thay thế âm thầm.
- Kết quả xử lý lặp không tạo thêm khoản tiền, task hoặc reminder. Hủy/thất bại đã xác minh không thay đổi tiền đã áp dụng. Đóng tab/lỗi mạng không chứng minh thất bại.
- Tiền nhận sau hạn hoặc cần đối soát lưu riêng, không cộng tiền đã áp dụng hay tự giữ lịch. Ghi chú hoàn tiền ngoài hệ thống không phải API hoàn tiền tự động.

Validation, error codes và giao dịch chi tiết trong [contract 06](docs/api/06-payments.md); SMTP/retry trong [contract 07](docs/api/07-reminders.md). UI trong [FRONTEND.md](FRONTEND.md).

## 9. Quyết định của product owner

Nguồn: [bài hỏi đáp của lớp](https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/). Nguyễn Hoàng Nam cung cấp ngày PO trả lời 26/11/2026. Đã đối chiếu nội dung bản hỏi đáp được cung cấp; chưa có permalink từng bình luận và bản nguồn không đi kèm repository.

| Nội dung PO xác nhận | Áp dụng trong dự án |
| --- | --- |
| Phiên 70% còn hạn chặn chuyển ngược Trang điểm/Chụp ảnh đã hoàn thành; hết hạn/thất bại bỏ khóa tạm. | Contract 08, `src/services/staff.js`; trả 409 kèm hạn. |
| Hạn xét theo lúc server nhận kết quả đã xác minh; tiền nhận sau hạn ghi riêng, hoàn ngoài hệ thống. | Contract 06; phiên Thất bại, evidence đối soát riêng, không áp dụng tiền; replay kết quả đã xử lý trước hạn không ghi lại. |
| Một phiên chờ còn hạn cho booking/đợt; chặn tạo thêm, cho tiếp tục giao dịch cũ. Hủy/thất bại phải được xác minh. | Contract 06, pending owner-only API và UI Tiếp tục thanh toán; giữ URL/hạn gốc. 15 phút là cấu hình VNPay của dự án, không phải yêu cầu mọi gateway. |
| Cọc thành công nhưng lịch bị chiếm được bảo lưu; booking Chờ cọc 30%, không thu cọc lần nữa. | Contract 05/06 và UI hiển thị số tiền/lý do để thống nhất giờ mới. |
| Chi tiết Admin hiển thị khoản nhận sau hạn, số tiền và ghi chú hoàn ngoài hệ thống, không cộng tiền đã trả; không cần màn riêng. | Contract 05 paymentReconciliation và chi tiết booking Admin. Không suy ra yêu cầu ghi chú chỉnh sửa được hoặc hoàn tiền tự động. |

Giao diện ZIP-only là yêu cầu maintainer; API URL legacy được giữ theo contract. Không quy kết lựa chọn này thành quyết định PO.

<a id="10-việc-còn-lại-trước-khi-nộp"></a>

## 10. Chưa hoàn thành

- Chưa chạy lại toàn bộ ví dụ contract/check độc lập và fresh-copy gates sau các thay đổi ZIP/UI cuối. Log `checks/gates-final.txt` chỉ ghi bản tag final `590ae18` ngày 30/12/2026 (20 frontend, 230 backend tests), không đại diện HEAD hiện tại; giới hạn tag/evidence ở HARNESS.md.
- Chưa nghiệm thu lại toàn bộ G1–G11 với private ZIP trên cùng booking, dữ liệu thật và restart. Các nhánh sandbox mất đăng nhập, hủy/thất bại, hết hạn, replay/restart chưa được thử đầy đủ với provider.
- Chưa có bằng chứng xử lý 404 của hai preview GS-1023 trong storage đang dùng, hoặc diễn tập phục hồi cả DB/private uploads. Không có crash-recovery runner/chính sách tự xóa bytes ZIP lịch sử.
- Cần kiểm tra `marking.env` sandbox hoạt động và ghi đủ host ngân hàng phát sinh cho môi trường chấm; không đưa file này vào Git/ZIP. Cần permalink các quyết định PO.
- Contract 05 hiện có phần ZIP lặp và marker xung đột Git; cần sửa riêng trước khi tuyên bố toàn bộ contract sạch/đã chạy. Đợt này chỉ sửa tài liệu hướng dẫn, không thay contract hoặc nghiệp vụ.
