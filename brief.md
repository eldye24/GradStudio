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

## Prompt 3:
Bạn đang làm việc trong repository GradStudio. Nhiệm vụ lần này là dựng khung back end Express cho PA#4 trên môi trường đã được chuẩn bị.

Hãy thực hiện công việc và kiểm tra kết quả, không chỉ đưa kế hoạch.

1. Đọc và kiểm tra trước khi sửa

- Đọc file quy tắc hiện có của repository: AGENTS.md, AGENT.md hoặc CLAUDE.md. Báo rõ bạn tìm thấy và đang dùng file nào.
- Đọc docs/api/README.md và các phần contract liên quan đến authentication, error format và cấu hình API.
- Đọc GradStudio final project brief và rubric PA#4
- Kiểm tra git status, cấu trúc server/, package.json, package-lock.json, .gitignore và .env.example.
- Không in nội dung .env, JWT_SECRET, mật khẩu hoặc connection string chứa mật khẩu vào terminal hay báo cáo.
- Xác định phần nào đã được setup. Giữ lại cấu hình đúng, không tạo lại hoặc ghi đè máy móc.

Contract PA#4 đã được nhóm cập nhật. Không sửa contract trong nhiệm vụ này. Nếu phát hiện mâu thuẫn ảnh hưởng đến triển khai, chỉ rõ file và nội dung mâu thuẫn; tiếp tục phần không bị ảnh hưởng.

2. Phạm vi cần hoàn thành

Dựng nền tảng để sau này triển khai các endpoint:
- Express app.
- Listener khởi động server.
- Cấu hình môi trường tập trung.
- Kết nối PostgreSQL.
- Middleware xử lý JSON.
- Cấu trúc lỗi thống nhất.
- Cơ chế chạy test HTTP.
- Test và thực thi yêu cầu S2: thiếu JWT_SECRET thì server không được khởi động.
- Tài liệu và nhật ký tương ứng với công việc thực tế.

Chưa triển khai:
- Schema nghiệp vụ hoặc seed.
- Đăng nhập, cấp JWT và phân quyền hoàn chỉnh.
- Catalog, chat, booking, kiểm tra trùng lịch.
- Thanh toán, upload và nhắc lịch.
- Thay đổi giao diện hoặc mock.

3. Công nghệ và ràng buộc

- Node.js 22.
- Express, JavaScript ES modules.
- PostgreSQL 17, truy cập qua pg.
- Dùng công cụ test theo file quy tắc dự án; mặc định Node test runner và Supertest.
- Tái sử dụng thư viện đã cài. Không cài thêm thư viện ngoài danh sách đã thống nhất nếu chưa giải thích lý do.
- Phải cài được bằng npm ci --ignore-scripts.
- Không phụ thuộc package cần install script hoặc tải engine trong lúc cài đặt.
- Không dùng database đám mây hoặc dữ liệu trong bộ nhớ để thay thế database.
- Không đổi phiên bản Node toàn hệ thống, tạo lại Docker container, xóa database hoặc tác động dịch vụ khác chỉ để hoàn thành nhiệm vụ.

4. Cấu trúc mã nguồn

Tổ chức thành các module rõ ràng. Có thể dùng:

server/
  src/
    app.js
    server.js
    config/
      env.js
    db/
      pool.js
    middleware/
      error-handler.js
      not-found.js
    routes/
  test/
  package.json
  package-lock.json
  .env.example

Điều chỉnh theo cấu trúc đã có nếu hợp lý.

Yêu cầu:
- app.js tạo và trả về Express app, không tự mở cổng khi import.
- server.js chịu trách nhiệm khởi động, kiểm tra kết nối và quản lý vòng đời.
- Chỉ một module đọc process.env cho cấu hình ứng dụng; các module khác nhận hoặc import cấu hình đã kiểm tra.
- Cho phép test truyền cấu hình riêng để không phụ thuộc secret hoặc database phát triển.
- Không tạo abstraction phức tạp khi chưa cần.

5. Cấu hình môi trường

- Đọc PORT, DATABASE_URL và JWT_SECRET.
- PORT phải là số nguyên trong khoảng hợp lệ.
- DATABASE_URL phải được cấu hình và được dùng làm nguồn duy nhất xác định kết nối database.
- JWT_SECRET thiếu, rỗng hoặc chỉ có khoảng trắng phải khiến startup thất bại, thông báo rõ tên biến và exit code khác 0.
- Không có secret mặc định hoặc fallback kiểu process.env.JWT_SECRET || "secret".
- Có thể đọc server/.env cho phát triển cục bộ.
- Biến môi trường được bên ngoài cung cấp phải được ưu tiên; không để .env ghi đè cấu hình máy chấm.
- Không đọc các biến chưa dùng chỉ để làm .env.example trông đầy đủ.
- Mỗi biến mà code thực sự đọc phải có trong .env.example và được giải thích trong tài liệu.
- Giữ các giá trị mẫu không bí mật phù hợp môi trường chấm; giá trị bí mật chỉ dùng placeholder.

6. PostgreSQL và startup

- Tạo pool kết nối qua DATABASE_URL.
- Kiểm tra kết nối bằng truy vấn đơn giản như SELECT 1 trước khi thông báo server sẵn sàng.
- Nếu database không kết nối được, thoát rõ ràng trong thời gian hữu hạn; không treo lâu hoặc log credential.
- Không tạo bảng, seed, reset hoặc xóa dữ liệu khi khởi động.
- Listen trên PORT ở mọi interface, không chỉ 127.0.0.1.
- Server phải sẵn sàng trong giới hạn 30 giây của rubric khi cấu hình và database hợp lệ.
- Xử lý SIGINT/SIGTERM: ngừng HTTP server và đóng pool, không để process treo.

7. HTTP và xử lý lỗi

- Chuẩn bị API dưới /api theo contract.
- Dùng express.json với giới hạn body được giải thích rõ.
- Malformed JSON phải trả 400 theo error envelope, không phải 500.
- Route API không tồn tại trả 404 theo contract.
- Lỗi không dự kiến trả 500 với thông báo an toàn.
- Một error handler dùng chung; không trả stack trace hoặc thông tin nội bộ.
- Giữ đúng cấu trúc hiện có:

  {
    "error": {
      "code": "...",
      "message": "...",
      "details": []
    }
  }

- Không tự thêm endpoint /health hoặc endpoint tiện ích chưa có trong contract.
- Không bật cors() mặc định. Với kiến trúc proxy cùng origin hiện tại, chưa cần CORS.
- Nếu cần route nội bộ để kiểm tra middleware, chỉ tạo trong app dành cho test; không đưa route test vào API chạy thật.

8. Test trước và bằng chứng S2

Tuân thủ quy trình test-first của PA#4:

- Chuẩn bị test harness và khung tối thiểu có thể chạy.
- Viết test S2 chứng minh server từ chối khởi động khi thiếu hoặc rỗng JWT_SECRET.
- Chạy test và xác nhận thất bại đúng lý do, không phải do thiếu file, lỗi import hoặc test harness hỏng.
- Commit test đang thất bại trước khi viết logic làm test đó chạy qua.
- Sau đó triển khai kiểm tra JWT_SECRET và chạy lại test.

Test startup phải có trường hợp đối chứng:
- Với cấu hình hợp lệ và database test sẵn sàng, server khởi động và trả lời HTTP.
- Khi thiếu JWT_SECRET, server từ chối khởi động vì đúng nguyên nhân ấy.
- Cách ly test khỏi .env cục bộ để việc xóa JWT_SECRET trong môi trường test không bị dotenv âm thầm nạp lại.
- Không làm test vượt qua chỉ vì database cũng đang lỗi.

Bổ sung HTTP test có ý nghĩa cho:
- Error envelope của API route không tồn tại.
- Malformed JSON trên route test có sử dụng JSON parser.
- Lỗi không dự kiến được che thông tin nội bộ.

Không gọi helper trực tiếp thay cho HTTP test khi cần chứng minh phản hồi HTTP.

Quy định chung:
- Tên test S2 bắt đầu bằng S2.
- Test dùng database kiểm tra riêng, không xóa dữ liệu phát triển.
- Không cần seed trước; không cần schema nghiệp vụ.
- Không gọi mạng bên ngoài.
- Đóng server, pool, subprocess và timer sau test.
- Không để .skip, .only hoặc todo.
- Không sửa, xóa hoặc làm yếu test để code chạy qua.
- Sau triển khai, kiểm tra git diff -- server/test và cả test mới chưa được Git theo dõi.

9. Scripts và bảo mật Git

- Cung cấp npm start và npm test hoạt động thật.
- Có thể thêm npm run dev nếu phù hợp Node.js 22.
- Không tạo npm run seed giả khi chưa có seed.
- Giữ package-lock.json đồng bộ.
- .gitignore phải bỏ qua .env, thông tin bí mật, node_modules và thư mục upload khi có.
- Giữ .env.example, package-lock.json và client/dist trong phạm vi được commit theo yêu cầu bài.
- Kiểm tra staged diff trước mọi commit.

Bạn được phép tạo các commit cục bộ cần thiết cho nhiệm vụ này:
- Chỉ stage file thuộc phạm vi nhiệm vụ bằng đường dẫn cụ thể.
- Không dùng git add . khi có thay đổi ngoài phạm vi.
- Không đưa thay đổi có sẵn của người dùng vào commit của bạn.
- Không thay đổi git user.name hoặc user.email.
- Không amend, reset hoặc viết lại lịch sử.
- Không push.
- Nếu chưa có Git identity hoặc bị chặn quyền, báo rõ; không tự giả danh tác giả.

10. Tài liệu và log

- Tạo hoặc cập nhật BACKEND.md với những gì đã thực sự hoạt động:
  công nghệ, cách cấu hình, cách chạy, cách test, biến môi trường và giới hạn hiện tại.
- Ghi rõ schema/seed và các endpoint nghiệp vụ chưa được triển khai.
- Thêm mục nhật ký dưới ## PA#4 trong AI-LOG.md, giữ nguyên phần cũ.
- Ghi đúng công cụ đang dùng, yêu cầu, thay đổi, kiểm tra và vấn đề thực tế; không bịa lỗi hoặc kết quả.
- Bổ sung yêu cầu thực tế này vào brief.md theo thứ tự prompt PA#4, không viết lại thành câu chuyện sau khi hoàn thành.
- Không sửa file quy tắc, contract, client/ hoặc mock/ trong nhiệm vụ này.

11. Kiểm tra cuối cùng

Thực sự chạy những kiểm tra có thể thực hiện:
- Xác nhận Node.js 22.
- npm ci --ignore-scripts trong server/.
- npm test.
- npm start với database hợp lệ.
- Kiểm tra HTTP và dừng server sạch.
- Kiểm tra thiếu JWT_SECRET.
- git diff --check.
- Kiểm tra diff của test và staged files không chứa secret.

Không đánh dấu thành công cho kiểm tra chưa chạy.
Nếu một kiểm tra bị chặn bởi môi trường, báo chính xác nguyên nhân và phần đã kiểm tra được.

12. Báo cáo kết quả

Trả lời bằng tiếng Việt, gồm:
- Đã hoàn thành gì.
- Những file chính đã thay đổi và mục đích.
- Các lệnh kiểm tra đã chạy và kết quả.
- Commit test thất bại và commit triển khai.
- Phần chưa làm hoặc bị chặn.
- Lệnh để tôi tự chạy lại.
- Bước tiếp theo: thiết kế schema và seed từ contract.

## Prompt 4:
Đọc file quy tắc dự án, toàn bộ docs/api/, GradStudio final project brief và rubric PA#4.

Dựa trên contract đã chốt, đề xuất thiết kế database PostgreSQL 17 và kế hoạch seed cho GradStudio.

Yêu cầu trình bày:
1. Danh sách bảng và mục đích của từng bảng.
2. Các trường: kiểu dữ liệu, bắt buộc/nullable, giá trị mặc định.
3. Khóa chính, khóa ngoại, UNIQUE, CHECK và index cần thiết.
4. Quan hệ giữa các bảng, kèm sơ đồ Mermaid.
5. Bảng đối chiếu thiết kế với endpoint và các quy tắc R1–R9, S1–S5 liên quan.
6. Phân biệt ràng buộc do database bảo vệ và quy tắc cần transaction hoặc code xử lý, nhất là chống trùng lịch và xử lý thanh toán lặp.
7. Kế hoạch seed: tài khoản demo, mật khẩu được băm, gói chụp, tài nguyên, lịch bận và các fixture mà contract yêu cầu.
8. Cách bảo đảm mỗi file contract chạy độc lập từ seed mới; GS-1024 được tạo qua request theo contract, không seed sẵn thành booking đã xác nhận.
9. Cách seed chạy trên database rỗng và chạy lại vẫn cho cùng trạng thái.
10. Những điểm còn thiếu hoặc mâu thuẫn cần nhóm quyết định.

Giữ thiết kế vừa đủ cho yêu cầu, không tự bổ sung tính năng ngoài phạm vi. Không thay đổi contract để làm thiết kế dễ hơn.

Lần này chỉ trả bản thiết kế bằng tiếng Việt trong chat. Không sửa file, không viết SQL/migration hoặc script seed, không cài thư viện, không chạy thay đổi database và không tạo commit.

## Prompt 5:

Triển khai schema PostgreSQL 17 và seed theo bản thiết kế vừa được duyệt, tuân thủ file quy tắc dự án và contract hiện tại.

Phạm vi:
- Lưu schema/migration trong repository.
- Viết npm run seed để tạo cấu trúc và khôi phục bộ dữ liệu mẫu.
- Băm mật khẩu tài khoản demo.
- Chỉ thao tác trên database phát triển/test được xác định rõ qua DATABASE_URL.
- Không triển khai endpoint nghiệp vụ, không sửa client/, mock/ hoặc contract.

Trước khi thay đổi database, xác nhận đúng database mục tiêu mà không in credential. Không xóa dữ liệu ngoài phạm vi.

Viết kiểm tra có ý nghĩa cho: tạo cấu trúc từ database rỗng, quan hệ/ràng buộc quan trọng, dữ liệu mẫu đúng contract và seed chạy hai lần vẫn cho cùng trạng thái. Giữ test hiện có; không làm yếu test để chạy qua. Với test mang mã R/S, phải tuân thủ thứ tự test thất bại → commit test → triển khai.

Chạy toàn bộ test, cập nhật BACKEND.md theo công việc thực tế. Tạo commit cục bộ theo từng phần, chỉ gồm file thuộc nhiệm vụ; không push hoặc viết lại lịch sử.

Nếu phát hiện thiết kế cần thay đổi, báo rõ nguyên nhân trước khi thay đổi cấu trúc đã duyệt. Cuối cùng báo cáo file thay đổi, kiểm tra đã chạy, commit và phần còn thiếu.

Không tuyên bố toàn bộ PA#4 hoàn thành sau nhiệm vụ dựng khung này.


## Prompt 6:
Đọc AGENT.md, docs/api/README.md, docs/api/01-auth.md, các quy định tài khoản trong docs/api/09-admin.md, schema, seed và bộ test hiện tại.

Nhiệm vụ: triển khai auth thật cho PA#4 theo contract đã thống nhất. Chỉ làm các endpoint auth và middleware xác thực/phân quyền; chưa làm booking, thanh toán hoặc nối giao diện.

Yêu cầu:
1. Giữ nguyên khung server, schema và seed đang hoạt động. Tái sử dụng dependency hiện có.
2. Đăng nhập bằng tài khoản trong PostgreSQL, kiểm tra mật khẩu bằng bcryptjs. Sai mật khẩu và email không tồn tại nhận cùng phản hồi theo contract.
3. Cấp JWT ký bằng JWT_SECRET, có exp tối đa 24 giờ. Dùng thời gian thực cho JWT, không dùng APP_NOW.
4. Xác minh chữ ký, thuật toán cho phép và thời hạn. Token thiếu, hỏng, hết hạn, bị sửa, ký sai secret hoặc alg:none phải trả 401 đúng error envelope.
5. Lấy danh tính và vai trò từ token đã xác minh, không tin role/userId trong request body. Mỗi request được bảo vệ phải kiểm tra tài khoản còn tồn tại và active theo contract.
6. Triển khai các endpoint login, me, logout đúng contract. Không tự thêm refresh token hoặc denylist. Logout giữ đúng cơ chế đã mô tả.
7. Chuẩn bị middleware kiểm tra vai trò. Kiểm tra quyền sở hữu tài nguyên sẽ bổ sung cùng từng endpoint nghiệp vụ; không tuyên bố đã hoàn thành toàn bộ S4.
8. Dùng truy vấn có tham số; kiểm tra dữ liệu đầu vào; không trả password_hash, secret hoặc stack trace.

Quy trình bắt buộc:
- Kiểm tra git status và chạy baseline test trên database test riêng. Không ghi đè hoặc đưa thay đổi không liên quan của người dùng vào commit.
- Liệt kê ngắn các endpoint và trường hợp test sẽ làm.
- Viết test HTTP trước, gồm cả trường hợp thành công và bị từ chối. Chạy để xác nhận thất bại đúng lý do, rồi commit test trước code triển khai.
- Sau đó viết code, chạy lại toàn bộ test và kiểm tra git diff -- server/test để bảo đảm không làm yếu test.
- Không sửa contract, seed hoặc kỳ vọng test chỉ để chạy qua. Nếu gặp mâu thuẫn, báo rõ trước khi thay đổi phần liên quan.
- Không để .skip, .only hoặc todo.
- Cập nhật BACKEND.md và AI-LOG.md dưới mục PA#4 bằng kết quả thực tế; lưu nguyên prompt này trong brief.md theo thứ tự.
- Commit code riêng sau khi test pass. Không dựng lại lịch sử test-first sau khi hoàn thành.

Khi báo cáo, nêu file đã thay đổi, test đã chạy và kết quả, commit test/code, cùng những phần chưa kiểm chứng. Không tuyên bố hoàn thành cả milestone PA#4.


## Prompt 7:
Triển khai riêng các API catalog cho GradStudio PA#4 theo quy trình test-first.

Trước khi làm:
- Đọc AGENT.md và các file hướng dẫn áp dụng trong repository.
- Đọc GradStudio-final-project-brief.md, PA4-rubric-express-back-end.md, docs/api/README.md và docs/api/02-catalog.md.
- Kiểm tra code Express, auth, schema, seed và cách tổ chức test hiện có.
- Kiểm tra git status; giữ nguyên các thay đổi có sẵn của người dùng. Không dùng git add . để gom chúng vào commit. Tuân thủ quy tắc checkpoint của dự án và chỉ commit thay đổi đúng phạm vi.
- Không dùng sub-agent.

Phạm vi:
Triển khai đúng bốn endpoint:
1. GET /api/catalog/services
2. GET /api/catalog/packages/{packageId}
3. GET /api/catalog/gallery
4. GET /api/catalog/reviews

Yêu cầu:
- Đọc dữ liệu từ PostgreSQL qua pool hiện có; không dùng dữ liệu hard-code, mảng trong bộ nhớ hoặc mock khi xử lý request.
- Giữ đúng field names, response shape, status code, filter, thứ tự và giới hạn theo contract.
- Đây là các endpoint public: không bắt buộc token.
- Validate toàn bộ path/query theo contract trước khi sử dụng. Dữ liệu sai trả 400 kèm lỗi theo field; package không tồn tại trả 404.
- Dùng error handler và error envelope hiện có.
- Chỉ trả các field được contract cho phép.
- Parameterize mọi giá trị từ request trong SQL. Nếu có tên trường động thì dùng allowlist; không nối dữ liệu request vào chuỗi SQL.
- Chia route/service/data access phù hợp cấu trúc dự án; không refactor phần không liên quan.
- Không thêm dependency.

Quy trình bắt buộc:
1. Chạy baseline test và báo kết quả thực tế.
2. Viết HTTP tests dùng ứng dụng Express và PostgreSQL thật, theo cơ chế database test riêng hiện có.
3. Test phải tự chuẩn bị dữ liệu, chạy được trên database trống, không yêu cầu chạy seed thủ công và không tác động database development.
4. Bao phủ:
   - Bốn endpoint trả dữ liệu đúng contract.
   - Các filter và limit được hỗ trợ.
   - Query/path sai định dạng hoặc vượt giới hạn.
   - Package không tồn tại.
   - Trường hợp kết quả rỗng theo contract.
   - S1: dữ liệu giống injection ở những tham số phù hợp không mở rộng kết quả, không thay đổi dữ liệu và không gây 500. Test S1 phải có tên bắt đầu bằng S1 và kèm request hợp lệ thành công làm positive control.
5. Chạy tests, xác nhận chúng thất bại đúng vì chức năng chưa được triển khai; commit test đỏ trước code triển khai.
6. Triển khai để các test đó chạy qua.
7. Không sửa, xóa, skip hoặc làm yếu assertion để code vượt qua test. Nếu phát hiện mâu thuẫn giữa test, contract hoặc schema/seed, báo rõ trước khi thay đổi kỳ vọng.
8. Chạy toàn bộ npm test bằng Node 22 và kiểm tra git diff --check.
9. Kiểm tra git diff -- server/test cùng các file test untracked; báo rõ có thay đổi test nào sau commit test đỏ hay không.
10. Tạo commit code riêng sau khi kiểm tra thành công. Không push, amend hoặc viết lại lịch sử.

Giới hạn:
- Không triển khai chat, schedule, bookings, payments, staff, reminders hoặc admin.
- Không thay đổi client/, client/dist/, mock/, schema/migrations, seed, auth, contracts hoặc file quy tắc.
- Nếu có vấn đề thật sự buộc phải thay đổi ngoài phạm vi, báo vấn đề cụ thể và tiếp tục phần độc lập có thể hoàn thành.

Tài liệu:
- Ghi nguyên prompt này vào brief.md theo thứ tự prompt thực tế.
- Thêm entry dưới PA#4 trong AI-LOG.md: yêu cầu, thay đổi, lỗi thực tế/cách sửa, lệnh kiểm tra và commit liên quan.
- Cập nhật BACKEND.md về catalog và các bằng chứng kiểm tra đã có.
- Không bịa kết quả, lỗi AI hoặc tuyên bố hoàn thành toàn bộ S1/PA#4 chỉ từ phần catalog.
- Để thay đổi tài liệu ngoài các commit triển khai, để tôi review riêng.

Kết thúc, báo bằng tiếng Việt:
- Bốn endpoint đã làm và file liên quan.
- Kết quả baseline, test đỏ và test cuối.
- Hash commit test đỏ và commit triển khai.
- Các thay đổi test sau commit đỏ, nếu có.
- File còn chưa commit.
- Hạn chế hoặc phần chưa kiểm chứng.


## Prompt 8:
Triển khai riêng phần kiểm tra lịch và tài nguyên cho GradStudio PA#4 theo docs/api/04-schedule.md, với quy trình test-first.

Trước khi làm:
- Đọc AGENT.md và các hướng dẫn áp dụng trong repository.
- Đọc GradStudio-final-project-brief.md, PA4-rubric-express-back-end.md, docs/api/README.md và toàn bộ docs/api/04-schedule.md.
- Đọc các phần liên quan trong contract chat, bookings, payments và admin settings để hiểu cách tái sử dụng kiểm tra lịch.
- Kiểm tra schema, seed, auth middleware, catalog và cơ chế database test hiện tại.
- Kiểm tra git status, giữ nguyên thay đổi có sẵn của người dùng. Checkpoint đúng phạm vi theo quy tắc dự án; không dùng git add . để gom thay đổi.
- Không dùng sub-agent.

