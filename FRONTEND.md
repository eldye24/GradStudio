# GradStudio — Frontend

## Thành viên
- 24120097 - Nguyễn Hoàng Nam

## Cách chạy
```sh
# 1. Start Express (terminal 1; configure server/.env first)
cd server
npm.cmd start

# 2. Install & run the React app (terminal 2)
cd client
npm.cmd ci
npm.cmd run dev

# Preview the production build (stop dev first)
npm.cmd run build
npm.cmd run preview
```

Open http://localhost:4173 for either dev or preview. Both use port 4173 with `strictPort: true`: if the port is occupied, startup fails with a clear error instead of choosing another port. Dev and preview cannot run simultaneously; stop your own running instance before starting the other. Do not stop an unrelated process occupying the port.

Configure the Express backend on localhost:3001 following [BACKEND.md](BACKEND.md). The PA#3 mock is available separately for mock development; VNPay payments require Express. Dev and preview preserve the `/api` proxy to that backend; frontend API calls remain relative `/api` paths.

Nếu đổi origin/cổng truy cập, cần đăng nhập lại. Luồng thanh toán được mô tả bên dưới.

## Tài khoản demo

| Name in examples | Role | E-mail | Password |
|---|---|---|---|
| linh | customer | linh@gradstudio.test | password123 |
| han | customer | han@gradstudio.test | password123 |
| customer2 | customer | customer2@gradstudio.test | password123 |
| thao | admin | thao@gradstudio.test | password123 |
| mai | staff | mai@gradstudio.test | password123 |
| tuan | staff | tuan@gradstudio.test | password123 |
| staff3 | staff | staff3@gradstudio.test | password123 |
| superadmin | superadmin | superadmin@gradstudio.test | password123 |

## Màn hình, nghiệp vụ và API

| Path | Role | Bước | API |
|---|---|---|---|
| `/` | Công khai | G1 | `GET /api/catalog/services`, `GET /api/catalog/gallery`, `GET /api/catalog/reviews` |
| `/login` | Công khai | G2 | `POST /api/auth/login` |
| `/chat` | Customer | G3, G6 (phản hồi đề xuất lịch) | `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `GET /api/catalog/services`, `POST /api/conversations`, `POST /api/conversations/{conversationId}/messages`, `POST /api/conversations/{conversationId}/proposals/{proposalId}/respond` |
| `/chat` | Admin | G4 | `GET /api/conversations` |
| `/chat/:conversationId` | Admin | G4, G5, G6 (tạo booking) | `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `POST /api/conversations/{conversationId}/messages`, `GET /api/catalog/services`, `GET /api/schedule/availability`, `POST /api/schedule/check`, `POST /api/conversations/{conversationId}/proposals`, `GET /api/bookings`, `POST /api/bookings` |
| `/my-bookings` | Customer | G7 | `GET /api/bookings` |
| `/my-bookings/:id` | Customer | G7 | `GET /api/bookings/{id}`, `GET /api/reminders?bookingId={id}`, `POST /api/payments/checkout` |
| `/payment/vnpay-return` | Customer | G7, G9 | `POST /api/payments/callback` (raw signed query) |
| `/staff/jobs` | Staff | G8 | `GET /api/staff/tasks` |
| `/staff/jobs/:id` | Staff | G8 | `GET /api/staff/tasks`, `PATCH /api/staff/tasks/{taskId}`, `GET /api/bookings/{bookingId}`, `POST /api/bookings/{bookingId}/previews` |
| `/gallery/:bookingId` | Customer | G9 | `GET /api/bookings/{bookingId}`, `PUT /api/bookings/{bookingId}/selected-photos`, `POST /api/payments/checkout`, `POST /api/bookings/{bookingId}/confirm-delivery` |
| `/admin/bookings` | Admin | G10 | `GET /api/bookings` |
| `/admin/bookings/:id` | Admin | G10 | `GET /api/bookings/{id}`, `PATCH /api/bookings/{id}`, `POST /api/schedule/check`, `POST /api/bookings/{id}/cancel`, `PATCH /api/bookings/{id}/final-delivery` |
| `/admin/accounts` | Superadmin | G11 | `GET /api/admin/accounts`, `POST /api/admin/accounts` |
| `/admin/settings` | Superadmin | G11 | `GET /api/admin/settings`, `PUT /api/admin/settings` |

## Trạng thái trên Express

Bảng màn hình trên mô tả các API giao diện gọi, không khẳng định mọi API đã được triển khai. Backend hiện tại được liệt kê trong [BACKEND.md](BACKEND.md).

| Nghiệp vụ | Trạng thái tích hợp |
| --- | --- |
| Xem dịch vụ, đăng nhập, tư vấn, chốt giờ, kiểm tra lịch, tạo/xem booking | Đã có API Express tương ứng; cần kiểm tra hành trình người dùng trên trình duyệt trước nghiệm thu. |
| Cọc 30%, trả 70% và nhận kết quả VNPay | Đã nối checkout/return với Express; chưa ghi nhận nghiệm thu thanh toán sandbox thật cho cả hai đợt. Chuẩn bị điều kiện trả 70% còn phụ thuộc API công việc/chọn ảnh. |
| Công việc Staff, upload/xem preview, chọn ảnh, giao/nhận ảnh | Có giao diện; API tương ứng chưa hoàn tất. |
| Đổi/hủy booking, xem nhắc lịch, quản lý Admin và settings | Có giao diện; API tương ứng chưa hoàn tất. |

