# GradStudio — PA#4 brief

## Prompt 1:
Đọc AGENT.md, toàn bộ docs/api/, GradStudio final project brief và rubric PA#4. Rà soát rồi cập nhật contract cho phù hợp PA#4, giữ nguyên những phần đang đúng. Chỉ thay đổi những điểm cần thiết, không viết lại toàn bộ tài liệu.

Các quyết định đã chốt:

1. Thanh toán
- Dùng VNPay sandbox PAY 2.1.0 cho cọc 30% và phần còn lại 70%.
- Server xác minh chữ ký HMAC-SHA512 trên kết quả VNPay trả về qua trình duyệt; không phụ thuộc IPN/webhook.
- Browser return: http://localhost:4173/payment/vnpay-return.
- Client chuyển nguyên raw query nhận được tới POST /api/payments/callback bằng đường dẫn tương đối /api.
- Dựa vào tài liệu VNPay chính thức để đặc tả trường dữ liệu, canonicalization, chữ ký và cách đối chiếu merchant, số tiền, reference, transaction và phiên thanh toán.
- Server quyết định số tiền. Không tin outcome/status do client tự khai.
- Đặc tả thành công, thất bại, hủy, sai/thiếu chữ ký, sai số tiền, sai binding, hết hạn và kết quả lặp lại. Không tạo trùng thanh toán, phân công hoặc nhắc lịch.
- Không bịa thông tin merchant, secret, chữ ký hoặc kết quả sandbox thành công. Ghi rõ những phần còn cần thông tin và kiểm chứng thực tế.

2. Thời gian
- APP_NOW chỉ dùng cho nghiệp vụ booking, lịch và nhắc lịch.
- JWT và thời gian tạo, hết hạn, xử lý phiên thanh toán dùng thời gian thật.
- VNPay CreateDate/ExpireDate dùng thời gian thật theo GMT+7; API serialize timestamp theo contract.

3. Nhắc lịch
- Dùng npm run reminders.
- Mỗi lần chạy thử lại các nhắc lịch hiện hành đã đến hạn và chưa gửi thành công.
- Không gửi lại lượt đã thành công; không gửi cho booking đã hủy.
- Khi đổi lịch, giữ lịch sử, vô hiệu hóa lượt nhắc cũ và tạo lượt mới.
- Làm rõ xử lý gửi lỗi và chống hai lần chạy đồng thời gửi trùng.

4. Đăng nhập và tài khoản
- Dùng JWT thật có chữ ký và thời hạn theo rubric, thay token mock cố định.
- Logout xóa token phía client; chưa triển khai JWT denylist.
- Mỗi request được bảo vệ kiểm tra tài khoản còn tồn tại và hoạt động. Admin bị khóa không dùng được JWT đã cấp.

5. Booking và công việc
- Giữ schema PATCH booking hiện tại, chưa hỗ trợ count-only PATCH.
- Công việc chỉnh ảnh GS-1027 cùng ngày chụp 25/10/2026. Danh sách việc của Tuấn theo ngày phải bao gồm cả việc chỉnh ảnh đang bị khóa.
- Giữ đúng R1–R9, đặc biệt: khách đồng ý trước khi tạo booking; chỉ giữ tài nguyên sau khi cọc được xác minh và kiểm tra lịch lại.

6. Tính độc lập và bảo mật
- Mỗi file ví dụ API phải chạy độc lập từ seed mới, có đủ login và request chuẩn bị trạng thái.
- Bổ sung customer2, staff3 và kiểm tra quyền sở hữu/phân công, kể cả khi mở ảnh preview.
- Validation, mã HTTP, trường dữ liệu và error envelope phải thống nhất giữa README và các file.
- Phân biệt ví dụ thực thi, schema minh họa, test fixture cục bộ và bằng chứng sandbox thật.

Phạm vi chỉnh sửa:
- Cập nhật docs/api/; ghi ngày, nội dung và lý do vào ## Changes của từng file thay đổi.
- Đồng bộ AGENT.md với các quyết định trên, đặc biệt VNPay và cách dùng hai loại thời gian.
- Lưu đúng prompt thực tế trong brief.md; bổ sung công việc và kiểm tra thực tế dưới ## PA#4 của AI-LOG.md, giữ các mục cũ.
- Chưa sửa mock, client, test hoặc mã nguồn back end. Không cài thêm thư viện và không tự commit.

Sau khi sửa:
- Kiểm tra tính nhất quán endpoint, request/response, mã lỗi, quyền, fixture và thứ tự chạy ví dụ giữa các file.
- Báo cáo ngắn những gì thay đổi, những gì đã kiểm tra và những mục vẫn cần kiểm chứng.
- Không tuyên bố API hoặc sandbox chạy thành công khi chưa thực sự chạy.

## Prompt 2:
Đọc AGENT.md và contract hiện tại trong docs/api/, đặc biệt README.md, 01-auth.md, 05-bookings.md, 06-payments.md, 07-reminders.md, 08-staff.md và 09-admin.md.

Cập nhật AGENT.md để khớp các quyết định đã chốt:

- Dùng VNPay sandbox PAY 2.1.0 cho cọc 30% và thanh toán 70%. Server xác minh chữ ký HMAC-SHA512 từ browser return; không phụ thuộc IPN/webhook.
- Return URL: http://localhost:4173/payment/vnpay-return. Client chuyển nguyên raw query tới POST /api/payments/callback bằng Bearer JWT; server kiểm tra chữ ký, quyền sở hữu, merchant, reference, số tiền và transaction theo contract.
- Bổ sung các biến VNP_TMN_CODE, VNP_HASH_SECRET, VNP_URL, VNP_RETURN_URL. Không đưa secret vào Git, client, URL hoặc log.
- APP_NOW chỉ dùng cho booking, lịch và nhắc lịch. JWT và thời gian tạo/xử lý/hết hạn thanh toán dùng thời gian thật.
- Mỗi request được bảo vệ kiểm tra tài khoản còn tồn tại và hoạt động. Admin bị khóa không dùng được JWT đã cấp. Logout xóa token phía client; không thêm JWT denylist hoặc refresh-token endpoint.
- Chốt npm run reminders: thử lại lượt hiện hành đã đến hạn nhưng chưa gửi thành công, chống gửi trùng, bỏ qua booking đã hủy, giữ lịch sử và tạo lượt mới khi đổi lịch.
- Giữ schema PATCH booking hiện tại, chưa hỗ trợ count-only PATCH.
- Fixture GS-1027 có việc chỉnh ảnh cùng ngày chụp 25/10/2026; danh sách theo ngày của Tuấn phải có cả việc chỉnh ảnh đang bị khóa.
- Phân biệt lựa chọn VNPay với bằng chứng tích hợp thành công. Chỉ tuyên bố sandbox/SMTP hoạt động sau khi kiểm chứng thực tế.

Giữ các quy tắc hiện có còn phù hợp, nhất là contract trước code, test thất bại rồi commit trước khi triển khai, bảo mật và nhật ký AI. Xóa hoặc sửa những câu cũ mâu thuẫn; không tự thêm quyết định ngoài contract.

Chỉ sửa AGENT.md. Không sửa contract, mã nguồn, test hoặc các tài liệu khác; không cài thư viện và không tự commit.