Phạm vi:
1. POST /api/schedule/check
2. GET /api/schedule/availability
3. Logic kiểm tra lịch dùng chung, có thể tái sử dụng khi tạo đề xuất, xác nhận cọc và đổi lịch sau này.

Yêu cầu:
- Triển khai đúng request/response, field names, status code, validation, quyền truy cập và các ví dụ của contract 04.
- Hai endpoint chỉ dành cho Admin theo contract. Dùng middleware auth/role hiện có.
- Đọc tài nguyên, lịch bận và cài đặt từ PostgreSQL; không hard-code lịch mẫu trong logic xử lý request.
- Kiểm tra từng người và phòng theo đúng khoảng thời gian cần dùng. Áp dụng các ràng buộc tài nguyên khác nếu contract quy định.
- Dùng khoảng thời gian nửa mở [start, end): một việc kết thúc đúng lúc việc khác bắt đầu không bị coi là trùng.
- Booking Chờ cọc 30% không giữ tài nguyên; booking đã xác nhận có giữ tài nguyên. Lịch bận độc lập cũng phải được tính.
- Tuân thủ giờ hoạt động trong studio_settings theo ngày trong tuần và cuối tuần.
- Tuân thủ Asia/Ho_Chi_Minh và APP_NOW cho những quy tắc thời gian nghiệp vụ thực sự có trong contract. Không tự thêm điều kiện cấm ngày quá khứ.
- Khi trùng lịch, trả đúng cấu trúc, nêu rõ người/phòng và khoảng giờ bận; đề xuất phương án trống theo contract.
- Kiểm tra lịch chỉ đọc dữ liệu, không tạo reservation, công việc, booking hoặc reminder.
- Parameterize mọi giá trị từ request trong SQL; allowlist tên trường động nếu có.
- Dùng error handler và error envelope hiện có.
- Không thêm dependency hoặc endpoint mới.

Quy trình test-first:
1. Chạy baseline toàn bộ test bằng Node 22.
2. Viết HTTP tests dùng Express và PostgreSQL thật, tự chuẩn bị dữ liệu trên database test riêng; không cần seed thủ công.
3. Dùng cơ chế chọn DATABASE_URL tương thích máy chấm hiện có. Không bắt buộc tên database có hậu tố _test khi DATABASE_URL được truyền từ môi trường ngoài.
4. Bao phủ ít nhất:
   - R1: ngày 24/10/2026, Mai lúc 09:00 trùng lịch bận 08:00–12:00; phản hồi đúng lý do và có phương án trống.
   - R1: Mai 13:00–14:00, Tuấn và Phòng B 14:00–16:00 đều trống.
   - Trùng riêng nhân viên, trùng riêng phòng và trường hợp không trùng.
   - Hai khoảng giờ tiếp giáp không trùng.
   - Booking chờ cọc không chặn lịch; booking đã xác nhận có chặn lịch; booking đã hủy không chặn lịch.
   - Availability và đề xuất giờ nhất quán với phép kiểm tra trùng lịch.
   - Giờ hoạt động và trường hợp ngoài giờ theo contract.
   - Ngày/giờ không hợp lệ, start/end sai, ID không tồn tại, field thiếu/sai kiểu, query lặp hoặc dạng array/object khi phù hợp.
   - Không token → 401; các role không được phép → phản hồi theo contract; Admin hợp lệ → thành công.
   - S1: dữ liệu giống injection trong các tham số phù hợp không mở rộng kết quả, không thay đổi DB và không gây 500.
   - Request kiểm tra lịch không làm thay đổi dữ liệu.
5. Tên test nghiệp vụ bắt đầu bằng R1; test bảo mật dùng S1/S4 khi phù hợp. Các test từ chối phải có request hợp lệ thành công làm positive control.
6. Chạy test để xác nhận đỏ đúng nguyên nhân, commit test đỏ trước code.
7. Triển khai, chạy lại toàn bộ test. Không sửa/xóa/skip hoặc làm yếu assertion để vượt qua test.
8. Kiểm tra git diff -- server/test và test untracked; báo rõ mọi thay đổi test sau commit đỏ.
9. Chạy git diff --check rồi commit triển khai riêng khi test pass.

Giới hạn:
- Không triển khai chat, booking, payment, staff, reminder, admin settings hoặc sửa frontend.
- Không sửa auth, catalog, mock/, schema/migrations, seed hoặc dependencies.
- Nếu có trở ngại thật sự cần sửa ngoài phạm vi, nêu rõ dữ liệu/quy tắc còn thiếu; không tự hard-code hoặc đổi kỳ vọng.
- Nếu cần sửa contract, giải thích lý do, cập nhật Changes và commit contract riêng trước test/code liên quan.
- Không push, amend, reset hoặc viết lại lịch sử.

Tài liệu:
- Ghi nguyên prompt thực tế vào brief.md theo thứ tự.
- Cập nhật AI-LOG.md dưới PA#4 với thay đổi, lỗi thực tế, cách phát hiện/sửa và commit liên quan.
- Cập nhật BACKEND.md với endpoint, cách kiểm tra R1 và bằng chứng thực tế.
- Giữ tài liệu ngoài commit triển khai để tôi review riêng; không ghi trùng prompt.
- Không tuyên bố hoàn thành R4/R7 chỉ vì đã có service kiểm tra lịch, hoặc toàn bộ S1/S4/PA#4 từ phạm vi này.

Kết thúc, báo bằng tiếng Việt:
- Endpoint và file đã triển khai.
- Cách kiểm tra trùng lịch và đề xuất giờ.
- Kết quả baseline, test đỏ và test cuối trên Node 22.
- Hash commit test đỏ và commit triển khai.
- Thay đổi test sau commit đỏ, nếu có.
- File còn chưa commit.
- Hạn chế hoặc phần chưa kiểm chứng.

Chỉ hoàn thiện schedule/R1; chưa chuyển sang chat.

## Prompt 9:
Triển khai riêng conversations, chat và schedule proposals của GradStudio PA#4 theo docs/api/03-chat.md. Chưa triển khai booking.

Trước khi làm:
- Đọc AGENT.md và các hướng dẫn áp dụng.
- Đọc đề bài, rubric, docs/api/README.md, toàn bộ 03-chat.md và các phần liên quan trong 04-schedule.md, 05-bookings.md.
- Kiểm tra schema/seed, auth middleware, schedule service và cơ chế database test hiện có.
- Kiểm tra git status; giữ nguyên các thay đổi có sẵn, bao gồm staged changes. Không gom chúng vào commit triển khai.
- Tuân thủ checkpoint của dự án; không dùng git add . hoặc sub-agent.

Phạm vi:
1. POST /api/conversations
2. GET /api/conversations
3. GET /api/conversations/{conversationId}
4. POST /api/conversations/{conversationId}/messages
5. POST /api/conversations/{conversationId}/proposals
6. POST /api/conversations/{conversationId}/proposals/{proposalId}/respond

Yêu cầu:
- Triển khai đúng contract: field names, validation, response shape, status code, trạng thái và các ví dụ.
- Đọc/ghi PostgreSQL thật; không dùng mock hoặc dữ liệu trong bộ nhớ thay persistence.
- Dùng auth và role middleware hiện có.
- Enforce quyền sở hữu trên từng read/write/list: Customer chỉ truy cập hội thoại của mình; Admin theo contract. Customer khác không được xem tin nhắn hoặc phản hồi đề xuất thay chủ hội thoại.
- Lấy danh tính người gửi từ token đã xác minh, không tin sender/customer/role trong body.
- Thực hiện đúng quy tắc chọn/tái sử dụng hội thoại cho tin nhắn thường và yêu cầu đặt lịch có cấu trúc. Không mặc định mỗi request luôn tạo hội thoại mới.
- Admin tạo đề xuất lịch bằng logic schedule hiện có; không sao chép hoặc hard-code phép kiểm tra trùng lịch.
- Thực hiện đúng quy tắc đề xuất active, chấp nhận/từ chối, thay thế đề xuất và chuyển trạng thái hội thoại mà contract quy định.
- Khách đồng ý chỉ ghi nhận sự đồng ý: không tự tạo booking, giữ tài nguyên, giao việc hoặc tạo reminder.
- Dùng transaction và cơ chế khóa/constraint phù hợp cho các thao tác nhiều bước để tránh dữ liệu dở dang, đề xuất active trùng hoặc phản hồi đua nhau.
- Các ghi nhận thời gian nghiệp vụ dùng APP_NOW theo quy tắc dự án; JWT vẫn dùng thời gian thật. Cấu hình chỉ đọc tại module env hiện có.
- Parameterize SQL, allowlist trường động; chỉ lưu/trả các field được phép.
- Dùng error handler và error envelope chung.
- Không thêm dependency, WebSocket hoặc endpoint mới.

Quy trình test-first:
1. Chạy baseline toàn bộ test trên Node 22.
2. Viết HTTP tests với Express/PostgreSQL thật, tự tạo fixture trên database test riêng, không cần seed thủ công.
3. Chạy test đỏ và xác nhận thất bại đúng nguyên nhân; commit test trước code.
4. Bao phủ:
   - Tạo/tái sử dụng hội thoại đúng các trường hợp trong contract.
   - Danh sách, filter, chi tiết và thứ tự tin nhắn đúng contract.
   - Customer và Admin gửi tin hợp lệ.
   - Đề xuất lúc trùng lịch bị xử lý đúng contract; phương án chiều hợp lệ.
   - Khách đồng ý/từ chối và trạng thái hội thoại tương ứng.
   - Các trường hợp proposal cũ, không active, phản hồi lặp hoặc không còn được phép theo contract.
   - Không token, token lỗi, role sai và account bị khóa.
   - S4: customer2 không đọc, gửi tin hoặc phản hồi proposal của Linh; list không lộ dữ liệu Linh. Có positive control thành công.
   - S1: dữ liệu giống injection ở tham số phù hợp không vượt quyền, mở rộng kết quả hoặc gây 500.
   - Body/path/query thiếu, sai kiểu, sai giới hạn; query lặp/structured khi phù hợp; tài nguyên không tồn tại.
   - Unknown fields không được mass-assign.
   - Lỗi không làm thay đổi dữ liệu một phần.
   - Đồng ý proposal không tạo booking/reservation/task/reminder.
   - Các trường hợp đồng thời phù hợp với transaction đã triển khai.
5. Triển khai, chạy toàn bộ npm test và git diff --check.
6. Không sửa/xóa/skip hoặc làm yếu test để code vượt qua. Kiểm tra git diff -- server/test và test untracked sau mỗi task.
7. Commit triển khai riêng sau khi test pass; không push, amend hoặc viết lại lịch sử.

Giới hạn:
- Không triển khai bookings, payments, staff, reminders, admin hoặc sửa frontend/mock.
- Giữ nguyên schema/seed và hành vi auth/catalog/schedule. Chỉ thêm cấu hình APP_NOW trong module env hiện có nếu cần cho phạm vi này.
- Nếu cần thay đổi ngoài phạm vi, chỉ rõ trở ngại trước; không tự hard-code để lách.
- Nếu contract cần sửa thật sự, giải thích, cập nhật Changes và commit contract riêng trước test/code liên quan.
- Không tuyên bố hoàn thành R2 chỉ từ việc khách đã đồng ý; R2 còn cần endpoint tạo booking ở bước sau.

Tài liệu:
- Cập nhật BACKEND.md về API và các request kiểm tra.
- Không bịa kết quả kiểm tra hoặc lỗi AI.

Kết thúc, báo bằng tiếng Việt:
- Endpoint/file đã triển khai.
- Luồng tạo hội thoại → đề xuất → đồng ý/từ chối.
- Cách bảo vệ ownership và xử lý thao tác đồng thời.
- Kết quả baseline, test đỏ và test cuối trên Node 22.
- Hash commit test đỏ và triển khai.
- Mọi thay đổi test sau commit đỏ.
- File còn chưa commit và phần chưa kiểm chứng.

Chỉ hoàn thiện contract 03; chưa chuyển sang tạo booking.

## Prompt 10:
Tiếp tục nhiệm vụ triển khai contract 03 đang dang dở.

Chốt quy tắc nghiệp vụ cho trường hợp xung đột hội thoại:
- Hội thoại A đã “Đã chốt lịch” nhưng chưa có booking.
- Cùng khách đang có hội thoại B khác ở trạng thái “Chưa trả lời” hoặc “Đang tư vấn”, chưa có booking.
- Nếu Admin gửi proposal mới trong A, trả 409 INVALID_STATE_TRANSITION.
- Thông báo rõ khách đang có hội thoại khác đang mở nên chưa thể thay đề xuất trong A.
- Giữ nguyên toàn bộ A/B, proposal, message và counter; không expire proposal cũ.
- Nếu không có B đang mở, vẫn cho phép thay proposal trong A theo contract hiện có.
- Không tự đóng, gộp hoặc chuyển tin nhắn giữa các hội thoại.

Quyết định này cho phép bổ sung contract, không cho phép sửa schema hoặc mở rộng sang booking.

Quy trình:
1. Đọc lại AGENT.md, git status và trạng thái công việc hiện có; giữ nguyên mọi thay đổi có sẵn.
2. Cập nhật docs/api/03-chat.md trước code: quy tắc, lỗi 409, ví dụ và mục Changes.
3. Viết thêm HTTP regression tests với Express/PostgreSQL thật; chạy đỏ đúng nguyên nhân và commit riêng test mới trước code sửa lỗi.
4. Bao phủ trường hợp bị chặn, positive control khi không có B, dữ liệu không đổi sau 409 và race giữa tạo B với thay proposal A. Hai thao tác phải được xử lý nhất quán, không tạo hai hội thoại mở hoặc trả 500.
5. Dùng transaction/locking hiện có, giữ constraint một hội thoại mở mỗi khách.
6. Không sửa/xóa/skip hoặc làm yếu test đã commit tại 24b11dd; bổ sung test mới ở file riêng.
7. Chạy toàn bộ npm test trên Node 22 và git diff --check; kiểm tra test diff và test untracked.
8. Khi pass, commit riêng code triển khai; không push, amend hoặc viết lại lịch sử.

Cập nhật BACKEND.md, AI-LOG.md và brief.md trung thực.
Tất cả tài liệu, kể cả contract, chỉ cập nhật và để unstaged, KHÔNG commit. Đây là ngoại lệ được tôi cho phép đối với yêu cầu commit contract trước code trong AGENT.md.

Không thêm dependency, không dùng sub-agent, không sửa schema/seed/frontend/mock và không triển khai booking. Giữ nguyên thay đổi có sẵn ở server/.env.example và các tài liệu đề bài.

Kết thúc báo bằng tiếng Việt: hành vi đã hoàn thiện, kết quả baseline/test đỏ/test cuối, hash các commit test và triển khai, mọi test được bổ sung sau 24b11dd, file chưa commit và phần chưa kiểm chứng. Không tuyên bố hoàn thành R2.

## Prompt 10:
Tiếp tục nhiệm vụ triển khai contract 03 đang dang dở.

Chốt quy tắc nghiệp vụ cho trường hợp xung đột hội thoại:
- Hội thoại A đã “Đã chốt lịch” nhưng chưa có booking.
- Cùng khách đang có hội thoại B khác ở trạng thái “Chưa trả lời” hoặc “Đang tư vấn”, chưa có booking.
- Nếu Admin gửi proposal mới trong A, trả 409 INVALID_STATE_TRANSITION.
- Thông báo rõ khách đang có hội thoại khác đang mở nên chưa thể thay đề xuất trong A.
- Giữ nguyên toàn bộ A/B, proposal, message và counter; không expire proposal cũ.
- Nếu không có B đang mở, vẫn cho phép thay proposal trong A theo contract hiện có.
- Không tự đóng, gộp hoặc chuyển tin nhắn giữa các hội thoại.

Quyết định này cho phép bổ sung contract, không cho phép sửa schema hoặc mở rộng sang booking.

Quy trình:
1. Đọc lại AGENT.md, git status và trạng thái công việc hiện có; giữ nguyên mọi thay đổi có sẵn.
2. Cập nhật docs/api/03-chat.md trước code: quy tắc, lỗi 409, ví dụ và mục Changes.
3. Viết thêm HTTP regression tests với Express/PostgreSQL thật; chạy đỏ đúng nguyên nhân và commit riêng test mới trước code sửa lỗi.
4. Bao phủ trường hợp bị chặn, positive control khi không có B, dữ liệu không đổi sau 409 và race giữa tạo B với thay proposal A. Hai thao tác phải được xử lý nhất quán, không tạo hai hội thoại mở hoặc trả 500.
5. Dùng transaction/locking hiện có, giữ constraint một hội thoại mở mỗi khách.
6. Không sửa/xóa/skip hoặc làm yếu test đã commit tại 24b11dd; bổ sung test mới ở file riêng.
7. Chạy toàn bộ npm test trên Node 22 và git diff --check; kiểm tra test diff và test untracked.
8. Khi pass, commit riêng code triển khai; không push, amend hoặc viết lại lịch sử.

Cập nhật BACKEND.md

Không thêm dependency, không dùng sub-agent, không sửa schema/seed/frontend/mock và không triển khai booking. Giữ nguyên thay đổi có sẵn ở server/.env.example và các tài liệu đề bài.

Kết thúc báo bằng tiếng Việt: hành vi đã hoàn thiện, kết quả baseline/test đỏ/test cuối, hash các commit test và triển khai, mọi test được bổ sung sau 24b11dd, file chưa commit và phần chưa kiểm chứng. Không tuyên bố hoàn thành R2.

## Prompt 12:
Triển khai phần tạo và xem booking của GradStudio PA#4 theo contract 05, tập trung R2, R3 và phân quyền S4. Làm tuần tự theo test-first; không dùng sub-agent.

1. Đọc và kiểm tra trước khi sửa

- Đọc AGENT.md và các hướng dẫn áp dụng trong repository.
- Đọc GradStudio-final-project-brief.md, PA4-rubric-express-back-end.md, docs/api/README.md và toàn bộ docs/api/05-bookings.md.
- Đọc phần liên quan trong contract 02, 03, 04, 06 và 08 để hiểu package, proposal, lịch, payment summary và quyền Staff.
- Kiểm tra auth, catalog, schedule, chat, schema/migrations, seed, fixtures và cơ chế database test hiện có.
- Kiểm tra git status và lịch sử commit.
- Giữ nguyên thay đổi có sẵn của người dùng. Checkpoint đúng phạm vi theo AGENT.md; không dùng git add . để gom thay đổi.
- Kiểm tra tình trạng hai lỗi chat từ review trước:
  a. Định tuyến text từ catalog phải chọn hội thoại có tin mới nhất ngay cả khi APP_NOW cố định.
  b. Path parameter có URL encoding hỏng phải trả 400 thay vì 500.
  Nếu chưa được sửa, báo rõ; không tự nhận chúng đã hoàn tất hoặc sửa chat ngoài phạm vi nhiệm vụ này.

2. Phạm vi triển khai

Chỉ triển khai:
- POST /api/bookings
- GET /api/bookings
- GET /api/bookings/{bookingId}

Các helper validation, serialization, transaction và data access cần thiết cho ba endpoint này được phép bổ sung.

Không triển khai PATCH booking, đổi/hủy lịch, chọn ảnh, giao/nhận ảnh, thanh toán, upload, công việc nhân viên hoặc reminders.

3. Yêu cầu POST /api/bookings

- Chỉ Admin được tạo booking theo contract.
- Xác định customer từ conversation và dữ liệu được tin cậy phía server; không nhận customerId/owner/role từ body làm căn cứ.
- Chỉ tạo từ proposal hợp lệ đang active và đã được chính customer của conversation chấp nhận.
- Từ chối với status/error code/message đúng contract khi:
  + Chưa có proposal được chấp nhận.
  + Proposal pending, rejected, expired hoặc đã bị thay thế.
  + Proposal không thuộc conversation.
  + Conversation đã có booking.
  + Resource/reference không tồn tại hoặc dữ liệu đầu vào sai.
- Dùng dữ liệu proposal đã được chấp nhận làm căn cứ lịch; không cho request thay lịch, người hoặc phòng trái contract.
- Kiểm tra lại lịch bằng service schedule hiện có theo đúng yêu cầu tạo booking trong contract; không tự thêm hoặc bỏ điều kiện.
- Tạo booking liên kết đúng conversation/proposal/package/customer.
- Trạng thái ban đầu là Chờ cọc 30%.
- Chưa giữ slot hoặc tạo resource reservation, staff task, reminder hay payment success.
- Không làm mất hoặc thay đổi lịch sử tin nhắn/proposal ngoài các cập nhật contract yêu cầu.

Tiền:
- Đọc giá, loại giá và thông tin gói từ PostgreSQL.
- Tự tính tổng, cọc và phần còn lại ở server.
- Gói mẫu: tổng 1.800.000 VND, cọc 540.000 VND, còn lại 1.260.000 VND.
- Gói Kỷ yếu lớp tính theo giá mỗi người và soLuongNguoi, với nguồn số người và giới hạn đúng contract.
- Làm tròn tiền theo quy định contract, lưu integer VND và không làm mất độ chính xác.
- Bỏ qua các monetary/status/owner overrides từ client theo contract hiện tại; không lưu unknown fields.
- Snapshot thông tin cần thiết của booking theo mô hình dữ liệu và contract, không để thay đổi catalog sau này vô tình sửa lịch sử booking.

Transaction và concurrency:
- Tạo booking trong transaction.
- Đồng bộ với lock order đang dùng của chat: xem kỹ customer/conversation/proposal và tránh deadlock.
- Khi proposal bị thay thế đồng thời với tạo booking, chỉ cho phép kết quả hợp lệ theo thứ tự transaction; không tạo booking từ proposal đã hết hiệu lực.
- Hai request tạo cùng conversation không được tạo hai booking, không gây constraint-error 500.
- Mỗi conversation có tối đa một booking.
- Dùng cơ chế cấp mã hiện có, không hard-code GS-1024.
- Từ fresh seed, chuỗi prerequisite trong contract phải tạo được GS-1024.
- Nếu một bước lỗi, rollback toàn bộ thay đổi của request, gồm liên kết và counter liên quan.

4. Yêu cầu GET danh sách và chi tiết

- Trả đầy đủ field, kiểu dữ liệu, nullability, cấu trúc lồng nhau và status code theo contract; không chỉ trả những field dễ làm.
- Implement đúng các filter/query và thứ tự đã được quy định.
- Customer chỉ thấy booking của mình.
- Admin có quyền theo contract.
- Staff chỉ được xem chi tiết booking theo điều kiện assignment của contract; không tự mở quyền xem toàn bộ danh sách.
- Kiểm tra role và ownership/assignment trên server, không dựa vào frontend.
- Tài nguyên không tồn tại và tài nguyên người gọi không có quyền phải trả đúng 403/404 của contract.
- Không lộ password hash, provider secret, đường dẫn storage nội bộ hoặc field không được phép.

