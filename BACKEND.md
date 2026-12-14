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
- Endpoint hiện có: auth (contract 01), catalog (02), conversations/chat/proposals (03), schedule (04), POST/list/detail booking (05), POST payment checkout/callback và GET payment session (06). Các API còn thiếu được liệt kê ở mục 10.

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

Máy có npm thông thường dùng `npm` thay `npm.cmd`. Trên máy phát triển này, có thể chọn Node 22 cho phiên PowerShell bằng `$env:PATH = 'D:\tools\node22;' + $env:PATH`.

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
| `UPLOAD_DIR` | Seed dùng để lưu bytes preview; đường dẫn tương đối tính từ `server/`, phải ngoài `server/src/`. Với `./uploads`, namespace quản lý là `server/uploads/gradstudio-managed/`. |
| `APP_NOW` | Timestamp ISO có offset, ví dụ `2026-10-23T14:00:00+07:00`; dùng cho timestamp chat/proposal/booking. Bỏ trống dùng thời gian thật. Không điều khiển JWT hoặc createdAt/expiresAt/processedAt của payment; schedule không cấm ngày quá khứ/cùng ngày. |
| `VNP_TMN_CODE` | Mã merchant sandbox được cấp, đúng 8 ký tự chữ/số; checkout snapshot vào session. Điền credential thật chỉ trong `.env` cục bộ. |
| `VNP_HASH_SECRET` | Khóa HMAC-SHA512 server-only, giữ nguyên UTF-8 được cấp, không fallback. Không đưa vào URL, JSON hoặc log. |
| `VNP_URL` | Bắt buộc chính xác `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html`. |
| `VNP_RETURN_URL` | Bắt buộc chính xác `http://localhost:4173/payment/vnpay-return`; khác đường dẫn kết quả local của booking. |

Các biến `SMTP_HOST`, `SMTP_PORT`, `SMTP_USER`, `SMTP_PASS`, `MAIL_FROM` rubric yêu cầu **chưa có trong `.env.example` và chưa được server đọc**; cần bổ sung cùng chức năng nhắc lịch. Không có CORS middleware nên không đọc `CORS_ORIGIN`.

### HTTP và frontend

Lỗi dùng chung envelope `{ "error": { "code": "...", "message": "...", "details": [] } }`; lỗi theo field có `{field,message}` trong `details`. JSON hỏng trả 400, JSON vượt 100 KiB trả 413, route không tồn tại trả 404; lỗi nội bộ không trả stack trace. Startup kiểm tra DB trước khi listen; SIGINT/SIGTERM đóng HTTP và pool có thời hạn.

Client gọi `/api` tương đối. Vite dev/preview hiện proxy tới `http://localhost:3001`; chạy Express ở cổng này và không chạy mock chiếm cùng cổng. Từ `client/`, chạy dev bằng `npm.cmd run dev`, hoặc build/preview bằng `npm.cmd run build` rồi `npm.cmd run preview`; mở `http://localhost:4173`. Cả dev và preview dùng cổng 4173 với `strictPort: true`, không chạy đồng thời; nếu cổng bận, Vite báo lỗi và không tự chuyển cổng. Không tự dừng process khác đang chiếm cổng. Phiên đăng nhập ở localhost:5173 không được chia sẻ với localhost:4173; cần đăng nhập lại. Đổi cổng chưa triển khai hoặc kiểm chứng luồng VNPay frontend. Chưa có bằng chứng toàn bộ G1–G11 chạy với Express hoặc bản `client/dist/` mới cho toàn bộ PA#4.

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

Chạy `npm test` từ `server/`. Các tên test dưới đây là tên có trong repository. Ký hiệu C1–C5 chỉ các request/lệnh độc lập ngay sau bảng. Mỗi lần kiểm tra thủ công bắt đầu bằng seed mới rồi khởi động server; không giả định dữ liệu do lần kiểm tra khác tạo ra.

