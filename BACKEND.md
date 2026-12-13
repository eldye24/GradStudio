# GradStudio — nền tảng, schema và seed PA#4

## Nhóm và phạm vi

- 24120097 — Nguyễn Hoàng Nam (theo FRONTEND.md).
- Đã có khung Express, kiểm tra startup S2, schema PostgreSQL 17, seed, ba endpoint auth thật, bốn GET catalog public và hai endpoint schedule/R1. Bằng chứng theo từng phạm vi ở cuối tài liệu. Chưa hoàn thành toàn bộ PA#4.
- Quy tắc áp dụng: `AGENT.md`. Contract giữ nguyên trong `docs/api/`.

## Công nghệ và cấu trúc

Node.js 22, JavaScript ES modules, Express 5, PostgreSQL 17 qua `pg`, `dotenv`, Node test runner và Supertest. Tái sử dụng dependency đã cài; không thêm package hoặc install script.

| File | Trách nhiệm |
| --- | --- |
| `server/src/app.js` | Factory `createApp({pool,config})`, gắn `/api/auth`, `/api/catalog` và `/api/schedule`, không mở cổng khi import. Test có thể truyền `apiRouter` riêng. |
| `server/src/server.js` | `startServer(config)`, kiểm tra DB trước listen, lifecycle và CLI. |
| `server/src/config/env.js` | Module duy nhất đọc `process.env`; nạp/kiểm tra cấu hình, cho phép truyền `source` và tắt đọc `.env`. |
| `server/src/db/pool.js` | Pool lấy kết nối duy nhất từ `config.databaseUrl`. |
| `server/src/middleware/` | 404 và một error handler dùng chung. |
| `server/test/` | HTTP, cấu hình, startup subprocess và lifecycle với PostgreSQL thật. |
| `server/db/migrations/001_initial.sql` | 20 bảng nghiệp vụ trong schema `gradstudio`, domain giờ theo phút, FK/CHECK/UNIQUE và indexes. |
| `server/db/fixtures/` | Catalog/review và PNG độc lập của server; sao chép từ dữ liệu PA#3 khi biên soạn, không đọc JSON mock lúc chạy seed. |
| `server/src/db/migrate.js` | Áp dụng migration trong transaction, lưu version/checksum; từ chối schema có dữ liệu chưa được theo dõi hoặc checksum khác. |
| `server/db/migrations/002_package_extras.sql` | Thêm packages.available_extras JSONB, NOT NULL, kiểm tra array và default hai extras theo contract; backfill package cũ, không sửa migration 001. |
| `server/src/db/fixtures.js` | Fixture cố định, hash bcrypt demo, quan hệ và snapshot lịch sử. |
| `server/src/db/seed.js` | Xác minh database, khóa seed, reset đúng bảng ứng dụng và thay bytes ảnh trong storage có marker. |

## Cấu hình và chạy

Trong PowerShell, dùng Node 22 đã có trên máy này mà không đổi Node toàn hệ thống:

```powershell
$env:PATH = 'D:\tools\node22;' + $env:PATH
node --version
Set-Location D:\GradStudio\server
npm.cmd ci --ignore-scripts
# Chỉ khi chưa có .env: Copy-Item .env.example .env
# Sửa .env cục bộ bằng editor: điền DATABASE_URL và JWT_SECRET riêng.
npm.cmd run seed
npm.cmd start
```

Máy khác chỉ cần Node 22 và npm trong PATH, dùng `npm` tương đương `npm.cmd`. Trên máy này `npm.ps1` bị execution policy chặn, nên dùng `npm.cmd`; không đổi execution policy. PostgreSQL phải được chạy sẵn. Phiên kiểm tra này dùng lại container `gradstudio-postgres`, không tạo lại container, không đổi dữ liệu phát triển.

`server/.env` được đọc theo đường dẫn module, không theo thư mục chạy. Biến từ bên ngoài luôn ưu tiên, kể cả chuỗi rỗng. `node src/server.js --no-env-file` tắt hoàn toàn việc nạp `.env`, hữu ích cho kiểm tra startup cách ly. Không ghi secret vào Git hoặc log.

| Biến đang dùng | Quy tắc |
| --- | --- |
| `PORT` | Mặc định 3001 nếu không được cung cấp; nếu có phải gồm chữ số và là số nguyên 1–65535. Listen `0.0.0.0`. |
| `DATABASE_URL` | Bắt buộc, URL `postgres:` hoặc `postgresql:` có host/database; là nguồn duy nhất cấu hình kết nối. Mẫu trong `.env.example` dùng placeholder credential, cần thay trước khi chạy. |
| `JWT_SECRET` | Bắt buộc, không được thiếu/rỗng/chỉ khoảng trắng; không fallback. Ký/xác minh JWT HS256, hết hạn sau tối đa 24 giờ thực. |

Các dòng còn lại trong `.env.example`: UPLOAD_DIR đã được seed sử dụng; những biến nghiệp vụ còn lại dành cho giai đoạn sau:

| Biến dự kiến | Ý nghĩa |
| --- | --- |
| `UPLOAD_DIR` | Seed đang dùng: đường dẫn tương đối được tính từ `server/`; phải nằm ngoài `server/src/`. Với `./uploads`, bytes riêng tư nằm ở `server/uploads/gradstudio-managed/`. Không có endpoint upload. |
| `APP_NOW` | Đồng hồ nghiệp vụ booking/lịch/nhắc lịch; không dùng cho JWT/thanh toán. |
| `VNP_TMN_CODE` | Mã merchant VNPay, placeholder. |
| `VNP_HASH_SECRET` | Khóa ký VNPay, placeholder. |
| `VNP_URL` | URL checkout sandbox, chưa tích hợp. |
| `VNP_RETURN_URL` | URL trình duyệt quay về sau thanh toán, chưa tích hợp. |