Nếu response có paymentSummary, preview/selected photos, timeline, finalFileUrl hoặc các dữ liệu liên quan:
- Đọc và tính từ dữ liệu PostgreSQL hiện có theo contract, gồm fixtures đã seed.
- Không dựng trạng thái thanh toán hoặc tiến độ giả.
- remainingPaymentLocked và remainingPaymentLockReason phải phản ánh đúng điều kiện task Chụp ảnh và chọn ảnh trong contract.
- Không cần triển khai endpoint mutation của các phần liên quan để đọc đúng dữ liệu seed hiện có.

5. Validation, bảo mật và thời gian

- Validate body, path và query trước sử dụng.
- Kiểm tra required fields, type, bounds, ID, query scalar/repeated/array/object theo contract.
- Path parameter có URL encoding hỏng trả 400 VALIDATION_ERROR với field tương ứng, không 500.
- Unknown fields bị bỏ qua hoặc từ chối theo contract; không mass assignment.
- Dùng error handler/error envelope hiện có; lỗi 400 có message theo từng field, không lộ stack/SQL/secret.
- Parameterize tất cả dữ liệu request trong truy vấn.
- Tên trường sort/filter động phải allowlist nếu có.
- Dùng APP_NOW cho thời gian nghiệp vụ theo cơ chế hiện có; JWT vẫn dùng thời gian thật.
- Không tự thêm chính sách cấm ngày quá khứ/cùng ngày.
- Không thêm dependency.

6. Quy trình test-first bắt buộc

A. Chạy baseline toàn bộ npm test bằng Node 22 và ghi kết quả thật.

B. Viết HTTP tests dùng Express và PostgreSQL thật:
- Tự chuẩn bị schema/fixtures trên database test riêng, không cần seed thủ công trước.
- Dùng resolver DATABASE_URL hiện có; không ép hậu tố _test khi URL được môi trường ngoài cung cấp.
- Không reset hoặc seed database development.
- Tạo các prerequisite chat qua API để chứng minh luồng thật; không chỉ sửa DB cho proposal thành accepted.
- Có thể chuẩn bị dữ liệu đặc biệt trực tiếp trong DB test khi cần kiểm tra constraint/assignment hoặc lỗi cưỡng bức; ghi rõ mục đích.

C. Bao phủ ít nhất:
- R2: chưa đồng ý thì 409, đã đồng ý thì tạo thành công.
- R2: pending/rejected/expired proposal không tạo được.
- Proposal bị thay thế yêu cầu khách đồng ý lại.
- Proposal khác conversation bị từ chối.
- Booking thành công có trạng thái chờ cọc và đúng liên kết.
- R3: gói mẫu có đúng tổng/cọc/còn lại.
- R3: gửi tiền giả không thay đổi số tiền server tính.
- R3: gói kỷ yếu tính đúng số người và rounding.
- Dữ liệu snapshot không bị thay đổi ngược khi catalog được cập nhật.
- Tạo booking chưa chiếm tài nguyên, chưa tạo việc/nhắc hoặc ghi nhận thanh toán.
- Hai request tạo đồng thời chỉ có một booking, không 500.
- Tạo booking đồng thời với thay proposal không dùng acceptance lỗi thời.
- Lỗi trong quá trình tạo rollback dữ liệu và counter.
- GET list/detail trả đúng contract trên booking vừa tạo và fixtures có sẵn.
- Filter, empty result, ID không tồn tại và input sai.
- S4: Admin tạo được; Customer/Staff/Superadmin bị chặn đúng contract.
- S4: customer2 không đọc được booking Linh và không thấy nó trong danh sách.
- S4: Staff được giao việc xem được chi tiết; staff3 không được giao thì bị chặn.
- Không token/token không hợp lệ/tài khoản bị khóa bị từ chối.
- S1: injection-like values trong tham số phù hợp không mở rộng kết quả, thay đổi dữ liệu hoặc gây 500.
- URL encoding hỏng trả 400.
- Tạo app/server mới dùng cùng DB vẫn đọc được booking đã tạo.

D. Test R2/R3/S1/S4 đặt ID ở đầu tên test. Mỗi nhóm refusal có positive control thành công, tránh endpoint chưa tồn tại cũng làm test pass.

E. Chạy test đỏ, xác nhận thất bại vì nguyên nhân dự kiến, commit test đỏ trước code triển khai.

F. Triển khai để test pass. Không sửa/xóa/skip hoặc làm yếu test, contract hay seed để che lỗi code.

G. Nếu cần sửa test do lỗi setup hoặc requirement hợp lệ, nêu rõ lý do, ghi log và commit riêng; không dựng lại lịch sử.

H. Chạy toàn bộ npm test trên Node 22. Kiểm tra:
- git diff -- server/test và các test untracked.
- git diff --check.
- Không còn .skip, .only hoặc todo.
- Đóng sạch pool/server/timer; test không cần Internet.

I. Commit code triển khai riêng sau khi kiểm tra pass.

7. Giới hạn và thay đổi contract/schema

- Không sửa client/, client/dist/, mock/, auth, catalog, schedule, chat, schema/migrations, seed hoặc file quy tắc ngoài phạm vi được nêu.
- Nếu gặp thiếu dữ liệu/schema hoặc mâu thuẫn contract, báo cụ thể và tiếp tục phần độc lập có thể làm; không hard-code response hoặc tự mở rộng phạm vi.
- Nếu xác định cần sửa contract, giải thích lý do, cập nhật Changes và commit contract riêng trước test/code liên quan.
- Không tự thêm endpoint.
- Không push, amend, reset, stash hoặc viết lại lịch sử.

Kết thúc, báo bằng tiếng Việt:
1. Endpoint và file đã triển khai.
2. Quy tắc tạo booking, tính tiền và phân quyền.
3. Kết quả baseline, test đỏ và test cuối.
4. Kết quả concurrency, rollback và đọc lại dữ liệu sau restart/app recreation.
5. Hash commit contract nếu có, test đỏ và triển khai.
6. Mọi thay đổi test sau commit đỏ.
7. File còn chưa commit.
8. Hạn chế hoặc phần chưa kiểm chứng.

Mục tiêu của task: từ fresh seed, Linh gửi inquiry → Thảo đề xuất → Linh đồng ý → Thảo tạo GS-1024 Chờ cọc 30%, đúng lịch/giá, đọc lại được và dữ liệu còn sau restart. Dừng sau phần này, chưa triển khai thanh toán.

Đối chiếu contract 05/06 và response của GET booking:
1. Booking Chờ cọc 30% có thể đã nhận cọc nhưng chưa giữ được lịch do tài nguyên bị chiếm. Response phải thể hiện đúng depositPaid và depositHeldReason theo contract, không suy trạng thái thanh toán chỉ từ trạng thái booking.
2. Khoản thu sau hạn cần được phân biệt với tiền đã áp dụng cho booking; không được tự cộng vào cọc hoặc phần 70% đã thanh toán.
3. Kiểm tra GET chi tiết booking có đủ dữ liệu để Admin xem số tiền nhận sau hạn và ghi chú hoàn tiền ngoài hệ thống hay chưa.

Nếu contract đã quy định rõ, triển khai đúng trong phạm vi GET booking và bổ sung test bằng dữ liệu test có kiểm soát.

Nếu contract chưa đủ:
- Nêu rõ field/ngữ nghĩa còn thiếu và đề xuất thay đổi cụ thể.
- Nếu chỉ cần làm rõ dữ liệu đã được contract 06 xác định, cập nhật contract liên quan và Changes, rồi commit contract riêng trước test/code.
- Nếu cần quyết định sản phẩm mới hoặc thay đổi schema/seed, báo lại trước khi triển khai phần phụ thuộc; tiếp tục các phần độc lập.

Không triển khai checkout, callback, hoàn tiền hoặc giao diện trong task này. Không tạo giao dịch thành công giả qua API. POST booking mới vẫn có trạng thái Chờ cọc 30%, chưa nhận tiền và chưa giữ tài nguyên.

## Prompt 13:
Triển khai riêng checkout và xem phiên thanh toán của GradStudio PA#4 theo contract 06. Làm tuần tự theo test-first, không dùng sub-agent.

1. Đọc và kiểm tra trước khi sửa

- Đọc AGENT.md và các hướng dẫn áp dụng trong repository.
- Đọc GradStudio-final-project-brief.md, PA4-rubric-express-back-end.md, docs/api/README.md và toàn bộ docs/api/06-payments.md.
- Đọc các phần liên quan trong contract 05 về giá, paymentSummary, held deposit và điều kiện thanh toán 70%.
- Kiểm tra auth, booking, schema payment_sessions/payment_evidence, seed, configuration module và test resolver hiện có.
- Kiểm tra git status, lịch sử commit và baseline.
- Giữ nguyên thay đổi có sẵn của người dùng; checkpoint đúng phạm vi theo AGENT.md. Không dùng git add . để gom thay đổi.
- Không đọc/in nội dung secret ra terminal hoặc đưa credentials vào log.

2. Phạm vi

Chỉ triển khai:
- POST /api/payments/checkout
- GET /api/payments/{sessionId}

Được bổ sung helper VNPay, config, route/service/data access và test cần thiết cho hai endpoint.

Checkout phải hỗ trợ cả deposit và final theo contract, dù luồng kiểm tra chính bắt đầu từ cọc. Có thể dùng fixtures đã seed để kiểm tra final; không cần triển khai chọn ảnh hoặc công việc Staff trong task này.

Chưa triển khai:
- POST /api/payments/callback.
- IPN/webhook, querydr hoặc refund API.
- Xác nhận cọc, giữ tài nguyên, tạo task/reminder.
- Đổi/hủy booking, frontend hoặc API nghiệp vụ khác.

3. Cấu hình và nguồn tham chiếu VNPay

- VNPay sandbox PAY 2.1.0, giữ thiết kế đã chọn trong contract.
- Đọc credentials qua module cấu hình tập trung:
  VNP_TMN_CODE
  VNP_HASH_SECRET
  VNP_URL
  VNP_RETURN_URL
- Dùng sandbox URL và return URL đã quy định:
  https://sandbox.vnpayment.vn/paymentv2/vpcpay.html
  http://localhost:4173/payment/vnpay-return
- Không tin return URL, merchant, số tiền, thời hạn hoặc trạng thái do client gửi.
- Không hard-code credentials hoặc dùng khóa fallback.
- Thiếu/sai cấu hình gateway phải trả lỗi an toàn theo contract, không phát URL giả và không để lại phiên thanh toán dở.
- Không làm hỏng các API không liên quan chỉ vì môi trường chưa cấu hình gateway, trừ khi contract có yêu cầu startup khác.
- Nếu cần xác minh chi tiết kỹ thuật VNPay, đọc nguồn chính thức được contract dẫn và ghi rõ kết quả; không âm thầm thay đổi protocol của contract.
- Không đăng ký tài khoản, dùng credentials công khai trên mạng hoặc giao dịch tiền thật.
- Không yêu cầu tôi gửi secret vào chat; credentials thực tế chỉ được đặt trong server/.env cục bộ.

4. POST /api/payments/checkout

Auth và nghiệp vụ:
- Chỉ active Customer sở hữu booking được tạo checkout.
- Validate body, phase và các trường theo đúng contract; unknown/server-controlled overrides xử lý theo README.
- Booking không tồn tại trả 404; không có quyền trả đúng 403; thiếu/sai token trả 401.
- Số tiền lấy từ booking đã lưu, không tính lại từ catalog hiện tại và không nhận tiền từ client.
- Deposit chỉ được tạo khi booking và khoản cọc đáp ứng contract.
- Final chỉ được tạo khi booking đã xác nhận, đã trả cọc, photography hoàn thành và có danh sách ảnh chọn hợp lệ.
- Chặn trả lại phase đã thanh toán.
- Khoản cọc đang bảo lưu hoặc evidence cần đối soát phải chặn thu lại theo contract, kể cả khi booking paid flags chưa được áp dụng.
- Không suy ra “đã trả tiền” chỉ từ session status.

Phiên đang chờ và hết hạn:
- Tuân thủ chính xác giới hạn active session của contract 06 và schema hiện có.
- Nếu đã có phiên Chờ thanh toán còn hạn, trả 409 PENDING_PAYMENT_BLOCK cùng thông tin hết hạn theo contract; không tạo thêm ID/row.
- Không tự trả 201 với một phiên mới hoặc thay thế phiên cũ còn hạn.
- Hết hạn dùng thời gian thật và điều kiện now >= expiresAt.
- APP_NOW không quyết định hoặc kéo dài thời hạn thanh toán.
- Nếu cần chuyển phiên cũ sang timeout để tạo phiên mới, làm đúng contract trong transaction, giữ lịch sử và không thay đổi booking money.
- Đóng tab, mất kết nối hoặc chưa có browser return không phải bằng chứng gateway báo thất bại.
- Kết quả hủy/thất bại chỉ được xác nhận qua callback xác minh ở task sau.

Tạo phiên:
- Lưu session và provider reference duy nhất, expected amount, phase, merchant, currency, order info, deadline và các field cần thiết theo contract trước khi trả URL.
- Mỗi lần thử mới có session ID/providerTxnRef mới.
- Dùng transaction/booking lock phù hợp để hai checkout đồng thời không tạo hai active session hoặc gây constraint-error 500.
- Đọc lại eligibility sau khi lấy lock, tránh quyết định dựa trên dữ liệu cũ.
- Tránh lock order xung đột với chat/booking và thiết kế callback tương lai; ghi lại thứ tự khóa.
- Không giữ transaction mở qua thao tác người dùng trên trang VNPay.
- Lỗi tạo URL/lưu dữ liệu phải rollback đúng phạm vi; không để lại active session không sử dụng được.

VNPay URL:
- Các field, canonicalization và HMAC-SHA512 đúng contract 06.
- VNPay wire amount = số tiền integer VND của session × 100; tính chính xác, không dùng phép tính gây mất precision.
- Validate giới hạn wire amount/provider fields trước khi ghi phiên.
- CreateDate/ExpireDate dùng thời gian thật, định dạng GMT+7; expiry lưu trong DB phải khớp hạn gửi VNPay.
- Tuân thủ cửa sổ 15 phút đang được contract chọn.
- Encode đúng dấu cách, dấu cộng, phần trăm và tiếng Việt.
- Không đưa VNP_HASH_SECRET hoặc dữ liệu nội bộ vào URL/JSON/log.
- Xử lý request IP theo contract và cấu hình proxy thực tế; không tự tin mọi X-Forwarded-For do client gửi.
- Response đúng status, field names, nullability và các provider/reconciliation fields trong contract.

5. GET /api/payments/{sessionId}

- Chỉ active owner Customer hoặc active Admin được phép xem.
- Không cho Staff/Superadmin truy cập nếu contract không cho.
- Validate sessionId, gồm URL encoding hỏng → 400 theo error envelope.
- Session không tồn tại → 404; sai owner → phản hồi theo contract.
- Trả trạng thái persisted/derived theo contract, không tin query/browser status.
- Phiên pending còn hạn không bị đánh dấu thành công hoặc thất bại.
- Phiên chưa xử lý đã hết hạn hiển thị Thất bại/timeout đúng contract; không gia hạn session hoặc tự tạo kết quả gateway.
- Phiên đã xử lý/reconciliation vẫn giữ kết quả sau expiry và sau restart.
- Trả bookingStatus và depositHeldReason đúng dữ liệu có thật.
- Không thay đổi booking status, paid flags, resource reservation, task, selection hoặc reminder.
- Không trả secret, signed raw query hoặc các field ngoài allowlist contract.

6. Test-first bắt buộc

A. Chạy baseline toàn bộ npm test bằng Node 22, ghi kết quả thật.

B. Viết HTTP tests với Express và PostgreSQL thật:
- Tự chuẩn bị schema/fixtures trên DB test riêng.
- Dùng resolver DATABASE_URL hiện có; không ép tên database của máy chấm có hậu tố _test.
- Không seed/reset database development.
- Dùng controlled gateway credentials riêng cho test.
- Test checkout không được gọi Internet hoặc yêu cầu credentials sandbox thực tế.

C. Bao phủ ít nhất:
- Deposit checkout hợp lệ: đúng amount, phase, session/reference, fields và URL.
- Final checkout hợp lệ bằng fixture có đủ điều kiện.
- Chặn final trước khi photography hoàn thành hoặc trước khi chọn ảnh.
- Gửi tiền/owner/status/return URL giả không override dữ liệu server.
- Giá catalog thay đổi không đổi amount của booking đã snapshot.
- Thiếu token, sai role, sai owner, account inactive và session không tồn tại.
- Body/path sai kiểu, phase sai, missing fields và URL encoding hỏng.
- Credentials gateway thiếu không tạo phiên hoặc URL giả, không lộ secret.
- Checkout URL có checksum đúng theo vector/expected canonical string độc lập; không chỉ dùng chính helper production để tính expected.
- Encoding tiếng Việt, dấu cách, dấu cộng và phần trăm.
- Thời gian gửi VNPay khớp createdAt/expiresAt đã lưu; APP_NOW quá khứ/tương lai không kéo dài checkout.
- Một phiên pending chưa hết hạn chặn lần tạo tiếp theo; lỗi có thời điểm hết hạn.
- Hai checkout đồng thời chỉ có một active session, kết quả hợp lệ theo contract, không 500.
- Phiên timeout cho phép thử mới theo contract, giữ lịch sử và reference mới.
- Phase đã trả tiền, cọc bảo lưu và evidence cần đối soát chặn charge lại.
- GET owner/Admin đúng response; người không có quyền bị chặn.
- GET timeout không làm thay đổi booking money.
- Completed/reconciliation session không bị biến thành timeout sau expiry.
- Rollback khi insert/update bị cưỡng bức lỗi, không để lại trạng thái dở.
- Checkout và GET không tạo tài nguyên/công việc/reminder hoặc tự đánh dấu booking paid.
- App/pool recreation vẫn đọc được session cũ.
- S1 injection-like parameters không mở rộng quyền/dữ liệu hoặc gây 500.

D. Tên test dùng R3/R8/S1/S4 khi phù hợp. Mỗi nhóm refusal phải có positive control thành công.

E. Chạy test đỏ, xác nhận thất bại đúng nguyên nhân rồi commit test riêng trước implementation.

F. Triển khai để test pass. Không sửa/xóa/skip hoặc làm yếu assertion, contract hay seed để che lỗi code.

G. Nếu test setup có lỗi, báo rõ, sửa và commit riêng; ghi log trung thực.

H. Chạy toàn bộ npm test trên Node 22, git diff --check, kiểm tra git diff -- server/test và test untracked. Không để .skip/.only/todo hoặc pool/server/timer chưa đóng.

I. Commit implementation riêng sau khi kiểm tra đạt.

7. Giới hạn thay đổi

- Không sửa auth, catalog, chat, schedule, schema/migrations, seed, client/, mock/ hoặc dependencies ngoài nhu cầu đã được cho phép.
- Có thể đọc booking/payment data và bổ sung query/helper cần thiết trong phạm vi payment.
- Nếu schema/contract không đủ, báo chính xác điểm thiếu; không dùng bộ nhớ thay persistence hoặc tự mở rộng schema.
- Nếu cần sửa contract, giải thích lý do, thêm Changes và commit contract riêng trước test/code liên quan.
- Không push, amend, reset, stash hoặc viết lại lịch sử.
- Giữ thay đổi có sẵn server/.env.example; chỉ stage hunk do task này tạo nếu cần commit cấu hình mẫu.
- Mọi biến server đọc phải được liệt kê trong .env.example và BACKEND.md; không lưu secret thật.

8. Tài liệu và kết quả

- Ghi nguyên prompt thực tế vào brief.md theo thứ tự, không trùng.
- Cập nhật AI-LOG.md dưới PA#4: yêu cầu, thay đổi, lỗi thật/cách kiểm tra/sửa, tests và commit.
- Cập nhật BACKEND.md về checkout, GET session, biến cấu hình, thời gian và lock order.
- Để tài liệu ngoài commit implementation để tôi review riêng.
- Phân biệt test local với bằng chứng sandbox: URL có chữ ký từ test key không chứng minh thanh toán VNPay thật thành công.
- Vì callback chưa triển khai, không tuyên bố hoàn thành R4/R8 hoặc toàn luồng thanh toán.
- Không tự điều hướng/mở browser checkout trong task này.

Kết thúc, báo bằng tiếng Việt:
1. Endpoint/file đã triển khai.
2. Cách tính amount, ký URL, quản lý deadline và chặn checkout trùng.
3. Kết quả baseline, test đỏ và test cuối trên Node 22.
4. Kết quả concurrency, rollback và persistence.
5. Hash commit contract nếu có, test đỏ và implementation.
6. Thay đổi test sau commit đỏ, nếu có.
7. File chưa commit.
8. Credentials/bằng chứng sandbox còn thiếu và các phần chưa kiểm chứng.

Dừng sau checkout và GET session. Chưa triển khai callback hoặc xác nhận booking.

## Prompt 14:
Triển khai POST /api/payments/callback cho GradStudio PA#4 theo contract 06, gồm xác minh kết quả VNPay, xử lý thanh toán đúng một lần và xác nhận booking sau cọc — R4/R8.

Làm tuần tự, test-first, không dùng sub-agent.

1. Đọc và kiểm tra trước khi sửa

- Đọc AGENT.md và các hướng dẫn áp dụng trong repository.
- Đọc brief sản phẩm, rubric PA#4, docs/api/README.md và toàn bộ docs/api/06-payments.md.
- Đọc các phần liên quan trong contracts 03, 04, 05, 07, 08 và 09, đặc biệt lifecycle booking, công việc, reminder, đổi lịch và payment reconciliation.
- Kiểm tra code auth, chat, schedule, booking, checkout/session lookup, cấu hình VNPay, schema/seed và tests hiện có.
- Kiểm tra git status/history; giữ nguyên thay đổi có sẵn của người dùng.
- Checkpoint đúng phạm vi theo AGENT.md; không dùng git add . để gom thay đổi.
- Chạy baseline toàn bộ test bằng Node 22 và ghi kết quả thực tế.
- Nếu PostgreSQL dừng, kiểm tra và khởi động lại container có sẵn; không tạo lại container hoặc reset database development.

2. Phạm vi

Triển khai:
- POST /api/payments/callback.
- Helper phân tích raw query, xác minh chữ ký/binding.
- Transaction ghi nhận kết quả thanh toán.
- Xác nhận cọc, giữ tài nguyên, tạo công việc và tạo bản ghi reminder khi đủ điều kiện.
- Xử lý kết quả final payment theo contract vì callback dùng chung cho cả deposit/final.

Không triển khai:
- IPN/webhook, querydr, refund API.
- API chọn ảnh, upload, cập nhật công việc, đổi/hủy hoặc giao/nhận ảnh.
- Lệnh gửi email/reminder runner.
- Thay đổi frontend hoặc UI mô phỏng kết quả.
- Endpoint test-only cho phép tự đánh dấu thanh toán thành công.

3. Tuân thủ chính xác contract callback

