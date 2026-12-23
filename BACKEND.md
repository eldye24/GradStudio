# GradStudio — Backend PA#4

Tài liệu vận hành và kiểm chứng trạng thái backend hiện tại. API contract nằm trong [docs/api/README.md](docs/api/README.md); quy tắc làm việc nằm trong [AGENT.md](AGENT.md). Prompt và nhật ký sử dụng AI được lưu riêng tại `brief.md` và `AI-LOG.md`.

## 1. Thành viên

| Họ tên | Mã số sinh viên |
| --- | --- |
| Nguyễn Hoàng Nam | 24120097 |

## 2. Cách chạy

### Môi trường và cấu trúc

- Node.js 22, Express 5, JavaScript ES modules; PostgreSQL 17, kết nối qua `pg`.
- `server/src/app.js` tạo ứng dụng; `server/src/server.js` kiểm tra kết nối DB và mở cổng trên `0.0.0.0` theo `PORT`.
- `server/src/config/env.js` tập trung đọc cấu hình; routes, services, middleware và data access nằm trong `server/src/`.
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
| `UPLOAD_DIR` | Seed và API dùng chung thư mục private; đường dẫn tương đối tính từ `server/`, mặc định runtime `uploads`, phải ngoài `server/src/` (kiểm tra cả realpath). Seed yêu cầu khai báo biến, dùng namespace `gradstudio-managed/`; API dùng `batch-<random>/` và tên file UUID. Không expose static. |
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

Client gọi `/api` tương đối. Vite dev/preview hiện proxy tới `http://localhost:3001`; chạy Express ở cổng này và không chạy mock chiếm cùng cổng. Từ `client/`, chạy dev bằng `npm.cmd run dev`, hoặc build/preview bằng `npm.cmd run build` rồi `npm.cmd run preview`; mở `http://localhost:4173`. Cả dev và preview dùng cổng 4173 với `strictPort: true`, không chạy đồng thời; nếu cổng bận, Vite báo lỗi và không tự chuyển cổng. Không tự dừng process khác đang chiếm cổng. Phiên đăng nhập ở localhost:5173 không được chia sẻ với localhost:4173; cần đăng nhập lại. Luồng thanh toán frontend được mô tả trong FRONTEND.md; các API nghiệp vụ chưa có được liệt kê ở mục 10.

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

Chạy `npm test` từ `server/`. Các kiểm tra C1–C13 nằm trong mục 5 theo thứ tự. Mỗi kiểm tra bắt đầu độc lập từ seed mới; thực hiện các request prerequisite trong contract được dẫn trước khi kiểm tra. C14 ghi bằng chứng trình duyệt và restart, không thay thế các request kiểm tra độc lập. Đường dẫn src/ và tên file test trong bảng lần lượt tương đối với server/ và server/test/.