`loadSeedConfig()` trong module cấu hình chỉ đọc `DATABASE_URL` và `UPLOAD_DIR`; seed không cần JWT_SECRET và không đọc APP_NOW. Fixture luôn dùng mốc thời gian cố định, không phụ thuộc đồng hồ thực hoặc thời gian nghiệp vụ. Không thêm biến môi trường mới hoặc dependency mới trong nhiệm vụ schema/seed.

## Startup, HTTP và shutdown

Startup kiểm tra cấu hình trước khi tạo pool. Pool chạy `SELECT 1` trước khi listen và thông báo `Server ready`; không tạo bảng/seed/reset. Kết nối và truy vấn có timeout 3 giây. Khi DB hoặc cổng lỗi, pool được đóng, CLI in thông báo an toàn và thoát khác 0; không in lỗi gốc có thể chứa credential.

Express JSON giới hạn 100 KiB (102400 byte), đủ cho payload API văn bản thông thường và giới hạn bộ nhớ parse; upload multipart sẽ có giới hạn riêng trong giai đoạn sau. JSON hỏng trả 400 `VALIDATION_ERROR` với `details[0].field = "body"`; quá giới hạn trả 413 `VALIDATION_ERROR`; route không tồn tại trả 404 `NOT_FOUND`; lỗi không dự kiến trả 500 `INTERNAL_ERROR` với thông báo an toàn. Mọi phản hồi lỗi dùng `{ "error": { "code": "...", "message": "...", "details": [] } }`. Không trả stack hoặc thông báo lỗi nội bộ.

Chưa có endpoint nghiệp vụ hay `/health`. Vì vậy HTTP 404 ở `/api/not-implemented` là phản hồi đúng của khung. Không bật CORS; dùng proxy cùng origin. Router JSON/throw chỉ tồn tại trong app dành cho test.

SIGINT/SIGTERM ngừng nhận HTTP mới, cho request hiện tại tối đa 3 giây rồi đóng kết nối còn lại và pool; CLI có deadline shutdown tổng 5 giây. `stop()` gọi lặp lại an toàn. Pool lỗi lúc chạy được xử lý bằng shutdown với exit code lỗi.

## Test và bằng chứng

```powershell
Set-Location D:\GradStudio\server
$env:PATH = 'D:\tools\node22;' + $env:PATH
npm.cmd test
```

Nếu không truyền `DATABASE_URL` từ môi trường ngoài, test lấy cấu hình local `.env` rồi dùng database cùng máy/chứng thực với tên có hậu tố `_test`; ví dụ `gradstudio_dev_test`. Cần tạo database riêng này trước. Nếu truyền `DATABASE_URL` từ bên ngoài (như môi trường chấm), đó phải là database dành riêng cho test; test dùng trực tiếp URL ấy. Test mới xác minh tên database và PostgreSQL 17 trước khi reset đúng các bảng/domain/schema GradStudio, bằng RESTRICT. Test tự tạo cấu trúc/fixture, không cần chạy seed trước; không xóa database và không dùng CASCADE. Storage test là thư mục tạm riêng được dọn sau test. Không kết nối mạng bên ngoài.

S2 tạo secret ngẫu nhiên chỉ dùng cho test và chạy subprocess với `--no-env-file`. Đầu tiên server dùng DB thật phải khởi động và trả lời HTTP; sau đó từng trường hợp secret thiếu, rỗng và chỉ khoảng trắng phải thoát khác 0, nhắc đúng `JWT_SECRET`, không thông báo ready/lỗi DB. HTTP tests dùng Supertest với listener tạm, không gọi helper thay cho phản hồi HTTP. Các server/pool/subprocess/timer được đóng sau test.

| Kiểm tra thực tế (2026-12-12) | Kết quả |
| --- | --- |
| Node / PostgreSQL | Node 22.24.0; PostgreSQL 17.12. |
| `npm ci --ignore-scripts --no-audit --no-fund` | Thành công, 125 packages; sandbox npm từng lỗi, chạy lại ngoài sandbox thành công. |
| S2 trước validation, commit `402b1be` | 1 test thất bại đúng vì server thiếu JWT_SECRET vẫn listen; control DB/HTTP đã thành công. |
| `npm test` sau triển khai | 11/11 pass, dưới 2 giây; không skip/only/todo. |
| `npm start` với DB hợp lệ | Ready ở cổng 3001; GET `/api/not-implemented` trả HTTP 404 theo envelope. |
| SIGINT thật qua Ctrl+C | In `Server stopped`; npm.cmd hỏi dừng batch, trả lời Y. Wrapper npm bị ngắt trả 1 trên Windows. |
| Nhánh SIGTERM trên Windows | Kiểm tra qua `process.emit('SIGTERM')` sau HTTP control; in `Server stopped`, process thoát 0. Chưa kiểm tra tín hiệu SIGTERM thật từ Linux. |
| Lifecycle test | Bind mọi interface, DB thật truy vấn được, HTTP/pool đóng sạch; DB không truy cập được báo lỗi hữu hạn. |

Tự kiểm tra S2 thiếu secret mà không lộ giá trị secret:

```powershell
# Chạy từ server/. Cấu hình PORT và DATABASE_URL hợp lệ bằng cơ chế local an toàn của bạn.
Remove-Item Env:JWT_SECRET -ErrorAction SilentlyContinue
node src/server.js --no-env-file
# JWT_SECRET is required and must not be blank; $LASTEXITCODE khác 0.
git log --all --oneline -- server/test/startup.test.js server/src/config/env.js
```

