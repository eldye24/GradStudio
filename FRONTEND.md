# GradStudio — Frontend

Tài liệu theo PA#3, cập nhật cho Express và giao ảnh ZIP hiện tại. API source of truth: [docs/api/README.md](docs/api/README.md). Kết quả nghiệm thu lịch sử không thay thế kiểm tra bản hiện tại.

## 1. Thành viên

| Họ tên | Mã số sinh viên |
| --- | --- |
| Nguyễn Hoàng Nam | 24120097 |

## 2. Cách chạy

Cần Node.js 22. Chạy các lệnh PowerShell từ gốc repository; trên hệ điều hành khác dùng `npm` thay `npm.cmd`.

### Với Express — bản hiện tại

Chuẩn bị PostgreSQL 17 và `server/.env` theo [BACKEND.md mục 2](BACKEND.md#2-cách-chạy). Database cần giữ dữ liệu phải nâng cấp bằng migration theo hướng dẫn đó.

Terminal 1:

```powershell
npm.cmd --prefix server ci --ignore-scripts
npm.cmd --prefix server start
```

Terminal 2:

```powershell
npm.cmd --prefix client ci --ignore-scripts
npm.cmd --prefix client run dev
```

Để build và xem production, dừng dev rồi chạy:

```powershell
npm.cmd --prefix client run build
npm.cmd --prefix client run preview
```

Mở `http://localhost:4173`. Dev và preview dùng cùng cổng 4173, `strictPort: true`; chỉ chạy một chế độ tại một thời điểm. Cả hai proxy `/api` tới `http://localhost:3001`; client gọi API tương đối. Nếu cổng bận, kiểm tra process đang chiếm cổng; không tự dừng process không thuộc phiên của mình. Đổi origin/cổng cần đăng nhập lại.

### Với mock PA#3

Mock chỉ dùng module có sẵn của Node. Dừng Express trước vì cùng cổng 3001.

```powershell
$env:MOCK_MODE = 'normal' # normal, slow, error hoặc empty
node mock/server.mjs
```

Ở terminal khác, chạy client/dev hoặc build/preview như trên. Restart mock để đổi mode; dữ liệu thay đổi mất sau restart. Dùng `slow` kiểm tra loading, `error` kiểm tra lỗi/thử lại và `empty` kiểm tra danh sách trống.

UI hiện dùng VNPay và ZIP riêng tư của Express; `/payment/test` không còn được gắn. Mock được giữ riêng, chưa chứng minh toàn bộ bản hiện tại chạy G1–G11 theo PA#3 với mock.

## 3. Tài khoản demo

| Tên trong ví dụ | Vai trò | E-mail | Mật khẩu | Backend |
| --- | --- | --- | --- | --- |
| linh | Customer | linh@gradstudio.test | password123 | Express, mock |
| han | Customer | han@gradstudio.test | password123 | Express, mock |
| customer2 | Customer | customer2@gradstudio.test | password123 | Express |
| thao | Admin | thao@gradstudio.test | password123 | Express, mock |
| mai | Staff | mai@gradstudio.test | password123 | Express, mock |
| tuan | Staff | tuan@gradstudio.test | password123 | Express, mock |
| staff3 | Staff | staff3@gradstudio.test | password123 | Express |
| superadmin | Superadmin | superadmin@gradstudio.test | password123 | Express, mock |

## 4. Routes

Dùng React Router `BrowserRouter`, không có `/#/`. Bảng dùng ID khởi tạo sẵn; đăng nhập đúng vai trò rồi mở trực tiếp/reload URL. Cột API liệt kê endpoint nghiệp vụ; auth dùng chung `POST /api/auth/login`, `POST /api/auth/logout` và Bearer token. `{id}` trong API là tham số endpoint, không phải URL trình duyệt để mở.

| URL trình duyệt | Vai trò / tài khoản | Bước | API | Điều kiện |
| --- | --- | --- | --- | --- |
| `/` | Công khai | G1 | `GET /api/catalog/services`, `GET /api/catalog/packages/{packageId}`, `GET /api/catalog/gallery`, `GET /api/catalog/reviews` | Không cần đăng nhập. |
| `/login` | Công khai | G2 | `POST /api/auth/login` | Về route được phép hoặc trang chủ vai trò. |
| `/chat` | Customer / linh | G3, G6 | `GET /api/conversations`, `GET /api/conversations/{id}`, `GET /api/catalog/services`, `POST /api/conversations`, `POST /api/conversations/{id}/messages`, `POST /api/conversations/{id}/proposals/{proposalId}/respond` | Yêu cầu tư vấn, chat và đồng ý/từ chối giờ. |
| `/chat` | Admin / thao | G4 | `GET /api/conversations` | Danh sách hội thoại. |
| `/chat/conv_1023` | Admin / thao | G4–G6 | `GET /api/conversations`, `GET /api/conversations/{id}`, `POST /api/conversations/{id}/messages`, `GET /api/catalog/services`, `GET /api/schedule/availability`, `POST /api/schedule/check`, `POST /api/conversations/{id}/proposals`, `GET /api/bookings`, `POST /api/bookings` | Hội thoại seed để mở trực tiếp; tạo booking mới qua yêu cầu mới và khách đồng ý. |
| `/my-bookings` | Customer / linh | G7 | `GET /api/bookings` | Chỉ lịch của khách hiện tại. |
| `/my-bookings/GS-1023` | Customer / linh | G7 | `GET /api/bookings/{id}`, `GET /api/reminders?bookingId={id}`, `GET /api/payments/pending/{id}/deposit`, `POST /api/payments/checkout` | Seed đã cọc; tạo GS-1024 theo G3–G6 để thử cọc mới. |
| `/payment/vnpay-return` | Customer / chủ booking | G7, G9 | `POST /api/payments/callback` | Sau checkout G7/G9 và VNPay return, giữ nguyên signed query. Mở không query hiển thị lỗi thiếu query và đường về lịch chụp. |
| `/staff/jobs` | Staff / mai hoặc tuan | G8 | `GET /api/staff/tasks` | Chỉ công việc được giao. |
| `/staff/jobs/task_1023_shoot` | Staff / tuan | G8 | `GET /api/staff/tasks`, `PATCH /api/staff/tasks/{taskId}`, `GET /api/bookings/{id}`, `POST /api/bookings/{id}/previews`, `GET /api/bookings/{id}/previews/{photoId}` | Route dùng task ID. Dùng task_1027_shoot để thử cập nhật/upload mới. |
| `/gallery/GS-1023` | Customer / linh | G9 | `GET /api/bookings/{id}`, `GET /api/bookings/{id}/previews/{photoId}`, `PUT /api/bookings/{id}/selected-photos`, `GET /api/payments/pending/{id}/final`, `POST /api/payments/checkout`, `POST /api/bookings/{id}/confirm-delivery`, `GET /api/bookings/{id}/final-delivery/archive` | Seed cho chọn ảnh/trả 70%; nhận/tải cần Admin upload ZIP đủ điều kiện. |
| `/admin/bookings` | Admin / thao | G10 | `GET /api/bookings` | Danh sách, bộ lọc và lịch. |
| `/admin/bookings/GS-1025` | Admin / thao | G10 | `GET /api/bookings/{id}`, `GET /api/bookings/{id}/previews/{photoId}`, `GET /api/schedule/availability`, `POST /api/schedule/check`, `PATCH /api/bookings/{id}`, `POST /api/bookings/{id}/cancel`, `POST /api/bookings/{id}/final-delivery/archive` | GS-1025 đã trả đủ/chỉnh ảnh xong để thử ZIP; dùng GS-1027 thử đổi/hủy. |
| `/admin/accounts` | Superadmin | G11 | `GET /api/admin/accounts`, `POST /api/admin/accounts`, `PATCH /api/admin/accounts/{id}/status` | Danh sách, tạo, khóa/mở Admin. |
| `/admin/settings` | Superadmin | G11 | `GET /api/admin/settings`, `PUT /api/admin/settings` | Giờ mở cửa và thời gian nhắc trước. |
| `/khong-ton-tai` | Mọi người | Điều hướng | Không có | Ví dụ URL không khớp route: trang không tìm thấy. |

Các ID và điều kiện đầy đủ trong [API README mục 7](docs/api/README.md#7-independent-example-fixtures). GS-1024 chưa có trên seed Express mới. ID không tồn tại/thiếu quyền hiển thị thông báo tương ứng.

### Đăng nhập, dữ liệu và biểu mẫu

AuthContext lưu token/profile trong `localStorage` để giữ phiên qua reload. API client gửi Bearer, xử lý 401 và xóa phiên tương ứng; đăng xuất xóa phiên. Đăng nhập lại chỉ về route phù hợp vai trò; query VNPay được giữ để xác minh. Màn dữ liệu có loading, lỗi/thử lại và danh sách trống. Form giữ input khi lỗi, hiển thị lỗi từng trường và chặn gửi trùng. Phạm vi chưa nghiệm thu lại ở mục 7.

### Thanh toán và nhắc lịch — G7, G9

Server quyết định cọc 30% và phần còn lại 70%. Chỉ trả 70% sau khi chụp xong và lưu ảnh chọn. Phiên còn hạn mở lại bằng URL gốc từ API pending; đóng tab/lỗi mạng không chứng minh thất bại. Client chuyển nguyên query VNPay cho callback, không tự suy ra kết quả từ URL. Cọc đã nhận nhưng trùng lịch được bảo lưu; khoản cần đối soát không cộng vào tiền đã áp dụng. Trả đủ tiền chưa làm booking Hoàn thành.

Nhắc lịch hiển thị nội dung, lịch gửi, kênh, trạng thái email, sentAt và lịch sử khi đổi lịch. Thời gian theo `Asia/Ho_Chi_Minh`. Thẻ test, SMTP và nghiệm thu do Nguyễn Hoàng Nam xác nhận ngày 23/12/2026 ở [BACKEND.md mục 8](BACKEND.md#8-thanh-toán-và-nhắc-lịch).

### G8 — Công việc Staff và ảnh preview

Staff cập nhật task và upload 1–10 JPEG/PNG/WebP, tối đa 5 MiB mỗi ảnh. Preview riêng tư tải bằng Bearer qua API, có lazy loading, lỗi/thử lại từng ảnh và thu hồi blob URL khi rời gallery. Customer chỉ xem ảnh booking của mình; Staff chỉ xem booking được giao.

### G9 và G10 — Giao và nhận ảnh ZIP

Admin upload một ZIP tối đa 100 MiB và ghi chú tùy chọn khi phần 70% đã được áp dụng, chỉnh ảnh hoàn thành và booking đủ điều kiện. Form giữ file/ghi chú khi bị từ chối và chặn gửi trùng. Customer chỉ nhận ảnh khi GET booking có metadata ZIP hiện hành cùng điều kiện nghiệp vụ. Sau xác nhận, booking/hội thoại Hoàn thành; ZIP được tải bằng request có Bearer, có lỗi/thử lại.

UI chỉ cung cấp ZIP, không còn ô nhập link hoặc mở URL cũ. API URL vẫn được giữ để tương thích; booking chỉ có legacy URL cần Admin upload ZIP trước khi nhận/tải qua UI. Migration và bài kiểm tra độc lập trong [BACKEND.md C10](BACKEND.md#c10--kiểm-tra-giao-nhận-ảnh-r6-từ-seed-mới).

## 5. Quyết định của product owner

Nguồn: [bài hỏi đáp của lớp](https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/). Nguyễn Hoàng Nam cung cấp ngày trả lời 26/11/2026; chưa có permalink từng bình luận. Bản hỏi đáp từng được cung cấp qua `D:\New Text Document.txt`, không phải nguồn đi kèm repository.

| Quyết định được dùng | Hành vi giao diện |
| --- | --- |
| Phiên còn hạn phải được tiếp tục, không tạo phiên mới hay coi đóng tab là thất bại. | Tiếp tục thanh toán và deadline. |
| Phiên 70% còn hạn khóa chuyển ngược công việc đã hoàn thành. | Lý do khóa từ API. |
| Cọc thành công nhưng trùng lịch được bảo lưu, không thu cọc lần nữa. | Hiển thị cọc bảo lưu, thống nhất lại giờ. |
| Tiền nhận sau hạn ghi riêng, hoàn ngoài hệ thống. | Chi tiết Admin hiển thị khoản đối soát/số tiền/ghi chú hoàn tiền, không cộng vào tiền đã trả. |

Đối chiếu contract trong [BACKEND.md mục 9](BACKEND.md#9-quyết-định-của-product-owner). ZIP-only là yêu cầu maintainer, không phải quyết định PO được ghi nhận.

## 6. Thư viện

| Thư viện / công cụ | Lý do |
| --- | --- |
| React, React DOM | Component và state giao diện. |
| React Router DOM, BrowserRouter | Điều hướng, route trực tiếp, bảo vệ vai trò. |
| Tailwind CSS, tích hợp Vite | CSS được bundle, tiếp nối PA#2. |
| Vite, plugin React | Dev server, proxy API, build/preview. |
| Không dùng thư viện form | React state và validation theo contract. |
| ESLint, Node test runner | Lint và regression tests; lệnh trong HARNESS.md. |

## 7. Chưa hoàn thành

- Chưa nghiệm thu lại toàn bộ G1–G11 trên bản hiện tại với seed mới, mọi route tại 360/768/1280 px, bốn mock mode và W3C checker. Mock/thanh toán PA#3 chưa đồng bộ đầy đủ với UI Express hiện tại.
- Sandbox 30%/70% ngày 23/12/2026 là xác nhận thủ công của Nguyễn Hoàng Nam. Chưa thử đầy đủ mất đăng nhập khi return, thất bại/hủy, hết hạn, replay và restart khi thanh toán trên sandbox; test local không thay provider acceptance.
- Kiểm tra đọc dữ liệu thật ngày 02/01/2027 ghi nhận GS-1023/prv_01 và prv_02 trả 404; chưa có bằng chứng phục hồi bytes trong storage hiện có. Không reset dữ liệu để thay thế bằng chứng phục hồi.
- Ghi nhận trước có 32/32 frontend tests, formatter, lint, build và browser fixture cho ZIP-only; đây là kết quả lịch sử, không phải lần chạy mới của đợt chỉnh tài liệu. Chưa nghiệm thu lại toàn bộ ZIP với storage thật trên bản hiện tại.
- Cần nguồn PO từng bình luận và xử lý contract 05 trùng lặp/còn marker xung đột. Hồ sơ final-tag và giới hạn bằng chứng trong [HARNESS.md](HARNESS.md).