| Quy tắc | Nơi thực thi / trạng thái hiện tại | Test chứng minh | Request hoặc kiểm tra |
| --- | --- | --- | --- |
| R1 — Trùng lịch | `src/services/schedule.js`, `src/db/schedule.js`; chat dùng lại kiểm tra này. Kiểm tra từng người/phòng với khoảng nửa mở; chờ cọc/hủy không chặn lịch, reservation đã xác nhận có chặn. | `schedule.test.js`: `R1 Mai at 09:00 and contract example 1 name the busy interval and include the afternoon alternative`; `R1 confirmed booking intervals block, waiting/cancelled do not; exclusion affects only its booking`. | C1; các ví dụ độc lập trong contract 04. |
| R2 — Khách đồng ý trước tạo booking | `src/services/bookings.js`, `src/db/bookings.js`: proposal active accepted, conversation duy nhất; transaction theo lock order customer/conversation/proposal của chat. | `bookings.test.js`: pending/rejected/expired/foreign proposal; accepted tạo GS-1024; hai thứ tự race với thay proposal; hai POST chỉ một thành công; rollback counter/liên kết. | C5; prerequisites và POST trong contract 05. |
| R3 — Server tính tiền | Booking snapshot gói/giá đọc từ PostgreSQL; BigInt tính tổng/cọc làm tròn VND/còn lại, từ chối vượt safe integer. Không có payment mutation. | `bookings.test.js`: giá mẫu 1800000/540000/1260000, bỏ qua overrides, kỷ yếu/count/rounding, catalog đổi không sửa lịch sử, held/late payment evidence và lỗi thanh toán mới nhất. | C5; POST/list/detail contract 05. |
| R4 — Cọc mới giữ lịch | Callback xác nhận cọc trong transaction; khóa tài nguyên rồi đọc lại lịch; slot bị chiếm thì bảo lưu cọc, không giữ lịch/giao việc/tạo reminder. | `payment-callback.test.js`: free/held deposit, hai owner tranh slot, quan sát resource-lock wait, replay và rollback. | C7 bên dưới; proof local PostgreSQL, chưa có capture sandbox thật. |
| R5 — Chọn ảnh | Chưa có endpoint chọn ảnh; FK schema chưa thay thế kiểm tra quyền và giới hạn gói. | Chưa có HTTP test R5. | Chưa thực thi được; contract 05. |
| R6 — Thứ tự hoàn thành | Chưa có các thao tác thanh toán cuối, giao/nhận ảnh và chuyển trạng thái booking. | Chưa có HTTP test R6. | Chưa thực thi được; contract 05/06/08. |
| R7 — Đổi/hủy | Có service R1 tái sử dụng; chưa có endpoint đổi/hủy và cập nhật công việc/reminder. | Chưa có HTTP test R7. | Chưa thực thi được; contract 05. |
| R8 — VNPay sandbox | Checkout ký HMAC-SHA512; callback verify raw return/binding, settlement/reconciliation và replay bền vững; GET session. | `payments.test.js`, `payment-callback.test.js`: local key, oracle độc lập, malformed/tampered returns, outcomes, concurrency, rollback, app/pool recreation. | C6/C7 bên dưới; vẫn thiếu giao dịch sandbox thật cho R8. |
| R9 — Nhắc lịch | Chưa có SMTP sender, runner hoặc API reminder. | Chưa có test R9. | Chưa có `npm run reminders`; contract 07 và mục 8. |
| S1 — Injection | Truy vấn tham số tại `src/db/users.js`, `catalog.js`, `schedule.js`, `chat.js`. Chỉ xác nhận phạm vi API hiện có. | `auth.test.js`: `S1 login uses database bcrypt hashes, case-insensitive email and real-time signed JWTs for all roles`; `catalog.test.js`: `S1 catalog injection-like parameters never widen results, mutate PostgreSQL or cause 500; positive controls succeed`; `schedule.test.js`: `S1 schedule injection-like values neither widen results nor mutate any table; reads are side-effect free`; `chat.test.js`: `S1 parameterized IDs, text and filters never broaden ownership or cause 500`. | C2; request injection và positive controls trong các test tương ứng. |
| S2 — Secrets | `src/config/env.js` từ chối thiếu/rỗng JWT_SECRET; secrets local không thuộc tài liệu. | `startup.test.js`: `S2 startup requires JWT_SECRET, with a working PostgreSQL and HTTP control`. Test startup không tự chứng minh toàn bộ Git history sạch secret. | C4 gồm kiểm tra lịch sử và startup thiếu secret. |
| S3 — CORS | `src/app.js` không gắn CORS middleware; dùng proxy cùng origin. | `http.test.js`: `production app exposes no test routes or CORS origin`; test này chưa có HTTP positive control 200 cho S3 trên endpoint thật. | C3 có positive control 200; cần bổ sung test S3 đầy đủ trước khi nhận hoàn thành tiêu chí. |
| S4 — Quyền truy cập | Auth chung; booking POST chỉ Admin, list Customer/Admin, detail thêm Staff được giao theo planned assignments; Customer chỉ booking mình. Chưa có quyền task/ảnh bytes. | `bookings.test.js`: role/ownership/assignment có positive controls, staff3/customer2/Superadmin bị chặn, thiếu/sai token hoặc account khóa bị 401; chat/schedule/auth giữ test hiện có. | C2, C5. |
| S5 — Upload | Chưa có endpoint Multer/đọc ảnh riêng tư; CHECK metadata trong DB chưa đủ kiểm tra bytes/file. | Chưa có HTTP test S5. | Chưa thực thi được; contract 08. |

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