## Data model và ranh giới bảo vệ

| Nhóm | Bảng và quan hệ chính |
| --- | --- |
| Tài khoản/catalog | `users` gồm 4 role, active và specialty nội bộ; `services` → `packages`, `gallery_items`; `packages` → `reviews`. |
| Lịch/cấu hình | `resources` liên kết staff user hoặc phòng; `studio_settings` singleton; `resource_intervals` phân biệt bận sẵn với reservation thực của booking. |
| Chat | Customer → `conversations` → `messages`, `schedule_proposals`; inquiry/snapshot dùng JSONB. FK ghép bảo vệ proposal của message và booking cùng hội thoại. |
| Booking | `bookings` duy nhất theo conversation/proposal; lưu snapshot gói, giá, lịch dự kiến, phân công và giao ảnh; customer suy ra từ conversation. |
| Công việc/ảnh | Booking → `staff_tasks`, `preview_photos`; `photo_selections` có FK ghép để ảnh thuộc đúng booking, position giữ thứ tự. |
| Thanh toán | Booking → `payment_sessions`, `payment_evidence`; FK ghép giữ evidence đúng session/booking/phase. Historical evidence không có session/reference/chữ ký VNPay. |
| Reminder/cấp mã | Booking → `reminders` → `reminder_attempts`; `id_counters` giữ giá trị cấp mã khởi đầu. |

Money dùng bigint VND; CHECK công thức cọc làm tròn bằng numeric, tổng không vượt số nguyên JSON an toàn. Session còn giới hạn amount theo wire VNPay ×100 tối đa 12 chữ số. Ngày dùng date, giờ studio dùng domain `minute_time` trên time(0), CHECK giây bằng 0 và nhỏ hơn 24:00; thời điểm dùng timestamptz. API serialization và validation HH:mm vẫn cần triển khai.

DB bảo vệ FK, enum/CHECK theo hàng, case-insensitive unique email, tối đa một proposal active, một pending session/booking, một applied payment/phase, một current reminder/booking. Chỉ capture/provider-review với transaction không zero chiếm unique transaction binding; incomplete/mismatch evidence không chiếm khóa đó. Các CHECK nullable yêu cầu IS NOT NULL rõ ràng khi bật makeup hoặc áp dụng tiền.

DB hiện không tự cấm mọi overlap, không kiểm tra ownership/role FK, specialty, acceptance, state transition hay giới hạn số ảnh được chọn. Các quy tắc đó thuộc endpoint/service tương lai. Khi xác nhận hoặc đổi lịch: transaction READ COMMITTED, khóa booking rồi các resource theo thứ tự ID, sau đó chạy truy vấn overlap riêng; cập nhật reservation/task/reminder nguyên tử. Không giữ khóa qua checkout VNPay. Các test dữ liệu không được tính là HTTP proof R1–R9/S1–S5.

## Seed và demo accounts

`npm run seed` chỉ chạy khi gọi rõ ràng. CLI kiểm tra current_database khớp DATABASE_URL, yêu cầu PostgreSQL 17 và in host/port/tên DB/version trước mutation, không in user/password/URL. Ngày 13/12 đã xác minh `127.0.0.1:5432/gradstudio_dev` và database test riêng `gradstudio_dev_test`, đều 17.12, ban đầu không có bảng ứng dụng. Đã khởi động lại container có sẵn `gradstudio-postgres`; không tạo lại container hoặc thay đổi container khác.

Seed dùng advisory lock riêng trên một connection. Toàn bộ migration và TRUNCATE/INSERT nằm trong cùng transaction. Chỉ liệt kê 20 bảng thuộc schema `gradstudio`, không xóa schema/database, không reset bảng public, không CASCADE; FK bên ngoài sẽ chặn reset và rollback. Migration history được giữ nguyên; checksum chuẩn hóa LF/CRLF, từ chối file migration đã áp dụng bị đổi. Migration hiện có là 001; nâng cấp sau này phải thêm migration và mở rộng danh sách runner tương ứng.

Trước khi đổi DB, seed kiểm tra catalog, PNG và asset portfolio local. Bytes private được stage, kiểm tra metadata, rồi hoán đổi trong `UPLOAD_DIR/gradstudio-managed/` có marker `.gradstudio-owner`; directory không có marker, symlink hoặc nằm dưới server/src bị từ chối. Seed chỉ dọn namespace storage này; các file khác dưới UPLOAD_DIR được giữ nguyên. Khi lỗi có thể xử lý được, rollback DB và khôi phục thư mục trước đó. Phải dừng server trước seed để tránh writer khác ghi vào DB/storage lúc reset.

Filesystem và PostgreSQL không có distributed transaction: crash/mất kết nối đúng lúc COMMIT có thể cần phục hồi thủ công. Thư mục `.gradstudio-seed-*` còn sau crash chứa staging/backup; không tự động quét xóa hoặc khẳng định hai phía atomic qua crash. Nếu khôi phục storage thất bại, giữ scratch để phục hồi. Đây cũng không phải cam kết SMTP exactly-once.

Tất cả tài khoản dùng mật khẩu demo `password123`; DB chỉ giữ hash bcrypt cost 10 chuẩn bị trước và cố định để seed lặp cho cùng dữ liệu. Hash demo dùng chung vì cùng password demo; tài khoản thật sau này phải hash bằng salt ngẫu nhiên mới, không tái dùng hash/salt demo. Seed không cấp JWT.