- Request/response, status code, error code, thứ tự validation và các trường provider/reconciliation phải theo contract 06.
- Đây là JSON endpoint nhận browser return, không phải VNPay IPN.
- Chỉ active Customer sở hữu session/booking được xử lý.
- Dùng auth hiện có; không tin customerId, bookingId, phase, amount hoặc status do client tự khai.
- Nhận vnpayReturnQuery nguyên bản, không có dấu ? đầu.
- Không chuyển raw query thành object theo cách làm mất duplicate keys hoặc thay đổi dữ liệu đã ký.
- Resolve session từ providerTxnRef đã được kiểm tra theo contract.
- Không thêm query/body field hoặc thay đổi response shape ngoài contract.

4. Phân tích và xác minh chữ ký

- Đọc kỹ quy tắc incoming trong contract; không tái sử dụng helper outgoing một cách mù quáng.
- Decode form query đúng một lần: dấu + là space, %2B là dấu cộng.
- Chặn malformed percent encoding, UTF-8 hỏng và duplicate decoded keys.
- Chặn field không được phép trên return route theo contract.
- Giữ nguyên giá trị rỗng của optional return fields khi tính chữ ký.
- Không trim hoặc đổi chuỗi số thành number trước hashing.
- Canonicalize đúng thứ tự tên và encodeURIComponent/space→+ của VNPay PAY 2.1.0.
- Chỉ loại đúng checksum fields được contract quy định.
- HMAC-SHA512; kiểm tra định dạng/độ dài rồi so sánh digest bằng constant-time comparison.
- Không cho field từ client lựa chọn thuật toán yếu hơn.
- Không lộ secret, raw signed query, digest tính lại hoặc lỗi nội bộ.

Kiểm tra binding theo contract:
- Merchant.
- Reference/session.
- Expected amount bằng wire amount integer VND ×100.
- Currency và các field yêu cầu khác.
- Provider transaction ID và tính duy nhất theo quy tắc contract.
- Hai result codes phải được xử lý đúng, không dùng OR để coi một mã 00 là thành công.

Không tự suy diễn tất cả kết quả khác 00 thành thất bại thông thường:
- Chú ý provider-review/suspicious/reversal và incomplete.
- Theo đúng bảng outcomes/reconciliation và validation precedence trong contract.

5. Idempotency và transaction

- Dùng dữ liệu PostgreSQL bền vững, không dùng Map/array trong memory để nhớ giao dịch đã xử lý.
- Tuân thủ lock order hiện có: owner → booking → session; xem kỹ các transaction liên quan để tránh deadlock.
- Khi cần giữ nhiều resources, khóa theo thứ tự ID cố định.
- Đọc lại trạng thái cần thiết sau khi chờ khóa.
- Không giữ khóa database trong lúc người dùng thao tác tại cổng.
- Không gọi network bên ngoài trong transaction giữ tài nguyên nếu không được thiết kế rõ ràng.

Replay:
- Kết quả giống hệt đã được xác minh và xử lý phải trả response đã lưu theo contract.
- Kiểm tra replay đã xử lý trước việc từ chối do thời hạn hiện tại.
- Replay sau expiry hoặc app/server recreation không tạo thêm evidence, tiền, reservation, task hoặc reminder.
- Kết quả đã ký nhưng xung đột với processed result/binding phải trả lỗi đúng contract, không 500.
- Provider transaction được dùng lại cho session khác không được settlement lần hai.
- Request đồng thời chỉ áp dụng kết quả một lần.

Rollback:
- Nếu lỗi trong quá trình ghi booking/evidence/reservation/task/reminder, rollback toàn bộ thay đổi của transaction.
- Không để trạng thái “đã trả tiền” nhưng thiếu các bản ghi cần thiết do ghi nửa chừng.

6. Cọc thành công — R4

Với kết quả cọc hợp lệ, đúng hạn và booking còn đủ điều kiện:
- Ghi capture/evidence và applied payment theo contract.
- Kiểm tra lại tất cả người/phòng bằng logic schedule hiện có.
- Việc kiểm tra cuối cùng phải diễn ra sau khi lấy resource locks phù hợp; không dùng snapshot cũ trước khi chờ khóa.
- Booking khác chỉ chờ cọc không chặn tài nguyên.

Nếu tài nguyên vẫn trống:
- Booking chuyển Đã đặt lịch.
- Tạo đúng reservation theo từng segment makeup/shoot.
- Tạo đúng công việc và trạng thái khóa theo contract 08.
- Editing task có ngày chụp, thời gian/địa điểm null theo contract.
- Tạo đúng một reminder occurrence hiện tại, tính từ milestone sớm nhất và cài đặt nhắc trước trong DB.
- Không gửi SMTP trong nhiệm vụ này; chỉ lưu dữ liệu để reminder runner sau này sử dụng.

Nếu tài nguyên đã bị chiếm:
- Booking giữ Chờ cọc 30%.
- Cọc được ghi nhận/bảo lưu theo contract.
- Expose đúng depositPaid/depositHeldReason qua các API hiện có.
- Không giữ slot, tạo task hoặc reminder.
- Checkout hiện có phải chặn thu cọc lại.

Hai booking khác nhau cùng tranh người/phòng:
- Chỉ một booking được xác nhận giữ tài nguyên.
- Booking thua giữ trạng thái và tiền đúng quy tắc bảo lưu cọc.
- Không có double booking hoặc constraint-error 500.

7. Final payment, failure và reconciliation

Final payment:
- Áp dụng điều kiện booking/deposit/photography/selection theo contract.
- Khi callback xử lý, đọc danh sách ảnh mới nhất đã lưu, không dùng snapshot từ lúc checkout.
- Thành công thì ghi nhận remainingPaid và khóa lựa chọn theo cơ chế contract/schema.
- Booking vẫn Đã đặt lịch cho đến bước nhận ảnh.
- Không tự hoàn thành booking hoặc tạo lại reservations/tasks/reminders.

Failure/cancel:
- Chỉ kết quả đã xác minh mới được đổi payment session.
- Đóng tab, mất kết nối hoặc chưa có browser return không được coi là verified cancellation.
- Không thay đổi booking money/resources/jobs/reminders khi failure/cancel thông thường.

Late/ineligible captures:
- Theo chính xác contract 06 cho tiền nhận sau expiry, booking bị hủy hoặc phase không còn hợp lệ.
- Lưu bằng chứng và reconciliation phù hợp.
- Không tự áp tiền vào paid flags, hồi sinh booking hoặc giữ slot.
- Không tạo API hoàn tiền.
- Không ghi đè expected amount bằng actual received amount.
- Không cho thu lại cùng phase khi captured funds/provider-review còn cần đối soát.
- Kết quả giả hoặc checksum sai không được tạo evidence tài chính.
- Phân biệt rõ những refusal được phép lưu audit theo contract với refusal phải giữ nguyên mọi dữ liệu.

8. Thời gian và cấu hình

- JWT và payment creation/processing/expiry dùng thời gian thật.
- APP_NOW chỉ dùng cho timestamps/quy tắc nghiệp vụ booking/task/reminder theo quy tắc dự án.
- Không dùng provider PayDate để vượt qua deadline.
- Không kéo dài expiry khi restart hoặc đổi APP_NOW.
- Dùng cấu hình VNPay qua module env hiện có; mọi biến mới nếu thật sự cần phải được giải thích và khai báo trong .env.example.
- Không đọc/in secret thật ra terminal, log hoặc chat.
- Không commit .env, marking.env hoặc credentials.
- Không dùng public demo merchant credentials làm bằng chứng tích hợp.

9. Test-first bắt buộc

Viết HTTP tests với Express và PostgreSQL thật:
- Tự chuẩn bị dữ liệu trên database test riêng, chạy trên DB trống, không cần seed thủ công.
- Tạo booking/session qua API khi endpoint đã có.
- Fixture có kiểm soát được phép dùng để chuẩn bị tình huống đặc biệt; ghi rõ.
- Dùng test key riêng và bộ tạo signed return trong tests; không tạo fake-success endpoint.
- Bộ tạo expected signature/test oracle phải độc lập với production verifier, không dùng chính verifier để chứng minh nó đúng.

Bao phủ ít nhất:
- R8 valid deposit callback trên session do checkout tạo.
- R4 tài nguyên trống → xác nhận, đúng reservation/task/reminder.
- R4 slot bị chiếm sau checkout → bảo lưu cọc, không giữ slot và không thu lại.
- R4 hai booking tranh cùng tài nguyên đồng thời.
- Replay cùng kết quả, gồm sau expiry và app/pool recreation.
- Callback giống nhau đồng thời chỉ có một lần tác động.
- Provider transaction reuse và conflicting signed result.
- Missing/wrong signature, tampered amount/merchant/reference.
- Duplicate decoded keys, bad percent/UTF-8, unknown fields, optional empty fields và encoding +/%2B/%25.
- Sai/thiếu token, account inactive, foreign customer và role không được phép.
- Cả hai result codes, verified failure/cancel, incomplete và review/reversal.
- Late/ineligible capture và việc tách reconciliation khỏi booking paid money.
- Final callback đủ điều kiện; không đủ điều kiện; dùng selection mới nhất.
- Forced DB failure rollback toàn bộ.
- Response allowlist không lộ secret/raw query.
- Không thay đổi các API cũ ngoài những tác động nghiệp vụ được yêu cầu.

Quy trình:
1. Chạy baseline.
2. Viết test, chạy để thấy đỏ đúng nguyên nhân.
3. Commit test đỏ trước code.
4. Triển khai.
5. Không sửa/xóa/skip/làm yếu test, contract hoặc seed để che lỗi.
6. Nếu test oracle/setup thực sự sai, báo nguyên nhân và sửa trong commit riêng, giữ bằng chứng trung thực.
7. Chạy toàn bộ npm test bằng Node 22.
8. Kiểm tra git diff -- server/test, test untracked, git diff --check và không còn .skip/.only/todo.
9. Commit code riêng sau khi test pass.

10. Giới hạn và contract changes

- Không sửa frontend, mock, dependency, schema/seed hoặc API ngoài phạm vi.
- Nếu thiếu schema hoặc có mâu thuẫn thật sự, nêu cụ thể; tiếp tục phần độc lập có thể làm, không tự hard-code.
- Nếu cần sửa contract, giải thích lý do, cập nhật Changes và commit contract riêng trước test/code liên quan.
- Không push, amend, reset, stash hoặc dựng lại lịch sử.

11. Bằng chứng sandbox và tài liệu

- Test key/local signed return chỉ chứng minh logic, không chứng minh thanh toán VNPay thật.
- Nếu chưa có sandbox credentials được cấu hình thì vẫn hoàn tất code/tests độc lập và ghi rõ phần chưa kiểm chứng.
- Nếu có thể kiểm chứng sandbox, dùng đúng môi trường sandbox và hướng dẫn/test account chính thức; không dùng thanh toán thật.
- Ghi rõ những gì đã quan sát; không gọi một URL được ký bằng test key là giao dịch thành công.

Cập nhật:
- BACKEND.md: callback, lock order, idempotency, outcomes/reconciliation, R4/R8 checks và giới hạn bằng chứng.

Kết thúc, báo bằng tiếng Việt:
- Endpoint và file đã triển khai.
- Cách verify, chống replay và chống double booking.
- Cách xử lý free slot/held deposit/final/failure/late capture.
- Kết quả baseline, test đỏ và test cuối.
- Hash commit contract nếu có, test đỏ, correction nếu có và triển khai.
- Mọi thay đổi test sau commit đỏ.
- File chưa commit.
- Sandbox thật đã kiểm chứng những gì và còn thiếu gì.

Dừng sau callback/settlement; chưa chuyển sang frontend, gửi email hoặc API nghiệp vụ khác.

## Prompt 15:
Chỉnh frontend GradStudio chạy mặc định tại cổng 4173 để đồng nhất origin khi thử VNPay sandbox và môi trường chấm PA#4.

Trước khi sửa:
- Đọc AGENT.md và các hướng dẫn áp dụng.
- Kiểm tra git status, client/package.json, client/vite.config.js và tài liệu hướng dẫn chạy.
- Giữ nguyên mọi thay đổi có sẵn của người dùng; không dùng git add . để gom chúng vào commit.
- Không dùng sub-agent.

Phạm vi:
1. Cấu hình Vite dev server:
   - port: 4173
   - strictPort: true
2. Cấu hình Vite preview:
   - port: 4173
   - strictPort: true
3. Giữ proxy /api tới backend localhost:3001 và giữ các cấu hình/plugin khác đang có.
4. Giữ frontend gọi API bằng đường dẫn tương đối /api.
5. Cập nhật hướng dẫn chạy liên quan để người dùng mở http://localhost:4173.

Yêu cầu:
- Nếu cổng 4173 đang bận, báo lỗi rõ; không tự chuyển sang cổng khác.
- Không tự dừng process đang chiếm cổng.
- Dev và preview dùng cùng cổng nên không chạy đồng thời; ghi rõ điều này trong hướng dẫn.
- Không sửa backend, contracts, server/.env, server/.env.example, schema/seed hoặc dependencies.
- Không triển khai thanh toán frontend trong task này: chưa sửa BookingCheckout, chưa thêm route VNPay return hoặc thay luồng /payment/test.
- Không đổi nơi lưu token hay logic đăng nhập.
- Ghi chú rằng phiên đăng nhập ở localhost:5173 không được chia sẻ với localhost:4173; người dùng cần đăng nhập lại.

Kiểm tra:
- Chạy build frontend bằng npm.cmd trên Windows.
- Kiểm tra cấu hình dev và preview đều dùng 4173/strictPort và giữ đúng proxy.
- Nếu có thể kiểm tra chạy thực tế mà không xung đột process hiện có, xác nhận URL phục vụ là http://localhost:4173 rồi đóng process do chính task tạo.
- Không cần thêm test tự động cho thay đổi cấu hình nhỏ này.
- Chạy git diff --check.
- Không tuyên bố đã tích hợp hoặc kiểm chứng VNPay chỉ từ việc đổi cổng.

Tài liệu và Git:
- Cập nhật AI-LOG.md dưới PA#4 theo quy tắc dự án, không ghi trùng.
- Chỉ commit các thay đổi đúng phạm vi; không gom tài liệu hoặc thay đổi có sẵn chưa được review.
- Không push, amend hoặc viết lại lịch sử.

Kết thúc, báo bằng tiếng Việt:
- File đã sửa.
- Lệnh chạy dev và preview tại cổng 4173.
- Kết quả build và kiểm tra.
- Hash commit nếu đã tạo.
- File còn chưa commit.
- Nhắc rõ đổi cổng chưa làm luồng VNPay trên frontend hoạt động.

## Prompt 16:
Nhiệm vụ: nối phần thanh toán frontend React hiện có với backend Express/VNPay Sandbox đã triển khai. Hoàn thiện luồng thanh toán cọc 30% và phần còn lại 70%, thay thế luồng thanh toán mô phỏng PA#3 trong luồng sử dụng thật.

Chỉ xử lý phạm vi tích hợp thanh toán frontend–backend và tài liệu/test liên quan. Không triển khai thay các API nghiệp vụ còn thiếu. Không dùng sub-agent.

1. ĐỌC VÀ KIỂM TRA TRƯỚC KHI SỬA

Đọc:
- AGENT.md và các file quy tắc áp dụng.
- GradStudio-final-project-brief.md.
- PA4-rubric-express-back-end.md.
- docs/api/README.md.
- docs/api/06-payments.md.
- Các phần liên quan trong docs/api/05-bookings.md.
- BACKEND.md, FRONTEND.md, client/README.md.
- Luồng authentication, protected routes và API helper của client.
- Backend checkout, payment callback, session lookup và settlement.
- Các test payment hiện có.

Kiểm tra git status trước khi làm. Giữ nguyên mọi thay đổi có sẵn của người dùng; không reset, clean, checkout đè hoặc sửa file ngoài phạm vi.

Phân biệt tài liệu yêu cầu với hiện trạng code. Không mặc định tài liệu tiến độ luôn mới nhất. Xác minh tên trường, response và mã lỗi từ contract/code.

Các vị trí đã quan sát trước đây, cần kiểm tra lại:
- client/src/pages/customer/BookingCheckout.jsx đang chuyển đến /payment/test sau khi tạo checkout.
- client/src/pages/customer/TestPaymentPage.jsx đang gửi { sessionId, outcome } theo mock cũ.
- Chưa thấy route xử lý /payment/vnpay-return.
- Backend callback nhận:
  POST /api/payments/callback
  Authorization: Bearer <token>
  JSON: { "vnpayReturnQuery": "<raw query, không có dấu ? đầu>" }

Đây là thông tin định hướng, không thay thế việc đọc mã nguồn hiện tại.

Sau khi đọc, nêu ngắn gọn các điểm cần sửa rồi tiếp tục thực hiện, không dừng chỉ để trình bày kế hoạch.

2. GIỮ CONTRACT VÀ BACKEND ĐÃ CÓ

Ưu tiên sửa frontend để tuân thủ contract hiện hành.

Không:
- Tạo endpoint giả thành công.
- Gửi outcome: success/failed để quyết định thanh toán.
- Tin status=success, số tiền hoặc bookingId trong URL là bằng chứng thanh toán.
- Đưa VNP_HASH_SECRET hoặc cấu hình bí mật vào frontend.
- Thêm QueryDR, IPN/webhook hoặc đổi provider.
- Đổi schema, seed, logic settlement hoặc các test backend để làm tích hợp chạy qua.
- Hard-code dữ liệu đã thanh toán.
- Dùng mock làm bằng chứng hoàn thành.

Nếu phát hiện lỗi backend thật sự cản trở tích hợp:
- Chỉ ra request/response tái hiện và yêu cầu bị vi phạm.
- Nếu sửa được trong contract hiện tại, thêm regression test trước, commit test đỏ, rồi sửa tối thiểu.
- Nếu cần thay đổi contract, giải thích lý do, cập nhật ## Changes và commit contract trước code.
- Không tự quyết định quy tắc sản phẩm còn mơ hồ.

3. TẠO CHECKOUT VÀ CHUYỂN SANG VNPAY

Dùng POST /api/payments/checkout theo contract:
- bookingId lấy từ booking đang xem.
- phase là deposit hoặc final.
- Token lấy từ cơ chế authentication hiện có.
- Không gửi số tiền để điều khiển giá thanh toán.

Sau khi backend trả session.checkoutUrl:
- Điều hướng toàn trang đến URL đó, không dùng React Router để biến nó thành /payment/test.
- Kiểm tra URL hợp lệ, dùng HTTPS và đúng host sandbox VNPay được dự án cho phép trước khi chuyển.
- Không dựng lại URL hoặc thay đổi các tham số đã ký.
- Khóa nút khi request đang chạy để tránh bấm lặp.
- Hiển thị lỗi theo thông báo/mã lỗi backend, không chỉ báo “Có lỗi xảy ra”.

Với PENDING_PAYMENT_BLOCK:
- Không tự tạo lại giao dịch.
- Hiển thị thời hạn nếu backend trả thông tin đó.
- Cho tiếp tục giao dịch còn hạn nếu API/dữ liệu hiện tại hỗ trợ hợp lệ.
- Không phát minh endpoint hoặc lưu checkout URL lâu dài vào localStorage để bù thiếu contract.
- Nếu không thể khôi phục URL từ API hiện có, báo rõ giới hạn và triển khai thông báo trung thực.

Không coi đóng tab hoặc mất kết nối là thanh toán thất bại.

4. TRANG RETURN /payment/vnpay-return

Thêm route đúng với:
VNP_RETURN_URL=http://localhost:4173/payment/vnpay-return

Trang phải:
- Đọc raw query bằng window.location.search.slice(1).
- Không parse rồi serialize lại query trước khi gửi.
- Không loại bỏ, trim, đổi encoding hoặc sửa tham số VNPay.
- Gửi raw query đến POST /api/payments/callback bằng token của khách.
- Để backend quyết định tính hợp lệ và kết quả.
- Có trạng thái đang xác minh, thành công, thất bại và chưa xác minh được.
- Khi thiếu query hoặc query không hợp lệ, hiển thị lỗi rõ ràng, không crash.
- Lấy booking/session/result từ phản hồi backend theo contract để cập nhật và điều hướng; không tin bookingId do người dùng tự thêm vào URL.

Xử lý reload, back/forward, React StrictMode và request lặp:
- Hạn chế gửi lặp không cần thiết ở frontend.
- Vẫn dựa vào idempotency backend để bảo đảm chỉ áp dụng kết quả một lần.
- Không đánh giá giao dịch đã thành công thành thất bại chỉ vì trang được mở lại sau hạn.
- Khi callback trả 409, phân biệt theo error.code; không mặc định mọi 409 là thất bại thanh toán.
- Khi mất mạng/timeout/5xx, hiển thị “chưa xác minh được”, cho thử lại; không tuyên bố tiền chưa bị thu.

5. ĐĂNG NHẬP LẠI KHI TOKEN HẾT HẠN

Kiểm tra cơ chế xử lý 401 và ProtectedRoute hiện tại.

Nếu khách về từ VNPay mà token mất/hết hạn:
- Chuyển đến đăng nhập kèm thông báo.
- Giữ đủ thông tin để trở lại xử lý kết quả sau đăng nhập trong cùng luồng.
- Chọn cơ chế tạm thời tối thiểu phù hợp kiến trúc hiện tại, ví dụ sessionStorage nếu cần.
- Không ghi raw query vào log/analytics hoặc nơi lưu lâu dài.
- Xóa dữ liệu tạm khi đã xử lý xong hoặc người dùng kết thúc luồng.
- Không tạo vòng lặp đăng nhập/callback.
- Không tự tạo checkout mới sau đăng nhập.
- Nếu đăng nhập tài khoản khác chủ booking, hiển thị lỗi quyền từ backend, không cố vượt kiểm tra.

Kiểm tra API helper có tự redirect trước khi trang return kịp lưu thông tin hay không.

6. HIỂN THỊ ĐÚNG KẾT QUẢ NGHIỆP VỤ

Frontend phải hiển thị theo dữ liệu backend:

a) Cọc thành công, lịch còn trống:
- Đã đặt lịch.
- Đã nhận cọc.
- Số tiền và thông tin booking đúng dữ liệu server.

b) Đã nhận cọc nhưng lịch bị chiếm:
- Booking vẫn Chờ cọc 30%.
- Hiển thị rõ đã nhận cọc, số tiền, studio sẽ liên hệ đổi giờ.
- Không cho trả cọc lại.
- Không suy luận chưa trả tiền chỉ từ trạng thái booking.

c) Thanh toán thất bại/hủy đã được backend xác minh:
- Hiển thị lý do.
- Không tự đổi booking thành Đã đặt lịch/Hoàn thành.
- Chỉ cho tạo lần mới khi backend cho phép.

d) Giao dịch hết hạn/nhận sau hạn/cần đối soát:
- Hiển thị theo response và quyền truy cập hiện tại.
- Không cộng tiền nhận sau hạn vào phần đã thanh toán hợp lệ.
- Không tuyên bố hoàn tiền tự động.
- Không hiển thị dữ liệu đối soát nội bộ mà API không cấp cho Customer.

e) Trả 70%:
- Chỉ mở thanh toán theo điều kiện contract và dữ liệu backend.
- Backend vẫn là nơi kiểm tra cuối cùng.
- Sau thành công, tải lại booking/gallery để phản ánh trạng thái mới.
- Không tự đánh dấu booking Hoàn thành chỉ vì trả đủ tiền; bước Nhận ảnh vẫn theo nghiệp vụ.