| Quy tắc | Nơi thực thi / trạng thái hiện tại | Test chứng minh | Request hoặc kiểm tra |
| --- | --- | --- | --- |
| R1 — Trùng lịch | `src/services/schedule.js`, `src/db/schedule.js`; chat dùng lại kiểm tra này. Kiểm tra từng người/phòng với khoảng nửa mở; chờ cọc/hủy không chặn lịch, reservation đã xác nhận có chặn. | `schedule.test.js`: `R1 Mai at 09:00 and contract example 1 name the busy interval and include the afternoon alternative`; `R1 confirmed booking intervals block, waiting/cancelled do not; exclusion affects only its booking`. | C1; các ví dụ độc lập trong contract 04. |
| R2 — Khách đồng ý trước tạo booking | `src/services/bookings.js`, `src/db/bookings.js`; `src/services/bookings.js`, `src/db/bookings.js`: proposal active accepted, conversation duy nhất; transaction theo lock order customer/conversation/proposal của chat. | `bookings.test.js`: `R2 R3 S1 S4 booking create/read on isolated PostgreSQL`. `bookings.test.js`: pending/rejected/expired/foreign proposal; accepted tạo GS-1024; hai thứ tự race với thay proposal; hai POST chỉ một thành công; rollback counter/liên kết. | C5; prerequisites và POST trong contract 05. |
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
| S4 — Quyền truy cập | `server/src/routes/staff.js`, `server/src/services/staff.js` giới hạn task cho Staff được giao. `server/src/routes/bookings.js`, `server/src/services/previews.js` giới hạn upload cho Staff được giao và quyền đọc ảnh cho Customer chủ booking, Admin hoặc Staff được giao. | `staff.test.js` — `R6 S4 list includes locked editing with exact dates, nulls and assignee scope`. `preview-upload.test.js` — `S4 authorization and booking state are checked before upload storage`. `preview-read.test.js` — `S1 S4 wrong role/ownership, tokens, cross-booking IDs and malformed paths are denied`. | C2, C5 và [C8](#c8--kiểm-tra-g8-từ-seed-mới). |
| S5 — Upload | `server/src/services/preview-storage.js`, `server/src/services/previews.js` giới hạn multipart, kiểm tra chữ ký JPEG/PNG/WebP, sinh tên lưu UUID và dọn batch lỗi. `server/src/routes/bookings.js` bảo vệ đường đọc ảnh và trả `Cache-Control: private, no-store`. | `preview-upload.test.js` — `S5 PNG/JPEG/WebP bytes persist with safe generated paths and incremental galleries`, `S5 invalid batches leave existing files and metadata untouched`, `S5 multipart truncation and DB failure roll back full batches and clean disk`. `preview-read.test.js` — `S4 S5 each allowed reader receives exact uploaded and seeded bytes, private headers and no public bypass`. | [C8](#c8--kiểm-tra-g8-từ-seed-mới). |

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

### C5 — Booking R2/R3/S1/S4 (phạm vi đã kiểm chứng)

Chạy độc lập từ fresh seed theo phần prerequisite đầy đủ trong [contract 05](docs/api/05-bookings.md): login Linh/Thảo/customer2/staff3; Linh POST inquiry, Thảo POST proposal chiều 24/10. POST booking trước acceptance trả 409 PROPOSAL_NOT_ACCEPTED. Linh accept rồi gửi chính POST đó (kể cả monetary/status/customer overrides trong ví dụ) trả 201 GS-1024, Chờ cọc 30%, tổng 1800000, cọc 540000, còn lại 1260000; không giữ tài nguyên, tạo task/reminder hoặc payment.

GET `/api/bookings?paymentStage=unpaid_deposit` bằng Linh chứa GS-1024; GET detail bằng Linh/Thảo trả dữ liệu đã lưu. Customer2 không thấy booking Linh trong list và bị 403 khi đọc detail. Staff được giao trong booking đọc được detail nhưng không có quyền list. staff3 bị 403. ID không tồn tại trả 404; URL encoding hỏng và filter scalar sai/repeated/object trả 400. Test S1 dùng injection-like ID/filter với snapshot dữ liệu, không mở rộng quyền hoặc gây 500.

Bằng chứng bổ sung trong `bookings.test.js`: kiểm tra quyền, dữ liệu tiền do server quyết định, tạo đồng thời, rollback và đọc lại booking qua app/pool mới. Test tự tạo prerequisites; fixture DB chỉ dùng cho trạng thái chưa có API. Việc tạo lại app/pool không thay thế nghiệm thu restart process và trình duyệt.

### C6 — Kiểm tra checkout và xem giao dịch

Bắt đầu từ seed mới. Chạy các request prerequisite của [contract 06](docs/api/06-payments.md) để đăng nhập Linh/Thảo/customer2, tạo hội thoại, đề xuất, đồng ý và booking GS-1024. Cấu hình sandbox hợp lệ trong .env cục bộ.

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

C7 chạy độc lập: seed mới, thực hiện đầy đủ prerequisite và checkout trong contract 06 như C6. Thanh toán trên VNPay sandbox rồi lấy nguyên query từ Return URL, bỏ dấu ? đầu; dùng token của Linh gửi:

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

Kết quả ghi nhận ngày 2026-12-16: nhóm G8 ban đầu pass 18/18 và chuỗi request contract 08 pass qua HTTP/Supertest từ seed mới. Sau khi sửa lỗi khóa khi upload chậm và lỗi phản hồi path sai encoding, nhóm upload/read/regression pass 16/16 và toàn suite pass 172/172 trên Node 22.24.0, PostgreSQL 17 (41,646 giây). Phạm vi gồm HTTP local và callback ký bằng khóa test. Nghiệm thu browser và VNPay Sandbox theo dõi ở mục 10. Xem [nhật ký G8](AI-LOG.md#2026-12-16--g8-staff-tasks-and-private-preview-storageread-apis) để đối chiếu lần chạy và lịch sử commit.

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

Kết quả ngày 2026-12-22 gồm toàn bộ 193 test server đạt trên Node 22.24.0 và PostgreSQL 17.12, cùng nghiệm thu GS-1025 trên Edge qua Vite preview và Express. Tệp ZIP tải qua giao diện mở được offline. Các bước đã thực hiện được ghi trong [FRONTEND.md](FRONTEND.md#g9-và-g10--giao-và-nhận-ảnh).

### C11 — Đổi/hủy booking R7 và G10 từ seed mới

1. Đăng nhập Thảo và mở GS-1027. PATCH luôn cần `shootDate` và `shootSlot`, thêm `makeupSlot` vì booking này có trang điểm. Thử ngày 24/10/2026, trang điểm 09:00–10:00 và chụp 10:00–12:00. API trả 409 SCHEDULE_CONFLICT, nêu Mai bận 08:00–12:00 và gợi ý slot trong detail đầu tiên.
2. Chọn trang điểm 13:00–14:00, chụp 14:00–16:00. PATCH kiểm tra lại lịch trong transaction. GET booking và reload phải thấy lịch mới. Lịch cũ trống, lịch mới được giữ. Công việc giữ ID, trạng thái, mô tả và createdAt, chuyển ngày và nhân sự/phòng theo lịch. Chỉnh ảnh giữ người được giao cùng giờ/địa điểm null.
3. POST `/api/bookings/GS-1027/cancel` với `{"cancelReason":"Khách cần hoãn lịch."}`. Response có trạng thái Đã hủy, lý do, updatedAt và conversationStatus. Reload thấy Đã hủy. GET task của Staff vẫn giữ công việc, với isLocked và isBookingCancelled true, statusNote Booking đã hủy. API kiểm tra lịch thấy slot vừa giải phóng.
4. Chạy `node --test --test-concurrency=1 test/booking-management.test.js` trong server với database test riêng. Test tạo thêm booking qua HTTP, dùng callback ký bằng khóa local để tạo cọc bảo lưu, kiểm tra xác nhận đúng một lần, giữ payment evidence và từ chối số người sau cọc. Các phiên deposit/final còn hạn khóa cả hai thao tác với đúng expiresAt dù APP_NOW ở tháng 10. Phiên hết hạn hoặc thất bại hết khóa.
5. Test dùng hai Customer để kiểm tra hai PATCH và PATCH cạnh tranh settlement. Chỉ một booking giữ slot đích. Trigger lỗi ghi reservation, task hoặc reminder chứng minh toàn bộ booking và dữ liệu liên quan rollback. Các test cũ giữ nguyên assertion. Test R7 mới có sửa setup delivery URL, mã thất bại local 24/02 và dùng cùng một instant cho expiry, được ghi riêng ở commit d2e31ed.

Đã nghiệm thu ngày 22/12/2026 trên Edge, production build được Express phục vụ ở cổng 4187 và PostgreSQL test riêng từ seed mới. Thảo thấy lý do trùng Mai, chọn gợi ý 14:00–16:00, lưu rồi reload thấy ngày 24/10/2026. Hủy có lý do rồi reload thấy Đã hủy. Lượt bổ sung cùng ngày đã kiểm tra trực tiếp các điều khiển nhân sự/phòng/số người và khóa thanh toán theo các bước bên dưới.

#### Nghiệm thu bổ sung các điều khiển G10

- Khởi động Express bằng Node 22.24.0 với APP_NOW cố định 23/10/2026. Tạo thêm Phòng thử R7 và nhân viên trang điểm Hà thử R7 trong database test riêng. Các bản ghi này đi qua API availability để xuất hiện trong form. Seed và dữ liệu phát triển giữ nguyên.
- Trên GS-1027, chọn photographer Staff 3, Phòng thử R7 và Hà thử R7. Lưu và reload đều hiện đúng ba lựa chọn. Đối chiếu PostgreSQL xác nhận task giữ các ID cũ, task chụp/trang điểm đổi người và địa điểm, editing vẫn giao Tuấn với giờ/địa điểm null. Reservation cũ được giải phóng, ba tài nguyên mới được giữ. Reminder cũ bị vô hiệu, occurrence mới có tên nhân viên/phòng mới.
- Tạo booking Kỷ yếu lớp GS-1024 qua HTTP với 30 người, lịch 28/10/2026 và chưa nhận cọc. Browser từ chối 1001 người bằng lỗi trường, khóa nút lưu. Đổi thành 35, lưu và reload thấy tổng 12.250.000đ, cọc 3.675.000đ, còn lại 8.575.000đ. Payload PATCH có đầy đủ shootDate và shootSlot dù chỉ đổi số người, makeupSlot null. Database vẫn có 0 reservation/task/reminder cho booking này.
- Tạo checkout deposit cho GS-1024 và final cho GS-1023 bằng API với cấu hình VNPay local dành cho test. Hai phiên có deadline thực 2026-12-22T16:35:59Z. Browser thử cả PATCH và cancel trên mỗi booking, đủ bốn thao tác đều bị 409 PENDING_PAYMENT_BLOCK và hiện nguyên deadline. Số người 36, ngày thử đổi và hai lý do hủy được giữ trong form sau lỗi. Fingerprint toàn bộ bookings, conversations, resource_intervals, staff_tasks, reminders, reminder_attempts, payment_sessions và payment_evidence giống hệt trước bốn thao tác.
- Chuyển riêng thời gian của hai phiên test sang đã hết hạn trong PostgreSQL, giữ cùng khoảng 15 phút. Browser thử lại PATCH GS-1023 và thấy lý do công việc Chụp ảnh đã bắt đầu/hoàn thành. Hủy GS-1023 với lý do đang giữ thành công, reload thấy Đã hủy. Task Staff bị khóa, hội thoại vẫn Đã chốt lịch và lịch sử reminder Đã gửi/sentAt còn nguyên.
- Sau hết hạn cọc, browser lưu 36 người trên GS-1024 thành công, reload thấy tổng 12.600.000đ, cọc 3.780.000đ, còn lại 8.820.000đ. Double-click Lưu thay đổi tạo đúng một PATCH thành công trong log HTTP của lượt nghiệm thu. Các kiểm tra bổ sung đều pass, kết quả không yêu cầu sửa code nghiệp vụ.

Reminder cũ được đặt isCurrent=false, giữ scheduledSendAt, lần gửi/lỗi và trạng thái Đã gửi/sentAt. Chưa gửi/Gửi lỗi chuyển Đã hủy với sentAt null. Booking xác nhận có một occurrence mới từ mốc sớm nhất trừ settings lead hours, kể cả thời điểm tính được đã qua. Hủy tạo thêm 0 occurrence. Booking chưa cọc chỉ cập nhật kế hoạch. GET reminders, SMTP và lệnh reminders thuộc R9.

#### Kiểm tra R7 ngày 22/12/2026

- Red-first commit 4ab75d2 có 8 subtest thất bại do route chưa tồn tại, contract gợi ý slot ở c7a2425.
- R7 mở rộng pass 11/11, gồm suite và 10 subtest. Kiểm tra cuối bằng Node 22.24.0 đạt npm test 205/205 trong khoảng 57 giây, test frontend 13/13, lint, production build và git diff --check pass. Lượt chạy trước cũng pass 205/205 trên Node 24.15.0.
- Diff các test đã có trước task rỗng. Đối chiếu tự động giữ đủ 108/108 dòng assertion/HTTP expectation của test đỏ 4ab75d2, chỉ sửa setup và thêm ca cạnh tranh/rollback sau triển khai.

### C12 — R9 SMTP, locking và nghiệm thu Mailpit (2026-12-22)

Chạy trong `server/` sau fresh seed, đặt `APP_NOW=2026-10-24T09:00:00+07:00`, SMTP host/port trỏ Mailpit và MAIL_FROM theo `.env.example`, rồi chạy `npm run reminders` hai lần. GET `/api/reminders?bookingId=GS-1027` bằng token Linh trả occurrence `rem_1027_1`, `Đã gửi`, `sentAt=2026-10-24T02:00:00Z`. Lần hai giữ nguyên sentAt và không có thư mới. API không tự gửi hoặc sửa trạng thái. Admin xem được tất cả; customer2 lọc GS-1027 nhận 403; Staff/Superadmin nhận 403; thiếu/sai token hoặc inactive nhận 401; filter lặp/object/array/NUL/rỗng nhận 400; ID không tồn tại nhận 404. Response chỉ có fields contract và thứ tự scheduledSendAt → bookingId → occurrence → ID ổn định.

Mỗi invocation có runId UUID, lấy danh sách current đến hạn một lần, chỉ thử email Chưa gửi/Gửi lỗi của booking Đã đặt lịch. Settings mới không tính lại lịch cũ. Output JSON có attempted/sent/failed/skipped/unknown. Exit **0** khi không có lỗi (kể cả không có mail đến hạn hoặc runner khác đang hoạt động), **1** khi SMTP thất bại, có unknown cần đối soát, lỗi cấu hình hoặc hạ tầng. Không in lỗi SMTP gốc, password, SQL hay connection URL. Transporter và pool đóng trong finally. Timeout connection/greeting 3 giây, socket 5 giây; không có vòng retry trong invocation.

Runner lấy session advisory lock `(709,9)` trong database; runner đồng thời không lấy được lock sẽ kết thúc với skipped=1. Cách này tuần tự hóa toàn bộ command để ưu tiên tính đúng cho phạm vi bài. Trong mỗi occurrence, transaction lấy **owner → booking**, cùng thứ tự R7/settlement, rồi đọc lại current/trạng thái booking/channels/due/status ngay trước gửi. Giữ khóa tới khi SMTP trả kết quả và commit trạng thái; đổi/hủy phải chờ, hoặc nếu đổi/hủy đã commit trước thì runner bỏ occurrence cũ. Không sửa R7 hoặc tái tạo dữ liệu occurrence; lịch đã gửi/sentAt/attempts được giữ nguyên. Nếu unlock gặp lỗi, loại connection khỏi pool.

**Giới hạn crash:** SMTP và PostgreSQL không có transaction chung. Trước SMTP, runner commit attempt `unknown` riêng qua connection thứ hai (cần pool ít nhất hai connection); booking vẫn được khóa trong transaction chính. Thành công cập nhật Đã gửi/sentAt/attempt sent cùng transaction; lỗi xác định cập nhật Gửi lỗi/sentAt null/attempt error, được retry invocation sau. Nodemailer transaction logger chỉ quan sát phản hồi 354 rồi bỏ toàn bộ text; mất ACK sau bước này ghi unknown, không tự retry. Crash trước SMTP hoặc sau SMTP nhưng trước commit cũng để lại unknown bền vững và chặn gửi lại; khi process chết, PostgreSQL giải phóng locks. Có thể giữ trạng thái Chưa gửi/Gửi lỗi dù thư đã được nhận. Operator phải đối soát SMTP/Mailpit và attempt trước khi giải quyết unknown; chưa có UI/command đối soát tự động. Không tuyên bố exactly-once qua mọi crash. SMTP acceptance cũng không chứng minh thư đã tới inbox cuối ở một dịch vụ mail bên ngoài.

**Bằng chứng thực tế:** PostgreSQL 17 test biệt lập `gradstudio_dev_test`, Node **22.24.0**, Mailpit container `gradstudio-r9-mailpit` (`axllent/mailpit`, local SMTP 1025/UI 8025), Express test 3002, Vite production preview 4174. Không dùng SMTP cá nhân. `server/test-support/r9-mailpit-check.js` chạy npm command thật, kiểm tra delta số thư và recipient/subject/text từ Mailpit API, rồi đổi/hủy bằng API (không sửa trực tiếp status để tạo success):

| Bước | Run ID | Kết quả |
| --- | --- | --- |
| Fresh seed, đúng hạn GS-1027 | `abd9d016-99ff-48ff-92c4-7753e188d07a` | attempted 1, sent 1, exit 0; Mailpit +1; đúng Linh, booking, 25/10 09:00, Phòng B |
| Chạy lại | `83a96e53-a5a4-4401-84cc-54a0b1229c8b` | attempted 0; Mailpit không tăng; sentAt giữ nguyên |
| PATCH sang 26/10 13:00; APP_NOW 25/10 13:00; SMTP port 1 từ chối | `75ebbd00-52c7-47b0-a131-1b1759078108` | attempted 1, failed 1, exit 1; Gửi lỗi, sentAt null |
| Khôi phục Mailpit 1025 | `9fc56e6e-f75b-4c72-af0e-c9c314f39674` | Cùng occurrence ID, sent 1, exit 0; Mailpit +1 |
| POST cancel; chạy lại | `c5486134-ea44-4d5b-b3b3-5c7d6f6b6a08` | attempted 0; không thêm thư; hai lịch sử gửi được giữ |

Hai lần harness ban đầu đã gửi thư nhưng đối chiếu nhầm API development ở 3001; **không** dùng chúng làm bằng chứng pass. Sau khi chuyển cổng riêng, mailbox tăng 2→3→3→3→4→4; hai thư cũ do harness ban đầu, không phải duplicate của invocation nghiệm thu. Script tính delta để không xóa mail cũ.

Tái chạy: dừng các test khác dùng cùng DB, tạo DB test theo mục 2, chạy Mailpit ở 1025/8025, rồi `node test-support/r9-mailpit-check.js --serve` từ server. Script chỉ cho tên DB kết thúc `_test`, reset fixtures và giữ API 3002 khi có --serve. Từ client chạy `npm run preview -- --config test-support/reminders-preview.config.js --host 127.0.0.1` để mở 4174. Bỏ --serve để API tự đóng sau checks. Không truyền DATABASE_URL development cho test/harness.

Edge: đăng nhập Linh → chi tiết GS-1027 đã hủy, hai occurrence có nhãn lịch sử, subject/content giống Mailpit, giờ gửi `09:00 24/10/26` và `13:00 25/10/26`, Đã gửi, channels tài khoản/email; reload giữ nguyên. GS-1025/1023 có nhãn Lịch hiện hành (sent fixture cũ không phải bằng chứng SMTP mới). Chưa kiểm chứng browser loading/error/retry bằng fault injection vì quyền CDP bị từ chối; không tìm cách thay thế để vượt quyền. Loading/error+retry/empty có sẵn trong component và đã được giữ lại.

Test đầu đỏ `959ce70`: endpoint thiếu trả 404 thay 200. Test đỏ bổ sung `15e4101`: mất kết nối sau DATA bị phân loại error thay unknown; implementation theo dõi 354 sửa lỗi mà không sửa assertion. Test offline có SMTP peer riêng cho refusal/lost ACK/hang; hai process runner độc lập; R7 cạnh tranh; failure ghi DB sau SMTP; unknown chặn retry; settings/channels/unpaid. Xem hai file `server/test/reminders.test.js` và `server/test/reminder-command.test.js`.

Kết quả cuối Node 22.24.0: toàn bộ `npm test` backend **216/216** (~60.5 giây); frontend **13/13**; lint, production build, `git diff --check` pass. `npm ci --ignore-scripts --offline` pass trong thư mục tạm riêng (125 packages), không thay node_modules của dev server. Kiểm tra diff test: assertions của hai commit test đỏ giữ nguyên, chỉ thêm regression; function/trigger fault-injection được cleanup sau test. Một lần full suite trước cleanup đã fail vì function thử nghiệm còn sót, đã sửa setup/teardown và chạy lại toàn bộ đạt 216/216. Các API/preview process do nghiệm thu tạo đã dừng; không dừng dev server có sẵn.

#### R9 follow-up — SMTP chậm và lỗi chờ khóa (2026-12-22)

Review P2 được tái hiện trên PostgreSQL test và Node 22.24.0 bằng SMTP double gửi mất **4,2 giây**: hủy booking trả 500 sau **3.021 ms**, đổi lịch trả 500 sau **3.026 ms**. Nguyên nhân là owner/booking locks được giữ qua SMTP, còn query_timeout và statement_timeout đều 3 giây; các test cạnh tranh trước đây giải phóng SMTP ngay nên không bắt được.

`db/pool.js` nay đặt PostgreSQL **lock_timeout=2000 ms**, ngắn hơn hai deadline 3000 ms. Shared error handler chỉ ánh xạ SQLSTATE **55P03** thành **503 RESOURCE_BUSY**, `Retry-After: 2`, `details: []` và thông báo “Hệ thống đang xử lý lịch hẹn. Vui lòng thử lại sau 2 giây.” Transaction rollback trước khi trả response; không tự replay mutation và không đổi timeout cho truy vấn không chờ khóa. Các lỗi DB khác vẫn đi qua xử lý lỗi hiện có. Chính sách áp dụng cho tất cả connection từ createPool, gồm những API khác chờ cùng owner/booking lock. Runner vẫn giữ thứ tự khóa, đảm bảo lịch đã hủy/đổi không bị gửi sau khi mutation thành công; nếu chính runner chờ khóa quá lâu, command kết thúc lỗi và invocation sau có thể thử lại occurrence chưa được thử.

Contract `76c088e` → test đỏ `be030de` (cả hủy/đổi trả 500 thay 503). Sau sửa, cùng test trả **503 sau 2.013 ms / 2.024 ms**, khi SMTP vẫn đang chạy. Snapshot booking/reminders/tasks/reservations giữ nguyên sau request bị từ chối; SMTP gửi đúng một lần; retry trả 200, giữ sentAt/attempt và lịch sử. `server/test/reminder-lock-contention.test.js` giữ nguyên các assertion đỏ, dùng DB test riêng; không sửa các test trước đó. Client Admin hiện hiển thị nguyên message API qua formError, giữ draft và cho người dùng gửi lại; không cần sửa giao diện.

Kiểm chứng sau sửa trên Node 22.24.0: toàn bộ backend **219/219** (~76 giây), frontend **13/13**, lint, production build và git diff --check pass. Không chạy browser/Mailpit mới cho follow-up này; lỗi chờ khóa được kiểm chứng bằng HTTP thật, PostgreSQL test và SMTP double 4,2 giây.

### C13 — G11 từ seed PostgreSQL mới

Các kết quả browser ban đầu dưới đây là lịch sử của lượt G11; kiểm chứng bổ sung khóa/mở tài khoản, lưu cấu hình và restart ngày 23/12 nằm ở C14.

Tại `server/`, chạy `node --test --test-concurrency=1 test/admin-contract.test.js test/admin-accounts.test.js test/admin-settings.test.js`. Harness tự seed database test qua `resolveTestDatabaseUrl()` và dùng thư mục upload tạm. Không chạy lệnh seed trên database dev. Không cần gọi ví dụ từ tài liệu khác trước.

- Chuỗi contract 09 dùng login thật cho Superadmin và Thảo. GET accounts trả Thảo, POST tạo Quân thành `usr_admin_02` với role Admin dù body yêu cầu Superadmin. Login Quân, khóa rồi kiểm tra JWT cũ và login đều trả 401, mở khóa rồi JWT còn hạn dùng lại.
- GET settings trả giờ mặc định 08:00–20:00 và lead 24 giờ. PUT của Superadmin trả 200. POST account và PUT settings của Thảo trả 403. Đọc bằng app và pool PostgreSQL mới, không seed lại, trả cùng dữ liệu.
- Test bổ sung kiểm tra các field lỗi, JWT hết hạn, hai create cùng email chỉ tạo một bản ghi và hai PUT không trộn dữ liệu. PUT giữ nguyên snapshot booking, reservation, task và reminder. Schedule check và PATCH đổi lịch sau đó dùng giờ mới. Sau khi mở lại giờ phù hợp, GS-1027 đổi lịch thành công, reminder hiện hành mới có lead 48 giờ và các timestamp reminder cũ được giữ.
- R7 đổi/hủy đã có implementation, test và bằng chứng tại C11. Chính sách retry khi tranh khóa vẫn dùng error handler chung. Kiểm tra tiền cọc dùng dữ liệu và chữ ký test local trong suite thanh toán. Nghiệm thu thanh toán VNPay sandbox đã được người thực hiện xác nhận tại mục 8; các nhánh đổi/hủy ở đây có bằng chứng HTTP local.

Edge dùng production preview port 4174, Express port 3002 và database test. Superadmin mở danh sách có Thảo, tạo tài khoản thử và thấy tài khoản sau reload. Quyền truy cập Edge bị mất khi tiếp tục phiên, nên phần đăng nhập bằng tài khoản mới, khóa/mở, lưu settings và kiểm tra lịch trong trình duyệt chưa chạy hết. HTTP tests kiểm tra các hành vi tương ứng. Smoke test trên cổng 43011 tạo Admin và lưu lead 53 giờ, dừng tiến trình Express kiểm thử, rồi khởi động tiến trình mới với cùng database và không seed lại. Account, đăng nhập và settings đều giữ được. Server npm test 223/223 trên Node 24.15.0, client 13/13, lint và production build pass.

### C14 — Kiểm chứng trình duyệt và restart — 2026-12-23

Source revision: `731e96d`. Operator: Codex, Microsoft Edge browser extension.

#### Environment and isolation

- Existing production build in `client/dist/`, served by Vite preview at `http://localhost:4174`; `/api` proxies to the real Express app on port 3002.
- Node portable 22.24.0; PostgreSQL 17.12; isolated database `gradstudio_dev_test` restored once before this run. No development database reset.
- Upload storage: temporary `gradstudio-browser-acceptance` directory under the local OS temp directory, separate from development uploads.
- Backend process stopped and recreated without seeding during persistence verification. Both temporary servers stopped after the audit; temporary browser tab closed. Test database remains with audit data and can be restored by the next test run.
- This run used the existing build, did not rebuild or modify application code, and is not a fresh-install/offline check.

#### Observed results

| Area | Browser actions and observed outcome |
| --- | --- |
| Public catalogue | Services, package prices, portfolio and reviews load from the real server. |
| Login | Linh, Thảo, Tuấn and Superadmin sign in and reach their role-specific screens. |
| Customer inquiry | Linh submits a Premium graduation inquiry for 24/10/2026 at 09:00 with makeup. New `conv_1024` appears and Admin reads it. |
| Clash handling | Admin checks makeup 09:00–10:00 and shoot 10:00–12:00. UI reports Mai busy 08:00–12:00 and offers alternatives, including makeup 13:00–14:00 / shoot 14:00–16:00 with Tuấn in Phòng B. |
| Agreement and booking | Admin sends afternoon proposal; Linh sees it and accepts; Admin creates GS-1024. Before acceptance the create button is disabled; after creation it is disabled again with an existing-booking notice. |
| Booking review | Linh sees GS-1024 waiting for deposit, correct afternoon schedule, 1,800,000 VND total, 540,000 VND deposit, 1,260,000 VND remaining, and deposit button. No payment initiated in this audit. |
| Staff work | Tuấn sees assigned jobs, opens GS-1027 photography and saves Chưa bắt đầu → Đang làm; success message and updated status appear. |
| Private gallery and selection | Linh opens GS-1023 gallery; seeded preview images load. Selects IMG_1001.PNG, saves 1/30, and the 1,260,000 VND final-payment button becomes available. Receive-photo button stays disabled without delivery link. |
| Delivery | On already-paid seeded GS-1025, Admin saves a dummy `https://example.com/gradstudio-acceptance/GS-1025` link. Linh sees paid/locked selection, confirms receipt, and booking becomes Hoàn thành. Dummy link is not opened and is not a real delivered photo. |
| Superadmin | Locks and unlocks Thảo with correct success feedback; changes reminder setting from 24 to 25 hours and saves successfully in the isolated database. |
| Persistence | After backend process restart without seed: settings still 25 hours; Linh's list retains newly created GS-1024 and completed GS-1025; GS-1023 retains selected image and final-payment eligibility. |
| Console | Captured tab error log was empty when inspected before restart. This is not a network or exhaustive console audit. |

#### Limits and follow-up

- **Not a continuous G1–G11 acceptance:** GS-1024 was created through UI, but later phases used independent seeded GS-1023/1025/1027. Seeded payment evidence does not demonstrate real payment.
- **VNPay not rerun:** User previously confirmed real sandbox deposit/final success. Port 4173 is the fixed provider return origin and was occupied by the existing user setup; this isolated audit uses 4174 and does not change that setup. Login recovery, expiry and replay through the real gateway are not verified here.
- **Upload blocked by browser tooling:** The extension refused `fileChooser.setFiles` because Allow access to file URLs is disabled. No image upload was completed in this browser run; no extension permissions were changed. Existing API upload tests remain separate evidence.
- New Admin creation, cancellation/rescheduling, reminder SMTP delivery, forced 401 recovery, responsive layouts and fault-injected loading/error/retry were not exercised in this run. Existing test/documentation evidence must not be conflated with this browser audit.
- A login action was initially followed too quickly by direct navigation; that interrupted the request. Retried with explicit observed login completion, then continued successfully. No application defect inferred from this operator sequencing error.
- No application defect observed in the successful actions above. This does not assert all PA#4 requirements are complete.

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
| Reminder | `cd server`, `npm run reminders`; gửi occurrence current đến hạn theo APP_NOW, dùng nội dung/địa chỉ/lịch đã lưu. GET chỉ đọc; Customer chỉ thấy booking của mình, Admin có thể lọc bookingId. |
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

## 9. Quyết định của product owner

Các câu trả lời PO dưới đây được trích từ bản hỏi đáp trong `D:\New Text Document.txt`. Cột bên phải ghi cách xử lý hiện tại của dự án.

| Nội dung PO xác nhận | Contract hiện có và phần cần đối chiếu |
| --- | --- |
| Đang có phiên 70% còn hạn thì chặn chuyển ngược cả Trang điểm/Chụp ảnh đã Hoàn thành, trả 409 kèm hạn; hết hạn/thất bại thì bỏ khóa tạm. | Contract 08 đã mô tả đầy đủ ở Pending final payment; `services/staff.js` đã có kiểm tra. |
| Xét hạn theo lúc server nhận kết quả đã xác minh; nhận sau hạn thì phiên Thất bại, tiền ghi riêng và hoàn ngoài hệ thống; kết quả đã xác minh trước hạn chỉ đọc lại. | Contract 06 đã có hạn theo thời gian thực, replay và evidence đối soát. Commit 3ed65d1 đã đưa khoản nhận sau hạn về Thất bại, giữ evidence đối soát và không áp dụng tiền vào booking; test hồi quy ở 563543a. |
| Một phiên chờ còn hạn cho cùng booking/đợt; tạo thêm trả 409 kèm hạn, UI cho tiếp tục giao dịch cũ. Hủy/thất bại phải được xác minh; đóng tab không tự hủy. Hạn khớp cổng, không bắt buộc mọi cổng 15 phút. | Contract 06 đã có chặn phiên trùng, deadline và kết quả xác minh; 15 phút là cấu hình VNPay của nhóm. Commit 37b1d16 đã bổ sung API owner-only tìm phiên cũ và nút Tiếp tục thanh toán; URL và hạn được giữ nguyên. Người thực hiện đã xác nhận đóng trang rồi tiếp tục thành công, xem C15. |
| Cọc thành công nhưng lịch bị chiếm thì bảo lưu tiền, booking Chờ cọc 30%, thông báo số tiền/đổi giờ và không đóng cọc lại. | Contract 05/06 đã có quy tắc cọc bảo lưu; không cần định nghĩa lại. |
| Chi tiết booking Admin phải có khoản nhận sau hạn, số tiền và ghi chú hoàn ngoài hệ thống; không cộng vào tiền đã trả; không cần màn riêng. | Contract 05 có paymentReconciliation và tách tiền áp dụng. Commit d6a7d48 đã hiển thị khoản nhận sau hạn với số tiền chính xác và ghi chú hoàn tiền ngoài hệ thống trong chi tiết Admin. PO không bắt buộc ghi chú chỉnh sửa được hoặc hoàn tiền tự động. |

Cần bổ sung ngày trả lời và link từng bình luận trong [bài trao đổi của lớp](https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/) để xác định câu trả lời áp dụng từ milestone nào.

## 10. Việc còn lại trước khi nộp

- Kiểm tra `marking.env` với merchant sandbox đã dùng và đính kèm riêng ngoài ZIP.
- Bổ sung ngày và link từng câu trả lời PO.
- Chạy lại từ bản sao sạch của phiên bản cuối, chạy từng nhóm ví dụ API từ seed mới và kiểm tra nội dung ZIP.
- Rà bí mật trong toàn bộ lịch sử Git và các nhánh; kiểm tra lại thứ tự commit test/code cho từng quy tắc.
- Thử thêm các nhánh mất đăng nhập khi quay về VNPay, hết hạn, gửi lại kết quả và restart trong lúc thanh toán. Các test local đã có, nhưng chưa thử đầy đủ những nhánh này trên sandbox.

Luồng chính trên cùng booking đã được thử thành công, gồm đóng trang rồi tiếp tục thanh toán, upload ảnh, trả 70% và nhận ảnh (C15). Lượt kiểm tra bản sao sạch tại 7180ab6 đạt 225 test backend; sau khi thêm tiếp tục thanh toán, lượt triển khai ghi nhận 230/230 backend và 20/20 frontend đạt. Cần chạy lại bản sao sạch sau các thay đổi cuối.

## Tiếp tục giao dịch VNPay đang chờ — 23/12/2026

Customer chủ booking gọi `GET /api/payments/pending/{bookingId}/{phase}` với Bearer token, phase `deposit` hoặc `final`, không query/body. API mới cần thiết để tìm phiên khi khách không còn sessionId sau reload; GET session cũ có quyền Admin và không trả checkout URL. Xem contract 06 cho response đầy đủ, quyền 401/403/404, validation 400 và các lý do không thể tiếp tục. Response có `Cache-Control: private, no-store`.

API chỉ đọc PostgreSQL trong snapshot nhất quán, trả `session`, `bookingStatus`, `depositHeldReason`, `canCheckout`. Ưu tiên phiên đang chờ còn hạn; nếu không có thì đọc lần thử mới nhất. Phiên phù hợp có `checkoutUrl` nguyên bản đã lưu, `createdAt` và `expiresAt` UTC. Không tạo hoặc ký lại giao dịch, không đổi reference/amount/merchant/deadline, không ghi evidence hoặc gọi cổng. GET session/Admin, checkout 409 với deadline, callback verification, settlement và chống áp dụng lặp giữ nguyên. Quy tắc tiếp tục và không thay phiên còn hạn thực hiện theo quyết định PO trong yêu cầu người dùng ngày 23/12/2026; không bổ sung quyết định công khai chưa có nguồn.

Không cần migration: migration 001 đã lưu checkout_url và các trường bất biến. Server đối chiếu URL lưu với merchant/reference/amount/currency/thời điểm/IP/order/return URL trước khi trả. Dữ liệu cũ thiếu URL hoặc không khớp trả `checkoutUrl: null`, `resumeUnavailableReason: checkout-unavailable`; tiếp tục bị chặn đến khi phiên hết hạn, không âm thầm tạo phiên mới. URL đã xử lý/hết hạn/không đủ điều kiện/cần đối soát cũng bị ẩn. Trình duyệt đóng hoặc mất mạng không ghi nhận cổng thất bại. URL GET chỉ là snapshot; callback vẫn quyết định kết quả khi có race, expiry hoặc settlement sau GET.

Đã đối chiếu [tài liệu PAY chính thức](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html) qua web search (mở trực tiếp bằng công cụ gặp lỗi); giữ nguyên reference, CreateDate/ExpireDate của request đã lưu. Thao tác đóng trang rồi mở lại giao dịch đã được thử thành công với merchant của nhóm (C15). Không thêm QueryDR/webhook, do đó giao dịch thu tiền nhưng không có browser return vẫn cần đối soát ngoài luồng.

Kiểm tra: từ server dùng Node 22.24.0, `node --test --test-concurrency=1 test/payments.test.js test/payment-callback.test.js`; từ client chạy `node --test test/*.test.mjs`, `npm run lint`, `npm run build`. Test HTTP dùng PostgreSQL riêng theo test-support/database-url.js, không reset development DB. Test mới kiểm tra cọc/70%, URL và timestamp bất biến, snapshot mọi bảng không đổi, tạo lại app/pool, quyền, checkout trùng, legacy/hết hạn/processed/held deposit/reconciliation và timestamp tie. Frontend có test controller cho reload, recheck trước điều hướng, multi-tab 409, double click, lỗi mạng/retry và trạng thái đổi. Test thanh toán dùng khóa local. Kết quả thử thủ công trên sandbox nằm ở C15.

Kết quả cuối lượt triển khai: toàn bộ backend 230/230 trên Node 22.24.0; frontend 20/20, ESLint, production build và git diff --check đạt. Kết quả thử trên trình duyệt được bổ sung ở C15.


### C15 — Thử toàn bộ quy trình trên một booking

Nguyễn Hoàng Nam đã tự thử và xác nhận thành công quy trình trên cùng một booking: tạo booking, thanh toán cọc, thực hiện công việc, upload và chọn ảnh, trả 70%, rồi nhận ảnh. Trong quá trình thử đã đóng trang và dùng **Tiếp tục thanh toán** để mở lại giao dịch đang chờ.

Kết quả này được ghi theo xác nhận của Nam. Lần kiểm tra C14 trước đó dùng nhiều booking seed; lần thử này đi xuyên suốt trên một booking. Các nhánh lỗi sandbox và restart trong lúc thanh toán vẫn cần thử riêng.