| ID / tên đăng nhập | Email | Role |
| --- | --- | --- |
| usr_linh / linh | linh@gradstudio.test | Customer |
| usr_customer2 / customer2 | customer2@gradstudio.test | Customer, có hội thoại riêng |
| usr_han / han | han@gradstudio.test | Customer, proposal pending riêng |
| usr_thao / thao | thao@gradstudio.test | Admin |
| usr_mai / mai | mai@gradstudio.test | Staff, makeup |
| usr_tuan / tuan | tuan@gradstudio.test | Staff, photography + editing |
| usr_staff3 / staff3 | staff3@gradstudio.test | Staff, không được phân công các booking của Linh |
| usr_superadmin / superadmin | superadmin@gradstudio.test | Superadmin |

Fixture: 3 service/gói, 3 portfolio, 48 review aggregate 4,9; giữ tên/ID gói ngoài Premium từ catalog PA#3. GS-1024/conv_1024/prop_1024_1 và Quân chưa tồn tại. Mai bận 24/10 08–12; slot chiều được để trống. GS-1023 có 2 preview, photography hoàn thành, cọc paid; GS-1025 có 1 preview đã chọn, paid đủ và editing hoàn thành, chưa final link; GS-1027 có 3 task chưa bắt đầu, editing cùng ngày 25/10 và null giờ/location, rem_1027_1 due 24/10 02:00Z. Có 9 reservation, 9 task, 4 evidence historical và 3 reminder; chỉ rem_1027_1 pending, hai reminder còn lại là lịch sử đã gửi được khai báo. Không seed pending checkout hoặc giả transaction provider/SMTP attempt.

Counters conversation/booking bắt đầu 1024, message bắt đầu 1, Admin bắt đầu 2. Bộ cấp ID có transaction/bỏ qua ID fixture đã tồn tại sẽ được viết cùng service tương ứng; chưa có endpoint hoặc allocator thực thi.

## Kiểm tra schema/seed thực tế — 2026-12-13

| Kiểm tra | Kết quả |
| --- | --- |
| Baseline 11 test cũ | Pass trước triển khai; giữ nguyên toàn bộ file và assertion cũ. |
| Test mới trước code — 7e9ea8d | Đỏ vì chưa có module seed (ERR_MODULE_NOT_FOUND); không mang mã R/S. |
| Lần chạy test đầy đủ tiếp theo | Phát hiện setup test chưa dọn domain; sửa bằng DROP DOMAIN RESTRICT. Test payment thêm sau đó phát hiện parameter text/varchar cần cast rõ; sửa SQL setup, không giảm assertion. |
| npm ci --ignore-scripts --no-audit --no-fund --offline | Không đủ cache zod (ENOTCACHED); không coi là thành công. |
| npm ci --ignore-scripts --no-audit --no-fund | Thành công, 125 packages từ lockfile; không đổi dependency. |
| npm test sau cài sạch | 19/19 pass, khoảng 2 giây; gồm 11 test cũ + parent/7 subtest dữ liệu; không skip/only/todo. |
| Schema từ rỗng; FK/CHECK/UNIQUE | Pass: proposal khác hội thoại, ảnh khác booking, makeup null, giá sai, giờ có giây/24:00, upload metadata quá giới hạn, evidence áp dụng trùng hoặc null amount. |
| Session/evidence | Pass: tối đa một pending session; FK ghép đúng binding; incomplete rồi capture cùng session lưu được; transaction capture gắn session khác bị unique chặn. Đây là fixture local đã rollback, không phải VNPay capture thật. |
| Seed lặp | So sánh mọi hàng JSONB theo thứ tự và SHA-256 bytes trước/sau mutation + hai lần reseed: giống nhau. |
| Giới hạn reset | Bảng/file ngoài phạm vi giữ nguyên; storage thiếu marker và asset thiếu bị từ chối; FK từ bảng ngoài chặn reset và DB/bytes giữ nguyên. |
| npm run seed ×2 trên development | Thành công; 20 bảng, 8 accounts, 3 bookings, 3 private previews mỗi lần. |
| npm start + HTTP | Ready cổng 3001; /api/not-implemented trả 404 envelope. Sau startup còn 8 users/3 bookings/3 previews; startup không seed. Ctrl+C in Server stopped, kết thúc batch Y. |

Các lệnh test cũ vẫn kiểm tra thiếu/rỗng JWT_SECRET bằng subprocess cách ly và positive HTTP/DB control. Test mới chỉ tạo sentinel tạm trong database test và xóa đúng sentinel khi kết thúc, không sửa dữ liệu development.

## Chưa triển khai và bước tiếp theo

Chưa có endpoint chat/booking/clash, quản trị tài khoản/settings, preview upload/private GET, callback VNPay hoặc SMTP runner. Catalog có trạng thái riêng ở cuối tài liệu. Chưa tích hợp client thật, không thay client/mock/contract hoặc rebuild dist trong nhiệm vụ này. Chưa có bằng chứng thanh toán sandbox, Mailpit hoặc final delivery ZIP; không tuyên bố R1–R9 hay toàn bộ S1–S5 hoàn thành.

Mâu thuẫn rejected-proposal khi supersede trong file 03 vẫn cần chốt trước endpoint; schema giữ đủ trạng thái, nhiệm vụ này không chọn hành vi. Không dựa vào quyết định PO bên ngoài để thay đổi phạm vi. Bước tiếp theo là HTTP test đỏ và commit riêng cho từng endpoint/rule.

## PA#4 — Auth thật, kiểm chứng ngày 2026-12-13