Không sao chép toàn bộ logic nghiệp vụ backend sang frontend.

7. LOẠI LUỒNG MOCK KHỎI LUỒNG THẬT

- Không cho nút thanh toán thật đi qua /payment/test.
- Không để người dùng chọn “Thanh toán thành công/thất bại” để thay kết quả cổng.
- Có thể giữ mock cũ trong repository nếu phục vụ PA#3, nhưng phải tách khỏi đường đi thật.
- Không sửa mock để giả vờ tích hợp thành công.

8. CẤU HÌNH VÀ CHẠY

- Giữ API tương đối /api.
- Giữ Vite dev/preview ở localhost:4173 với strictPort.
- Kiểm tra proxy /api đến Express thực tế, không vô tình dùng mock.
- Giữ stack React/Vite và thư viện hiện có.
- Không thêm dependency nếu chưa cần; nếu cần thì giải thích và tuân thủ AGENT.md.
- Không đọc/in giá trị secret ra terminal, chat, log hoặc báo cáo.
- Có thể kiểm tra sự hiện diện của biến cấu hình mà không in giá trị.
- Không seed database development hoặc sửa dữ liệu thật để tạo bằng chứng.
- Không dừng tiến trình đang chạy nếu chưa xác định đó là tiến trình do mình tạo.

9. KIỂM TRA

Tuân thủ quy trình test-first và commit trong AGENT.md.
Viết kiểm tra có ý nghĩa cho tích hợp, không thêm test chỉ lặp lại implementation.

Tối thiểu kiểm tra:
- Checkout chuyển đến nguyên URL sandbox hợp lệ.
- URL không hợp lệ/host không được phép bị chặn.
- Raw return query được giữ nguyên.
- Callback gửi đúng body và token.
- Thành công cập nhật dữ liệu đúng.
- Cọc bảo lưu không hiển thị nút cọc lại.
- Hủy/thất bại, sai chữ ký, hết hạn, lỗi mạng và replay được hiển thị đúng.
- 401 có luồng đăng nhập lại và khôi phục return.
- Reload/StrictMode không gây cập nhật tiền nhiều lần.
- Cả deposit và final được nối với đúng phase.

Chạy các lệnh kiểm tra phù hợp:
- Lint frontend.
- Build frontend và cập nhật client/dist/ theo quy tắc repository.
- Test liên quan; nếu sửa backend thì chạy cả npm test trong server trên database test riêng.
- git diff --check.
- git diff -- server/test để phát hiện sửa test ngoài yêu cầu.

Không thêm framework test nặng chỉ để kiểm tra một thay đổi nhỏ. Nếu thiếu hạ tầng test frontend, chọn cách kiểm tra phù hợp với dự án và ghi rõ giới hạn.

Nếu có khả năng dùng trình duyệt:
- Kiểm tra giao diện và Network trên local.
- Chỉ mở checkout sandbox được backend tạo.
- Dùng thông tin thẻ thử từ tài liệu VNPay chính thức hiện hành, không dùng thẻ thật.
- Có thể thực hiện giao dịch thử sandbox nếu có credential hợp lệ và công cụ hỗ trợ.
- Không tuyên bố sandbox thành công dựa trên mock hoặc chữ ký tự sinh.
- Nếu gặp CAPTCHA, OTP cần người dùng xử lý, thiếu credential hoặc không có công cụ trình duyệt, hoàn tất phần code/kiểm tra độc lập trước rồi báo chính xác bước còn cần thao tác.

10. TÀI LIỆU VÀ GIT

Cập nhật đúng phạm vi:
- BACKEND.md: phần kết nối client và bằng chứng/giới hạn sandbox.
- FRONTEND.md hoặc client/README.md: cách chạy và thử luồng VNPay.
- AI-LOG.md dưới ## PA#4: yêu cầu, thay đổi, kiểm tra, lỗi thực tế và cách xử lý.
- brief.md: lưu đúng prompt được giao theo quy tắc dự án.

Không bịa kết quả test, giao dịch, lỗi hoặc lịch sử.
Không ghi đè nội dung đang có của người dùng.
Commit theo workflow dự án; không gộp thay đổi có sẵn vào commit của nhiệm vụ này.
Không push hoặc sửa lịch sử Git.

11. TIÊU CHÍ HOÀN THÀNH

- Nút thanh toán mở VNPay Sandbox thật.
- Return URL được frontend tiếp nhận.
- Backend nhận raw query có chữ ký và token hợp lệ.
- Frontend hiển thị kết quả backend, không tự quyết định thành công.
- Cả cọc và trả 70% đã được nối; điều kiện chưa có API hỗ trợ phải ghi rõ.
- Luồng mock không còn nằm trên đường thanh toán thật.
- Build/lint/test phù hợp thành công.
- Tài liệu phản ánh đúng phần đã xác minh và phần chưa xác minh.

Báo cáo cuối:
1. Những gì đã sửa, kèm file.
2. Các kiểm tra đã chạy và kết quả thật.
3. Đã thử giao dịch sandbox thực tế hay chưa, cho phase nào.
4. Hướng dẫn từng bước để tôi thử trên máy.
5. Vướng mắc hoặc giới hạn còn lại.

Không dừng ở phân tích hay đề xuất; thực hiện phần được giao đến khi hoàn tất hoặc gặp trở ngại cụ thể.

## Prompt 17:
NHIỆM VỤ
Hoàn thiện backend phần G8 theo docs/api/08-staff.md:
1. GET /api/staff/tasks
2. PATCH /api/staff/tasks/{taskId}
3. POST /api/bookings/{bookingId}/previews
4. GET /api/bookings/{bookingId}/previews/{photoId}

Backend hiện có Express, PostgreSQL, migrations/seed, JWT, catalog, schedule, chat, booking create/read và VNPay settlement.

Hoàn thành việc triển khai, kiểm thử, tài liệu và commit trong phạm vi nhiệm vụ này; không chỉ dừng ở đề xuất kế hoạch.

A. ĐỌC VÀ KIỂM TRA TRƯỚC KHI LÀM

Đọc:
- AGENT.md và các instructions áp dụng trong repository.
- GradStudio-final-project-brief.md.
- PA4-rubric-express-back-end.md.
- docs/api/README.md.
- docs/api/08-staff.md.
- Các phần liên quan trong 05-bookings.md và 06-payments.md.
- BACKEND.md.
- Schema, seed, auth middleware, booking projections, payment checkout/settlement và các test hiện có.

Kiểm tra git status. Giữ nguyên thay đổi của người dùng.
Không stage/commit nhầm các thay đổi có sẵn hoặc secrets.
Tuân thủ quy trình checkpoint trong AGENT.md bằng các file thuộc nhiệm vụ và danh tính Git đã cấu hình; không tự đổi tác giả.

Không in nội dung .env, thông tin kết nối có mật khẩu, JWT_SECRET hoặc khóa VNPay ra output.

B. PHẠM VI

Triển khai bốn endpoint trên bằng backend thật và PostgreSQL.
Tái sử dụng kiến trúc routes/middleware/services/data access.

Được cập nhật:
- Backend và test liên quan.
- Cấu hình UPLOAD_DIR trong module cấu hình tập trung.
- Tài liệu và contract khi có thay đổi hợp lệ.
- Migration bổ sung nếu thật sự cần, không sửa migration cũ đã áp dụng.

Chưa triển khai trong nhiệm vụ:
- API chọn ảnh.
- Đổi/hủy booking.
- Giao/nhận ảnh.
- SMTP/reminder runner.
- Quản trị Admin/settings.
- Thay đổi frontend.
- Webhook/IPN/QueryDR.

Không dùng mock để chứng minh backend hoạt động.
Không thay toàn bộ module payment hoặc refactor ngoài phạm vi.
Không thêm package ngoài stack đã được cho phép nếu chưa giải thích và có sự thống nhất theo AGENT.md.

C. API CÔNG VIỆC NHÂN VIÊN

GET /api/staff/tasks:
- Chỉ Staff được gọi.
- Chỉ trả công việc của người đăng nhập.
- Hỗ trợ date và status theo contract.
- Validate ngày lịch thật, enum, query scalar, giá trị lặp và malformed input theo quy ước chung của repository.
- Đúng field, kiểu dữ liệu, null và error envelope.
- Công việc chỉnh ảnh có date cùng ngày chụp; thời gian và địa điểm null theo contract.
- Không ẩn công việc chỉnh ảnh chỉ vì nó đang bị khóa.
- Trả đúng isLocked, lockReason, isBookingCancelled, statusNote.

PATCH /api/staff/tasks/{taskId}:
- Chỉ Staff được giao công việc đó được cập nhật.
- Trạng thái hợp lệ: "Chưa bắt đầu", "Đang làm", "Hoàn thành".
- Cho phép chuyển trực tiếp và chuyển ngược khi không bị khóa.
- Không tự thay đổi trạng thái booking khi cập nhật công việc.
- Không nhận owner, assignee, bookingId hoặc quyền từ body.

Thực hiện các khóa:
1. Booking đã hủy: khóa mọi công việc.
2. Đã trả đủ 70%: khóa Trang điểm và Chụp ảnh.
3. Đã có finalFileUrl: khóa Chỉnh ảnh.
4. Chỉnh ảnh chưa có lựa chọn ảnh không rỗng và chưa trả đủ 70%: giữ khóa theo contract.
5. Khi có phiên thanh toán 70% đang chờ và còn hạn: không cho chuyển Trang điểm hoặc Chụp ảnh khỏi Hoàn thành. Trả 409 và thông báo kèm thời điểm hết hạn.

Lưu ý mục 5 là clarification người dùng cung cấp: khóa cả Trang điểm lẫn Chụp ảnh trong phiên trả 70% còn hạn.
Không bịa link hoặc ngày quyết định product owner.
Nếu contract chưa có quy tắc này, cập nhật contract và ## Changes, ghi rõ nguồn là clarification do người dùng cung cấp, chưa có
public citation; commit trước test/implementation liên quan.
Đối chiếu 05/06 để giữ error code và shape nhất quán.

Payment expiry dùng thời gian thực, không dùng APP_NOW.
Tái sử dụng logic payment state hiện có; không tự coi khoản tiền nhận sau hạn/chưa applied là đã trả đủ booking.

D. UPLOAD PREVIEW THẬT

POST /api/bookings/{bookingId}/previews:
- Chỉ Staff được giao booking.
- Chỉ booking "Đã đặt lịch" được upload.
- Các trạng thái không cho phép trả 409 theo contract.
- Xác thực và kiểm tra quyền trước khi lưu file.
- Dùng Multer.
- Field photos, 1–10 file/request.
- JPEG, PNG hoặc WebP.
- Mỗi file từ 1 byte đến 5 MiB = 5,242,880 bytes.
- Filename 1–120 ký tự theo contract.
- Kiểm tra signature/byte đầu; không tin đuôi file hoặc MIME client.
- Tự sinh tên file lưu trên server.
- Chỉ lưu trong UPLOAD_DIR, ngoài server/src.
- Filename client chỉ là display metadata, không được dùng làm path.
- Lưu đúng bytes đã nhận, không thay bằng ảnh mẫu.
- Response 201 chỉ chứa các ảnh mới thêm.
- Booking GET sau đó trả toàn bộ gallery.

Một batch bị từ chối không được để lại:
- File mới.
- Metadata mới.
- Thay đổi gallery một phần.

Xử lý cleanup khi validate thất bại, multipart lỗi hoặc DB lỗi.
Giữ nguyên các file đã tồn tại trước request.
Giới hạn cả tài nguyên parsing phù hợp; tránh tích toàn bộ batch tối đa trong memory nếu không cần thiết.

E. ĐỌC ẢNH RIÊNG TƯ

GET /api/bookings/{bookingId}/previews/{photoId}:
- Cho Customer chủ booking, Admin và Staff được giao booking.
- Superadmin không tự có quyền xem booking cá nhân.
- Thiếu/sai/hết hạn token: 401.
- Sai role/ownership/assignment: 403 theo contract.
- Ảnh không thuộc booking hoặc không tồn tại: 404 theo contract.
- Validate path và malformed URL encoding.
- Trả đúng bytes và Content-Type image/jpeg, image/png hoặc image/webp.
- Cache-Control: private, no-store.
- Không đưa token vào URL.
- Không expose UPLOAD_DIR bằng express.static.
- Không mở lại đường dẫn /assets/previews không có xác thực.
- Áp dụng cả với ảnh preview do seed tạo.
- Không lộ đường dẫn ổ đĩa hoặc stack trace khi file bị thiếu/lỗi.

Frontend fetch ảnh bằng Bearer/blob sẽ làm ở task sau.
Không sửa frontend trong nhiệm vụ này.

F. NHẤT QUÁN DỮ LIỆU VÀ CONCURRENCY

- Mọi truy vấn dùng parameters, không nối input vào SQL.
- Tái sử dụng transaction/lock conventions hiện có.
- Kiểm tra trạng thái booking/task/payment bên trong transaction phù hợp, không chỉ kiểm tra trước khi ghi.
- Chú ý race giữa cập nhật task và checkout/callback 70%.
- Giữ lock order tương thích với payment hiện tại để tránh deadlock.
- Không để callback trả tiền thành công đồng thời task bị chuyển về trạng thái làm mất điều kiện thanh toán.
- Test rollback và cleanup khi DB write thất bại.
- Không thay seed hoặc payment behavior chỉ để test pass.

G. TEST TRƯỚC, COMMIT THẬT

Làm theo từng nhóm:
1. Staff list/update và task locks.
2. Upload/storage/security.
3. Protected image reads và integration/concurrency.

Mỗi nhóm:
- Viết HTTP test trước.
- Chạy và xác nhận fail vì thiếu hành vi cần triển khai.
- Commit test đang đỏ.
- Sau đó mới viết code và commit phần implementation.
- Không gom toàn bộ test và implementation vào cùng commit.
- Không dựng lại lịch sử test-first sau khi hoàn thành.

Test cần có mã R6/S1/S4/S5 phù hợp ở đầu tên.
Mọi denial test quan trọng phải có success control.
Không dùng 404 của endpoint chưa tồn tại làm bằng chứng phân quyền.

Bao phủ ít nhất:
- Staff chỉ thấy/sửa task của mình; staff3 bị từ chối.
- Customer/Admin/Superadmin không được gọi API chỉ dành cho Staff.
- Token thiếu, sai, hết hạn; account không active.
- Filter date/status đúng và sai, injection-like input, malformed identifiers và body không hợp lệ.
- Chuyển tiến/lùi hợp lệ; từng loại khóa task.
- Phiên 70% còn hạn chặn chuyển ngược; hết hạn/thất bại thì áp dụng lại điều kiện bình thường.
- Task update không tự hoàn thành booking.
- Upload PNG/JPEG/WebP thật và đọc lại đúng bytes.
- File 5,242,881 bytes bị từ chối.
- HTML tên photo.jpg, khai image/jpeg vẫn bị từ chối.
- JPEG thật tên ../../index.js được lưu tên server an toàn.
- Batch có file hợp lệ và không hợp lệ không lưu một phần.
- Sai số lượng/field/file rỗng theo contract.
- Upload sai role/assignment/state không tạo file hoặc metadata.
- Customer owner/Admin/Staff assigned mở ảnh được.
- customer2/staff3/no token không mở được.
- photoId của booking khác không truy cập được.
- Header bảo vệ ảnh và không tồn tại đường public bypass.
- DB failure rollback/cleanup.
- Persistence qua app/pool recreation mà không reseed.

Dùng database test riêng và thư mục upload tạm biệt lập.
Không reset database phát triển.
Test tự tạo dữ liệu, không cần seed thủ công trước.
Nếu cần state mà API ngoài phạm vi chưa hỗ trợ, dùng fixture DB có kiểm soát, ghi rõ giới hạn; không tạo fake payment-success API.

Không sửa/weaken assertion cũ, không .skip/.only/todo.
Sau mỗi phần kiểm tra git diff -- server/test và test mới untracked.

H. TÀI LIỆU VÀ NGHIỆM THU

Cập nhật trung thực:
- BACKEND.md: trạng thái G8, bảng rules/checks, upload limits, quyền đọc ảnh, lệnh kiểm tra và phần còn thiếu.
- AI-LOG.md dưới PA#4: việc thực hiện, lỗi thực sự phát hiện, cách kiểm tra và commit liên quan.
- .env.example nếu thay đổi biến, không ghi secret thật.

Chạy:
- Test mới từng nhóm.
- Toàn bộ npm test trong server/.
- Kiểm tra seed trên database test biệt lập và thư mục tạm.
- Ví dụ độc lập trong docs/api/08-staff.md từ fresh seed.
- Kiểm tra tương thích Node 22 nếu môi trường có sẵn.
- Kiểm tra git diff --check và git status cuối.

Không chạy seed phá dữ liệu development.
Không claim kiểm chứng điều chưa chạy.
Nếu môi trường chặn kiểm tra, ghi rõ command và nguyên nhân.

BÁO CÁO CUỐI
Nêu:
1. Những endpoint/hành vi đã hoàn thành.
2. File chính đã thay đổi.
3. Kết quả test thực tế.
4. Commit test đỏ và commit implementation tương ứng.
5. Contract thay đổi gì và vì sao.
6. Hạn chế hoặc việc còn lại.

Chỉ tuyên bố hoàn thành phạm vi G8 của nhiệm vụ.
Không tuyên bố hoàn thành toàn bộ R6, S4 hoặc PA#4.

## Prompt 18:
MỤC TIÊU

Hoàn thiện tích hợp frontend G8 với Express. Nhân viên được giao có thể xem công việc, cập nhật trạng thái, upload và xem ảnh preview. Khách sở hữu booking có thể mở gallery và xem ảnh cả sau khi reload.

Backend G8 đã triển khai task, upload và đọc ảnh riêng tư theo docs/api/08-staff.md. Màn Staff và Customer hiện đưa photo.url
trực tiếp vào img.src, nên request ảnh không mang JWT.

Giới hạn nhiệm vụ vào tích hợp frontend G8 và tài liệu liên quan. API lưu lựa chọn ảnh, giao/nhận ảnh, thay đổi thanh toán và quản trị thuộc các nhiệm vụ sau. Nếu phát hiện lỗi backend chặn G8, chỉ rõ request và phản hồi thực tế để xác định phần cần sửa riêng.

1. ĐỌC VÀ ĐỐI CHIẾU

Đọc AGENT.md, docs/api/08-staff.md, docs/api/README.md, FRONTEND.md và phần G8/C8 trong BACKEND.md.

Kiểm tra git status và xem:
- client/src/api/apiFetch.js
- client/src/api/useApiResource.js
- client/src/context/AuthContext.jsx và ProtectedRoute.jsx
- client/src/pages/staff/StaffJobsPage.jsx
- client/src/pages/staff/StaffJobDetailPage.jsx
- client/src/pages/staff/StaffPreviewGallery.jsx
- client/src/pages/customer/CustomerGalleryPage.jsx

Làm theo quy trình checkpoint và commit trong AGENT.md, chỉ stage file thuộc nhiệm vụ.
Không commit env, token, ảnh upload hoặc cấu hình bí mật.

2. TẢI ẢNH RIÊNG TƯ QUA API

Tạo một component hoặc hook dùng chung cho Staff và Customer.
Chọn cách tích hợp gọn nhất với API client hiện có.

- Gọi GET /api/bookings/{bookingId}/previews/{photoId} qua đường dẫn tương đối, gửi Authorization: Bearer <token>.
- Giới hạn request ảnh vào route preview cùng origin. Kiểm tra URL trước khi gắn token và không đi theo redirect tới nơi khác.
- Giữ cơ chế xử lý 401 dùng chung của AuthContext, bao gồm bảo vệ phiên mới nếu phản hồi 401 đến muộn từ phiên cũ.
- apiFetch hiện đọc JSON. Nếu bổ sung chế độ trả Blob, chỉ đọc Blob khi request ảnh thành công. API request bình thường và error envelope vẫn được đọc như trước.
- Chấp nhận đúng kiểu ảnh JPEG, PNG hoặc WebP theo contract.
- Dùng URL.createObjectURL để hiển thị bytes ảnh qua img.
- Hủy request khi đổi ảnh, đổi booking, đổi token hoặc unmount. Bỏ qua phản hồi cũ và thu hồi blob URL bằng URL.revokeObjectURL.Khi đổi người dùng, ảnh của phiên trước phải biến mất ngay.
- Giữ trạng thái đang tải, lỗi ảnh và thử lại. 403 hiện lỗi quyền truy cập, 404 hiện ảnh không còn khả dụng. Một ảnh lỗi không làm hỏng cả gallery và không gây vòng lặp tải lại.

Giữ ảnh catalog công khai theo cách hiện tại. Ảnh preview riêng tư phải đi qua API có xác thực. Token chỉ nằm trong header, không nằm trong URL ảnh, log hoặc nội dung hiển thị.

3. TÍCH HỢP CÁC MÀN HÌNH

Staff:
- Kiểm tra danh sách, chi tiết và thao tác cập nhật trạng thái công việc dùng Express thật, có phản hồi rõ khi backend khóa task.
- Giữ multipart FormData với field photos và để trình duyệt tự đặt multipart boundary.
- Khi upload thành công, ảnh mới hiển thị ngay và không bị nhân đôi. Kiểm tra reload vẫn lấy gallery chính xác từ booking GET.
- Hiển thị lỗi 400/413 theo thông tin server trả về. Với 409, hiển thị lý do booking không thể nhận ảnh. Giữ file đã chọn khi lỗi có thể thử lại, xóa input sau khi upload thành công.

Customer:
- Thay chỗ dùng img.src trực tiếp bằng cách tải có xác thực.
- Hiển thị được ảnh seed lẫn ảnh nhân viên vừa tải.
- Giữ layout và hành vi gallery hiện tại. Không tạo dữ liệu giả để mô phỏng API lưu lựa chọn ảnh hoặc nhận ảnh.

4. KIỂM THỬ

Thêm test hồi quy tập trung vào hành vi mới, theo công cụ kiểm thử
frontend hiện có. Ưu tiên:
- Request ảnh đi đúng route với Bearer và đọc bytes ảnh.
- URL ngoài phạm vi bị từ chối trước khi gửi token.
- Phản hồi lỗi vẫn giữ status và error envelope.
- 401 đi qua cơ chế chung, kể cả khi phiên đã thay đổi.
- Request cũ và blob URL được dọn đúng khi đổi người dùng/ảnh hoặc rời trang, nếu kiểm tra được bằng công cụ hiện có.

Chạy test mới, test client hiện có, npm run build và git diff --check.
Nếu phát hiện một kiểm tra đang lỗi từ baseline, ghi rõ bằng chứng.

Kiểm tra trên trình duyệt với Express thật và database kiểm thử:
1. Đăng nhập Tuấn, mở công việc của GS-1027.
2. Đổi trạng thái công việc hợp lệ, rồi upload một ảnh thật.
3. Thấy ảnh mới trên màn Staff, reload và xác nhận ảnh vẫn hiện.
4. Đăng nhập Linh, mở gallery của booking và thấy đúng ảnh.
5. Thử với tài khoản không có quyền và thử phiên hết hiệu lực. Xác nhận ảnh không hiển thị và UI xử lý đúng 403/401.
6. Kiểm tra ảnh seed cũng mở được bằng cùng cách.