`bookings.test.js` tự tạo prerequisites qua HTTP, reset chỉ DB test do resolver lựa chọn. Fixture DB có kiểm soát dùng riêng để kiểm tra giá lẻ/overflow, payment evidence, task/selection gates, và trigger AFTER INSERT lỗi cưỡng bức. Không có API giả thanh toán thành công. GET chỉ tính paid flags từ evidence đã applied, tách tiền thu sau hạn vào `paymentReconciliation` chỉ Admin; cọc đã applied nhưng lịch bị chiếm vẫn waiting với depositPaid true và held reason. Lỗi thanh toán lấy từ session processed mới nhất, kể cả null khi thành công; pending không giả kết quả mới.

Hai request tạo đồng thời trả 201/409; hai thứ tự race với thay proposal đều hợp lệ theo thứ tự khóa. Trigger lỗi rollback toàn bộ dữ liệu/counter, lần thử lại vẫn GS-1024. App và pool mới trên cùng PostgreSQL đọc nguyên booking, không reseed. Đây là bằng chứng app/pool recreation, chưa phải restart PostgreSQL hoặc kiểm tra browser/manual restart process. Chưa có field ghi chú hoàn tiền ngoài hệ thống; cần quyết định sản phẩm/schema riêng.

## 6. Uploads

Chưa có endpoint upload hoặc endpoint mở preview riêng tư. Seed đã lưu metadata và bytes PNG mẫu dưới `UPLOAD_DIR/gradstudio-managed/`; không có public static route để mở chúng qua Express.

Yêu cầu sẽ phải thực thi theo [contract 08](docs/api/08-staff.md):

- Multipart field `photos`, 1–10 file; JPEG/PNG/WebP; mỗi file 1 byte đến 5 MiB (5.242.880 byte), tên gốc dài 1–120 ký tự.
- Dùng Multer, kiểm tra chữ ký bytes của file; không chỉ tin tên hoặc MIME do client khai báo. Từ chối file quá lớn/HTML giả ảnh và dọn file tạm.
- Server tự sinh tên lưu an toàn trong UPLOAD_DIR, ngoài src; không dùng tên client làm đường dẫn.
- Staff phải được giao booking mới được tải ảnh. Preview chỉ được đọc bởi Customer chủ booking, Admin hoặc Staff được giao; trả image content type.

Các dòng trên mô tả contract, chưa phải chức năng đã được kiểm chứng. Lệnh curl và HTTP proof S5 sẽ được bổ sung khi endpoint hoạt động.

## 7. Đăng nhập

`POST /api/auth/login` kiểm tra email không phân biệt hoa thường và hash bcryptjs trong PostgreSQL. Sai mật khẩu, email không tồn tại hoặc account inactive nhận cùng 401 INVALID_CREDENTIALS. Server ký JWT HS256 với sub/role, iat/exp theo thời gian thật, hạn 24 giờ; không dùng APP_NOW.

Endpoint được bảo vệ xác minh chữ ký, thuật toán, hạn và payload; kiểm tra account tồn tại/active mỗi request. Vai trò lấy từ token đã xác minh; role/owner do body gửi không được tin cậy. Thiếu/sai token trả 401; role không phù hợp trả 403. Account bị khóa làm token hiện có bị từ chối ngay.