`POST /api/auth/login` đọc PostgreSQL qua `src/db/users.js`, so sánh bcryptjs, trả cùng 401 INVALID_CREDENTIALS cho sai password/email không tồn tại/account inactive. Email không phân biệt hoa thường, tối đa 120 ký tự và theo cú pháp email HTML (Zod); password 6–72 ký tự. Trường role/userId ngoài contract bị bỏ qua. `src/services/auth.js` ký HS256 với sub/role, iat/exp theo đồng hồ thực, TTL 24 giờ; không đọc APP_NOW.

`GET /api/auth/me` và `POST /api/auth/logout` dùng `src/middleware/auth.js`: verify với allowlist HS256, exp bắt buộc, sub và role hợp lệ; sau đó truy vấn account bằng sub để kiểm tra tồn tại/active trên mọi request. Role dùng từ JWT đã xác minh. Token thiếu/hỏng/hết hạn/bị sửa/sai secret/alg:none/HS384/chưa đến nbf trả 401 UNAUTHORIZED. Account thiếu/khóa có message riêng đúng 01. Unlock cho phép token chưa hết hạn trở lại. DB outage đi qua error handler an toàn, không lộ SQL/stack/secret.

`requireRoles(roles, message)` chuẩn bị cho endpoint sau: thiếu auth trả 401, role sai trả 403. Route role-probe chỉ được lắp trong test; production không có route này. Chưa kiểm tra ownership/assignment của nghiệp vụ, chưa hoàn thành toàn bộ S4. Schema, seed và contract giữ nguyên.

Logout trả `{loggedOut:true,redirectRoute:"/"}`; không refresh token/denylist. JWT sao chép vẫn dùng được cho account active đến expiry hoặc đổi secret. Client hiện lưu token/profile trong localStorage để giữ đăng nhập qua reload; JavaScript cùng origin đọc được nên có rủi ro XSS. Theo quyết định nhóm trong 01/README/09, giữ lựa chọn này; nhiệm vụ auth không nối hoặc kiểm chứng client. Client phải tự xóa token/profile khi logout kể cả API lỗi, và khi gặp 401.

Kiểm chứng thực tế:

- Baseline `npm test`: 19/19 pass trên `127.0.0.1:5432/gradstudio_dev_test`. Lần đầu sandbox chặn localhost (EACCES); chạy lại có quyền kết nối thì pass.
- Commit test đỏ `d1098a8`: sáu subtest auth thất bại vì endpoint trả 404; 19 test cũ pass. `npm test` chạy tuần tự (`--test-concurrency=1`) để auth/seed không reset cùng DB đồng thời.
- Commit code `98857d0`: chỉ tám file `server/src/`, sau khi toàn bộ test pass; không chứa tài liệu hoặc thay đổi có sẵn của người dùng.
- Sửa riêng dữ liệu test tại `ebdfb42`: email injection ban đầu chứa khoảng trắng nên đáng lẽ trả 400, không phải 401; bỏ khoảng trắng, giữ nguyên assertion. Zod mặc định còn từ chối dấu `=` hợp lệ ở local-part; code chọn mẫu HTML có sẵn của Zod. Không đổi contract/seed hoặc assertion để bỏ qua lỗi.
- Sau triển khai: 26/26 pass trên Node 24.15.0; sau đó chạy lại bằng Node 22.24.0 ở `D:\tools\node22`: 26/26 pass, khoảng 5,5 giây. Bao gồm DB hash thay đổi thật, bốn role/homeRoute, validation, JWT refusals trên cả me/logout, khóa/mở tài khoản, account không tồn tại, logout không revoke và role escalation.
- `git diff -- server/test` rỗng sau commit sửa dữ liệu; so với commit test đỏ chỉ thay chuỗi email trên, không sửa assertion; không có skip/only/todo. `git diff --check` pass. Không cài lại dependency trong nhiệm vụ này; chưa kiểm chứng trình duyệt/client hoặc ownership nghiệp vụ.

Chạy lại bằng Node 22 trong `server/`: `npm.cmd test`. Khi không có DATABASE_URL bên ngoài, test dùng DB cùng URL .env nhưng thêm hậu tố `_test`; khi truyền DATABASE_URL bên ngoài, phải trỏ DB test riêng vì test tạo/reset fixture. Không chạy đồng thời nhiều lệnh test trên cùng DB.

## PA#4 — Catalog public, kiểm chứng ngày 2026-12-13

Phạm vi đúng bốn GET: `/api/catalog/services`, `/api/catalog/packages/{packageId}`, `/api/catalog/gallery`, `/api/catalog/reviews`. `server/src/routes/catalog.js` nhận request và validate; `server/src/services/catalog.js` chiếu đúng field public; `server/src/db/catalog.js` truy vấn PostgreSQL qua pool hiện có. Không bắt buộc token; không thay auth, dependency, client, mock, migration, seed hoặc contract.

- Services lọc exact `serviceType` tối đa 80 ký tự, trả cả service không có package. Gallery cùng filter, limit 1–50/default 12; reviews limit 1–30/default 6. Unknown query bị bỏ qua. Query scalar lặp/object/array, limit rỗng/phân số/ký hiệu số không phải decimal integer/vượt giới hạn trả 400 với một lỗi mỗi field. ID trống hoặc URL encoding hỏng trả 400 `packageId`; không áp regex giới hạn ID khác contract. NUL bị chặn trước khi truyền PostgreSQL. Package không tồn tại trả 404 qua HttpError/error handler hiện có.
- Giá/bao gồm/makeup và dữ liệu catalog lấy DB, bigint chuyển thành JSON number; tiền cọc dùng PostgreSQL numeric round để tránh sai số; remaining = price - deposit. Không trả service_id/sort_order hoặc cột nội bộ. Không có tên trường SQL từ request; filter, packageId và LIMIT đều dùng placeholders.
- Contract 02 chưa quy định rõ thứ tự, tie-break, rounding average và average khi rỗng. Lựa chọn triển khai: service/package/gallery theo sort_order tăng rồi id tăng; review theo created_at giảm rồi id giảm. Aggregate toàn bộ reviews độc lập limit trong cùng SQL snapshot, trung bình một chữ số thập phân; rỗng trả averageRating 0, totalReviews 0, reviews []. Đây là lựa chọn triển khai được ghi rõ, không phải quyết định PO đã xác nhận.