Chỉ seed database kiểm thử biệt lập nếu cần. Không reset database phát triển hoặc dừng tiến trình của người dùng. Nếu môi trường chặn browser test, ghi rõ phần đã kiểm tra và phần chưa xác minh.

5. TÀI LIỆU VÀ BÀN GIAO

- Cập nhật FRONTEND.md về route G8, cách tải ảnh, và kết quả kiểm chứng.
- Chỉ cập nhật trạng thái frontend trong BACKEND.md theo bằng chứng thực tế. Giữ rõ API chọn ảnh và giao/nhận ảnh vẫn là phần riêng.
- Lưu prompt thực tế trong brief.md và thêm một entry dưới PA#4 trong AI-LOG.md. Ghi tool, yêu cầu, kết quả kiểm tra và hash đúng.
- Nếu phát hiện lỗi trong quá trình làm, ghi test/request phát hiện, yêu cầu sửa và commit tương ứng. Không bịa lần chạy hay lỗi.
- Đối chiếu git diff -- server/test và trạng thái Git cuối.

Báo cáo cuối ghi các màn hình đã chạy, kết quả test/build, những bước đã thử trên trình duyệt, hash commit và phần còn thiếu.

## Prompt 19:
Hoàn thiện R5 và phần chọn ảnh của G9 bằng endpoint:

PUT /api/bookings/{bookingId}/selected-photos

Khách sở hữu booking chọn ảnh preview, lưu thành công trên giao diện, reload vẫn thấy lựa chọn đã lưu. Luồng checkout 70% hiện có phải nhận được lựa chọn vừa lưu và áp dụng đúng các điều kiện thanh toán.

Phạm vi gồm endpoint, frontend cần thiết để nối endpoint, test và tài liệu. Giao/nhận ảnh, đổi/hủy booking, SMTP, quản trị và thay đổi luồng VNPay nằm ngoài nhiệm vụ này.

1. ĐỌC CODE VÀ KIỂM TRA BASELINE

Đọc AGENT.md, rubric PA#4, docs/api/README.md và phần selected-photos trong docs/api/05-bookings.md. Đọc điều kiện checkout và settlement 70% trong docs/api/06-payments.md.

Kiểm tra:
- Booking router/service/data access và auth middleware hiện có.
- Schema photo_selections, preview_photos và booking projections.
- Payment checkout/settlement, thứ tự khóa hiện tại và cách xác định remainingPaid từ payment evidence.
- CustomerGalleryPage.jsx, BookingCheckout.jsx và frontend API client.
- Các test booking/payment và fixture GS-1023, GS-1025.

Kiểm tra git status và giữ thay đổi của người dùng. Tuân thủ quy trình checkpoint và commit trong AGENT.md. Chỉ stage file thuộc nhiệm vụ. Không để lộ secret hoặc chạy seed trên database phát triển.

2. TRIỂN KHAI API ĐÚNG CONTRACT

Request JSON:
{ "selectedPhotoIds": ["prv_01", "prv_02"] }

Quyền và điều kiện:
- Chỉ Customer sở hữu booking được lưu.
- Token thiếu, không hợp lệ hoặc account inactive trả 401.
- Sai role hoặc sai chủ booking trả 403.
- Booking ID hợp lệ nhưng không tồn tại trả 404.
- Booking phải "Đã đặt lịch" và task Chụp ảnh phải "Hoàn thành". Sai trạng thái trả 409 INVALID_STATE_TRANSITION theo contract.
- Khi khoản 70% đã được áp dụng, trả 409 PHOTO_SELECTION_LOCKED và giữ nguyên lựa chọn. Đối chiếu ví dụ đã trả 70% trong contract.
- Khi checkout 70% đang mở nhưng chưa thanh toán thành công, khách vẫn được thay lựa chọn.
- Khoản nhận sau hạn hoặc khoản chưa áp dụng không được dùng làm bằng chứng remainingPaid.

Validation:
- selectedPhotoIds là mảng chuỗi, mỗi ID hợp lệ, không trùng.
- [] trả 400 PHOTO_SELECTION_EMPTY.
- Vượt editedPhotoLimit của booking trả 400 PHOTO_LIMIT_EXCEEDED.
- ID không tồn tại hoặc thuộc gallery khác trả 400 theo contract, có field error tương ứng. Không nhận giới hạn, quyền hay trạng thái do client tự gửi làm dữ liệu đáng tin.
- Validate path/body theo quy ước chung và giữ error envelope hiện có.

Response thành công 200 có đúng các field: bookingId, selectedCount, editedPhotoLimit, selectedPhotoIds,
remainingPaymentLocked, remainingPaymentLockReason, updatedAt.
3. LƯU NHẤT QUÁN VÀ TÍCH HỢP VỚI THANH TOÁN

- Dùng schema photo_selections hiện có và truy vấn tham số hóa.
- Thay toàn bộ lựa chọn trong một transaction. Giữ thứ tự ID theo request và trả cùng thứ tự trong booking GET.
- Tái sử dụng thứ tự khóa của checkout/settlement. Đọc lại trạng thái, quyền và bằng chứng đã trả 70% sau khi lấy khóa cần thiết.
- Nếu lưu ảnh thắng trước, settlement áp dụng lên lựa chọn mới nhất. Nếu settlement thắng trước, request lưu ảnh trả PHOTO_SELECTION_LOCKED.
- Nếu một thao tác ghi thất bại giữa chừng, giữ nguyên toàn bộ lựa chọn cũ. Không để lại trạng thái xóa hoặc thêm một phần.
- Booking GET và response PUT thống nhất về lựa chọn, timestamp và điều kiện mở thanh toán. Tái sử dụng projection hiện có khi phù hợp.
- Lưu ảnh không đánh dấu đã thanh toán, không hoàn thành booking và không tự chuyển trạng thái công việc Chỉnh ảnh.

4. KIỂM TRA GIAO DIỆN

Tận dụng form trong CustomerGalleryPage.jsx và cơ chế gọi API hiện có.

- Trạng thái nút và lý do khóa phù hợp với dữ liệu booking/task.
- Lưu thành công cập nhật số ảnh đã lưu và điều kiện thanh toán từ server. Reload lấy lại đúng dữ liệu đã lưu.
- Hiện lỗi server trả về. Giữ lựa chọn đang sửa khi lỗi có thể thử lại. Nếu server báo đã thanh toán và khóa lựa chọn, đồng bộ lại dữ liệu để giao diện thể hiện đúng trạng thái.
- Giữ xử lý 401 dùng chung và tránh gửi lặp khi đang lưu.
- Giữ cơ chế tải ảnh preview có Bearer và tải theo vùng nhìn đã triển khai cho G8.

5. TEST TRƯỚC VÀ KIỂM CHỨNG

Viết test HTTP tên bắt đầu bằng R5, dùng PostgreSQL test biệt lập.
Chạy để xác nhận fail đúng lý do, commit test đỏ, rồi viết và commit implementation riêng. Ghi lại hash tương ứng. Kiểm tra diff
server/test sau khi triển khai, giữ nguyên các assertion đã có.

Bao phủ ít nhất:
- GS-1023 lưu ảnh hợp lệ, thay lựa chọn và GET trả đúng dữ liệu.
- Chọn đúng giới hạn được chấp nhận, vượt một ảnh bị từ chối.
- Mảng rỗng, sai kiểu, trùng ID, ảnh không tồn tại, ảnh booking khác.
- Chủ booking thành công. Customer khác, role khác và token không hợp lệ bị từ chối. Các request bị từ chối không thay đổi dữ liệu.
- Booking chưa xác nhận, booking đã hủy hoặc Chụp ảnh chưa hoàn thành.
- GS-1025 đã trả 70% giữ nguyên lựa chọn và trả PHOTO_SELECTION_LOCKED.
- Thay lựa chọn được trong lúc phiên trả 70% đang mở.
- Test đồng thời với settlement, xác nhận cả hai thứ tự hợp lệ.
- Lỗi ghi giữa chừng rollback và giữ nguyên lựa chọn cũ.
- Checkout 70% đọc lựa chọn được lưu qua HTTP endpoint, thay vì chỉ chèn lựa chọn trực tiếp vào database trong ca tích hợp này.

Tái sử dụng fixture và cách kiểm thử callback local hiện có khi phù hợp. Ghi rõ callback ký bằng khóa test chỉ kiểm chứng xử lý local.

Chạy toàn bộ npm test trong server, test frontend liên quan, lint, production build và git diff --check. Nếu có trình duyệt và DB test, đăng nhập Linh, lưu ảnh trên GS-1023, reload, thay lựa chọn và xác nhận checkout 70% mở khi đủ điều kiện. Nêu chính xác các bước đã chạy.

6. TÀI LIỆU VÀ BÀN GIAO

Cập nhật BACKEND.md cho R5 và các bước kiểm tra. Cập nhật FRONTEND.md nếu trạng thái tích hợp hoặc cách sử dụng thay đổi. Lưu prompt thực tế trong brief.md và ghi entry PA#4 trong AI-LOG.md.

Nếu contract cần đổi, giải thích lý do, ghi ## Changes và commit contract trước code. Dùng contract hiện tại làm chuẩn cho nhiệm vụ.

Báo cáo cuối nêu endpoint và màn hình đã hoàn thành, kết quả test, hash test đỏ/implementation, các lỗi thực tế phát hiện và giới hạn kiểm chứng. Chỉ ghi đã chạy VNPay sandbox nếu thực sự giao dịch qua sandbox. Phần giao/nhận ảnh tiếp tục được theo dõi riêng.

## Prompt 20:
Hoàn thiện hai API giao và nhận ảnh theo docs/api/05-bookings.md:

1. PATCH /api/bookings/{bookingId}/final-delivery
2. POST /api/bookings/{bookingId}/confirm-delivery

Nối hai API vào giao diện Admin và Customer hiện có. Nghiệm thu được luồng từ GS-1025 seed mới trên Express và PostgreSQL thật.

GS-1025 đã trả đủ, Chỉnh ảnh đã Hoàn thành và chưa có link cuối. Dùng fixture này để kiểm thử giao nhận mà không cần thanh toán lại. Đổi/hủy booking, SMTP, quản trị và thay đổi VNPay thuộc task riêng.

1. ĐỌC CONTRACT VÀ KIỂM TRA BASELINE

Đọc AGENT.md, rubric PA#4, docs/api/README.md, hai endpoint trên trong 05-bookings.md và quy tắc trạng thái hội thoại trong 03-chat.md. Đối chiếu 06-payments.md và 08-staff.md về bằng chứng đã thanh toán và quy tắc khóa task Chỉnh ảnh sau khi gắn link.

Kiểm tra booking router/service/data access, schema bookings, staff_tasks, conversations và seed GS-1025. Schema hiện có
final_file_url, delivery_note và completed_at. Ưu tiên tái sử dụng.

Đọc AdminBookingDetailPage.jsx, component FinalDelivery và CustomerGalleryPage.jsx. Kiểm tra git status và giữ các thay đổi đang có của người dùng. Tuân thủ workflow commit theo AGENT.md.

2. API ADMIN GẮN LINK

PATCH /api/bookings/{bookingId}/final-delivery

- Chỉ Admin được gọi. Dùng auth và error envelope hiện có.
- Booking phải đang "Đã đặt lịch", khoản 70% đã được áp dụng vào booking và task "Chỉnh ảnh" đang "Hoàn thành".
- Lấy trạng thái trả tiền từ payment evidence. Chỉ có phiên checkout, khoản nhận sau hạn hoặc khoản chưa áp dụng không đủ điều kiện.
- Sai điều kiện trả 409 DELIVERY_LOCKED theo contract.
- Validate finalFileUrl và deliveryNote theo giới hạn 500/300 ký tự.
- Link phải là HTTP(S) tuyệt đối hoặc path cùng origin dưới /assets/deliveries/. Từ chối Markdown, credentials, scheme ngoài
  phạm vi và path traversal, kể cả dạng mã hóa làm thoát thư mục.
- Chỉ kiểm tra định dạng link và lưu link. Server không tải link về để xác minh.
- Lưu URL, ghi chú và updatedAt. Trả đúng response PATCH.
- Booking và hội thoại giữ trạng thái hiện tại sau khi gắn link. Task Chỉnh ảnh phải bị khóa theo logic G8 hiện có.
- Đọc lại booking để kiểm tra link và ghi chú còn đúng sau reload. Đối chiếu field cần đọc trong contract trước khi thay đổi response.

3. API CUSTOMER XÁC NHẬN NHẬN ẢNH

POST /api/bookings/{bookingId}/confirm-delivery

- Chỉ Customer sở hữu booking được gọi.
- Chỉ chấp nhận booking "Đã đặt lịch", đã trả đủ 70% và có link cuối.
- Thiếu điều kiện hoặc đã xác nhận trước đó trả 409 INVALID_STATE_TRANSITION theo contract.
- Trong cùng một transaction, cập nhật booking sang "Hoàn thành", ghi completedAt và updatedAt, rồi chuyển hội thoại liên kết sang "Hoàn thành". Cập nhật timestamp hội thoại theo quy ước hiện có.
- Trả đúng booking summary và conversationStatus theo contract.
- Khi một bước ghi lỗi, rollback cả hai thay đổi. Không để booking Hoàn thành trong khi hội thoại vẫn Đã chốt lịch.
- Không cho request sửa tiền, người sở hữu hoặc trạng thái tùy ý.

Cả hai API dùng truy vấn tham số hóa. Tái sử dụng thứ tự khóa owner → booking hiện có và kiểm tra lại điều kiện sau khi lấy khóa. Gắn link, cập nhật Chỉnh ảnh và xác nhận nhận ảnh không được ghi đè trạng thái của nhau khi có request đồng thời.

4. NỐI GIAO DIỆN VÀ CHUẨN BỊ FILE DEMO

Admin:
- Gửi form giao ảnh vào API thật. Hiện link và báo lưu thành công.
- Hiện lỗi từng field hoặc lý do DELIVERY_LOCKED từ server.
- Giữ dữ liệu đang nhập nếu lưu lỗi. Chặn gửi trùng khi đang chờ.

Customer:
- Chỉ bật "Nhận ảnh" khi đủ điều kiện theo dữ liệu server.
- Sau khi xác nhận, hiển thị booking Hoàn thành và mở được link.
- Reload vẫn thấy trạng thái và link đúng. Màn hội thoại phải đọc được trạng thái Hoàn thành từ backend.

Bổ sung ZIP mẫu nhỏ tại: client/public/assets/deliveries/gs-1025-final.zip

ZIP phải mở được offline và chứa nội dung minh họa dùng cho demo. Dùng nội dung không riêng tư. Giữ cơ chế đọc ảnh preview qua Bearer của G8. Kiểm tra bản build Vite phục vụ được đúng đường dẫn ZIP.

5. TEST TRƯỚC VÀ NGHIỆM THU

Viết test HTTP có mã R6 ở đầu tên, chạy trên PostgreSQL test riêng. Xác nhận test đỏ vì thiếu hành vi, commit test trước implementation. Giữ assertion đã có. Nếu contract cần chỉnh, ghi lý do và ## Changes, commit contract trước phần code tương ứng.

Bao phủ ít nhất:
- Admin gắn link thành công trên GS-1025, GET đọc lại đúng.
- Thiếu tiền, Chỉnh ảnh chưa hoàn thành hoặc sai trạng thái bị khóa.
- URL/note không hợp lệ bị từ chối, link cũ và timestamp không đổi.
- Thiếu token, sai vai trò, sai chủ booking và booking không tồn tại. Mỗi nhóm quyền có ca thành công trên endpoint thật.
- Khách chưa đủ tiền hoặc chưa có link không thể xác nhận.
- Linh xác nhận thành công. Booking và hội thoại cùng Hoàn thành.
- Xác nhận lần nữa trả 409 và không thay đổi completedAt.
- Cố tình làm bước ghi thứ hai thất bại để kiểm tra rollback cả hai.
- Hai request xác nhận đồng thời chỉ có một lần chuyển trạng thái.
- Sau gắn link, Staff không thể đưa task Chỉnh ảnh về trạng thái trước.

Chạy toàn bộ npm test trong server, test frontend liên quan, lint, production build và git diff --check. Kiểm tra diff server/test để xác nhận không có assertion cũ bị sửa yếu đi.

Nếu có môi trường trình duyệt, mở Vite preview với Express và database test. Đăng nhập Thảo, gắn ZIP mẫu cho GS-1025. Đăng nhập
Linh, bấm Nhận ảnh, reload, mở ZIP và kiểm tra hội thoại Hoàn thành. Ghi rõ phần kiểm chứng được thực hiện. Fixture đã trả tiền dùng cho nghiệm thu giao ảnh, không tính là bằng chứng VNPay Sandbox.

6. TÀI LIỆU VÀ BÀN GIAO

Cập nhật BACKEND.md, FRONTEND.md và các ghi chú contract về ZIP mẫu theo kết quả thực tế. Thêm entry PA#4 theo quy ước repo
và yêu cầu hiện hành của người dùng.

Báo cáo hai endpoint, kết quả test và browser, hash commit test đỏ và implementation. Ghi rõ lỗi thật đã phát hiện, test bắt lỗi, yêu cầu sửa và cách kiểm tra assertion được giữ nguyên.

## Prompt 21:
Hoàn thiện R7 và phần đổi/hủy booking của G10:
- PATCH /api/bookings/{bookingId}
- POST /api/bookings/{bookingId}/cancel

Nối hai API vào màn Admin hiện có. Triển khai cập nhật dữ liệu nhắc lịch khi đổi/hủy. GET /api/reminders, gửi SMTP và lệnh npm run reminders thuộc task R9 tiếp theo. Phạm vi này cũng không bao gồm quản lý Admin, thay đổi VNPay hoặc hoàn tiền trong app.

1. KIỂM TRA CODE VÀ CONTRACT

Đọc AGENT.md, rubric PA#4, docs/api/README.md và các phần liên quan trong 04-schedule.md, 05-bookings.md, 06-payments.md, 07-reminders.md và 08-staff.md.

Đọc booking routes/services/db, kiểm tra lịch, resource intervals, payment checkout/settlement, công việc Staff, schema reminders và seed. Đọc AdminBookingDetailPage.jsx, AdminRescheduleForm.jsx và component CancelBooking.

Kiểm tra git status và giữ thay đổi đang có của người dùng. Tuân thủ checkpoint, test-first và commit theo AGENT.md. Chỉ dùng database test riêng và không commit secret. Nếu contract cần đổi, giải thích và commit thay đổi contract trước implementation.

2. PATCH ĐỔI GIỜ HOẶC SỐ NGƯỜI

- Chỉ Admin. Chỉ cho đổi booking Chờ cọc 30% hoặc Đã đặt lịch.
- Nếu task Chụp ảnh đang Đang làm hoặc Hoàn thành, từ chối đổi bằng 409 INVALID_STATE_TRANSITION.
- Giữ schema contract: bắt buộc shootDate và shootSlot, kể cả khi đổi soLuongNguoi. makeupSlot bắt buộc nếu booking có trang điểm. Validate reason và các field lồng nhau. Count-only PATCH phải trả lỗi cho cả shootDate và shootSlot thiếu.
- Kiểm tra nhân viên/phòng, giờ mở cửa và trùng từng tài nguyên. Dùng lại logic R1 và loại reservation của chính booking khỏi phép kiểm tra. Trùng lịch trả SCHEDULE_CONFLICT, kèm lý do và dữ liệu gợi ý theo contract.
- soLuongNguoi chỉ áp dụng cho gói Kỷ yếu lớp, số nguyên 1–1000, khi booking đang Chờ cọc 30% và chưa nhận cọc. Tính lại giá từ thông tin giá đã lưu của booking, theo cùng quy tắc R3. Bỏ qua override giá, package, chủ booking và trạng thái từ client.
- Giữ nguyên originalRequest và các dữ liệu ngoài phạm vi đổi lịch.

Phân biệt ba nhánh:
A. Chờ cọc, chưa nhận tiền: cập nhật kế hoạch. Booking vẫn chờ cọc. Không giữ tài nguyên, tạo task hoặc tạo reminder.
B. Đã đặt lịch: chuyển reservation sang lịch mới, cập nhật nhiệm vụ, ngày, giờ, địa điểm và người được giao theo lịch. Chỉnh ảnh chuyển ngày theo ngày chụp, giữ giờ/địa điểm null và các khóa hiện có. Vô hiệu reminder cũ và tạo đúng một reminder mới.
C. Chờ cọc nhưng đã nhận cọc bảo lưu do trùng lịch: nếu slot mới trống, chuyển sang Đã đặt lịch, xóa lý do giữ cọc trong projection, giữ cọc đã áp dụng và tạo reservation, task, reminder đúng một lần. Không tạo giao dịch cọc mới. Nếu vẫn trùng, giữ nguyên dữ liệu.

3. POST HỦY BOOKING

- Chỉ Admin. cancelReason không rỗng, 3–300 ký tự theo contract.
- Chỉ hủy Chờ cọc 30% hoặc Đã đặt lịch. Hủy lần nữa hoặc hủy booking Hoàn thành trả 409 INVALID_STATE_TRANSITION.
- Chuyển booking thành Đã hủy và lưu lý do/timestamp theo contract.
- Giải phóng reservation để API kiểm tra lịch thấy slot trống.
- Giữ task để Staff xem lịch sử. GET task phải thể hiện Booking đã hủy và task bị khóa.
- Vô hiệu các reminder mà không tạo reminder thay thế.
- Giữ hội thoại Đã chốt lịch, giữ dữ liệu thanh toán và đối soát. Không tự hoàn tiền hoặc đánh dấu đã hoàn tiền.

4. KHÓA THANH TOÁN VÀ TÍNH NHẤT QUÁN

Cả đổi và hủy phải trả 409 PENDING_PAYMENT_BLOCK nếu có phiên Chờ thanh toán còn hạn, kể cả phiên 30% hoặc 70%. Message có đúng
thời điểm hết hạn. Dùng thời gian thực cho expiry, kể cả khi APP_NOW cố định; phiên thất bại hoặc hết hạn không còn khóa.

Thực hiện mỗi thay đổi trong một transaction. Tái sử dụng thứ tự khóa owner → booking → session/resources của luồng hiện tại. Khi đổi reservation, kiểm tra các tài nguyên cũ/mới cần khóa và dùng thứ tự nhất quán với settlement. Sau khi chờ khóa, đọc lại trạng thái, thanh toán và tài nguyên trước khi ghi.

Hai lần đổi giờ, hoặc đổi giờ và deposit settlement, không được cùng chiếm một slot. Nếu bước cập nhật task/reservation/reminder
lỗi thì rollback toàn bộ. Dùng truy vấn tham số hóa và chung error envelope. Không thay quy tắc thanh toán để test pass.

5. VÒNG ĐỜI REMINDER