## Luồng thanh toán

### Cọc 30%

Khách mở chi tiết booking ở trạng thái **Chờ cọc 30%** và chọn thanh toán. Giao diện gửi booking và đợt thanh toán tới server; server quyết định số tiền và trả URL VNPay sandbox. Nút thanh toán bị khóa trong lúc gửi yêu cầu. Khách được đưa tới cổng để thanh toán.

Nếu đã có giao dịch chờ còn hạn, giao diện hiển thị lý do và giờ hết hạn do server trả về. Hiện API chưa trả lại URL để mở lại giao dịch nếu mất tab cổng. Đóng tab hoặc mất mạng không được xem là thanh toán thất bại.

### Trả 70% và nhận ảnh

Khách lưu ảnh đã chọn trước khi trả 70% từ thư viện ảnh. Server kiểm tra cọc đã được áp dụng, việc chụp đã hoàn thành và lựa chọn ảnh hợp lệ. Giao diện hiển thị lý do khi chưa đủ điều kiện; không tự quyết định booking đã trả tiền.

Trả đủ tiền chưa hoàn thành booking. Khách chỉ **Nhận ảnh** sau khi đáp ứng điều kiện giao ảnh và có liên kết ảnh cuối theo contract.

### Quay lại từ cổng thanh toán

VNPay đưa khách về `http://localhost:4173/payment/vnpay-return`. Giao diện gửi nguyên query trả về tới server để xác minh, kèm Bearer token; không suy ra thành công từ trạng thái hoặc số tiền trong URL.

Nếu cần đăng nhập lại, ứng dụng giữ đường dẫn/query trong React Router history state để tiếp tục xác minh cùng giao dịch. Đăng nhập bằng tài khoản khác chủ booking nhận lỗi quyền từ backend.

| Kết quả server | Nội dung khách nhìn thấy |
| --- | --- |
| Cọc thành công, lịch còn trống | Đã nhận cọc và đã đặt lịch. |
| Đã nhận cọc nhưng lịch bị chiếm | Booking vẫn chờ cọc; thông báo đã nhận cọc, studio sẽ liên hệ đổi giờ; ẩn nút đóng cọc lại. |
| Hủy/thất bại đã xác minh | Lý do thất bại; không xác nhận booking đã đặt hoặc hoàn thành. |
| Khoản tiền cần đối soát | Liên hệ studio; khoản này chưa được tính vào tiền đã thanh toán của booking. |
| Lỗi mạng/server hoặc chưa xác minh được | Thông báo chưa xác minh và cho thử lại; không kết luận tiền chưa bị thu. |

Liên kết về booking/thư viện tải lại dữ liệu mới từ API. Gửi lại kết quả dựa vào cơ chế chống áp dụng lặp của backend. Route `/payment/test` không được gắn trong ứng dụng. Khóa merchant chỉ ở server.

## Đăng nhập và xử lý lỗi

Giao diện dùng AuthContext chung, lưu phiên trong localStorage và gửi Bearer token qua API client. Đăng xuất xóa phiên cục bộ. Khi token bị từ chối, ứng dụng yêu cầu đăng nhập lại và hiển thị thông báo; chỉ quay về route phù hợp vai trò. Lý do nghiệp vụ và lỗi theo field được lấy từ server.

Ảnh preview là dữ liệu riêng tư: việc hiển thị cần request có xác thực, chẳng hạn fetch bằng Bearer rồi tạo blob URL. Luồng này cần được hoàn thiện và kiểm tra khi triển khai API preview; URL ảnh trong bảng API không tự chứng minh ảnh đã mở được.

## Quyết định của product owner

Repository đang dẫn [bài trao đổi trong nhóm lớp](https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/). Chưa ghi nội dung quyết định và ngày áp dụng, nên chưa dùng liên kết này làm bằng chứng cho một quy tắc cụ thể. Khi viện dẫn, bổ sung quyết định, phần giao diện bị ảnh hưởng và đồng bộ mục 9 trong BACKEND.md.

## Thư viện

- React Router: chuyển trang và bảo vệ route theo vai trò.
- Tailwind CSS: định dạng giao diện, tiếp nối thiết kế PA#2.

## Chưa hoàn thành

- Các nghiệp vụ còn thiếu API thật theo bảng trạng thái và [BACKEND.md mục 10](BACKEND.md#10-chưa-hoàn-thành).
- Hiển thị preview có xác thực và kiểm tra toàn bộ G1–G11 trên Express.
- Nghiệm thu VNPay sandbox cho cả 30%/70%, khôi phục đăng nhập khi quay về cổng và kiểm tra dữ liệu sau restart server.
