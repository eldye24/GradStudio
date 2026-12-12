# GradStudio — nền tảng back end PA#4

## Nhóm và phạm vi

- 24120097 — Nguyễn Hoàng Nam (theo FRONTEND.md).
- Đợt này chỉ dựng khung Express và kiểm tra startup S2; chưa hoàn thành toàn bộ PA#4.
- Quy tắc áp dụng: `AGENT.md`. Contract giữ nguyên trong `docs/api/`.

## Công nghệ và cấu trúc

Node.js 22, JavaScript ES modules, Express 5, PostgreSQL 17 qua `pg`, `dotenv`, Node test runner và Supertest. Tái sử dụng dependency đã cài; không thêm package hoặc install script.

| File | Trách nhiệm |
| --- | --- |
| `server/src/app.js` | Factory `createApp()`, không mở cổng khi import; router mặc định rỗng dưới `/api`. Test có thể truyền `apiRouter` riêng. |
| `server/src/server.js` | `startServer(config)`, kiểm tra DB trước listen, lifecycle và CLI. |
| `server/src/config/env.js` | Module duy nhất đọc `process.env`; nạp/kiểm tra cấu hình, cho phép truyền `source` và tắt đọc `.env`. |
| `server/src/db/pool.js` | Pool lấy kết nối duy nhất từ `config.databaseUrl`. |
| `server/src/middleware/` | 404 và một error handler dùng chung. |
| `server/test/` | HTTP, cấu hình, startup subprocess và lifecycle với PostgreSQL thật. |

## Cấu hình và chạy

Trong PowerShell, dùng Node 22 đã có trên máy này mà không đổi Node toàn hệ thống:

```powershell
$env:PATH = 'D:\tools\node22;' + $env:PATH
node --version
Set-Location D:\PA2_Reponsive_Prototype\server
npm.cmd ci --ignore-scripts
# Chỉ khi chưa có .env: Copy-Item .env.example .env
# Sửa .env cục bộ bằng editor: điền DATABASE_URL và JWT_SECRET riêng.
npm.cmd start
```

Máy khác chỉ cần Node 22 và npm trong PATH, dùng `npm` tương đương `npm.cmd`. Trên máy này `npm.ps1` bị execution policy chặn, nên dùng `npm.cmd`; không đổi execution policy. PostgreSQL phải được chạy sẵn. Phiên kiểm tra này dùng lại container `gradstudio-postgres`, không tạo lại container, không đổi dữ liệu phát triển.

`server/.env` được đọc theo đường dẫn module, không theo thư mục chạy. Biến từ bên ngoài luôn ưu tiên, kể cả chuỗi rỗng. `node src/server.js --no-env-file` tắt hoàn toàn việc nạp `.env`, hữu ích cho kiểm tra startup cách ly. Không ghi secret vào Git hoặc log.

| Biến đang dùng | Quy tắc |
| --- | --- |
| `PORT` | Mặc định 3001 nếu không được cung cấp; nếu có phải gồm chữ số và là số nguyên 1–65535. Listen `0.0.0.0`. |
| `DATABASE_URL` | Bắt buộc, URL `postgres:` hoặc `postgresql:` có host/database; là nguồn duy nhất cấu hình kết nối. Mẫu trong `.env.example` dùng placeholder credential, cần thay trước khi chạy. |
| `JWT_SECRET` | Bắt buộc, không được thiếu/rỗng/chỉ khoảng trắng; không fallback. Hiện chỉ được kiểm tra startup, chưa dùng cấp JWT. |

Những dòng sẵn có sau trong `.env.example` là cấu hình cho giai đoạn sau, hiện không được code sử dụng:

| Biến dự kiến | Ý nghĩa |
| --- | --- |
| `UPLOAD_DIR` | Thư mục upload khi triển khai ảnh; hiện chưa có upload. |
| `APP_NOW` | Đồng hồ nghiệp vụ booking/lịch/nhắc lịch; không dùng cho JWT/thanh toán. |
| `VNP_TMN_CODE` | Mã merchant VNPay, placeholder. |
| `VNP_HASH_SECRET` | Khóa ký VNPay, placeholder. |
| `VNP_URL` | URL checkout sandbox, chưa tích hợp. |
| `VNP_RETURN_URL` | URL trình duyệt quay về sau thanh toán, chưa tích hợp. |