Theo contract 07:
- Đổi giờ đã xác nhận: mọi reminder cũ thành isCurrent=false.
- Giữ lúc gửi dự kiến cũ, lịch sử lần gửi và lỗi. Với Đã gửi, giữ nguyên trạng thái và sentAt. Đổi Chưa gửi hoặc Gửi lỗi sang Đã hủy, sentAt null.
- Tạo một occurrence mới Chưa gửi từ mốc sớm nhất của lịch mới, theo lead hours trong settings. Có trang điểm thì xét mốc trang điểm. Giữ thời gian tính được nếu reminder đã đến hạn.
- Hủy booking cũng vô hiệu lịch sử theo cách trên và không tạo mới.
- Booking chưa nhận cọc chỉ có reminder khi được xác nhận.

6. TÍCH HỢP GIAO DIỆN

Kiểm tra form Admin gửi đúng payload. Giữ bước xem trước xung đột, nhưng PATCH phải tự kiểm tra lại lịch. Hiện lỗi trường, lý do trùng, lý do không được đổi/hủy và thời điểm khóa do thanh toán. Giữ nội dung nhập khi lỗi và chặn gửi lặp. Sau thành công, cập nhật dữ liệu booking từ response hoặc GET. Reload phải hiển thị lịch mới hoặc trạng thái Đã hủy.

Đối chiếu form hiện có với các khả năng PATCH. Hỗ trợ đổi nhân viên, phòng và số người phù hợp với các lựa chọn API/UI đang có. Nếu contract hoặc nguồn dữ liệu chưa hỗ trợ một điều khiển, báo rõ phần đó trong bàn giao thay vì lấy dữ liệu giả.

7. TEST, TÀI LIỆU VÀ NGHIỆM THU

Viết test HTTP tên bắt đầu R7. Chạy và commit test đỏ trước code.
Bao phủ ít nhất:
- Admin đổi/hủy thành công; Customer/Staff/Superadmin bị từ chối.
- Đổi booking chưa cọc không tạo giữ lịch, task hay reminder.
- Đổi booking đã xác nhận cập nhật lịch, công việc, reservation, reminder mới và giữ lịch sử gửi. Slot cũ trống, slot mới bị giữ.
- Cọc bảo lưu đổi sang slot trống được xác nhận đúng một lần.
- Trùng người/phòng, sai giờ, sai trạng thái không thay dữ liệu.
- Phiên 30%/70% còn hạn chặn đổi và hủy; hết hạn thì không chặn.
- Tính lại tiền Kỷ yếu lớp đúng và từ chối count-only hoặc đổi số người sau khi nhận cọc.
- Hủy giải phóng tài nguyên, khóa task, tắt reminder, giữ payment evidence và hội thoại.
- Cạnh tranh slot và lỗi ghi giữa transaction không để lại reservation/task/reminder sai hoặc thay đổi một phần.

Chạy toàn bộ npm test trong server, test frontend liên quan, lint, production build và git diff --check. Nghiệm thu trên trình duyệt với Express và database test nếu có môi trường. Thử đổi sang giờ bận, đổi sang giờ trống, rồi hủy và reload.

Cập nhật BACKEND.md, FRONTEND.md và AI-LOG PA#4 theo quy ước repo và yêu cầu hiện hành. Ghi hash test đỏ/implementation, kết quả kiểm tra thật và bằng chứng assertion cũ được giữ nguyên.
Nêu rõ các bước browser chưa chạy. Không tính việc cập nhật bản ghi reminder là đã gửi mail qua SMTP.

## Prompt 22:
Hoàn thiện R9 theo docs/api/07-reminders.md:
1. GET /api/reminders
2. npm run reminders trong server/
3. Gửi email qua SMTP bằng Nodemailer.
4. Hiển thị đúng nhắc lịch trên tài khoản Customer.
5. Kiểm chứng gửi, gửi lặp, lỗi và retry qua Mailpit.

Nodemailer đã có trong dependencies. Schema reminders và reminder_attempts đã có. Cọc/đổi/hủy booking đã quản lý occurrence
nhắc lịch. Tái sử dụng dữ liệu và vòng đời đó.

1. ĐỌC VÀ KIỂM TRA

Đọc AGENT.md, rubric PA#4, docs/api/07-reminders.md và phần liên quan trong README, 05-bookings.md, 06-payments.md.

Kiểm tra:
- Schema, seed reminders/reminder_attempts.
- server/src/db/booking-schedule.js.
- Thứ tự khóa owner → booking của đổi/hủy và settlement.
- Module cấu hình tập trung, error handler và auth.
- CustomerBookingDetailPage.jsx và các thành phần hiển thị nhắc lịch.
- BACKEND.md và FRONTEND.md.

Kiểm tra git status, giữ thay đổi của người dùng và tuân thủ workflow checkpoint/test-first/commit trong AGENT.md. Dùng database test riêng. Không hiển thị hoặc commit thông tin SMTP bí mật.

2. GET /api/reminders

- Chỉ Customer và Admin.
- Customer chỉ thấy reminder thuộc booking của mình.
- Admin được xem tất cả, hỗ trợ filter bookingId.
- Validate bookingId scalar, giá trị lặp/object/array và ID không hợp lệ.
- Filter booking không tồn tại trả 404.
- Customer filter booking người khác trả 403.
- Staff/Superadmin trả 403, token không hợp lệ hoặc account inactive trả 401.
- Trả đúng fields, kiểu dữ liệu và timestamp theo contract, gồm isCurrent, emailStatus, sentAt và channels.
- Bao gồm occurrence lịch sử theo contract, giữ thứ tự ổn định.
- Không trả lỗi SMTP nội bộ, secret hoặc trường dữ liệu ngoài contract.
- API GET chỉ đọc, không gửi email hoặc tự đổi trạng thái reminder.

3. CẤU HÌNH SMTP

Đọc tập trung các biến: SMTP_HOST, SMTP_PORT, SMTP_USER, SMTP_PASS, MAIL_FROM.

Bổ sung .env.example và giải thích từng biến trong BACKEND.md. Hỗ trợ mail catcher không yêu cầu đăng nhập, đồng thời dùng auth
khi cấu hình user/password. Validate cấu hình runner với thông báo an toàn, không đưa mật khẩu vào output.

Giữ khả năng khởi động các API khác theo cấu hình hiện có. Runner cần báo rõ nếu thiếu cấu hình gửi mail.

Dùng Nodemailer hiện có. Cấu hình timeout hữu hạn để SMTP treo không giữ command hoặc khóa database vô thời hạn. Đóng transporter và database pool khi command kết thúc, kể cả khi lỗi.

4. LỆNH npm run reminders

Mỗi lần chạy có run_id riêng.

- Dùng APP_NOW làm đồng hồ nghiệp vụ khi được cấu hình.
- Chỉ gửi occurrence isCurrent=true, đến hạn, emailStatus là Chưa gửi hoặc Gửi lỗi, có channel email và booking đủ điều kiện.
- Kiểm tra lại booking chưa hủy và occurrence còn current ngay trước khi gửi.
- Mỗi occurrence được thử tối đa một lần trong một invocation.
- Gửi thành công mới đánh dấu Đã gửi và đặt sentAt.
- Gửi lỗi để Gửi lỗi, sentAt null, giữ nguyên occurrence ID.
- Lần chạy sau được retry lỗi, không gửi lại occurrence Đã gửi.
- Ghi reminder_attempts theo schema, gồm run_id, thời gian, outcome và smtp_message_id khi có.
- Email phải tới recipientEmail, có mã booking, ngày/giờ mốc sớm nhất và địa điểm, khớp thông báo trong tài khoản.
- Dùng nội dung occurrence đã lưu. Settings mới không tự tính lại scheduledSendAt của occurrence cũ.
- Output chỉ cần thống kê đủ để biết đã thử, gửi, lỗi hoặc bỏ qua. Nếu có lỗi hạ tầng hoặc gửi thất bại, phản ánh rõ bằng kết quả command theo quy ước được ghi trong BACKEND.md.

5. KHÓA ĐỒNG THỜI VÀ LỊCH SỬ

Thiết kế locking/claiming nhất quán với đổi/hủy booking:
- Hai runner đồng thời không gửi cùng occurrence hai lần.
- Runner gửi lỗi không được tạo vòng retry liên tục trong một lần chạy.
- Đổi lịch/hủy và runner phải được tuần tự hóa để occurrence đã mất hiệu lực hoặc booking đã hủy không được gửi sau đó.
- Giữ lịch sử đã gửi, sentAt, attempts và lỗi cũ.
- Reminder mới sau đổi lịch được gửi đúng một lần riêng biệt.
- Dùng thứ tự khóa phù hợp với owner → booking hiện có để tránh deadlock. Giải thích ngắn cách phối hợp với R7.

SMTP và PostgreSQL không có transaction chung. Nêu rõ cách xử lý và giới hạn khi SMTP đã nhận thư nhưng process dừng trước khi lưu kết quả. Không tuyên bố exactly-once qua mọi tình huống crash nếu chưa có cơ chế chứng minh. Tận dụng outcome unknown nếu thiết kế cần, tránh tự retry mù một lần gửi có kết quả chưa xác định.

6. TÍCH HỢP GIAO DIỆN

Màn Customer booking detail đã gọi /api/reminders.
Kiểm tra màn hình hoạt động với API thật:
- Loading, lỗi/thử lại và danh sách trống.
- Mốc nhắc lịch, trạng thái email và thời điểm gửi đúng múi giờ.
- Phân biệt occurrence hiện hành với lịch sử đổi/hủy để khách không hiểu lịch cũ là lịch sắp tới.
- Sau reload hiển thị trạng thái đã lưu.
- Không đưa chi tiết cấu hình SMTP hoặc lỗi nội bộ vào giao diện.

7. TEST TRƯỚC

Viết test phù hợp, có R9/S4 ở đầu tên. Chạy thấy fail đúng lý do, commit test đỏ, rồi triển khai và commit code riêng.

Test offline, tự tạo dữ liệu trên DB test. Có thể dùng SMTP server local/double có kiểm soát trong test, không gửi email thật ra ngoài.

Bao phủ:
- API quyền truy cập và filter, có success controls.
- Chưa đến hạn không gửi, đúng thời điểm bắt đầu gửi.
- Nội dung/địa chỉ thư khớp occurrence và thông báo tài khoản.
- Chạy lần hai không gửi thêm, giữ sentAt.
- Hai runner riêng biệt cùng chạy chỉ gửi một lần.
- SMTP từ chối hoặc mất kết nối làm Gửi lỗi, giữ ID.
- Khôi phục SMTP rồi chạy invocation mới gửi được.
- Mỗi invocation không retry cùng occurrence quá một lần.
- Booking hủy không gửi, kể cả reminder trước đó Gửi lỗi.
- Đổi lịch giữ lịch sử, occurrence cũ không gửi, occurrence mới gửi theo thời điểm mới.
- Kiểm tra cạnh tranh runner với đổi/hủy và cleanup khi command lỗi.
- APP_NOW điều khiển thời điểm đến hạn, không làm thay đổi thời hạn JWT hoặc payment.
- Nếu cần chỉnh R7 để phối hợp locking, thêm test hồi quy trước và chỉ sửa phần có liên quan.

8. NGHIỆM THU MAILPIT VÀ BROWSER

Dùng Mailpit và PostgreSQL test biệt lập. Không gửi tới SMTP cá nhân hay dịch vụ email thật.

Từ fresh seed:
- Đặt APP_NOW=2026-10-24T09:00:00+07:00 theo contract.
- Chạy npm run reminders, xác nhận Mailpit nhận thư của GS-1027.
- Chạy lại và kiểm tra không tăng số thư.
- Kiểm tra API và màn Linh có Đã gửi, sentAt và nội dung đúng.
- Tạo một ca SMTP lỗi, xác nhận Gửi lỗi; khôi phục rồi chạy lại để kiểm tra retry trên cùng occurrence.
- Hủy hoặc đổi booking qua API rồi xác nhận occurrence cũ không gửi.

Không sửa trực tiếp status thành Đã gửi để tạo bằng chứng.
Nếu có giới hạn môi trường, báo chính xác bước chưa thực hiện.

9. HOÀN THIỆN

Chạy toàn bộ npm test backend, test frontend liên quan, lint, production build và git diff --check. Kiểm tra với Node 22 nếu
môi trường có sẵn.

Cập nhật BACKEND.md về cấu hình, command, cơ chế khóa, kết quả Mailpit, bằng chứng R9 và giới hạn crash. Cập nhật FRONTEND.md, AI-LOG theo yêu cầu hiện hành.

Báo cáo file chính, kết quả test/browser/Mailpit, hash test đỏ và implementation, lỗi thực tế phát hiện và phần còn thiếu.
Chỉ ghi R9 hoàn thành khi có bằng chứng gửi SMTP thực tế.

## Prompt 23:
Hoàn thiện G11 theo docs/api/09-admin.md, gồm backend thật và tích hợp các màn Superadmin hiện có.

Năm endpoint phải thực hiện:
1. GET /api/admin/accounts
2. POST /api/admin/accounts
3. PATCH /api/admin/accounts/{accountId}/status
4. GET /api/admin/settings
5. PUT /api/admin/settings

Thực hiện đầy đủ code, test, tích hợp frontend, kiểm chứng và tài liệu.

1. ĐỌC VÀ KIỂM TRA HIỆN TRẠNG

Đọc:
- AGENT.md và instructions áp dụng.
- GradStudio-final-project-brief.md.
- PA4-rubric-express-back-end.md.
- docs/api/README.md.
- docs/api/09-admin.md.
- 01-auth.md và phần settings liên quan trong 04, 05, 06, 07.
- BACKEND.md và FRONTEND.md.
- Auth middleware, schema users/studio_settings/id_counters, các reader settings, schedule, settlement và reminder hiện có.
- Hai trang frontend AdminAccountsPage.jsx, AdminSettingsPage.jsx và cấu trúc routing Superadmin.

Kiểm tra git status và lịch sử commit.

Hiện có thể còn thay đổi R9 trong:
- server/src/db/pool.js
- server/src/middleware/error-handler.js
- BACKEND.md, AI-LOG.md
- r9-contention-test-output.txt

Xác định phần việc có sẵn, giữ nguyên và không tự nhận là thay đổi của G11. Không stage nhầm các file trên hoặc output thử nghiệm. Tuân thủ checkpoint trong AGENT.md bằng các file thuộc phạm vi. Không ghi đè thay đổi người dùng, không rewrite lịch sử Git.

Không in .env, DATABASE_URL có mật khẩu, JWT_SECRET hoặc khóa cổng thanh toán ra terminal, tài liệu, response hay commit.

2. BACKEND QUẢN LÝ ADMIN

GET /api/admin/accounts:
- Chỉ Superadmin được gọi.
- Chỉ liệt kê tài khoản Admin.
- Response đúng contract và thứ tự ổn định.
- Không trả password_hash hoặc dữ liệu nội bộ.
- Không thêm API sửa profile hoặc xóa tài khoản.

POST /api/admin/accounts:
- Chỉ Superadmin được gọi.
- Validate fullName, email, password đúng giới hạn contract.
- Tái sử dụng quy tắc email/password tương thích auth hiện có.
- Luôn tạo role Admin, active mặc định theo contract.
- Bỏ qua role do request gửi lên theo quy tắc contract.
- Mật khẩu phải hash bằng thư viện hiện có.
- Email trùng, kể cả khác hoa thường, trả 409 EMAIL_ALREADY_EXISTS.
- Hai request đồng thời tạo cùng email chỉ tạo được một tài khoản, request còn lại trả lỗi contract, không trả 500.
- ID phải tương thích cơ chế cấp ID và fresh-seed examples hiện có.
- Không dùng count + 1 không có bảo vệ concurrency.
- Không trả hoặc log mật khẩu sau khi tạo tài khoản.

PATCH /api/admin/accounts/{accountId}/status:
- Chỉ Superadmin được gọi.
- Chỉ khóa/mở tài khoản Admin.
- Validate active là boolean thật, không ép "false" thành true.
- Xử lý account không tồn tại và account khác role theo contract.
- Không cho body đổi role, email hoặc các field ngoài phạm vi.
- Sau khóa, login trả 401 INVALID_CREDENTIALS.
- JWT đã phát cho tài khoản bị khóa phải bị từ chối ngay trên các request bảo vệ gửi sau khi thao tác khóa hoàn tất.
- Sau mở khóa, token còn hạn có thể dùng lại theo contract.
- Tái sử dụng active-account check hiện có, giữ hành vi logout/JWT đã thống nhất.

3. BACKEND SETTINGS

GET /api/admin/settings:
- Cho Admin và Superadmin theo contract.
- Customer và Staff bị từ chối.
- Trả đúng weekdayHours, weekendHours, reminderHoursBefore, updatedAt và các field đã quy định.

PUT /api/admin/settings:
- Chỉ Superadmin được cập nhật.
- Validate đủ các object và nested fields theo contract.
- Giờ đúng HH:mm, openTime < closeTime cho từng nhóm ngày.
- reminderHoursBefore là integer từ 1 đến 168.
- Lỗi 400 có message theo từng field sai.
- Không ghi dở một phần khi request không hợp lệ hoặc DB lỗi.
- Lưu PostgreSQL và giữ dữ liệu qua restart.
- Dùng module cấu hình/thời gian hiện có cho updatedAt.

Quy tắc settings:
- Schedule check mới dùng giờ mở cửa mới.
- Đổi lịch sau đó kiểm tra theo settings mới.
- Booking/reservation hiện có giữ nguyên giờ.
- Reminder đã tạo giữ nguyên scheduledSendAt và lịch sử.
- Reminder mới hoặc được tính lại sau cập nhật dùng lead hours mới.
- Deposit của booking đã được tạo vẫn theo quy tắc non-retroactive đã có trong payment/contract.
- Không chỉnh hàng loạt booking, task, reminder khi lưu settings.

Tái sử dụng reader studio_settings hiện có. Không tạo nguồn settings thứ hai trong memory hoặc JSON file.
Giữ nhất quán khi có hai PUT đồng thời, tránh trạng thái trộn weekday/weekend/lead hours từ hai request.

4. KIẾN TRÚC VÀ VALIDATION

- Giữ cấu trúc routes, services, data access hiện tại.
- Gắn router /api/admin vào createApp.
- Dùng auth và role middleware hiện có.
- Parameterize mọi giá trị SQL.
- Validate path/body/query trước sử dụng, theo quy ước contract.
- Xử lý malformed URL encoding, scalar query và unknown fields nhất quán với API hiện có.
- Lỗi dùng cùng JSON envelope, không lộ SQL, stack hay secrets.
- Giữ chính sách RESOURCE_BUSY/Retry-After của R9 nếu đã có.
- Không thêm package ngoài stack đã được cho phép.
- Chỉ thêm migration mới nếu có nhu cầu thật, giữ migration cũ.

5. TEST TRƯỚC VÀ COMMIT

Chia thành hai nhóm:
A. Account list/create/lock/unlock.
B. Settings và tác động lên schedule/reminder.

Mỗi nhóm:
- Viết HTTP test trước.
- Chạy và xác nhận fail đúng vì hành vi chưa có.
- Commit test đỏ.
- Viết implementation rồi commit riêng.
- Nếu cần thay contract hợp lệ, cập nhật ## Changes và commit trước.
- Không sửa contract, seed hoặc assertion để ép test pass.
- Không dựng lại lịch sử test-first sau khi triển khai.

Test tự tạo dữ liệu trên database test biệt lập. Không seed hoặc reset database phát triển.

Bao phủ:
- Positive controls cho Superadmin và Admin GET settings.
- Customer/Staff/Admin bị chặn đúng ở endpoint ngoài quyền.
- Thiếu/sai/hết hạn token và account inactive.
- List chỉ có Admin và không lộ password/hash.
- Tạo tài khoản rồi đăng nhập thật qua auth API.
- Body role Superadmin không tạo được Superadmin.
- Email trùng case-insensitive và hai create đồng thời.
- FullName/email/password sai và nhiều field sai cùng lúc.
- Lock rồi từ chối login và JWT cũ.
- Unlock rồi login/token còn hạn dùng lại.
- Account không tồn tại, role khác Admin, malformed ID.
- Settings bounds 1/168, ngoài bounds, số lẻ, string, nested fields thiếu/sai và giờ không hợp lệ.
- Cập nhật thất bại giữ nguyên dữ liệu.
- Settings mới ảnh hưởng schedule check tiếp theo.
- Booking/reservation/reminder đã có không bị sửa.
- Reminder được tạo/tính lại sau đó dùng lead hours mới.
- Regression non-retroactive deposit vẫn pass.
- Persistence sau app/pool recreation không reseed.
- Injection-like input không mở rộng dữ liệu hoặc gây 500.

Dùng các API đã có để tạo state khi phù hợp. Controlled DB fixture chỉ dùng cho tình huống fault/concurrency hoặc state không thể tạo trong phạm vi, ghi rõ giới hạn.

Kiểm tra git diff -- server/test sau mỗi phần.
Giữ nguyên test cũ, không .skip/.only/todo.
Tên test có mã S1/S4 và quy tắc liên quan ở đầu khi phù hợp.

6. TÍCH HỢP FRONTEND G11

Tái sử dụng hai màn Superadmin hiện có:
- Tải danh sách Admin.
- Tạo Admin, cập nhật danh sách ngay sau thành công.
- Khóa/mở Admin bằng endpoint thật. Nếu giao diện chưa có control, bổ sung control rõ trạng thái và có disabled khi đang gửi.
- Hiển thị lỗi email trùng, validation từng field, lỗi quyền và thông báo server khi cần retry.
- Giữ form input phù hợp sau lỗi. Xóa password sau tạo thành công.
- Tải/lưu settings thật, hiển thị thành công và reload giữ dữ liệu.
- 401 đi qua cơ chế đăng nhập lại dùng chung.
- Kiểm tra role routes, loading/error/retry/empty và tránh dữ liệu tài khoản cũ còn hiện khi đổi phiên đăng nhập.
- Dùng relative /api và giữ layout hiện có.

7. KIỂM CHỨNG

Chạy:
- Test mới từng nhóm.
- Toàn bộ npm test trong server.
- Toàn bộ test client hiện có.
- Client lint và production build.
- git diff --check.
- Chuỗi ví dụ độc lập docs/api/09-admin.md từ fresh seed test.

Nghiệm thu trình duyệt với Express thật:
1. Superadmin mở danh sách Admin.
2. Tạo Admin mới và reload vẫn thấy tài khoản.
3. Admin mới đăng nhập thành công.
4. Superadmin khóa tài khoản.
5. Request dùng token cũ và login mới đều bị từ chối.
6. Mở khóa rồi xác nhận truy cập lại theo contract.
7. Superadmin lưu settings và reload giữ dữ liệu.
8. Schedule mới dùng giờ mới, còn lịch/nhắc lịch cũ giữ nguyên.

Dùng database kiểm thử riêng và các cổng không chiếm dev server.
Không dừng tiến trình của người dùng.
Nếu browser kiểm tra bị chặn, ghi đúng phần chưa xác minh.

8. TÀI LIỆU VÀ BÁO CÁO

