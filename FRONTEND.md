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

## Demo accounts — Tài khoản demo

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
| `/` | Công khai | G1 | `GET /api/catalog/services`, `GET /api/catalog/packages/{packageId}`, `GET /api/catalog/gallery`, `GET /api/catalog/reviews` |
| `/login` | Công khai | G2 | `POST /api/auth/login` |
| `/chat` | Customer | G3, G6 (phản hồi đề xuất lịch) | `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `GET /api/catalog/services`, `POST /api/conversations`, `POST /api/conversations/{conversationId}/messages`, `POST /api/conversations/{conversationId}/proposals/{proposalId}/respond` |
| `/chat` | Admin | G4 | `GET /api/conversations` |
| `/chat/:conversationId` | Admin | G4, G5, G6 (tạo booking) | `GET /api/conversations`, `GET /api/conversations/{conversationId}`, `POST /api/conversations/{conversationId}/messages`, `GET /api/catalog/services`, `GET /api/schedule/availability`, `POST /api/schedule/check`, `POST /api/conversations/{conversationId}/proposals`, `GET /api/bookings`, `POST /api/bookings` |
| `/my-bookings` | Customer | G7 | `GET /api/bookings` |
| `/my-bookings/:id` | Customer | G7 | `GET /api/bookings/{id}`, `GET /api/reminders?bookingId={id}`, `POST /api/payments/checkout` |
| `/payment/vnpay-return` | Customer | G7, G9 | `POST /api/payments/callback` (raw signed query) |
| `/staff/jobs` | Staff | G8 | `GET /api/staff/tasks` |
| `/staff/jobs/:id` | Staff | G8 | `GET /api/staff/tasks`, `PATCH /api/staff/tasks/{taskId}`, `GET /api/bookings/{bookingId}`, `POST /api/bookings/{bookingId}/previews`, `GET /api/bookings/{bookingId}/previews/{photoId}` |
| `/gallery/:bookingId` | Customer | G8 (xem preview), G9 | `GET /api/bookings/{bookingId}`, `GET /api/bookings/{bookingId}/previews/{photoId}`, `PUT /api/bookings/{bookingId}/selected-photos`, `POST /api/payments/checkout`, `POST /api/bookings/{bookingId}/confirm-delivery` |
| `/admin/bookings` | Admin | G10 | `GET /api/bookings` |
| `/admin/bookings/:id` | Admin | G10 | `GET /api/bookings/{id}`, `PATCH /api/bookings/{id}`, `POST /api/schedule/check`, `POST /api/bookings/{id}/cancel`, `PATCH /api/bookings/{id}/final-delivery` |
| `/admin/accounts` | Superadmin | G11 | `GET /api/admin/accounts`, `POST /api/admin/accounts`, `PATCH /api/admin/accounts/{accountId}/status` |
| `/admin/settings` | Superadmin | G11 | `GET /api/admin/settings`, `PUT /api/admin/settings` |

Trang chủ tải chi tiết từng gói để hiển thị dịch vụ thêm từ API. Ảnh hero dùng dữ liệu từ cùng danh sách ảnh mẫu.

Trong chi tiết hội thoại của Admin, màn hình từ 1280px hiển thị đồng thời danh sách hội thoại, tin nhắn/ô soạn và thông tin tư vấn/lịch/booking. Màn hình nhỏ hơn dùng ba tab **Hội thoại**, **Trò chuyện**, **Lịch & đặt chỗ**; phím mũi tên/Home/End chuyển tab và giữ nội dung đang nhập.

## Trạng thái trên Express

Bảng màn hình trên mô tả các API giao diện gọi, không khẳng định mọi API đã được triển khai. Backend hiện tại được liệt kê trong [BACKEND.md](BACKEND.md).

| Nghiệp vụ | Trạng thái tích hợp |
| --- | --- |
| Xem dịch vụ, đăng nhập, tư vấn, chốt giờ, kiểm tra lịch, tạo/xem booking | Đã có API Express tương ứng; cần kiểm tra hành trình người dùng trên trình duyệt trước nghiệm thu. |
| Cọc 30%, trả 70% và nhận kết quả VNPay | Đã nối checkout/return với Express. Checkout 70% dùng lựa chọn đã lưu từ API. Chưa ghi nhận nghiệm thu giao dịch sandbox thật cho cả hai đợt. |
| Công việc Staff và upload/xem preview | Đã nối Express cho danh sách, cập nhật trạng thái, upload và xem preview của Staff được giao và Customer sở hữu booking. |
| Chọn ảnh | Đã nối Express để lưu, thay lựa chọn và khôi phục sau khi tải lại. |
| Giao/nhận ảnh | Đã nối Express và nghiệm thu riêng tại mục G9 và G10 — Giao và nhận ảnh. |
| Đổi/hủy booking | Đã nối Express, xem trước xung đột, chọn nhân viên/phòng, đổi số người Kỷ yếu lớp trước cọc và giữ dữ liệu nhập khi API từ chối. |
| Xem nhắc lịch | API Express R9 thật; hiển thị current/history, subject/content, channels, emailStatus và sentAt; xem nghiệm thu G7 dưới đây. |
| Quản lý Admin và settings | Đã nối Express cho danh sách, tạo, khóa/mở Admin và đọc/lưu settings. Xem nghiệm thu G11 bên dưới. |

## G8 — Công việc Staff và ảnh preview

Staff tải công việc và lý do khóa từ Express. Upload gửi `FormData` với field `photos` và boundary do trình duyệt đặt. Ảnh mới được gộp theo ID từ phản hồi upload. Khi mở lại trang, cả Staff và Customer tải danh sách từ booking GET.

Hai gallery dùng chung `IntersectionObserver`. Client bắt đầu request ảnh khi ô ảnh cách vùng nhìn tối đa 300 px theo chiều dọc. Client kiểm tra đường dẫn tương đối thuộc route `/api/bookings/{bookingId}/previews/{photoId}` trước khi gửi Bearer và từ chối redirect. Request thành công nhận JPEG, PNG hoặc WebP và tạo blob URL cho `img`. Blob đã tải được giữ khi cuộn qua lại trong cùng gallery. Khi đổi ảnh, booking, phiên đăng nhập hoặc rời gallery, component hủy request và thu hồi blob URL. Mỗi ảnh có trạng thái tải, lỗi và thử lại riêng. `403` báo thiếu quyền, `404` báo ảnh không còn khả dụng, còn `401` đi qua xử lý phiên chung.

Kiểm tra ngày 2026-12-22 trên Edge headless, Vite preview, Express và PostgreSQL 17 với seed biệt lập. Tuấn mở `/staff/jobs` và công việc chụp GS-1027, đổi trạng thái sang **Hoàn thành**, tải một PNG và vẫn thấy đúng một ảnh sau reload. Task chỉnh ảnh hiển thị lý do khóa. Khi rời chi tiết công việc, request nhận tín hiệu hủy và blob URL được thu hồi. Linh mở `/gallery/GS-1027` và thấy ảnh vừa tải sau reload, đồng thời mở được ảnh seed tại `/gallery/GS-1023`. Customer khác bị từ chối với `403`. JWT hết hạn tại request preview trả `401`, xóa phiên và đưa khách về đăng nhập. Thử lại ảnh sau `403` hiển thị ảnh khi có quyền hợp lệ.

Kiểm tra quyền cấp ảnh bằng cách thay header riêng của request preview trong trình duyệt để Express trả `403` hoặc `401` thật. Với ID ảnh không tồn tại, Express trả `404` và gallery hiển thị lý do. Một phản hồi `401` của Linh được giữ lại đến sau khi đăng xuất và đăng nhập `customer2` trong cùng ứng dụng. Phiên `customer2` vẫn hoạt động khi phản hồi cũ được trả cho client.

Từ `client/`, chạy `node --test test/*.test.mjs`, `npm run lint` và `npm run build`. Lần kiểm tra này đạt 8/8 test, lint và build đều thành công.

Đo trên Edge headless với cửa sổ 1280 × 800 và fixture 100 ảnh cho mỗi vai trò. Trước bản sửa, cả hai gallery gửi 100 request khi mở. Sau bản sửa, Customer gửi 12 request và Staff gửi 8 request khi mở. Ảnh cuối được tải và hiển thị khi cuộn tới cuối. Cuộn lại đầu trang dùng lại ảnh đã tải.

## G9 — Chọn ảnh để chỉnh sửa

Mở `/gallery/GS-1023` với tài khoản Linh. Chọn preview rồi bấm **Xác nhận chọn ảnh**. Giao diện hiển thị số ảnh đã lưu và mở nút **Thanh toán 70% còn lại** khi booking đủ điều kiện. Tải lại trang lấy lựa chọn từ booking GET. Khách có thể thay lựa chọn trong lúc phiên thanh toán còn chờ.

Nếu lưu lỗi, gallery hiển thị thông báo và giữ lựa chọn đang sửa để thử lại. Khi API trả `PHOTO_SELECTION_LOCKED`, gallery khóa thao tác và đọc lại danh sách đã lưu. Trong khi chờ hoặc khi tải lại lỗi, gallery ẩn dấu chọn và số ảnh để tránh hiển thị ảnh nháp như ảnh đã khóa. Nút **Thử lại** tải lại booking. Gallery dùng `booking.photographyCompleted` từ booking GET cùng trạng thái booking và `paymentSummary.remainingPaid` để xác định khi nào khách được chọn ảnh.

Đã kiểm tra trên Edge với Vite preview, Express và PostgreSQL test. Linh lưu 2 ảnh ở GS-1023 và thấy cả hai sau tải lại. Khi bỏ chọn `IMG_1001.PNG`, nút 70% khóa cho đến khi lưu. Tải lại lần nữa chỉ còn `IMG_1002.PNG` được chọn và nút 70% sẵn sàng. GS-1025 hiển thị ảnh đã lưu ở trạng thái khóa. GS-1027 hiển thị lý do công việc Chụp ảnh chưa hoàn thành. HTTP test kiểm tra mở phiên checkout từ lựa chọn vừa lưu bằng API.

## G9 và G10 — Giao và nhận ảnh

Trong `/admin/bookings/GS-1025`, Thảo nhập link ZIP và ghi chú tùy chọn rồi bấm **Lưu link file cuối**. Form dùng PATCH giao ảnh, chặn gửi trùng trong lúc lưu, hiển thị lỗi theo trường hoặc lý do `DELIVERY_LOCKED` và giữ nội dung đang nhập nếu API từ chối. Khi lưu thành công, Admin thấy xác nhận và link đã lưu.

Khi khách đã trả đủ nhưng `editingCompleted` từ GET là `false`, Admin thấy lý do khóa trước khi nhập link. PATCH vẫn kiểm tra trạng thái Chỉnh ảnh tại lúc lưu.

Trong `/gallery/GS-1025`, Linh thấy nút **Nhận ảnh** hoạt động khi GET trả booking Đã đặt lịch, đã trả phần 70% và có link cuối. Sau khi POST xác nhận thành công, giao diện cập nhật trạng thái **Hoàn thành** và hiện **Mở file ảnh**. Nếu POST trả 409 hoặc chưa rõ kết quả, gallery đọc lại booking và hiển thị link ngay khi GET trả Hoàn thành. Nếu GET lỗi, **Thử lại** đọc lại booking. Trang hội thoại đọc trạng thái Hoàn thành từ API.

Nghiệm thu Edge trên Vite preview, Express và PostgreSQL 17 từ seed mới. Thảo gửi URL và ghi chú không hợp lệ, thấy hai lỗi mà nội dung nhập vẫn còn, rồi lưu link `/assets/deliveries/gs-1025-final.zip`. Link và ghi chú còn đúng sau tải lại. Linh bấm **Nhận ảnh**, tải lại để kiểm tra trạng thái và ghi chú, tải ZIP bằng **Mở file ảnh** và thấy hội thoại GS-1025 Hoàn thành. Bản ZIP tải từ Edge mở được offline và chứa README cùng PNG minh họa. GS-1025 dùng khoản 70% lịch sử đã có trong seed.

Kiểm tra lại trên Edge với seed mới. Khi Tuấn chuyển Chỉnh ảnh sang **Đang làm**, Thảo thấy lý do khóa và chưa thể nhập link. Khi Tuấn hoàn thành việc, Thảo mở lại booking và lưu được link. Linh xác nhận trong một tab rồi bấm **Nhận ảnh** trong tab còn ở trạng thái cũ. Tab đó hiện **Mở file ảnh** sau khi đọc lại booking. Test frontend mô phỏng mất phản hồi POST và lỗi GET để kiểm tra **Thử lại** chỉ gửi GET.

## G10 — Đổi và hủy booking

Admin mở chi tiết booking, chọn Đổi lịch để xem trước bằng `POST /api/schedule/check`. Nguồn chọn nhân viên và phòng là `GET /api/schedule/availability` theo ngày. Form gửi `shootDate`, đầy đủ shootSlot/makeupSlot và reason tùy chọn qua PATCH. Số người chỉ hiện với Kỷ yếu lớp đang chờ cọc và chưa nhận cọc, gửi cùng lịch đầy đủ khi số người thay đổi. Sau lưu, trang lấy dữ liệu booking từ response, giữ nguyên form khi lỗi và chặn gửi lặp bằng khóa đang gửi của trang.

API kiểm tra lịch lại khi PATCH. Xung đột mới trả lý do và gợi ý để chọn lại. Form hiển thị lỗi từng trường, lý do trạng thái và thời điểm hết hạn phiên thanh toán từ API. Hủy yêu cầu lý do 3–300 ký tự, giữ nội dung khi lỗi. Thành công cập nhật trạng thái, đóng form và ẩn thao tác quản lý.

Seed hiện có hai photographer, một nhân viên trang điểm và Phòng B. Phòng khác chỉ xuất hiện khi API availability thực sự trả về. PATCH hiện hỗ trợ đổi người chụp/người trang điểm, giữ người chỉnh ảnh vì contract chưa có field để đổi retoucher.

Nghiệm thu 22/12/2026 trên Edge với production build + Express tại cổng 4187, PostgreSQL test riêng từ seed mới. Thảo đổi GS-1027 sang 24/10/2026, thấy Mai bận 08:00–12:00 và nút lưu bị khóa. Chọn gợi ý trang điểm 13:00–14:00, chụp 14:00–16:00, lưu và reload thấy lịch mới. Sau hủy với lý do và reload, trạng thái là Đã hủy.

Lượt bổ sung cùng ngày chạy trên Node 22.24.0 đã kiểm tra trực tiếp toàn bộ các điều khiển còn lại. Nhân sự và phòng bổ sung chỉ được tạo trong database test riêng và được đọc qua API thật.

| Thao tác trên Edge | Kết quả |
| --- | --- |
| Chọn Staff 3, Hà thử R7 và Phòng thử R7 trên GS-1027, lưu và reload | Giữ đúng ba lựa chọn. Task, reservation và reminder trong database khớp lịch đã lưu. |
| Nhập 1001 người cho Kỷ yếu lớp | Hiện lỗi từ 1 đến 1000, nút lưu bị khóa. |
| Đổi từ 30 thành 35 người, lưu và reload | Hiện tổng 12.250.000đ, cọc 3.675.000đ, còn lại 8.575.000đ. PATCH vẫn gửi lịch đầy đủ. |
| Có phiên cọc hoặc số dư còn hạn, thử đổi và hủy | Cả bốn thao tác hiện lỗi cùng deadline thực 2026-12-22T16:35:59Z. Giữ số người/ngày/lý do đang nhập. Database giữ nguyên toàn bộ dữ liệu. |
| Phiên test được chuyển sang hết hạn, thử lại | GS-1024 đổi được thành 36 người. GS-1023 hiện đúng khóa Chụp ảnh khi đổi và hủy được với lý do đã nhập, reload thấy Đã hủy. |
| Double-click Lưu thay đổi sau hết hạn cọc | Có đúng một PATCH thành công, reload giữ 36 người và tổng 12.600.000đ. |

Các kiểm tra bổ sung đều pass. Nghiệm thu dữ liệu reminder cho R7 được ghi cùng kết quả tại BACKEND.md C11. GET reminders và SMTP được thực hiện ở R9.

## Luồng thanh toán

### Cọc 30%

Khách mở chi tiết booking ở trạng thái **Chờ cọc 30%** và chọn thanh toán. Giao diện gửi booking và đợt thanh toán tới server; server quyết định số tiền và trả URL VNPay sandbox. Nút thanh toán bị khóa trong lúc gửi yêu cầu. Khách được đưa tới cổng để thanh toán.

Nếu đã có giao dịch chờ còn hạn, giao diện lấy URL gốc qua API pending owner-only, hiển thị Tiếp tục thanh toán và giờ hết hạn; không tạo hoặc gia hạn giao dịch. Đóng tab hoặc mất mạng không được xem là thanh toán thất bại.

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

## Nghiệm thu thanh toán VNPay sandbox — 2026-12-23

Người thực hiện xác nhận phần VNPay đã hoàn thiện sau khi thử luồng booking mới, cọc 30% và thanh toán 70% từ gallery sau khi lưu ảnh chọn. Xác nhận này là kiểm tra thủ công của người thực hiện; assistant không chạy lại luồng browser. Chi tiết cấu hình, sự cố 503/cấu hình URL và phạm vi bằng chứng nằm trong [BACKEND.md mục 8](BACKEND.md#8-thanh-toán-và-nhắc-lịch).

Phiên giao dịch còn hạn có thể được tiếp tục bằng URL gốc từ API pending; phiên hết hạn hoặc không còn đủ điều kiện không được mở lại. Thanh toán đủ tiền không thay thế bước nhân viên hoàn thành chỉnh ảnh, Admin tải ZIP ảnh hoàn thiện và khách bấm Nhận ảnh.

## Đăng nhập và xử lý lỗi

Giao diện dùng AuthContext chung, lưu phiên trong localStorage và gửi Bearer token qua API client. Đăng xuất xóa phiên cục bộ. Khi token bị từ chối, ứng dụng yêu cầu đăng nhập lại và hiển thị thông báo; chỉ quay về route phù hợp vai trò. Lý do nghiệp vụ và lỗi theo field được lấy từ server.

Hai gallery Staff và Customer đã tích hợp request ảnh riêng tư với Bearer token. Kết quả kiểm tra quyền truy cập và hết phiên được ghi ở [mục G8](#g8--công-việc-staff-và-ảnh-preview).

## Quyết định của product owner

Nội dung hỏi đáp PO do người dùng cung cấp trong `D:\New Text Document.txt` được tóm tắt và đối chiếu với contract hiện có tại mục 9 [BACKEND.md](BACKEND.md). Không tạo bản nguồn riêng hoặc thay đổi contract. UI hiện đã có tiếp tục phiên thanh toán còn hạn, hiển thị cọc bảo lưu và khoản nhận sau hạn/hoàn tiền ngoài hệ thống trong chi tiết booking Admin. Nguồn chưa có ngày/link bình luận trực tiếp; [link bài chung có sẵn](https://www.facebook.com/groups/wad.fit.hcmus/permalink/28572365245795609/) chưa được xác minh là vị trí từng câu trả lời.

## Thư viện

- React Router: chuyển trang và bảo vệ route theo vai trò.
- Tailwind CSS: định dạng giao diện, tiếp nối thiết kế PA#2.

## Chưa hoàn thành

- Các bước nghiệm thu còn lại được ghi ở [BACKEND.md mục 10](BACKEND.md#10-việc-còn-lại-trước-khi-nộp).
- Đã thử thành công trên cùng booking: đóng trang rồi tiếp tục thanh toán, upload, trả 70% và nhận ảnh (BACKEND.md C15). Superadmin được kiểm tra riêng ở C13/C14.
- Luồng VNPay sandbox 30%/70% đã được người thực hiện xác nhận hoàn tất (2026-12-23). Khôi phục đăng nhập khi quay về cổng và kiểm tra dữ liệu thanh toán sau restart server chưa có xác nhận riêng trong lần nghiệm thu này.

## G7 — R9 reminders acceptance (2026-12-22)

CustomerBookingDetailPage gọi GET /api/reminders?bookingId={id} bằng Bearer hiện có, giữ loading, error/thử lại và danh sách trống. Mỗi occurrence hiển thị subject/content giống email, nhãn Lịch hiện hành hoặc Lịch sử — lịch cũ đã ngừng hiệu lực, lịch gửi, kênh, trạng thái email và sentAt. Thời điểm dùng Asia/Ho_Chi_Minh; không đưa SMTP config hoặc lỗi nội bộ lên màn hình.

Edge với production build, preview 4174 → Express 3002 → PostgreSQL test, Mailpit 1025/8025: Linh mở GS-1027 sau nghiệm thu gửi/retry/đổi/hủy, thấy hai lịch sử Đã gửi, nội dung đúng booking/thời gian/Phòng B và giờ địa phương 09:00 24/10/26, 13:00 25/10/26; reload giữ nguyên. Mailpit UI cho đúng recipient Linh và nội dung tương ứng. GS-1025/1023 hiển thị Lịch hiện hành cho sent fixtures sẵn có. Chi tiết command/run IDs và giới hạn crash trong BACKEND.md C12.

Chưa fault-inject loading/error/retry trong browser vì quyền CDP bị từ chối. Empty/loading/error branches được giữ nguyên, không coi kiểm tra mã nguồn là browser acceptance. Frontend Node 22 tests 13/13, ESLint và production build pass.

## G11 — Superadmin

Hai màn Superadmin dùng API Express qua đường dẫn tương đối. Trang tài khoản tải danh sách, tạo Admin và cập nhật trạng thái khóa/mở từ response. Khi gửi request, form và nút trạng thái bị vô hiệu hóa. Lỗi theo field, email trùng, lỗi quyền và lỗi yêu cầu thử lại được hiển thị theo phản hồi API. Form giữ dữ liệu sau lỗi và xóa mật khẩu sau khi tạo thành công.

Trang settings tải và lưu giờ mở cửa theo nhóm ngày cùng số giờ nhắc trước. Cả hai màn dùng phiên Bearer chung, có loading và thử lại khi tải lỗi, đồng thời gỡ state của phiên cũ khi đổi token. Route UI vẫn giới hạn Superadmin. Admin được phép đọc API settings theo contract.

Edge với preview 4174 → Express 3002 xác nhận Superadmin mở danh sách, tạo tài khoản thử và thấy tài khoản sau reload. Quyền điều khiển Edge bị mất khi tiếp tục, nên các bước khóa/mở và lưu settings có bằng chứng HTTP trong BACKEND.md C13.


## Tiếp tục thanh toán VNPay — 23/12/2026

Tại chi tiết lịch chụp (cọc 30%) hoặc thư viện ảnh (70%), khách mở lại trang sẽ thấy **Tiếp tục thanh toán** nếu phiên cũ còn hạn và đủ điều kiện. Hạn thanh toán hiển thị ngày, giờ và giây theo Asia/Ho_Chi_Minh, ghi rõ giờ Việt Nam. Nút mở lại đúng URL cũ, không tạo phiên mới hoặc gia hạn.

BookingCheckout dùng endpoint Customer `GET /api/payments/pending/{bookingId}/{phase}` để tải trạng thái khi mount/reload, khi quay lại tab và khi đến hạn. Trước mỗi lần mở VNPay, controller đọc lại dữ liệu; khi checkout gặp PENDING_PAYMENT_BLOCK thì chỉ đọc lại phiên cũ để hiện nút tiếp tục, không tự lặp POST. Request dùng apiFetch chung với đường dẫn /api tương đối và xử lý 401 hiện có. Có loading, khóa bấm lặp, lỗi tiếng Việt và nút thử lại chỉ tải GET. Khi POST mất phản hồi, thử lại cũng đọc trạng thái server trước, tránh tạo trùng.

Phiên hết hạn hoặc đã xử lý không có URL tiếp tục. Server quyết định có thể checkout mới theo trạng thái booking và bằng chứng tiền; cọc đã nhận/bảo lưu không cho thanh toán cọc lại. Phiên cần đối soát hoặc dữ liệu cũ không đủ để tiếp tục có thông báo liên hệ studio. Một URL vừa tải có thể hết hạn hoặc được xử lý ngay sau đó; kết quả vẫn dựa trên xác minh server. Không suy ra hủy/thất bại từ đóng trang hay lỗi mạng.

Kiểm tra Node 22: 20/20 frontend tests, lint và build đạt. Test tự động kiểm tra controller của BookingCheckout. Nguyễn Hoàng Nam đã tự thử thành công việc đóng trang rồi tiếp tục thanh toán trên trình duyệt.


Nam cũng đã thử trọn quy trình trên cùng booking, gồm upload ảnh, trả 70% và nhận ảnh. Chi tiết ở BACKEND.md C15.

## Cải thiện giao diện — 2027-01-02

Rà soát ban đầu: bảng/thẻ và lịch tuần đã có (43ba05a); chi tiết Admin có bản nháp hai cột chưa commit; hướng dẫn khách mới là văn bản; chat đang dùng hai tab; trang chủ thiếu FAQ và thông số gói đồng nhất. Triển khai trong các commit nhỏ theo yêu cầu hiện tại của maintainer.

Danh sách Admin dùng bảy cột: mã lịch, khách hàng, ngày/giờ, gói, trạng thái, thanh toán, chi tiết; mobile dùng thẻ. Bộ lọc cùng hàng trên desktop, tự xuống hàng khi thiếu chỗ; Chờ cọc / Đã đặt lịch bấm lại để bỏ lọc. Hai chế độ dùng chung bộ lọc. Giờ lịch theo Asia/Ho_Chi_Minh; lịch chờ cọc chưa giữ tài nguyên.

Không cần đổi API: contract 02 cung cấp thời lượng/số ảnh; contract 05 cung cấp photographyCompleted, editingCompleted, selectedPhotoIds và paymentSummary cho tiến trình. Bản rubric gốc/ZIP không có trong workspace hiện tại; brief.md là tập prompt PA#4, HARNESS.md là hồ sơ PA#5. Đây là đợt hoàn thiện UI, chưa phải nghiệm thu lại toàn bộ bài nộp/ZIP.

Hoàn thiện đợt UI:

- Chi tiết Admin: nội dung chính gồm lịch/khách/nhân sự, tiến trình, preview được bảo vệ và giao ảnh; cột phải có trạng thái, thanh toán, thao tác tiếp theo và quản lý đổi/hủy riêng. Mobile xếp dọc.
- Khách: khối hành động ở đầu chi tiết, sáu mốc Chốt lịch → Cọc → Chụp → Chọn ảnh → Thanh toán → Nhận ảnh. Dùng trường server, không suy ra chụp xong từ ngày. Cọc bảo lưu vẫn hiển thị đã cọc, yêu cầu thống nhất lại lịch. CTA đưa tới đúng phần lịch/thư viện khi dữ liệu tải xong.
- Chat: ba vùng từ 1280px; ba tab ở màn hình nhỏ. Hội thoại chỉ có tin nhắn lấy tên gói từ booking liên quan.
- Trang chủ: bộ ảnh chủ đạo chọn từ tối đa ba ảnh catalog hiện có; thông số thời lượng/số ảnh/cọc/trang điểm đồng nhất; mỗi gói có link tư vấn riêng. FAQ chỉ nhắc chính sách trong contract 05, không tự hứa thời gian giao hay hoàn tiền. Chưa có ảnh thật với bằng chứng quyền sử dụng mới, nên giữ ảnh minh họa hiện có.

Kiểm thử trình duyệt bổ sung nằm trong client/test/browser/: booking-workspaces.mjs, chat-workspace.mjs, home-catalog.mjs dùng fixture GET và chặn ghi; live-readonly.mjs dùng tài khoản chấm công khai với API Express đang chạy, chỉ cho GET và auth login/logout. Mỗi file là hàm async nhận Playwright page đã mở origin local cần kiểm tra; chạy bằng công cụ browser_run_code với filename, hoặc evaluate hàm trong Node rồi truyền page. Không tự seed và không nằm trong 29 unit test mặc định/CI.

Ngày 2027-01-02: production preview cổng 4187 đạt các kiểm tra fixture desktop/mobile và kiểm tra đọc Express thật. Database hiện có trả 4 booking; Linh thấy “Đến bước chọn ảnh rồi” ở GS-1023. Hai preview prv_01/prv_02 của booking đó trả 404 NOT_FOUND; giao diện lỗi/thử lại hoạt động, chưa khẳng định file preview thật đọc thành công và không reset dữ liệu để che lỗi. Không kiểm chứng lại VNPay/SMTP hoặc chạy lại suite backend trong đợt chỉ sửa UI. Log frontend hiện tại: checks/ui-gates-2027-01-02.txt; checks/gates-final.txt thuộc lần cũ, giữ nguyên ngoài commit.

Ngày 2027-01-02, sửa tiếp theo ảnh phản hồi: các CTA gói chụp nằm cùng đáy thẻ dù quyền lợi dài/ngắn khác nhau; nút tư vấn toàn chiều ngang, thông số thời lượng/số ảnh thành ô có icon và quyền lợi thành checklist. Hover không dịch chuyển thẻ. Regression client/test/browser/package-card-layout.mjs kiểm tra sáu độ rộng 320–1920px, hover và đúng packageId; đã đạt trên bản production.