Test `server/test/catalog.test.js` tự gọi migration và insert fixture riêng (3 services, 3 packages, 55 gallery items, 35 reviews). Dùng pool thật giới hạn một connection để mọi HTTP query cùng transaction rollback; truncate chỉ các bảng managed trong DB test, đóng pool cuối test. Không cần seed thủ công. Theo cơ chế cũ, nếu không truyền DATABASE_URL bên ngoài thì thêm `_test` vào tên DB từ .env; nếu truyền DATABASE_URL bên ngoài, catalog test dùng đúng database được chỉ định, không bắt hậu tố tên (đã sửa trong mục tương thích máy chấm bên dưới). Không chạy đồng thời nhiều lệnh test trên cùng DB.

Bằng chứng thực tế:

- Checkpoint rỗng `625aef1`, giữ nguyên thay đổi có sẵn của người dùng. Prompt này đã có nguyên văn trong brief.md, Prompt 7 tại `90f1662`, không ghi trùng.
- Baseline `npm.cmd test` trên Node 22.24.0: 26/26 pass, 6.3 giây trên `127.0.0.1:5432/gradstudio_dev_test`. Lần đầu trong sandbox: 4 pass/9 fail do EACCES localhost, chưa chạy được các subtest DB; chạy ngoài sandbox mới có kết quả baseline pass.
- `node --test --test-concurrency=1 test/catalog.test.js` trước code: 8 subtest đỏ vì 404 thay vì 200/400; tổng tính cả parent 0 pass/9 fail. Commit đỏ `67d1c60` chỉ chứa test mới.
- Sau triển khai phần độc lập: 6/8 subtest catalog pass; package detail và positive control S1 đỏ vì thiếu availableExtras. Không thay test hoặc giảm assertion. S1 catalog chưa chạy qua toàn bộ payload nên chưa được coi là bằng chứng pass.
- Đã tạo DB tạm hoàn toàn trống `gradstudio_catalog_e0dd73bc86a9_test`, chạy riêng catalog test: setup/migration thành công, cùng 6 pass/3 fail tính cả parent; sau rollback schema gradstudio không tồn tại, rồi xóa đúng DB tạm. Đây là bằng chứng setup chạy từ DB trống, không phải bằng chứng toàn bộ test pass.
- Toàn bộ `npm.cmd test` trên Node 22.24.0 sau code độc lập: 32/35 pass, 3 fail (hai subtest extras và parent), khoảng 7 giây; 26 test cũ vẫn pass. Không skip/todo.

Vướng mắc ở lần đầu: schema/seed chưa lưu availableExtras, nên chưa thể hoàn tất package khi giữ giới hạn cấm hard-code và cấm đổi schema/seed. Người dùng sau đó cho phép bổ sung migration/seed; đã giải quyết bằng lưu trữ PostgreSQL như phần tiếp nối dưới đây. Các số liệu test đỏ/partial bên trên là kết quả lịch sử thực tế, không phải trạng thái cuối.

## PA#4 — Hoàn thiện catalog và lưu availableExtras trong PostgreSQL, 2026-12-13

Đã hoàn thiện đúng bốn GET public của contract 02. Commit triển khai `e948e76` chỉ gồm app.js, routes/catalog.js, services/catalog.js, db/catalog.js, db/migrate.js, db/fixtures.js và migration mới 002_package_extras.sql. Không có tài liệu hoặc thay đổi có sẵn của người dùng trong commit. Không triển khai schedule hay API nghiệp vụ khác; không đổi dependency, auth, client, mock, contract hoặc migration 001.

`packages.available_extras` là JSONB thuộc từng hàng package, lưu array có thứ tự của các object `{code,label,requiresStaffRole}`. Default trong migration backfill hai extras makeup/costume cho mọi package cũ và package mới theo contract; không phải mảng fallback trong route/service. Seed ghi rõ JSON từ `p.availableExtras` trong `server/db/fixtures/catalog.json`, vốn đã có đúng dữ liệu và không cần sửa. Không thêm bảng, nên danh sách managed/reset và 20 bảng hiện có giữ nguyên. Extras 0 VND theo contract; response không tự thêm trường price.

`findPackage()` dùng packageId parameterized, đọc JSONB với jsonb_array_elements/WITH ORDINALITY và chỉ chiếu ba field được phép theo thứ tự lưu trong DB. Service dùng trực tiếp kết quả truy vấn. Test sửa label/thứ tự và thêm field internalCost trong DB: HTTP trả đúng label/thứ tự mới, không lộ field nội bộ. Không có extras cố định hoặc đọc JSON fixture khi xử lý request.

Migration runner nhận hai version theo thứ tự, kiểm tra tất cả checksum đã áp dụng trước khi chạy migration còn thiếu; từ chối version lạ hoặc lịch sử có gap. Thuật toán checksum 001 và file 001 giữ nguyên. Caller tiếp tục quản lý transaction như trước; seed không chạy khi startup.

Bằng chứng cuối:

