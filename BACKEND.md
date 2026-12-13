# GradStudio — nền tảng, schema và seed PA#4

## Nhóm và phạm vi

- 24120097 — Nguyễn Hoàng Nam (theo FRONTEND.md).
- Đã có khung Express, kiểm tra startup S2, schema PostgreSQL 17, seed và ba endpoint auth thật. Chưa có endpoint nghiệp vụ ngoài auth; chưa hoàn thành toàn bộ PA#4.
- Quy tắc áp dụng: `AGENT.md`. Contract giữ nguyên trong `docs/api/`.

## Công nghệ và cấu trúc

Node.js 22, JavaScript ES modules, Express 5, PostgreSQL 17 qua `pg`, `dotenv`, Node test runner và Supertest. Tái sử dụng dependency đã cài; không thêm package hoặc install script.

| File | Trách nhiệm |
| --- | --- |
| `server/src/app.js` | Factory `createApp({pool,config})`, gắn `/api/auth`, không mở cổng khi import. Test có thể truyền `apiRouter` riêng. |
| `server/src/server.js` | `startServer(config)`, kiểm tra DB trước listen, lifecycle và CLI. |
| `server/src/config/env.js` | Module duy nhất đọc `process.env`; nạp/kiểm tra cấu hình, cho phép truyền `source` và tắt đọc `.env`. |
| `server/src/db/pool.js` | Pool lấy kết nối duy nhất từ `config.databaseUrl`. |
| `server/src/middleware/` | 404 và một error handler dùng chung. |
| `server/test/` | HTTP, cấu hình, startup subprocess và lifecycle với PostgreSQL thật. |
| `server/db/migrations/001_initial.sql` | 20 bảng nghiệp vụ trong schema `gradstudio`, domain giờ theo phút, FK/CHECK/UNIQUE và indexes. |
| `server/db/fixtures/` | Catalog/review và PNG độc lập của server; sao chép từ dữ liệu PA#3 khi biên soạn, không đọc JSON mock lúc chạy seed. |
| `server/src/db/migrate.js` | Áp dụng migration trong transaction, lưu version/checksum; từ chối schema có dữ liệu chưa được theo dõi hoặc checksum khác. |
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

Chưa có endpoint catalog/chat/booking/clash, quản trị tài khoản/settings, preview upload/private GET, callback VNPay hoặc SMTP runner. Chưa tích hợp client thật, không thay client/mock/contract hoặc rebuild dist trong nhiệm vụ này. Chưa có bằng chứng thanh toán sandbox, Mailpit hoặc final delivery ZIP; không tuyên bố R1–R9 hay toàn bộ S1–S5 hoàn thành.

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
