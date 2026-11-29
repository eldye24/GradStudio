# GradStudio - PA#2 Prototype Documentation

## 1. Team Information
- **Student ID:** 24120097
- **Full Name:** Nguyễn Hoàng Nam

---

## 2. How to Open & Technical Requirements
- **How to open:** 
  Mở trực tiếp file `index.html` bằng trình duyệt web bất kỳ (Chrome, Edge, Firefox, Safari) hoặc gõ lệnh terminal:
  ```bash
  open index.html
  # Hoặc trên Windows:
  start index.html
  ```
---

## 3. Screens Mapping & Flow
Bảng mô tả luồng chuyển màn hình chính (Main Flow) giữa 3 trang HTML:

| File | Nguồn màn hình PA#1 | Người dùng làm gì ở đây? | Đường link tiếp theo (Main Flow) |
| :--- | :--- | :--- | :--- |
| **`index.html`** | Màn hình 1 (Dịch vụ & Chat) | Khách hàng (Linh) xem thông tin studio, xem các gói dịch vụ (Kỷ yếu, Tốt nghiệp, Chân dung), nhắn tin hỏi lịch studio cho gói Tốt nghiệp Premium lúc 09:00 ngày 24/10/2026. | Link nút *"Studio staff: Open this conversation"* $\rightarrow$ **`studio.html`** |
| **`studio.html`** | Màn hình 2 (Tư vấn & Trùng lịch) | Admin (Thảo) xem khung chat với Linh, nhận cảnh báo trùng lịch 09:00 (do MUA Mai bận 08:00-12:00), tư vấn chuyển sang 13:00 (makeup) & 14:00 (chụp Tuấn, Phòng B). Sau khi Linh chốt lịch, Admin tạo booking `GS-1024` với trạng thái `Đã chốt lịch`. | Link nút *"Tạo booking"* / Nút chuyển tiếp $\rightarrow$ **`booking.html`** |
| **`booking.html`** | Màn hình 3 (Chi tiết lịch & Cọc) | Khách hàng (Linh) kiểm tra thông tin lịch chụp đã chốt trên giao diện *"Lịch chụp của tôi"*, xem mốc thời gian, giá tiền 1.800.000đ, xem số tiền cọc 30% (540.000đ) và chuẩn bị nhấn nút thanh toán. | Nút *"Thanh toán cọc 30%"* (Hiển thị dạng disabled button có ghi chú ngắn do dừng ở PA#2). |

---

## 4. Changed since PA#1
Các điểm thay đổi chính so với bản thiết kế PA#1 ban đầu và lý do điều chỉnh theo yêu cầu Brief GradStudio (mục *Fix these*):

1. **Chuyển đổi giao diện sang 3 màn hình chuẩn của GradStudio:**
   - *Lý do:* Tuân thủ quy định Brief chung của lớp, chuyển từ giao diện ý tưởng PA#1 của nhóm sang 3 màn hình mẫu chung của GradStudio.
2. **Loại bỏ ảnh người thật chưa rõ bản quyền:**
   - *Lý do:* Đảm bảo quy định bản quyền. Thay thế bằng ảnh minh họa vector, Initials (chữ cái tên nhân vật như `TL`, `VT`, `NM`), hoặc ảnh miễn phí bản quyền thương mại (Commercial free).
3. **Loại bỏ các Demo Control (Màn 1 / Màn 2 / Màn 3, Đặt lại demo, Mô phỏng thanh toán):**
   - *Lý do:* Đây là các nút mô phỏng không thuộc về sản phẩm thực tế. Điều hướng giữa các trang được thay bằng đường link ngữ cảnh thực tế (VD: *"Studio staff: Open this conversation"*).
4. **Sửa lỗi Float/Che phủ nội dung của Khung Chat trên Mobile (`index.html`):**
   - *Lý do:* Ở độ rộng `360px`, khung chat được thiết kế dồn luồng xuống bên dưới nội dung giới thiệu studio thay vì nổi lơ lửng đè lên chữ.
5. **Đảm bảo cuộn trang cho Form "Booking mới" và Chat (`studio.html`):**
   - *Lý do:* Khung chat và form không bị cắt góc hay ẩn tràn lề; người dùng cuộn dọc toàn bộ trang web tự nhiên ở mọi kích thước màn hình.
6. **Sửa lỗi Resource Calendar bị cắt chữ (`studio.html`):**
   - *Lý do:* Đổi tên hiển thị ngắn gọn hơn hoặc cho phép co giãn cột tự động để các nhãn như *"Linh"*, *"Tốt nghiệp Premium"* đọc được trọn vẹn, không hiển thị trùng lịch duy nhất bằng màu sắc hay gạch chéo.
7. **Điều chỉnh văn bản cam kết giữ lịch (`index.html`):**
   - *Lý do:* Loại bỏ thông tin cam kết "giữ lịch" ở bước Chốt lịch. Slot chụp chỉ thực sự giữ sau khi thanh toán cọc 30% thành công.
8. **Thống nhất tên Trạng thái (Status Names) trên cả 3 trang:**
   - *Conversations:* `Chưa trả lời`, `Đang tư vấn`, `Đã chốt lịch`, `Hoàn thành`.
   - *Bookings:* `Chờ cọc 30%` (hoặc `Đã thống nhất lịch - Chờ cọc 30%`), `Đã đặt lịch`, `Hoàn thành`.

---

## 5. Not Wired Yet (Unlinked Controls)
Các thành phần điều hướng ngoài phạm vi 3 màn hình chính của PA#2 chưa gắn link hoạt động (được đặt dạng `#`, `disabled` hoặc thẻ plain text):
- Thanh tìm kiếm (Search bar) trên Header.
- Nút Cài đặt tài khoản / Đăng xuất (Settings / Logout).
- Các menu điều hướng phụ: *Lịch studio*, *Tài nguyên*, *Nhân sự*, *Xem đường đi*.
- Xem danh sách ảnh đầy đủ trong bộ sưu tập (Gallery viewing).
- Nút *"Thanh toán cọc 30%"* (Hiển thị dạng disabled button kèm ghi chú ngắn *"Chức năng thanh toán sẽ hoàn thiện ở PA#5"*).

---

## 6. CSS System & Design Specifications
- **CSS Framework:** Tailwind CSS (Build qua CLI `npx @tailwindcss/cli`)
- **Breakpoints chuẩn Responsive:**
  - **Mobile:** `360px` (Layout 1 cột, Tap target $\ge$ 44px cho các nút độc lập).
  - **Tablet:** `768px` (Layout 2 cột linh hoạt).
  - **Desktop:** `1280px` (Layout 3 cột tối ưu không không gian hiển thị).
- **Spacing Scale:** Tuân thủ hệ thống khoảng cách tiêu chuẩn (`4px`, `8px`, `12px`, `16px`, `24px`, `32px`, `48px`). Không sử dụng các giá trị ngẫu nhiên (magic numbers) như `p-[13px]`.
- **Typography & Contrast:**
  - Body text kích thước tối thiểu `16px` (`text-base`).
  - Màu chữ và nền đạt độ tương phản tối thiểu **4.5:1** theo tiêu chuẩn WCAG AAA / AA (Được kiểm tra qua Chrome DevTools Color Picker).

---