- Checkpoint tiếp nối rỗng `b603ca3`; test đỏ extras `504b489` chỉ thêm catalog-extras.test.js. Ba subtest đỏ đúng lỗi PostgreSQL 42703, chưa có cột available_extras; tổng 0 pass/4 fail tính parent. Test catalog `67d1c60` giữ nguyên từng byte.
- Lần chạy đầy đủ đầu sau triển khai: 37/39 pass. Lỗi thật ở setup test extras: pg.Pool.query loại connection khi query bị constraint error, làm ROLLBACK TO SAVEPOINT báo 25P01. Commit `27d1c47` sửa riêng test mới để dùng pool.connect()/release cho hai transaction; không xóa, skip hoặc thay kỳ vọng/assertion. Không sửa các test có trước, kể cả catalog.test.js.
- `npm.cmd test` với Node 22.24.0 trên gradstudio_dev_test: 39/39 pass, khoảng 8.6 giây; không skip/todo. Có đủ tám subtest catalog và ba subtest extras.
- Test migration từ application schema trống và từ schema 001 cũ được dựng trực tiếp trong transaction trên DB test: pass; dữ liệu package cũ giữ nguyên ngoài cột mới, checksum 001 giữ nguyên, migrate lặp không đổi trạng thái, checksum 002 bị sửa bị từ chối.
- Seed test kiểm tra cả ba package có đúng extras contract, mutate DB rồi seed hai lần cho cùng toàn bộ snapshot bảng/tracker; thay label trong fixture tạm cũng được persist đúng, rồi khôi phục fixture chuẩn. Test seed cũ vẫn kiểm tra mọi hàng và hash bytes lặp; tất cả pass.
- Tạo database hoàn toàn trống gradstudio_catalog_final_5fc01d28994b_test, chạy `node --test --test-concurrency=1` bằng Node 22.24.0 (đúng script npm test): 39/39 pass, khoảng 8.7 giây, không cần seed thủ công; đã xóa đúng DB tạm khi xong. Không reset/migrate/seed database development.
- S1 catalog đã chạy hết positive controls và cả ba payload injection trên serviceType/packageId/limit, nhận 200 rỗng/404/400 phù hợp; so sánh đủ 20 bảng trước/sau giống nhau. Chỉ là bằng chứng S1 trong phạm vi catalog, không tuyên bố toàn bộ S1 hoặc PA#4 hoàn thành.
- `git diff --check` và `git diff --cached --check` trước commit triển khai: pass. `git diff -- server/test` rỗng, không có test untracked. So với commit đỏ 67d1c60, catalog.test.js không thay đổi; so với 504b489, extras test chỉ đổi cách giữ connection như nêu trên.

Chưa kiểm chứng browser/client, bài chấm trong container hoặc toàn bộ luồng G1–G11. Database development vẫn cần được áp migration trong một tác vụ vận hành được cho phép; chưa chạy seed/reset development. Hiện runner áp migration trong seed; chạy seed sẽ khôi phục dữ liệu demo theo cơ chế sẵn có, không nên dùng seed như một nâng cấp giữ nguyên dữ liệu development. Các lựa chọn thứ tự/rounding/empty aggregate nêu ở phần catalog vẫn là lựa chọn triển khai khi contract chưa ghi rõ.


## Catalog — sửa tương thích máy chấm ngày 2026-12-13

- Contract commit `aca8382` thống nhất top-level message lỗi query catalog là `Invalid query parameters.`; giải thích theo field vẫn nằm trong details. Runtime đã trả đúng nên không sửa route.
- Test commit `748a6ba` thêm kiểm tra chính xác message HTTP và test resolver database. Regression mới đỏ vì module resolver chưa tồn tại trước triển khai; không coi đây là bằng chứng chạy database tên tùy ý trước sửa.
- Implementation commit `a0ae895` thêm `server/test-support/database-url.js`, dùng cho hai test catalog. DATABASE_URL từ môi trường ngoài là lựa chọn database test/chấm tường minh, không bị ép hậu tố; người chạy phải chỉ định database dùng riêng cho test. Nếu chỉ có cấu hình .env local, vẫn thêm `_test`. Override rỗng bị từ chối, không fallback sang database development.
- Node 22.24.0: npm.cmd test đạt 42/42, không skip/todo, khoảng 8.2 giây trên gradstudio_dev_test.
- Tạo database trống `gradstudio_grading_873a00ee0a0d`, truyền DATABASE_URL tường minh và chạy toàn bộ suite: 42/42 pass, khoảng 8.7 giây, không seed thủ công. Đã xóa chính database tạm sau kiểm tra; không seed/reset database development.
- Thay đổi test cũ có chủ đích: bỏ ràng buộc tên `_test` không có trong rubric, giữ kiểm tra current_database khớp URL, tăng kiểm tra exact error message; không giảm assertion nghiệp vụ catalog/extras.

## Schedule/R1 — kiểm chứng ngày 2026-12-13

Hai endpoint chỉ dành cho Admin, tái sử dụng authenticate/requireRoles hiện có:

| Method/path | Kết quả |
| --- | --- |
| `POST /api/schedule/check` | `date`, `dayType`, `studioHours`, `hasConflict`, `conflicts`, `suggestedSlots`; có trùng vẫn 200. |
| `GET /api/schedule/availability?date=YYYY-MM-DD` | Timeline staff/rooms, busySlots và phần bù freeSlots trong giờ hoạt động. |

Code: `server/src/routes/schedule.js`, `server/src/services/schedule.js`, `server/src/db/schedule.js`; gắn router trong `server/src/app.js`. Tests: `server/test/schedule.test.js`.