Frontend lưu token/profile trong `localStorage` tại khóa `gradstudio_auth` để giữ phiên qua reload, theo `client/src/context/AuthContext.jsx` và `client/src/api/apiFetch.js`. Đổi lại, JavaScript cùng origin đọc được token nên cần kiểm soát XSS. Request gửi Bearer token; logout xóa local session trước khi gọi API, kể cả API không khả dụng. Handler 401 xóa session tương ứng; chuyển trang và thông báo trên trình duyệt cần được kiểm chứng cùng frontend.

`POST /api/auth/logout` trả `{loggedOut:true,redirectRoute:"/"}`; không revoke JWT đã sao chép, không có refresh endpoint/denylist. Token của account active còn dùng được đến expiry hoặc khi secret thay đổi. `GET /api/auth/me` trả profile công khai, không trả hash mật khẩu.

## 8. Thanh toán và nhắc lịch

**Trạng thái: đã triển khai checkout, callback/settlement và GET session; chưa có bằng chứng thanh toán sandbox thật.** Thiết kế đã thống nhất trong contract:

| Nội dung | Cấu hình / yêu cầu |
| --- | --- |
| Gateway | VNPay sandbox PAY 2.1.0; checkout host `sandbox.vnpayment.vn`. Host ngân hàng/test bổ sung chưa được xác minh. |
| Return URL | `http://localhost:4173/payment/vnpay-return`; client chuyển nguyên query về `POST /api/payments/callback` có Bearer token của chủ booking. |
| Xác nhận | Callback kiểm tra HMAC-SHA512 và binding merchant/reference/amount/order/currency/transaction theo contract 06; lưu evidence và response replay trong PostgreSQL. Không phụ thuộc IPN/webhook. |
| Số tiền và thời gian | Lấy số tiền từ booking; 30%/70%. JWT và thời hạn checkout dùng thời gian thật, không dùng APP_NOW. |
| Thẻ/tài khoản test | Chưa có thông tin merchant/test được xác minh để giảng viên sử dụng. |
| Credentials nộp bài | Cần `marking.env` hoạt động, đính kèm riêng ngoài ZIP và không commit Git; hiện chưa có bằng chứng sẵn sàng. |
| Reminder | Theo contract 07: `npm run reminders`, nhắc trước mốc sớm nhất theo cài đặt Superadmin (mặc định 24 giờ), email và thông báo tài khoản. Lệnh hiện chưa tồn tại. |
| SMTP | Chưa có sender/cấu hình SMTP; khi chấm dùng Mailpit. Cần kiểm tra không gửi trùng, retry lỗi, đổi/hủy lịch và các runner đồng thời. |

Chi tiết kiểm tra provider, replay, sai chữ ký/tiền, reconciliation và retry nằm trong [contract 06](docs/api/06-payments.md) và [contract 07](docs/api/07-reminders.md). Payment evidence và reminder lịch sử trong seed không thay thế những kiểm tra này.

### C6 — Checkout và xem session (2026-12-14)

`POST /api/payments/checkout` chỉ cho active owner Customer. Body gồm `bookingId`, `phase: deposit|final`, tùy chọn `returnUrl` đúng `/booking/{bookingId}/payment-result`. Bỏ qua monetary/owner/status/provider overrides; returnUrl sai trả 400. Deposit đòi booking Chờ cọc 30% và chưa áp dụng cọc; final đòi Đã đặt lịch, deposit evidence đã applied, photography Hoàn thành và selection hợp lệ 1–editedPhotoLimit từ chính preview booking. Phase đã applied trả 409 DUPLICATE_PAYMENT; captured/provider-review evidence chưa áp dụng hoặc session reconciliation chặn thu lại bằng PAYMENT_RECONCILIATION_REQUIRED. Session status đơn lẻ không tạo paid flag.

Số tiền lấy nguyên từ `bookings.deposit_amount`/`remaining_amount`, không đọc lại giá catalog để tính tiền. BigInt nhân VND ×100 và kiểm tra wire amount tối đa 12 chữ số trước insert; không đủ cấu hình hoặc amount/provider field không hợp lệ trả safe 500 INTERNAL_ERROR, không tạo URL giả hoặc session dở. Bốn biến VNP được đọc trong config tập trung; validation gateway chỉ diễn ra khi checkout, nên thiếu gateway không chặn startup, catalog hoặc GET session. Không đọc/in credentials thực trong task này.