- BACKEND.md bổ sung check độc lập G11 từ seed mới và evidence.
- Sửa mục Chưa hoàn thành đang nói R7 chưa có dù R7 đã triển khai, theo bằng chứng thực tế.
- FRONTEND.md cập nhật trạng thái G11 và route/API liên quan.
- AI-LOG.md thêm entry G11 theo format gần nhất, ghi hash chính xác, test/request bắt lỗi và cách kiểm tra test không bị làm yếu.
- Phân biệt test local và nghiệm thu VNPay sandbox thực tế.

Báo cáo cuối:
- Endpoint và hành vi đã hoàn thành.
- Kết quả test/build/browser thực tế.
- Commit contract/test đỏ/implementation tương ứng.
- Bằng chứng giữ test cũ.
- Những phần còn thiếu theo rubric.

Hoàn thành phạm vi G11 và các kiểm chứng liên quan trước khi kết thúc.

## Prompt 24:
Đóng vai Senior Product Designer kiêm Senior Frontend Engineer. Hãy rà soát và hoàn thiện toàn bộ giao diện để tinh tế, hiện đại, có bản sắc và sử dụng thuận tiện trên desktop/mobile.

1. ĐỌC VÀ XÁC ĐỊNH PHẠM VI

Đọc:
- AGENT.md và các quy tắc dự án liên quan.
- PA3-rubric-react-front-end.pdf.
- GradStudio-final-project-brief.md.
- FRONTEND.md.
- docs/api/README.md và những endpoint liên quan đến phần frontend cần chỉnh.

Giữ nguyên TOÀN BỘ PA4:
- Backend Express, API contract và các quy tắc nghiệp vụ.
- Đăng nhập, AuthContext, Bearer token và phân quyền.
- VNPay checkout/callback và cách xử lý kết quả thanh toán.
- Endpoint ảnh preview riêng tư, kiểm tra quyền và tải ảnh có Bearer.
- Điều kiện tạo booking, xác nhận lịch, thanh toán, chọn ảnh và giao/nhận ảnh.

Chỉ dùng PA3 để đối chiếu các yêu cầu liên quan đến giao diện:
- Responsive.
- Semantic HTML.
- Điều hướng.
- Biểu mẫu và thông báo lỗi.
- Loading/error/retry/empty.
- Khả năng sử dụng và tính nhất quán.

Không sửa ngược dự án thành phiên bản PA3:
- Không đưa thanh toán mô phỏng trở lại luồng PA4.
- Không nới kiểm tra URL ảnh hoặc phân quyền để tương thích mock cũ.
- Nếu mock PA3 khác contract PA4, ghi rõ khác biệt và phạm vi kiểm tra.
- Không thay mock, contract, seed hoặc test chỉ để làm kết quả kiểm tra đạt.

2. KIỂM TRA GIAO DIỆN BẰNG PLAYWRIGHT

Mở http://localhost:4173 bằng Playwright.

Trước khi sửa phần còn bất hợp lý:
- Chụp ảnh desktop và mobile.
- Xem trực tiếp bố cục, tiêu đề, chữ, khoảng trắng và nút bấm.
- Chỉ ra cụ thể những điểm còn đơn điệu hoặc giống template mặc định.
- Phân biệt nhận xét thẩm mỹ với lỗi sử dụng hoặc lỗi CSS thực tế.

Kiểm tra đủ các nhóm màn hình:
- Trang chủ/catalogue.
- Đăng nhập và 404.
- Khách hàng: chat, lịch chụp, chi tiết, gallery, kết quả thanh toán.
- Admin: danh sách/chi tiết hội thoại, lịch và đặt chỗ, danh sách/chi tiết booking.
- Staff: danh sách và chi tiết công việc.
- Superadmin: tài khoản Admin và cài đặt.

Dùng tài khoản demo đúng vai trò. Không thêm bộ chuyển vai trò hoặc demo controls vào sản phẩm.

3. HOÀN THIỆN NGÔN NGỮ THIẾT KẾ

Tiếp nối hướng thiết kế đã chọn:
- Nền giấy ấm, màu olive, đường viền nhẹ.
- Giảm bóng đổ và các thẻ bo góc lặp lại không cần thiết.
- Giữ serif cho những phần giới thiệu phù hợp.
- Dùng sans-serif rõ ràng cho giao diện nghiệp vụ.
- Không thay đổi bảng màu hoặc bố cục đã tốt chỉ để tạo cảm giác “làm mới”.

Tạo nhịp thị giác rõ ràng giữa:
- Hero.
- Dịch vụ và giá.
- Gallery.
- Đánh giá.
- Các khu vực quản trị và biểu mẫu.

4. SỬA PHÔNG VÀ PHÂN CẤP CHỮ

- Kiểm tra đầy đủ dấu tiếng Việt ở chữ thường, chữ đậm và chữ nghiêng.
- Dùng bộ Noto Sans/Noto Serif đã có trong dự án.
- Không phụ thuộc Google Fonts/CDN lúc chạy.
- Giữ giấy phép phông đi kèm.
- Không để fallback làm một từ bị trộn nhiều phông.

Tiêu đề:
- Mỗi màn hình có đúng một H1.
- Không bỏ cấp heading hoặc đặt H2 trước H1.
- Tiêu đề trang nghiệp vụ dùng sans-serif khoảng 26–32px, đậm vừa.
- Tiêu đề trang giới thiệu có thể dùng serif lớn hơn.
- Bảo đảm dấu không bị cắt và tiêu đề dài không gây tràn ngang.

5. SỬA SPACING VÀ CĂN LỀ

- Kiểm tra CSS reset và thứ tự layer của Tailwind.
- Không để reset ghi đè mt-*, mb-*, space-y-* hoặc cỡ chữ utility ngoài ý muốn.
- Đo computed styles khi có nghi ngờ, không chỉ nhìn source code.
- Tiêu đề và mô tả trong thẻ cần khoảng cách rõ, khoảng 8px.
- Các nhóm thông tin cần khoảng cách phù hợp, thường 16–24px.

Thống nhất trục căn lề:
- Nhãn ngữ cảnh trang.
- Tiêu đề.
- Nội dung chính.
- Header và footer.

Có thể thu hẹp biểu mẫu bên trong khung chung, nhưng không để mỗi trang bắt đầu ở một trục khác nhau thiếu chủ đích.

6. PHÂN CẤP NÚT VÀ HÀNH ĐỘNG

- Nút chính như lưu/tạo/gửi: nền olive, tương phản tốt.
- Nút phụ như làm mới/quay lại/đóng: viền nhẹ hoặc dạng text phù hợp.
- Hủy booking/khóa tài khoản: thể hiện tính nguy hiểm bằng chữ đỏ và vị trí riêng.
- Không làm mọi nút có cùng mức độ nổi bật.
- Chữ nút chính khoảng 14px, tránh chữ nhỏ trong một nút quá lớn.
- Nút và liên kết đứng riêng phải có vùng bấm tối thiểu 44px ở mobile.
- Có trạng thái hover, focus-visible, disabled và pending rõ ràng.
- Không cho gửi trùng trong lúc request đang chạy.
- Hành động dùng button; điều hướng dùng Link hoặc a có href thật.
- Không có liên kết href="#" dẫn đến đâu cũng không có.

7. TỐI ƯU NỘI DUNG VÀ MOBILE

Thẻ gói chụp:
- Không lặp cùng một giá ở hai nơi.
- Làm nổi bật giá chính và đơn vị.
- Giá, gói, dịch vụ thêm và nội dung nghiệp vụ phải lấy từ API.
- Không giả định response tóm tắt có trường mà contract không cung cấp.
- Hiển thị dịch vụ thêm từ endpoint chi tiết gói đã có trong contract.
- Có đường dẫn tư vấn phù hợp.

Đánh giá:
- Hiển thị trước ba đánh giá.
- Có nút xem thêm/thu gọn.
- aria-expanded và aria-controls phù hợp.

Mobile:
- Menu, nút và khoảng trắng phải được tổ chức riêng.
- Không chỉ thu nhỏ nguyên bố cục desktop.
- Không cắt chữ, nhãn lịch, biểu mẫu hoặc nội dung quan trọng.
- Không có phần tử nổi che nội dung.

8. TỐI ƯU HỘI THOẠI QUẢN TRỊ

- Cho khu vực chat chiếm ưu thế.
- Tách “Trò chuyện” và “Lịch & đặt chỗ” để biểu mẫu không kéo dài màn hình chat.
- Vẫn truy cập được đầy đủ kiểm tra trùng lịch, đề xuất giờ, tạo booking và lịch tài nguyên.
- Không xóa hoặc thay đổi các bước nghiệp vụ.
- Giữ nội dung tin nhắn nháp và dữ liệu biểu mẫu khi đổi tab.
- Tab có ngữ nghĩa truy cập phù hợp và hỗ trợ bàn phím: trái/phải, Home/End.
- Trên mobile, các tab và nội dung phải rõ ràng, không tràn ngang.

9. THÊM HIỆU ỨNG ĐỘNG CÓ CHỦ ĐÍCH

Thêm hoặc rà lại các hiệu ứng nhẹ:
- Hero xuất hiện.
- Section vào vùng nhìn.
- Hover thẻ dịch vụ và ảnh.
- Phản hồi mũi tên/nút.
- Chuyển tab.
- Mở hộp thoại.

Yêu cầu:
- Ưu tiên CSS và IntersectionObserver có sẵn.
- Không thêm thư viện animation nếu chưa cần.
- Chuyển động ngắn, tiết chế; không trang trí chạy vô hạn.
- Không làm dịch chuyển bố cục hoặc cản thao tác.
- Nội dung không phụ thuộc vào animation mới được hiển thị.
- Không giấu nội dung mãi khi observer không chạy.
- Cleanup observer khi component unmount.
- Hỗ trợ prefers-reduced-motion: reduce:
  tắt animation, transition và smooth scrolling.
- Không dùng hiệu ứng cho trạng thái disabled gây hiểu nhầm nút còn hoạt động.

10. KIỂM TRA THEO YÊU CẦU GIAO DIỆN PA3

Kiểm tra đúng ba chiều rộng:
- 360px.
- 768px.
- 1280px.

Với từng màn hình liên quan:
- Không có horizontal scroll.
- Không có trường nhập hoặc nội dung vượt viewport.
- Có landmarks phù hợp và đúng một main/H1.
- Không bỏ cấp heading.
- Mọi input có visible label.
- Lỗi theo trường nối với input bằng aria-describedby/aria-invalid.
- Có thể thao tác bằng bàn phím.
- Vùng bấm mobile đạt tối thiểu 44px.
- Mở URL trực tiếp và reload vẫn hoạt động.
- Signed-out vào trang được bảo vệ phải đi đến đăng nhập và trở về route phù hợp.
- Vai trò sai bị chặn; logout xóa phiên.

Trạng thái dữ liệu:
- Loading khi API chậm.
- Error kèm retry.
- Empty rõ ràng.
- Retry phục hồi tại chỗ, không cần reload cả trang.
- Không tự polling hoặc gửi request lặp khi không cần.
- Input đã nhập được giữ sau lỗi.
- Phản hồi 400 được ánh xạ vào đúng trường.
- Submit hai lần khi pending chỉ gửi một request.

Có thể dùng mock normal/slow/error/empty hoặc fault injection biệt lập để kiểm tra trạng thái giao diện, nhưng không coi chúng là bằng chứng nghiệp vụ PA4 hoặc giao dịch sandbox thật.

11. VERIFICATION

- Chạy các frontend tests hiện có phù hợp với thay đổi.
- Chạy ESLint.
- Build lại client/dist.
- Chạy git diff --check.
- Không làm yếu, xóa, skip hoặc sửa assertion chỉ để test đạt.
- Kiểm tra không có thay đổi ngoài phạm vi ở docs/api, mock, server hoặc tests backend.

Dùng Nu Html Checker/W3C checker trên HTML sau khi React render của bản production:
- Không chỉ kiểm tra dist/index.html rỗng.
- Không dùng Vite dev HTML thay cho production.
- Sửa lỗi/cảnh báo semantic hợp lệ.
- Ghi rõ công cụ, kết quả thực tế và giới hạn nếu checker không chạy được.

Chụp lại ảnh desktop/mobile sau khi sửa:
- Xem ảnh để kiểm tra thực tế.
- Ảnh bàn giao phải ở trạng thái animation đã hoàn tất hoặc tắt animation khi chụp.
- Kiểm tra chuyển động và reduced motion riêng.

Không seed/reset database development hoặc thực hiện thanh toán thật để kiểm tra hiệu ứng.
Các kiểm tra có thay đổi dữ liệu phải dùng môi trường biệt lập.

12. TÀI LIỆU VÀ BÀN GIAO

Cập nhật tài liệu trong phạm vi cần thiết:
- FRONTEND.md: thay đổi giao diện, API thực sự được gọi, thư viện và cách kiểm tra.
- PA3_FRONTEND_AUDIT.md: tiêu chí giao diện, bằng chứng và giới hạn.
- brief.md: prompt thực tế và các xác nhận phạm vi.
- AI-LOG.md: công cụ, thay đổi, lỗi thực tế phát hiện được và kết quả kiểm tra.

Không:
- Bịa kết quả test, lỗi, quyết định Product Owner hoặc lịch sử Git.
- Tự nâng điểm self-assessment.
- Gọi kiểm tra giao diện là nghiệm thu toàn bộ G1–G11.
- Tuyên bố đạt toàn bộ PA3 khi mới kiểm tra phần UI.
- Thay đổi toàn bộ PA4 để đáp ứng mock PA3 cũ.

Báo cáo cuối cần nêu:
- Những gì đã sửa và lý do.
- Những yêu cầu giao diện PA3 đã được xác minh.
- Tests/build/lint/checker thực sự đã chạy.
- Ảnh trước/sau và đường dẫn báo cáo.
- Phần chưa kiểm tra hoặc còn giới hạn.


## Prompt 25:
Hãy triển khai chức năng “Tiếp tục thanh toán” cho giao dịch VNPay đang chờ và còn hạn trong codebase GradStudio hiện tại.

Mục tiêu: khi khách đã mở một giao dịch cọc 30% hoặc thanh toán 70%, sau đó đóng trang VNPay và quay lại GradStudio, khách có thể tiếp tục chính giao dịch đó. Không bắt khách chờ hết hạn và không tạo giao dịch mới.

1. Đọc và kiểm tra trước khi sửa

Đọc:
- AGENT.md.
- PA4-rubric-express-back-end.md.
- docs/api/README.md.
- docs/api/06-payments.md và các contract liên quan.
- BACKEND.md, FRONTEND.md.
- Code checkout, payment session, VNPay và BookingCheckout.jsx.
- Các test hiện có liên quan đến thanh toán.

Kiểm tra git status và giữ nguyên các thay đổi đang có của người dùng. Không ghi đè, reset hoặc gom chúng vào commit của nhiệm vụ này.

Đối chiếu hành vi hiện tại với quyết định PO:
- Mỗi booking và cùng đợt thanh toán chỉ được có một giao dịch đang chờ còn hạn.
- Yêu cầu tạo giao dịch mới khi đã có giao dịch còn hạn phải trả 409, kèm thông báo và thời điểm hết hạn, kể cả khi chọn cổng khác.
- Giao diện cho khách tiếp tục giao dịch cũ.
- Đóng tab hoặc mất mạng không làm giao dịch tự thất bại.
- Hủy/thất bại chỉ được ghi nhận từ kết quả cổng đã được server xác minh.
- Thời hạn nội bộ phải khớp thời hạn đã gửi sang cổng.

2. Hành vi cần đạt

Khi booking có giao dịch phù hợp đang chờ và còn hạn:
- Hiển thị nút “Tiếp tục thanh toán”.
- Hiển thị thời điểm hết hạn dễ hiểu theo giờ Việt Nam.
- Bấm nút sẽ mở lại giao dịch VNPay cũ.
- Không tạo thêm payment session hoặc mã tham chiếu.
- Không gia hạn thời điểm hết hạn.
- Reload trang hoặc khởi động lại backend không làm mất khả năng tiếp tục.

Áp dụng cho cả:
- Cọc 30%.
- Phần còn lại 70%.

Khi giao dịch đã hết hạn:
- Không cung cấp đường dẫn tiếp tục.
- Hiển thị trạng thái/thông báo phù hợp.
- Cho phép tạo giao dịch mới nếu booking vẫn đủ điều kiện theo contract.

Khi giao dịch đã thành công hoặc thất bại:
- Không cung cấp đường dẫn tiếp tục.
- Đọc lại trạng thái booking/session để hiển thị hành động phù hợp.
- Không cho đóng cọc lại nếu khoản cọc đã được nhận và bảo lưu do trùng lịch.

Nếu người dùng thao tác từ nhiều tab:
- Backend vẫn ngăn tạo thêm giao dịch đang chờ.
- Khi checkout trả PENDING_PAYMENT_BLOCK, giao diện có thể đọc lại giao dịch đang chờ và cho tiếp tục.
- Không tự động lặp yêu cầu checkout vô hạn.

3. Thiết kế API và lưu dữ liệu

Trước khi triển khai:
- Xác định API hiện có có thể trả thông tin giao dịch đang chờ và đường dẫn tiếp tục hay chưa.
- Ưu tiên mở rộng endpoint phù hợp hiện có; chỉ thêm endpoint nếu có lý do rõ ràng.
- Cập nhật contract và mục Changes trước, rồi commit riêng.
- Ghi rõ request, response, quyền truy cập, điều kiện trạng thái, thời hạn và các lỗi.

Việc tiếp tục phải sử dụng dữ liệu giao dịch đã lưu bền vững:
- Giữ nguyên reference, số tiền, merchant, thời điểm tạo và thời điểm hết hạn.
- Không dựng giao dịch mới bằng thời gian hiện tại.
- Không phụ thuộc bộ nhớ của process hoặc URL chỉ được giữ ở frontend.
- Nếu cần bổ sung schema, thêm migration mới, không sửa migration đã áp dụng.
- Không lộ merchant secret hoặc dữ liệu bí mật trong API/log.

Chọn cách lưu hoặc tái tạo đường dẫn checkout dựa trên kiến trúc hiện tại và tài liệu tích hợp đã xác minh. Giải thích lựa chọn và giới hạn tương thích với các session cũ chưa có đủ dữ liệu; không tự đoán thông tin còn thiếu.

Nếu session cũ không thể tiếp tục an toàn, trả trạng thái/lỗi được tài liệu hóa, không âm thầm tạo một giao dịch thay thế.

4. Quyền truy cập và tính nhất quán

- Chỉ Customer sở hữu booking mới được lấy thông tin để tiếp tục thanh toán.
- Không có token trả 401.
- Sai role hoặc sai chủ sở hữu trả 403/404 theo contract.
- Không cho thay đổi số tiền, phase, reference hoặc deadline qua request.
- Giữ nguyên các quy tắc settlement, xác minh kết quả và chống áp dụng lặp hiện có.
- Không gọi cổng thanh toán để chủ động hủy giao dịch.
- Không thêm QueryDR, webhook hay thư viện mới nếu không thực sự cần cho chức năng này.

Xử lý trường hợp session đổi trạng thái trong lúc giao diện đang mở. Không tuyên bố một URL đảm bảo thanh toán được nếu giao dịch đã được xử lý hoặc hết hạn sau thời điểm server trả response; backend vẫn phải kiểm tra kết quả theo quy tắc hiện có.

5. Quy trình test trước

Tuân thủ quy trình của AGENT.md:
- Sửa contract trước nếu cần và commit.
- Viết test HTTP cho hành vi mới.
- Chạy test và chứng minh thất bại đúng nguyên nhân.
- Commit test đang thất bại.
- Sau đó mới viết implementation.
- Không sửa assertion, contract hay seed chỉ để làm test đạt.
- Không dựng lại lịch sử test-first sau khi hoàn thành.
- Sau mỗi bước kiểm tra git diff -- server/test và các test frontend liên quan.

Test tối thiểu cần chứng minh:
a. Chủ booking tiếp tục được phiên cọc còn hạn.
b. Chủ booking tiếp tục được phiên 70% còn hạn.
c. Reference, amount, createdAt và expiresAt không đổi sau khi tiếp tục nhiều lần.
d. Không tăng số session hoặc ghi thêm tác dụng phụ không mong muốn.
e. Khả năng tiếp tục tồn tại sau khi tạo lại app/pool hoặc restart phù hợp với test hiện có.
f. Không tiếp tục được phiên hết hạn/thành công/thất bại.
g. Không tiếp tục được phiên của người khác hoặc bằng role không hợp lệ.
h. Checkout trùng vẫn trả 409, có deadline, và không tạo session thứ hai.
i. Giao diện xử lý PENDING_PAYMENT_BLOCK bằng cách cho tiếp tục phiên hiện có.
j. Reload trang vẫn hiển thị đúng hành động.
k. Lỗi API/mất mạng có thông báo và cho thử lại, không gửi checkout lặp vô hạn.
l. Không làm hỏng cọc bảo lưu, thanh toán 70%, xử lý kết quả lặp và các nhánh hết hạn hiện có.

Test dùng PostgreSQL riêng, không reset database phát triển. Không dùng thanh toán giả làm bằng chứng đã thử VNPay sandbox thật.

6. Giao diện

Thay thông báo hiện tại trong BookingCheckout.jsx:
“Không thể khôi phục URL qua API hiện tại… chờ hết hạn rồi thử lại.”

Bằng luồng sử dụng được:
- Có phiên còn hạn: “Tiếp tục thanh toán”.
- Có thời điểm hết hạn rõ ràng.
- Có loading, lỗi và retry.
- Chặn bấm lặp khi request đang chạy.
- Dùng tiếng Việt dễ hiểu, không đưa chi tiết API hoặc mã lỗi nội bộ vào nội dung chính dành cho khách.
- Giữ cách gọi /api tương đối và xử lý 401 dùng chung.
- Giữ phong cách giao diện hiện tại, không thay theme hoặc thêm thư viện.

7. Kiểm chứng và tài liệu

Sau khi triển khai:
- Chạy test liên quan trước.
- Chạy toàn bộ backend tests bằng Node 22.
- Chạy frontend tests, lint và build.
- Cập nhật client/dist theo quy tắc repository.
- Kiểm tra git diff --check.
- Nếu thử trình duyệt, dùng database/storage riêng và tránh chiếm hoặc dừng server người dùng đang chạy.

Cập nhật:
- BACKEND.md: API, cách kiểm tra và giới hạn.
- FRONTEND.md: luồng tiếp tục thanh toán.
- AI-LOG.md: công cụ, yêu cầu, thay đổi, lỗi thực tế, kiểm tra.
- Không ghi đã nghiệm thu sandbox nếu chưa thực sự thử.

Kết thúc báo cáo:
- Đã thay đổi gì và các file chính.
- Cách sử dụng “Tiếp tục thanh toán”.
- API đã thêm/sửa.
- Migration hoặc giới hạn đối với session cũ.
- Kết quả test và kiểm tra thực tế.
- Phần nào còn chưa kiểm chứng.

Thực hiện đến khi chức năng hoàn chỉnh trong phạm vi trên. Nếu phát hiện mâu thuẫn yêu cầu hoặc thiếu dữ liệu bắt buộc để tiếp tục giao dịch cũ, nêu rõ bằng chứng và điểm bị chặn; không tự đổi quy tắc nghiệp vụ.