Lưu ý có sẵn, không ảnh hưởng khung hiện tại: các dòng `VNP_URL` và `VNP_RETURN_URL` trong bản `.env.example` đang được người dùng sửa trước phiên này chưa khớp `AGENT.md` / `docs/api/README.md` mục 9 và `06-payments.md`. Contract yêu cầu `https://sandbox.vnpayment.vn/paymentv2/vpcpay.html` và `http://localhost:4173/payment/vnpay-return`; mẫu hiện tại dùng host `sandbox.vnpaytest.vn` và cổng 5173. Giữ nguyên thay đổi sẵn có ngoài commit lần này; phải đồng bộ trước khi làm thanh toán. Chưa đọc hay bổ sung các biến SMTP vì chưa triển khai nhắc lịch. Không có mâu thuẫn contract nào cản trở nền tảng này.

## Startup, HTTP và shutdown

Startup kiểm tra cấu hình trước khi tạo pool. Pool chạy `SELECT 1` trước khi listen và thông báo `Server ready`; không tạo bảng/seed/reset. Kết nối và truy vấn có timeout 3 giây. Khi DB hoặc cổng lỗi, pool được đóng, CLI in thông báo an toàn và thoát khác 0; không in lỗi gốc có thể chứa credential.

Express JSON giới hạn 100 KiB (102400 byte), đủ cho payload API văn bản thông thường và giới hạn bộ nhớ parse; upload multipart sẽ có giới hạn riêng trong giai đoạn sau. JSON hỏng trả 400 `VALIDATION_ERROR` với `details[0].field = "body"`; quá giới hạn trả 413 `VALIDATION_ERROR`; route không tồn tại trả 404 `NOT_FOUND`; lỗi không dự kiến trả 500 `INTERNAL_ERROR` với thông báo an toàn. Mọi phản hồi lỗi dùng `{ "error": { "code": "...", "message": "...", "details": [] } }`. Không trả stack hoặc thông báo lỗi nội bộ.

Chưa có endpoint nghiệp vụ hay `/health`. Vì vậy HTTP 404 ở `/api/not-implemented` là phản hồi đúng của khung. Không bật CORS; dùng proxy cùng origin. Router JSON/throw chỉ tồn tại trong app dành cho test.

SIGINT/SIGTERM ngừng nhận HTTP mới, cho request hiện tại tối đa 3 giây rồi đóng kết nối còn lại và pool; CLI có deadline shutdown tổng 5 giây. `stop()` gọi lặp lại an toàn. Pool lỗi lúc chạy được xử lý bằng shutdown với exit code lỗi.

## Test và bằng chứng

```powershell
Set-Location D:\PA2_Reponsive_Prototype\server
$env:PATH = 'D:\tools\node22;' + $env:PATH
npm.cmd test
```

Nếu không truyền `DATABASE_URL` từ môi trường ngoài, test lấy cấu hình local `.env` rồi dùng database cùng máy/chứng thực với tên có hậu tố `_test`; ví dụ `gradstudio_dev_test`. Cần tạo database riêng này trước. Phiên này đã tạo `gradstudio_dev_test` khi chưa có, không sửa/xóa database phát triển. Nếu truyền `DATABASE_URL` từ bên ngoài (như môi trường chấm), đó phải là database dành riêng cho test; test dùng trực tiếp URL ấy. Test chỉ chạy `SELECT 1`, không cần schema/seed, không tạo/xóa bảng hay bản ghi. Không kết nối mạng bên ngoài.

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

## Chưa triển khai và bước tiếp theo

Chưa có schema/seed, demo accounts trong DB, login/JWT/roles, catalog, chat, booking/clash, upload, VNPay hay SMTP/reminders. Không có `npm run seed` giả. Chưa tích hợp client thật với back end; không thay đổi client/mock, không rebuild client/dist trong nhiệm vụ này. Không tuyên bố R1–R9 hay toàn bộ S1–S5 hoàn thành; S2 ở đây chứng minh startup và kiểm tra bảo mật Git trong phạm vi đã rà soát, chưa có hệ thống cấp token.

Bước tiếp theo: thiết kế schema và seed từ contract, trước khi làm endpoint nghiệp vụ theo từng test đỏ và commit riêng. Không dựa vào quyết định Product Owner bên ngoài nào trong nhiệm vụ này.