`services/vnpay.js` dùng PAY 2.1.0, sort key ASCII, encodeURIComponent một lần, đổi `%20` thành `+` ở value và HMAC-SHA512 UTF-8, hash lowercase hex. URL dùng đúng canonical bytes đã ký. OrderInfo chỉ ASCII letters/digits/spaces, reference mới 32 hex và session UUID mới mỗi lần thử. Tài liệu [PAY chính thức](https://sandbox.vnpayment.vn/apis/docs/thanh-toan-pay/pay.html) và [sortObject/2.1.0](https://sandbox.vnpayment.vn/apis/docs/chuyen-doi-thuat-toan/changeTypeHash.html) được đối chiếu qua chỉ mục tìm kiếm ngày 2026-12-14 sau khi mở URL trực tiếp bằng web tool lỗi; phần amount ×100, GMT+7 và encoding khớp contract, không đổi protocol. Chưa kiểm chứng merchant thực tế chấp nhận return URL hoặc `other`.

Creation dùng đồng hồ thật sau khi đợi khóa, làm tròn xuống giây; expiry = createdAt +15 phút. API trả UTC, VNPay CreateDate/ExpireDate cùng hai instant dạng GMT+7 yyyyMMddHHmmss. `APP_NOW` quá khứ/tương lai hoặc restart không kéo dài deadline. Điều kiện hết hạn là real now >= expiresAt. GET chỉ derive pending quá hạn thành Thất bại/failureReason `timeout`, processedAt và provider result vẫn null; không tạo kết quả gateway. Retry retire phiên pending quá hạn trong transaction, giữ row/ref cũ và không sửa booking money. Browser đóng tab/mất kết nối không phải cancellation đã xác minh.

Lock order cho checkout: owner user row → booking row → session row(s), rồi mới ghi payment session. Cùng chiều owner-first với chat/booking; checkout không khóa ngược conversation/proposal. Sau booking lock đọc lại paid evidence, booking status, photography và selection. Callback sau này phải tìm binding bằng read trước, rồi lấy cùng thứ tự owner → booking → session trước các khóa settlement/resource, không khóa session rồi đợi booking. Một active pending còn hạn trên toàn booking (kể cả phase khác) trả 409 PENDING_PAYMENT_BLOCK, `error.message` chứa expiresAt; không cấp ID/row mới. Unique index schema vẫn bảo vệ một pending row. Ký/validate URL trước ghi; retire old + insert new cùng transaction, commit trước trả response. Không giữ transaction khi khách ở trang gateway.

IP ký lấy từ socket, chuẩn hóa IPv4-mapped IPv6/loopback. Express giữ `trust proxy=false`, không tin X-Forwarded-For. Với proxy hiện tại server chỉ có địa chỉ peer/proxy; việc xác nhận IP khách phía sau proxy thật cần cấu hình trust đúng topology ở task triển khai sau, không tự tin mọi forwarded header.

`GET /api/payments/{sessionId}` cho active owner Customer hoặc active Admin; Staff/Superadmin bị 403. ID trống/NUL hoặc URL encoding hỏng trả 400; không tồn tại 404; foreign owner 403. Query bị 400, không dùng browser status. Transaction read-only repeatable-read trả allowlist session/provider/reconciliation fields cùng bookingStatus/depositHeldReason từ dữ liệu thật. Không trả checkout URL, signed raw return, hash secret hay audit fields nội bộ. Processed/reconciliation results giữ sau expiry; không sửa booking, paid evidence, selection, resource, task hoặc reminder.

Kiểm tra độc lập từ fresh seed: chạy đầy đủ login/inquiry/proposal/acceptance/booking prerequisite trong contract 06, rồi POST checkout bằng Linh `{ "bookingId":"GS-1024", "phase":"deposit", "amount":1 }` phải trả 201 amount 540000, wire 54000000. GET ID vừa nhận bằng Linh/Thảo trả pending; customer2 bị 403; thiếu token 401. POST lại trước expiry trả 409 có deadline. Cấu hình merchant phải hợp lệ; không mở URL checkout tự động. Final positive local test dùng fixture test riêng có deposit applied + photography complete + selection; chưa triển khai API chọn ảnh để thực thi toàn bộ final qua HTTP trong ứng dụng.

`server/test/payments.test.js` tự tạo schema/fixtures trên DB test qua resolver hiện có, không seed DB development, không gọi Internet. Test kiểm tra positive/denial HTTP, canonical string và checksum độc lập, Unicode/space/plus/percent, APP_NOW, race 201/409, stale eligibility sau lock, forced AFTER INSERT/UPDATE rollback, timeout retry giữ lịch sử, money/business-state snapshots và pool/app mới đọc session cũ. Đây là bằng chứng local với test key, không chứng minh capture VNPay. Callback có bộ test riêng tại C7. Chưa kiểm tra restart process thủ công, browser return/login recovery hoặc giao dịch sandbox cho cả hai phase; không tuyên bố R8 đã được kiểm chứng sandbox.

### C7 — Callback và settlement R4/R8 (2026-12-14)

`POST /api/payments/callback` nhận JSON `{ "vnpayReturnQuery": "<raw query không có dấu ? đầu>" }`, không nhận query parameters. Auth hiện có kiểm tra JWT bằng đồng hồ thật, active account và Customer role trước callback validation; session owner được xác định từ reference đã verify. `outcome` bị từ chối. Không có endpoint fake-success, IPN/webhook, querydr hoặc refund API.

`services/vnpay-return.js` giới hạn raw query 1–8192 UTF-8 bytes; form-decode từng key/value đúng một lần, `+` thành space, `%2B` thành literal plus. Malformed percent/UTF-8, duplicate decoded keys, non-vnp_ fields, HTML/fragment/URL và field format lỗi trả 400 VALIDATION_ERROR theo field path. Unknown vnp_ extensions tham gia checksum. Incoming canonicalizer riêng giữ empty optional pairs, không trim/đổi chuỗi số trước hash, sort tên ASCII và encodeURIComponent/space→`+`; chỉ loại SecureHash/SecureHashType. HMAC-SHA512 cố định, SecureHashType nếu có chỉ nhận HmacSHA512; digest phải 128 hex rồi so sánh bytes bằng timingSafeEqual. Sai signature không đọc binding hoặc tạo evidence.

Sau verify: merchant phải khớp config và session snapshot; reference không tồn tại trả 404, foreign owner 403. Currency VND, OrderInfo và phase/session binding phải nhất quán; amount so bằng BigInt với expected VND ×100. Expected amount không bị sửa bởi actual amount. Binding conflict/provider transaction reuse trả 409 PAYMENT_REFERENCE_MISMATCH. Linked verified amount mismatch là ngoại lệ được phép ghi audit: transaction commit evidence `amount mismatch`, actual wire amount và reconciliation rồi trả 400 PAYMENT_AMOUNT_MISMATCH. Refusal này replay cùng 400, không nhân đôi evidence; sai merchant/order/signature không tạo financial audit.

Lock order: owner user → booking → session → advisory transaction binding theo merchant/transaction number → resources theo ID tăng dần. Sau owner/booking/session waits đọc lại booking, paid evidence, photography và selection. Advisory transaction lock bảo vệ cả trường hợp chưa có evidence row; unique evidence indexes bảo vệ transaction/phase. Sau khi lấy resource locks, gọi lại schedule reader bằng statement mới, dùng half-open makeup/shoot intervals và bỏ các booking chưa xác nhận khỏi tập chặn. Chỉ callback dùng tùy chọn nội bộ giữ approved hours của booking đã tạo, đúng quy tắc settings không hồi tố của 09; HTTP candidate checks/booking creation vẫn kiểm tra giờ mở cửa hiện tại. Không giữ transaction trong lúc khách thao tác tại VNPay; callback không gọi network ngoài DB.

Một fingerprint SHA-256 của canonical result và toàn bộ response/status được lưu trên session trong cùng transaction với evidence và business writes. Callback verify/auth lại mỗi lần, so fingerprint của processed result trước kiểm tra expiry hiện tại; giống nhau trả stored response/processedAt, kể cả sau expiry hoặc app/pool recreation. Result khác trên processed session bị 409. Incomplete evidence có unique `(session_id, canonical_result_hash)`, không đóng session hoặc gán kết quả đã trả tiền. Không dùng memory Map để nhớ settlement.

Outcomes theo 06:

- Hai mã 00 và transaction number khác zero mới đủ điều kiện capture. Deposit đúng hạn/đủ điều kiện ghi một applied capture: slot trống thì Đã đặt lịch, tạo ba reservations khi có makeup (makeup staff + photography staff + room), makeup/photography/editing tasks ở Chưa bắt đầu và một current reminder. Không makeup thì chỉ photography/room reservations và photography/editing tasks. Editing dated shoot day, start/end/location null; lock nghiệp vụ dựa vào selection/remaining paid như schema/08, không thêm cột lock. Reminder lấy lead hours trong DB, anchor makeup hoặc shoot sớm nhất, lưu UTC và nội dung booking/time/place, chưa gửi SMTP.
- Slot bị chiếm: applied deposit vẫn được ghi, booking Chờ cọc 30%, `depositHeldReason: schedule-taken-by-other-booking`; không reservation/task/reminder. Booking/session APIs hiện có đọc paid flags từ applied evidence; checkout chặn thu lại cọc bằng DUPLICATE_PAYMENT.
- Final đúng hạn: đọc selection mới nhất sau booking lock, yêu cầu booking Đã đặt lịch, deposit applied, photography Hoàn thành và selection hợp lệ. Applied final evidence làm remainingPaid true, xóa lastPaymentError qua projection của processed success; paid flag là cơ chế khóa selection/task của contract/schema. Không chụp snapshot selection từ checkout, không tự hoàn thành booking hoặc tạo lại resources/tasks/reminders. API sửa selection/task chưa nằm trong task này.
- Verified failure/cancel chỉ ghi session/evidence và lastPaymentError; không thay đổi booking/paid money/resources/tasks/reminders. 51/02 có reason thiếu số dư, 24/definitive unsuccessful có reason hủy trên VNPay. Missing browser return vẫn chỉ timeout. Incomplete/status 01/only-one-00 hoặc 00/00 với zero transaction trả 409 INVALID_STATE_TRANSITION và giữ evidence chưa applied; session vẫn hết hạn theo đồng hồ thật.
- ResponseCode/status 07 hoặc reversal status 04 được xét trước success/failure: Thất bại với review reason, `reconciliationRequired: true`, reason `provider-review-required`; không áp tiền vào booking. Capture hợp lệ sau expiry, booking hủy hoặc phase ineligible trả 200 Đã thanh toán nhưng evidence chưa applied, lần lượt reason `captured-after-expiry`, `captured-for-cancelled-booking`, `captured-for-ineligible-phase`. Giữ nguyên paid flags/booking và không giữ slot. Checkout chặn phase có captured/review/mismatch risk bằng PAYMENT_RECONCILIATION_REQUIRED. Ordinary failure sau expiry trả 409 PAYMENT_WINDOW_EXPIRED, không financial evidence. Provider PayDate không vượt deadline.

Evidence/session creation, processing và expiry dùng real time; booking/task/reminder business timestamps dùng APP_NOW. Các bước owner/resource wait đều tiêu tốn thời hạn thật. Bất kỳ lỗi DB ở booking, evidence, reservation, task, reminder hoặc session update rollback toàn bộ. API chỉ trả allowlist contract, không trả secret/raw signed query/recomputed digest/internal errors. Admin booking detail vẫn có reconciliation projection exact wire amount; Customer không nhận audit metadata.

Kiểm tra độc lập: chạy prerequisites của 06 từ fresh seed, tạo checkout deposit qua API; lấy raw return thật từ sandbox rồi submit bằng owner. Slot còn trống phải có paid flag + confirmed + đúng segment/task/reminder; replay giữ processedAt và số row. Với local tests, `payment-callback.test.js` tự migrate/fixtures trên database test riêng, tạo inquiry/proposal/agreement/booking/session qua API; chỉ dùng controlled DB fixtures cho settings, conflict interval, expired/ineligible/cancelled state, final selection và forced-failure triggers vì API tương ứng ngoài scope. Oracle ký return dùng test key riêng, không import production verifier/canonicalizer.

Verification Node v22.24.0/PostgreSQL 17: baseline 114/114 (32.648 s); initial red 0/32 (9.176 s), correction fixture red 0/32 (8.814 s); callback pass 32/32 (13.758 s); regression nonretroactive-hours đỏ 34/36 (12.550 s, một subtest lỗi và parent suite); cuối cùng `npm test` 150/150 (42.189 s). Không skip/only/todo, không sửa assertion cũ để pass. Coverage gồm owner/role/auth, strict parsing/signature/binding, empty/extension encodings, code combinations, mismatch audit/replay, expiry/ineligible capture, final latest selection, concurrent replay/two-owner contention, quan sát pg_stat_activity resource-lock wait, pool/app recreation và forced rollback ở cả sáu loại ghi. Đây chưa phải kiểm tra restart process thủ công.

Sandbox evidence: chỉ kiểm tra boolean presence của local merchant/secret qua config, không in hoặc đọc giá trị ra terminal/chat, không kiểm tra tính hợp lệ credential. Không thực hiện giao dịch sandbox, không quan sát actual browser success/failure/cancel cho deposit/final, chưa xác nhận field variations, merchant `other`, localhost return hoặc tài khoản test chính thức dành cho merchant này. Local signed returns không chứng minh VNPay đã nhận tiền. Browser-only flow vẫn không phát hiện capture khi khách không quay lại. Code/tests hoàn tất trong scope; R8 sandbox acceptance còn thiếu bằng chứng thực tế. Không thêm biến môi trường/dependency/schema/seed/frontend hoặc SMTP runner. Implementation: `0460a8a`; tài liệu này để ngoài implementation commit để review riêng.

## 9. Quyết định của product owner

Chưa ghi nhận bài trả lời công khai của product owner mà repository viện dẫn; chưa có link quyết định PO để liệt kê. Các lựa chọn kỹ thuật/clarification do nhóm thống nhất, gồm VNPay browser return, APP_NOW, logout, thread routing và quy tắc từ chối mở lại hội thoại, được ghi trong `docs/api/README.md` và contract tương ứng; không coi chúng là quyết định PO.

Nếu dựa vào quyết định PO sau này, bổ sung link bài trả lời và nội dung áp dụng tại đây.

## 10. Chưa hoàn thành

- API contract 05 còn thiếu đổi/hủy booking, chọn ảnh và giao/nhận ảnh. POST/list/detail đã có HTTP proof R2/R3/S1/S4; chưa có ghi chú hoàn tiền ngoài hệ thống.
- API contract 06: checkout deposit/final, callback/settlement và xem session đã có code/HTTP tests. Local merchant/secret có cấu hình nhưng chưa xác minh tính hợp lệ; chưa có sandbox transaction/test account được kiểm chứng hoặc toàn luồng browser thanh toán 70%.
- API contract 07: xem nhắc lịch, SMTP và `npm run reminders`; thiếu các biến SMTP trong `.env.example`, chưa có bằng chứng Mailpit/R9.
- API contract 08: công việc Staff, upload và mở preview được phân quyền; chưa có HTTP proof S5.
- API contract 09: quản lý Admin và system settings. Schedule đã đọc settings từ DB nhưng chưa có API để Superadmin thay đổi.
- R4 có HTTP proof local; R8 có verification/settlement proof local nhưng thiếu sandbox acceptance. R5–R7/R9 và S1/S4 trên các API còn thiếu, test S3 với positive control thành công vẫn chưa hoàn tất. Constraints schema/fixture không thay thế kiểm tra nghiệp vụ qua HTTP.
- Chưa kiểm chứng toàn bộ G1–G11, restart process giữ dữ liệu mới, browser payment/login recovery hoặc bản client/dist cho PA#4. Việc tạo lại Express app trong test không được coi là kiểm tra restart process thủ công.
- Chưa có file giao ảnh mẫu `client/public/assets/deliveries/gs-1025-final.zip` theo ghi chú contract; chưa chứng minh đường dẫn giao ảnh mở được offline.
- Các bằng chứng/check request cho phần chưa triển khai trong bảng mục 5 cần bổ sung khi chức năng hoàn thành. Không tuyên bố hoàn thành PA#4 từ kết quả các nhóm test hiện có.