`checkSchedule({pool}, body)` và `getAvailability({pool}, date)` đọc resources, resource_intervals, trạng thái bookings và studio_settings bằng một SELECT để cùng dùng một snapshot. Có thể truyền transaction client dưới khóa pool cho bước nghiệp vụ sau này. Giá trị date/excludeBookingId đều dùng SQL parameters. API staffId là user ID, được ánh xạ qua resources.staff_user_id để tìm đúng resource_id của interval, không giả định hai ID giống nhau.

Trùng khi `request.start < busy.end && busy.start < request.end`. Make-up kiểm tra đúng thời gian của make-up; nhiếp ảnh gia và phòng chỉ kiểm tra thời gian chụp. Bỏ qua make-up null/omitted. Chỉ interval độc lập và interval của booking Đã đặt lịch/Hoàn thành chặn lịch; Chờ cọc 30% và Đã hủy không chặn dù có interval cũ. excludeBookingId phải tồn tại và chỉ loại interval của booking đó. Không tạo hoặc sửa reservation, booking, task, payment hay reminder.

Đề xuất tối đa ba phương án cùng ngày, cùng người/phòng, giữ thời lượng từng slot và khoảng cách giữa make-up/chụp. Duyệt mốc từng giờ từ giờ mở cửa và mốc kết thúc lịch bận đã bù offset của từng segment; kiểm tra lại mọi tài nguyên và cửa sổ hoạt động. Với dữ liệu R1, các phương án gồm Mai 13:00–14:00, Tuấn/Phòng B 14:00–16:00. Không có phương án hợp lệ thì trả []. Availability hợp nhất các đoạn bận chồng/tiếp giáp để tính phần trống, cắt theo giờ mở cửa; busySlots vẫn giữ từng khoảng bận và lý do nêu người/phòng cùng giờ.

Chọn weekday/weekend theo ngày địa phương Asia/Ho_Chi_Minh, đọc giờ hiện tại từ studio_settings. Khoảng ngoài giờ trả 400 OUTSIDE_BUSINESS_HOURS, gồm thông báo cửa sổ hợp lệ và field lỗi. Ngày quá khứ/cùng ngày được phép; contract này không có phép so sánh với “now”, vì vậy không cần đọc APP_NOW hoặc đồng hồ máy cho hai endpoint. Không sửa module config hay thêm biến môi trường.

### Chạy lại bằng chứng tự động

```powershell
Set-Location D:\GradStudio\server
& 'D:\tools\node22\node.exe' --version
& 'D:\tools\node22\node.exe' --test test/schedule.test.js
& 'D:\tools\node22\node.exe' --test --test-concurrency=1
```

Máy chấm dùng `npm test` với Node 22 trong PATH. Cơ chế resolveTestDatabaseUrl hiện có được giữ nguyên: DATABASE_URL bên ngoài chọn đúng database test được cấp, không ép hậu tố; cục bộ không có override dùng database cấu hình cộng `_test`. Không truyền development DATABASE_URL cho test: các test hiện có reset fixture trên database được chọn. Test schedule tự migrate/chuẩn bị fixture trong transaction một kết nối, sau đó rollback và đóng pool; không cần chạy seed thủ công. Đích đã kiểm chứng: PostgreSQL 17, 127.0.0.1:5432/gradstudio_dev_test.

Kết quả thực tế với Node v22.24.0:

- Baseline: 42/42 pass, 9.247 giây. Lần chạy sandbox ban đầu bị EACCES tới PostgreSQL/HTTP localhost; sau khi được cấp quyền chạy ngoài sandbox, baseline thành công.
- Test đỏ trước code: 0/10 pass (gồm test cha), các request positive control cần 200 nhận 404 vì endpoint chưa có; commit `fe0f90f`.
- Test cuối toàn bộ: 52/52 pass, không skip/todo, 9.972 giây; commit triển khai `a41722b`.
- Đã kiểm tra Mai 09:00 trùng 08:00–12:00 và chiều trống; trùng riêng staff/phòng; adjacency; waiting/confirmed/cancelled và excludeBookingId; availability/đề xuất nhất quán; không có phương án; weekday/weekend và ngoài giờ; ngày/giờ/kiểu/field/query lặp/dạng bracket không hợp lệ; ID thiếu; malformed JSON; Admin thành công/role khác 403/không token hoặc token lỗi hay Admin bị khóa 401; injection-like inputs không mở rộng kết quả hoặc gây 500; snapshot tất cả bảng không đổi sau các request kiểm tra.
- `git diff -- server/test` rỗng sau commit đỏ; không có test untracked; không chỉnh/xóa/skip/làm yếu assertion. `git diff --check` đạt. Không thêm dependency, sửa schema/seed/auth/catalog, client hay mock.

Kiểm tra R1 thủ công độc lập: seed mới và khởi động server, đăng nhập Thảo bằng request đầu của docs/api/04-schedule.md để lấy JWT thật; chạy POST Mai 09:00–10:00 và chụp 10:00–12:00 ngày 2026-10-24, kiểm tra lý do Mai bận 08:00–12:00 và phương án chiều; POST Mai 13:00–14:00/chụp 14:00–16:00 phải hasConflict=false; GET availability cùng ngày đối chiếu busy/free. Test HTTP đã gửi các payload này trực tiếp tới Express với PostgreSQL thật; chưa thực hiện thêm phiên thao tác trình duyệt/frontend.

Phạm vi bằng chứng chỉ là schedule/R1 và các kiểm tra S1/S4 của hai endpoint này. Service chỉ đọc không giải quyết khóa tài nguyên/transaction xác nhận cọc, chưa chứng minh R4/R7 hoặc toàn bộ S1/S4/PA#4. Chưa triển khai chat, bookings, payments hay thay đổi frontend trong nhiệm vụ này. Tài liệu được chỉnh và để ngoài mọi commit theo yêu cầu người dùng.
