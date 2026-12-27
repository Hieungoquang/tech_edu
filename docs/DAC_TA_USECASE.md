# ĐẶC TẢ USE CASE — HỆ THỐNG HỌC TẬP CNTT TRỰC TUYẾN (ITLEARNING SYSTEM / TECHEDU LEARNING HUB)

Tài liệu này mô tả chi tiết các Use Case của hệ thống **ITLearning System (TechEdu Learning Hub)**, được xây dựng dựa trên kiến trúc thực tế của hệ thống (Spring Boot Backend, ReactJS Web, React Native Mobile, Judge0 CE Docker cô lập và AI-RAG Service).

---

## 1. Danh sách Tác nhân (Actors)

| STT | Tác nhân | Vai trò hệ thống | Mô tả |
| :-: | :--- | :--- | :--- |
| 1 | **Khách (Guest)** | Chưa đăng nhập | Người dùng truy cập các trang công khai: trang chủ, tìm kiếm khóa học công khai, xem danh sách bài lập trình/đánh giá công khai, xem diễn đàn công khai, xác thực mã chứng chỉ, đăng ký/đăng nhập. |
| 2 | **Học viên (Student)** | `ROLE_STUDENT` | Người học đã đăng nhập; tham gia khóa học, lớp học online, luyện tập trắc nghiệm/flashcard/gõ phím, thi chứng chỉ Tin học ứng dụng (trắc nghiệm + thực hành Office), đánh giá năng lực, luyện lập trình Python/Java, quản lý lộ trình học tập, sổ tay lỗi sai, hỏi đáp AI Tutor và thảo luận cộng đồng. |
| 3 | **Giảng viên (Instructor)** | `ROLE_INSTRUCTOR` | Người giảng dạy; soạn thảo khóa học/bài giảng (gửi duyệt), tạo và quản lý lớp học online, chấm bài học viên, xây dựng ngân hàng câu hỏi/đề thi chứng chỉ/đánh giá năng lực/bài lập trình, dùng AI sinh câu hỏi, theo dõi lộ trình và lỗi sai học viên thuộc phạm vi phụ trách. |
| 4 | **Quản trị viên (Admin)** | `ROLE_ADMIN` | Người vận hành hệ thống; quản lý tài khoản và phân quyền RBAC, danh mục/chủ đề/ngôn ngữ, kiểm duyệt khóa học/bài giảng/cộng đồng, quản lý tài liệu và lập chỉ mục RAG, giám sát hệ thống Judge0/thi cử, xem AuditLog và cấu hình hệ thống. |
| 5 | **Judge0 CE (Hệ thống ngoài)** | External System | Dịch vụ biên dịch và thực thi mã nguồn Python/Java chạy trong mạng Docker cô lập (`judge0_isolated_net`), trả về kết quả chấm từng test case. |
| 6 | **AI-RAG Service (Hệ thống ngoài)** | External System | Dịch vụ FastAPI tích hợp LLM + Qdrant Vector DB + STT/TTS, cung cấp tính năng AI Tutor, Voice Tutor, giải thích lỗi, review code, sinh câu hỏi và lập chỉ mục tài liệu. |
| 7 | **Dịch vụ Email (SMTP)** | External System | Hệ thống gửi email xác minh khôi phục mật khẩu và thông báo hệ thống. |

---

## 2. Danh mục tổng hợp Use Case

| Nhóm phân hệ | Mã UC | Tên Use Case | Tác nhân chính |
| :--- | :---: | :--- | :--- |
| **1. Xác thực & Tài khoản** | UC-01 | Đăng ký tài khoản | Khách |
| | UC-02 | Đăng nhập hệ thống (Web & Mobile) | Khách |
| | UC-03 | Khôi phục mật khẩu | Khách |
| | UC-04 | Quản lý hồ sơ cá nhân & Đổi mật khẩu | Học viên, Giảng viên, Admin |
| **2. Khóa học & Bài giảng** | UC-05 | Tìm kiếm, xem và đăng ký khóa học | Khách, Học viên |
| | UC-06 | Học bài giảng, ghi chú và hoàn thành bài học | Học viên |
| | UC-07 | Quản lý khóa học và bài giảng | Giảng viên |
| | UC-08 | Kiểm duyệt khóa học và bài giảng | Quản trị viên |
| **3. Lớp học trực tuyến** | UC-09 | Tạo và quản lý lớp học trực tuyến | Giảng viên |
| | UC-10 | Tham gia lớp học và nộp bài tập | Học viên |
| | UC-11 | Chấm bài và quản lý học viên lớp học | Giảng viên |
| **4. Luyện tập & Sổ tay lỗi sai** | UC-12 | Luyện tập trắc nghiệm theo chủ đề | Học viên |
| | UC-13 | Học Flashcard và Luyện gõ phím | Học viên |
| | UC-14 | Quản lý Sổ tay lỗi sai và Ôn tập câu sai | Học viên |
| **5. Thi chứng chỉ Tin học ứng dụng** | UC-15 | Quản lý ngân hàng câu hỏi, bài thực hành Office & đề thi chứng chỉ | Giảng viên, Admin |
| | UC-16 | Thi mô phỏng chứng chỉ Tin học (Trắc nghiệm & Thực hành Office) | Học viên |
| | UC-17 | Hiệu chỉnh điểm, chấm lại và công bố kết quả thực hành | Giảng viên, Admin |
| **6. Đánh giá năng lực & Lộ trình** | UC-18 | Làm bài Đánh giá năng lực (Thang điểm 10) | Học viên |
| | UC-19 | Quản lý đề Đánh giá năng lực và Xuất báo cáo | Giảng viên |
| | UC-20 | Xây dựng và Theo dõi Lộ trình học tập cá nhân hóa | Học viên |
| **7. Luyện tập Lập trình trực tuyến** | UC-21 | Luyện tập, chạy thử và nộp bài lập trình (Python/Java) | Học viên |
| | UC-22 | Soạn thảo, kiểm chứng và xuất bản bài tập lập trình | Giảng viên, Admin |
| | UC-23 | Sử dụng AI Trợ giảng trong không gian lập trình | Học viên |
| **8. Trợ giảng AI (LLM + RAG)** | UC-24 | Hỏi đáp với AI Tutor và Voice Tutor | Học viên, Giảng viên |
| | UC-25 | Sinh câu hỏi trắc nghiệm tự động bằng AI | Giảng viên |
| | UC-26 | Quản lý tài liệu tri thức và Lập chỉ mục RAG | Quản trị viên |
| **9. Cộng đồng, Tiến độ & Chứng chỉ** | UC-27 | Tham gia diễn đàn thảo luận cộng đồng | Học viên, Giảng viên |
| | UC-28 | Kiểm duyệt nội dung cộng đồng | Quản trị viên |
| | UC-29 | Theo dõi tiến độ học tập, thành tích và Xác thực chứng chỉ | Học viên, Khách |
| **10. Quản trị hệ thống** | UC-30 | Quản lý người dùng và phân quyền RBAC | Quản trị viên |
| | UC-31 | Quản lý danh mục, cấu hình hệ thống và Nhật ký hoạt động | Quản trị viên |

---

## 3. Đặc tả chi tiết các Use Case

### NHÓM 1: XÁC THỰC & QUẢN LÝ TÀI KHOẢN

#### UC-01: Đăng ký tài khoản

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-01 |
| **Tên Use Case** | Đăng ký tài khoản |
| **Tác nhân chính** | Khách (Guest) |
| **Mô tả tóm tắt** | Cho phép người dùng mới tạo tài khoản trên nền tảng Web hoặc Mobile với vai trò mặc định là Học viên (`ROLE_STUDENT`). |
| **Điều kiện tiên quyết** | Người dùng chưa đăng nhập vào hệ thống. |
| **Điều kiện sau** | Tài khoản mới được lưu trong CSDL với mật khẩu đã mã hóa (BCrypt), trạng thái hoạt động (`isActive = true`) và vai trò `STUDENT`. |
| **Luồng sự kiện chính** | 1. Người dùng truy cập trang Đăng ký (`/register`) trên Web hoặc màn hình Đăng ký trên Mobile.<br>2. Hệ thống hiển thị biểu mẫu gồm: Họ tên, Tên đăng nhập (username), Email, Mật khẩu, Xác nhận mật khẩu.<br>3. Người dùng nhập đầy đủ thông tin và nhấn **Đăng ký**.<br>4. Hệ thống kiểm tra tính hợp lệ của dữ liệu (định dạng email, độ dài mật khẩu, khớp mật khẩu xác nhận) và kiểm tra trùng lặp username/email trong CSDL.<br>5. Hệ thống mã hóa mật khẩu, gán cứng vai trò `STUDENT` (bỏ qua mọi tham số `role` nếu client cố tình gửi lên) và lưu người dùng mới vào CSDL.<br>6. Hệ thống thông báo đăng ký thành công và chuyển hướng người dùng đến trang Đăng nhập. |
| **Luồng thay thế / Ngoại lệ** | - **E1 (Dữ liệu không hợp lệ)**: Nếu thiếu trường bắt buộc, email sai định dạng hoặc mật khẩu xác nhận không khớp, hệ thống hiển thị thông báo lỗi tương ứng tại trường dữ liệu.<br>- **E2 (Trùng tài khoản)**: Nếu username hoặc email đã tồn tại, hệ thống từ chối tạo tài khoản và yêu cầu nhập thông tin khác. |
| **Quy tắc nghiệp vụ** | - Client không được phép tự chọn vai trò `ADMIN` hoặc `INSTRUCTOR` khi đăng ký.<br>- Mật khẩu bắt buộc mã hóa một chiều trước khi lưu trữ. |

---

#### UC-02: Đăng nhập hệ thống (Web & Mobile)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-02 |
| **Tên Use Case** | Đăng nhập hệ thống (Web & Mobile) |
| **Tác nhân chính** | Khách (Guest) |
| **Mô tả tóm tắt** | Xác thực danh tính người dùng để cấp phiên làm việc (`HttpSession` trên Web hoặc HMAC-SHA256 `Bearer Token` trên Mobile) và điều hướng theo vai trò. |
| **Điều kiện tiên quyết** | Người dùng đã có tài khoản hợp lệ trong hệ thống và tài khoản đang ở trạng thái kích hoạt (`isActive = true`). |
| **Điều kiện sau** | Phiên đăng nhập được thiết lập; người dùng được chuyển đến trang phù hợp với vai trò (`ADMIN` → Admin Dashboard, `INSTRUCTOR` → Instructor Dashboard, `STUDENT` → Trang chủ/Học tập). |
| **Luồng sự kiện chính** | 1. Người dùng mở trang Đăng nhập (`/login`) hoặc ứng dụng Mobile.<br>2. Người dùng nhập Tên đăng nhập/Email và Mật khẩu, sau đó nhấn **Đăng nhập**.<br>3. Hệ thống truy vấn tài khoản trong CSDL và đối chiếu mật khẩu đã mã hóa.<br>4. Hệ thống kiểm tra trạng thái `isActive` của tài khoản.<br>5. Nếu hợp lệ, hệ thống khởi tạo `HttpSession` (Web) hoặc phát hành HMAC-SHA256 Bearer Token (Mobile), lưu thông tin `userId`, `role` vào phiên.<br>6. Hệ thống trả về thông tin người dùng và điều hướng vào giao diện tương ứng với vai trò. |
| **Luồng thay thế / Ngoại lệ** | - **E1 (Sai thông tin)**: Tên đăng nhập hoặc mật khẩu không chính xác → hệ thống trả về thông báo lỗi xác thực.<br>- **E2 (Tài khoản bị khóa)**: `isActive = false` → hệ thống từ chối đăng nhập và thông báo tài khoản đã bị vô hiệu hóa.<br>- **A1 (Bắt buộc đổi mật khẩu)**: Nếu tài khoản vừa được Admin reset mật khẩu và gắn cờ bắt buộc đổi mật khẩu, hệ thống yêu cầu thực hiện `/force-change-password` trước khi sử dụng. |
| **Quy tắc nghiệp vụ** | - Mọi request Mobile API đều phải kiểm tra chữ ký Bearer Token và trạng thái `isActive` theo thời gian thực. |

---

#### UC-03: Khôi phục mật khẩu

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-03 |
| **Tên Use Case** | Khôi phục mật khẩu |
| **Tác nhân chính** | Khách (Guest) |
| **Tác nhân phụ** | Dịch vụ Email (SMTP) |
| **Mô tả tóm tắt** | Cho phép người dùng đặt lại mật khẩu khi quên thông qua quy trình xác minh mã OTP gửi qua email (3 bước). |
| **Điều kiện tiên quyết** | Tài khoản đã đăng ký email hợp lệ trong hệ thống. |
| **Điều kiện sau** | Mật khẩu mới được mã hóa và cập nhật vào CSDL; mã xác minh cũ bị vô hiệu hóa. |
| **Luồng sự kiện chính** | 1. Người dùng chọn **Quên mật khẩu** tại trang đăng nhập.<br>2. Người dùng nhập địa chỉ email đã đăng ký và nhấn **Gửi mã xác minh**.<br>3. Hệ thống kiểm tra email tồn tại, sinh mã xác minh có thời hạn và gửi qua dịch vụ SMTP.<br>4. Người dùng nhập mã xác minh nhận được từ email.<br>5. Hệ thống kiểm tra tính hợp lệ và thời hạn của mã.<br>6. Người dùng nhập mật khẩu mới và xác nhận mật khẩu mới, nhấn **Đặt lại mật khẩu**.<br>7. Hệ thống cập nhật mật khẩu mới, xóa mã xác minh và chuyển hướng về trang Đăng nhập. |
| **Luồng thay thế / Ngoại lệ** | - **E1 (Email không tồn tại)**: Hệ thống thông báo không tìm thấy tài khoản gắn với email.<br>- **E2 (Mã xác minh sai hoặc hết hạn)**: Hệ thống từ chối và cho phép gửi lại mã mới.<br>- **E3 (Lỗi gửi SMTP)**: Hệ thống ghi log lỗi và thông báo thử lại sau. |
| **Quy tắc nghiệp vụ** | - Mã xác minh chỉ có hiệu lực một lần và trong khoảng thời gian quy định. |

---

#### UC-04: Quản lý hồ sơ cá nhân & Đổi mật khẩu

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-04 |
| **Tên Use Case** | Quản lý hồ sơ cá nhân & Đổi mật khẩu |
| **Tác nhân chính** | Học viên, Giảng viên, Quản trị viên (Người dùng đã đăng nhập) |
| **Mô tả tóm tắt** | Cho phép người dùng xem, cập nhật thông tin cá nhân (họ tên, ảnh đại diện, giới thiệu, cài đặt) và thay đổi mật khẩu tài khoản của chính mình. |
| **Điều kiện tiên quyết** | Người dùng đã đăng nhập thành công. |
| **Điều kiện sau** | Thông tin hồ sơ hoặc mật khẩu mới được cập nhật thành công trong CSDL. |
| **Luồng sự kiện chính** | 1. Người dùng truy cập trang **Hồ sơ cá nhân** (`/profile`).<br>2. Hệ thống tải và hiển thị thông tin hiện tại của người dùng.<br>3. Người dùng chỉnh sửa thông tin cá nhân (họ tên, ảnh đại diện, thông tin liên hệ) và nhấn **Lưu thay đổi**.<br>4. Hệ thống kiểm tra hợp lệ và cập nhật hồ sơ cho `currentUser.id`.<br>5. Nếu người dùng chọn tab **Đổi mật khẩu**: nhập mật khẩu hiện tại, mật khẩu mới, xác nhận mật khẩu mới và nhấn **Cập nhật**.<br>6. Hệ thống xác thực mật khẩu hiện tại, mã hóa và lưu mật khẩu mới, thông báo thành công. |
| **Luồng thay thế / Ngoại lệ** | - **E1 (Sai mật khẩu cũ)**: Hệ thống từ chối đổi mật khẩu và hiển thị lỗi.<br>- **E2 (File ảnh không hợp lệ)**: Ảnh đại diện vượt kích thước hoặc sai định dạng → hệ thống từ chối tải lên. |
| **Quy tắc nghiệp vụ** | - Người dùng chỉ được sửa hồ sơ của chính mình; hệ thống bỏ qua mọi trường nhạy cảm (`role`, `isActive`) nếu bị chèn vào request. |

---

### NHÓM 2: KHÓA HỌC & BÀI GIẢNG

#### UC-05: Tìm kiếm, xem và đăng ký khóa học

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-05 |
| **Tên Use Case** | Tìm kiếm, xem và đăng ký khóa học |
| **Tác nhân chính** | Khách (xem), Học viên (đăng ký) |
| **Mô tả tóm tắt** | Cho phép tìm kiếm, lọc theo danh mục/từ khóa, xem chi tiết khóa học đã được phê duyệt và đăng ký tham gia học. |
| **Điều kiện tiên quyết** | Khóa học ở trạng thái `APPROVED`/`PUBLISHED` và `isActive = true`. Để đăng ký học, người dùng phải đăng nhập. |
| **Điều kiện sau** | Bản ghi đăng ký khóa học (`Enrollment`) được tạo cho học viên; học viên có thể truy cập nội dung bài giảng. |
| **Luồng sự kiện chính** | 1. Người dùng truy cập danh sách khóa học (`/courses`) hoặc sử dụng thanh tìm kiếm.<br>2. Hệ thống lọc và hiển thị danh sách các khóa học công khai theo từ khóa, danh mục hoặc trình độ.<br>3. Người dùng chọn một khóa học để xem chi tiết (mô tả, đề cương chương/bài, giảng viên, đánh giá).<br>4. Học viên nhấn nút **Đăng ký khóa học**.<br>5. Hệ thống kiểm tra trạng thái đăng nhập và kiểm tra xem học viên đã đăng ký khóa học chưa.<br>6. Hệ thống tạo bản ghi đăng ký, khởi tạo tiến độ học tập 0% và chuyển học viên vào trang học bài đầu tiên. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Chưa đăng nhập)**: Khi Khách nhấn Đăng ký, hệ thống chuyển hướng đến trang Đăng nhập.<br>- **A2 (Đã đăng ký trước đó)**: Nút hiển thị **Tiếp tục học** và dẫn thẳng đến bài học gần nhất.<br>- **E1 (Khóa học chưa duyệt/bị ẩn)**: Hệ thống trả về `404` hoặc `403` đối với học viên thường. |
| **Quy tắc nghiệp vụ** | - Chỉ hiển thị công khai các khóa học đã qua kiểm duyệt (`APPROVED`/`PUBLISHED`) và đang hoạt động (`isActive = true`). |

---

#### UC-06: Học bài giảng, ghi chú và hoàn thành bài học

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-06 |
| **Tên Use Case** | Học bài giảng, ghi chú và hoàn thành bài học |
| **Tác nhân chính** | Học viên (Student) |
| **Mô tả tóm tắt** | Học viên xem nội dung bài giảng (video, văn bản, tài liệu đính kèm), tạo ghi chú cá nhân, bình luận hỏi đáp trong bài học và đánh dấu hoàn thành bài để cập nhật tiến độ. |
| **Điều kiện tiên quyết** | Học viên đã đăng nhập và đã đăng ký khóa học chứa bài giảng. |
| **Điều kiện sau** | Trạng thái hoàn thành bài học được lưu, phần trăm tiến độ khóa học và điểm gamification/lộ trình được cập nhật; ghi chú/bình luận được lưu vào CSDL. |
| **Luồng sự kiện chính** | 1. Học viên mở trình học bài giảng (`LessonPlayerPage`) của một khóa học.<br>2. Hệ thống hiển thị danh sách chương/bài, nội dung bài giảng hiện tại, khung ghi chú cá nhân và khu vực bình luận.<br>3. Học viên theo dõi video/nội dung bài học.<br>4. Học viên có thể thêm/sửa/xóa **Ghi chú cá nhân** gắn với bài giảng (`/api/lesson-notes`).<br>5. Học viên có thể đăng bình luận hoặc trả lời câu hỏi dưới bài giảng (`/api/lesson-comments`).<br>6. Học viên nhấn **Hoàn thành bài học**.<br>7. Hệ thống cập nhật trạng thái hoàn thành, tính lại tiến độ khóa học và đồng bộ tiến độ sang Lộ trình học tập. Nếu đạt 100% và đủ điều kiện, hệ thống kích hoạt cấp chứng chỉ hoàn thành. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Sửa/Xóa bình luận)**: Học viên chỉ được sửa hoặc xóa bình luận do chính mình tạo (`authorId === currentUser.id`).<br>- **E1 (Chưa đăng ký khóa học)**: Hệ thống từ chối truy cập nội dung bài học và yêu cầu đăng ký trước. |
| **Quy tắc nghiệp vụ** | - Ghi chú cá nhân là dữ liệu riêng tư, chỉ chủ sở hữu mới xem và chỉnh sửa được.<br>- Bình luận bài giảng áp dụng kiểm tra quyền tác giả nghiêm ngặt. |

---

#### UC-07: Quản lý khóa học và bài giảng (Giảng viên)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-07 |
| **Tên Use Case** | Quản lý khóa học và bài giảng |
| **Tác nhân chính** | Giảng viên (Instructor) |
| **Mô tả tóm tắt** | Giảng viên tạo mới, chỉnh sửa, xóa, sắp xếp chương/bài giảng thuộc khóa học do mình phụ trách, lưu bản nháp và gửi yêu cầu kiểm duyệt lên Quản trị viên. |
| **Điều kiện tiên quyết** | Người dùng đăng nhập với vai trò `ROLE_INSTRUCTOR`. |
| **Điều kiện sau** | Khóa học/bài giảng được lưu ở trạng thái `DRAFT` hoặc chuyển sang `PENDING_APPROVAL` chờ Admin kiểm duyệt. |
| **Luồng sự kiện chính** | 1. Giảng viên truy cập khu vực **Quản lý khóa học** (`/instructor/courses`).<br>2. Hệ thống hiển thị danh sách các khóa học có `instructorId === currentUser.id`.<br>3. Giảng viên nhấn **Tạo khóa học mới**, nhập tiêu đề, mô tả, danh mục, ảnh bìa và lưu ở trạng thái Nháp (`DRAFT`).<br>4. Giảng viên vào trang **Quản lý đề cương** (`InstructorCurriculumPage`) để thêm, sửa, xóa, sắp xếp thứ tự bài giảng, tải lên tài liệu/video.<br>5. Khi hoàn thiện nội dung, giảng viên nhấn **Gửi duyệt** (`POST /api/web/instructor/courses/{id}/submit-approval`).<br>6. Hệ thống kiểm tra khóa học có đủ thông tin cơ bản và ít nhất một bài giảng, sau đó chuyển trạng thái sang chờ duyệt và thông báo cho Quản trị viên. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Bị từ chối duyệt)**: Giảng viên xem lý do từ chối (`rejectionReason`) từ Admin, chỉnh sửa nội dung và gửi duyệt lại.<br>- **E1 (Truy cập khóa học của GV khác)**: Hệ thống kiểm tra ownership (`instructorId !== currentUser.id`) và trả về lỗi `403 Forbidden`. |
| **Quy tắc nghiệp vụ** | - Giảng viên không thể tự phê duyệt khóa học của mình.<br>- Mọi thao tác sửa/xóa đều bắt buộc qua bước kiểm tra quyền sở hữu. |

---

#### UC-08: Kiểm duyệt khóa học và bài giảng (Quản trị viên)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-08 |
| **Tên Use Case** | Kiểm duyệt khóa học và bài giảng |
| **Tác nhân chính** | Quản trị viên (Admin) |
| **Mô tả tóm tắt** | Quản trị viên xem xét nội dung khóa học và bài giảng do giảng viên gửi lên để phê duyệt công khai, từ chối kèm lý do, hoặc tạm ẩn/đình chỉ khi phát hiện vi phạm. |
| **Điều kiện tiên quyết** | Người dùng đăng nhập với vai trò `ROLE_ADMIN`; có khóa học/bài giảng đang chờ duyệt hoặc đang hoạt động. |
| **Điều kiện sau** | Trạng thái khóa học/bài giảng được cập nhật (`APPROVED`, `REJECTED` hoặc `isActive = false`), lưu `approvedBy`, `approvedAt`, `rejectionReason` và ghi nhận vào `AuditLog`. |
| **Luồng sự kiện chính** | 1. Admin truy cập trang **Kiểm duyệt khóa học** (`AdminCourseModerationPage`).<br>2. Hệ thống hiển thị danh sách khóa học/bài giảng theo trạng thái (Chờ duyệt, Đã duyệt, Từ chối).<br>3. Admin mở xem chi tiết nội dung khóa học và các bài giảng bên trong.<br>4. Admin chọn **Phê duyệt** (`POST /api/web/admin/courses/{id}/approve`) hoặc **Từ chối** (`.../reject`) kèm lý do cụ thể.<br>5. Hệ thống cập nhật trạng thái, lưu thông tin người duyệt và thời điểm duyệt, gửi thông báo cho Giảng viên và ghi bản ghi vào `AuditLog`. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Đình chỉ khóa học vi phạm)**: Admin nhấn `toggle-active` để ẩn khóa học đang công khai.<br>- **E1 (Cố gắng sửa nội dung chuyên môn)**: Admin không được trực tiếp chỉnh sửa nội dung khóa học của Giảng viên (`PUT /courses/{id}` trả về `403`).<br>- **E2 (Từ chối không có lý do)**: Hệ thống yêu cầu bắt buộc nhập `rejectionReason`. |
| **Quy tắc nghiệp vụ** | - Tách bạch rõ quyền biên soạn (Giảng viên) và quyền kiểm duyệt (Admin).<br>- Mọi hành động duyệt/từ chối/ẩn đều phải lưu `AuditLog`. |

---

### NHÓM 3: LỚP HỌC TRỰC TUYẾN (CLASSROOM)

#### UC-09: Tạo và quản lý lớp học trực tuyến (Giảng viên)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-09 |
| **Tên Use Case** | Tạo và quản lý lớp học trực tuyến |
| **Tác nhân chính** | Giảng viên (Instructor) |
| **Tác nhân phụ** | Quản trị viên (giám sát/khóa lớp vi phạm) |
| **Mô tả tóm tắt** | Giảng viên tạo lớp học online, cấu hình thông tin lớp, duyệt/quản lý thành viên, đăng thông báo, giao bài tập và mở/khóa lớp học của mình. |
| **Điều kiện tiên quyết** | Người dùng đăng nhập với vai trò `ROLE_INSTRUCTOR`. |
| **Điều kiện sau** | Lớp học được tạo/cập nhật trong CSDL với `createdByUserId = currentUser.id`; thông báo và bài tập hiển thị tới học viên trong lớp. |
| **Luồng sự kiện chính** | 1. Giảng viên truy cập mục **Lớp học trực tuyến** (`/classrooms`) và chọn **Tạo lớp học**.<br>2. Giảng viên nhập tên lớp, mô tả, mã tham gia/chế độ duyệt và nhấn **Tạo**.<br>3. Hệ thống tạo lớp học mới và gắn quyền sở hữu cho Giảng viên.<br>4. Trong trang **Quản lý lớp học** (`ClassroomManagePage`), Giảng viên duyệt yêu cầu tham gia, xóa thành viên vi phạm, đăng thông báo lớp (`InstructorAnnouncementsPage`), trả lời hỏi đáp (`InstructorQnaPage`) và giao bài tập.<br>5. Giảng viên có thể khóa hoặc mở lại lớp học của chính mình khi kết thúc khóa. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Admin đình chỉ lớp vi phạm)**: Admin gọi `POST /api/web/classrooms/{id}/toggle-lock` để khóa lớp học vi phạm quy định.<br>- **E1 (Sửa lớp của GV khác)**: Hệ thống kiểm tra `createdByUserId === currentUser.id`, từ chối bằng mã `403`. |
| **Quy tắc nghiệp vụ** | - Admin không trực tiếp giảng dạy thay Giảng viên, chỉ có quyền giám sát và khóa/đình chỉ lớp vi phạm. |

---

#### UC-10: Tham gia lớp học và nộp bài tập (Học viên)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-10 |
| **Tên Use Case** | Tham gia lớp học và nộp bài tập |
| **Tác nhân chính** | Học viên (Student) |
| **Mô tả tóm tắt** | Học viên tìm kiếm hoặc nhập mã lớp học để xin tham gia, theo dõi thông báo/tài liệu lớp và nộp bài tập do giảng viên giao. |
| **Điều kiện tiên quyết** | Học viên đã đăng nhập; lớp học đang ở trạng thái mở (không bị khóa). |
| **Điều kiện sau** | Học viên trở thành thành viên lớp (hoặc ở trạng thái chờ duyệt); bài nộp được lưu kèm thời điểm nộp. |
| **Luồng sự kiện chính** | 1. Học viên truy cập danh sách **Lớp học** (`/classrooms`) và chọn lớp muốn tham gia.<br>2. Học viên nhấn **Tham gia lớp học**.<br>3. Hệ thống thêm học viên vào lớp (hoặc tạo yêu cầu chờ Giảng viên duyệt).<br>4. Sau khi vào lớp (`ClassroomDetailPage`), học viên xem thông báo, tài liệu và danh sách bài tập.<br>5. Học viên chọn một bài tập, nhập nội dung/đính kèm tệp bài làm và nhấn **Nộp bài**.<br>6. Hệ thống lưu bài nộp và hiển thị trạng thái **Đã nộp / Chờ chấm điểm**. |
| **Luồng thay thế / Ngoại lệ** | - **E1 (Lớp đã bị khóa)**: Hệ thống không cho phép tham gia mới hoặc nộp bài.<br>- **E2 (Quá hạn nộp bài)**: Hệ thống thông báo đã hết hạn nộp (hoặc đánh dấu nộp muộn theo cấu hình lớp). |
| **Quy tắc nghiệp vụ** | - Học viên chỉ xem được bài tập và kết quả chấm điểm của chính mình. |

---

#### UC-11: Chấm bài và quản lý học viên lớp học (Giảng viên)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-11 |
| **Tên Use Case** | Chấm bài và quản lý học viên lớp học |
| **Tác nhân chính** | Giảng viên (Instructor) |
| **Mô tả tóm tắt** | Giảng viên xem danh sách bài nộp của học viên trong lớp mình phụ trách, chấm điểm theo rubric/thang điểm, viết nhận xét và xuất danh sách học viên. |
| **Điều kiện tiên quyết** | Giảng viên đăng nhập (`ROLE_INSTRUCTOR`) và là chủ sở hữu lớp học/khóa học tương ứng. |
| **Điều kiện sau** | Điểm số và nhận xét được lưu vào CSDL; thông báo kết quả chấm được gửi đến học viên. |
| **Luồng sự kiện chính** | 1. Giảng viên truy cập trang **Chấm bài** (`InstructorGradingPage`) hoặc **Quản lý học viên** (`InstructorStudentsPage`).<br>2. Hệ thống chỉ hiển thị danh sách bài nộp và học viên thuộc phạm vi `instructorId` của Giảng viên.<br>3. Giảng viên mở chi tiết một bài nộp của học viên.<br>4. Giảng viên nhập điểm số, nhận xét chi tiết và nhấn **Lưu kết quả chấm**.<br>5. Hệ thống lưu điểm, cập nhật trạng thái bài nộp sang **Đã chấm** và gửi thông báo cho học viên.<br>6. Giảng viên có thể nhấn **Xuất danh sách học viên** (`/api/web/instructor/students/export`) để tải tệp báo cáo. |
| **Luồng thay thế / Ngoại lệ** | - **E1 (Điểm ngoài khoảng hợp lệ)**: Hệ thống báo lỗi validation nếu điểm âm hoặc vượt điểm tối đa.<br>- **E2 (Truy cập bài nộp lớp khác)**: Hệ thống chặn với lỗi `403 Forbidden`. |
| **Quy tắc nghiệp vụ** | - Admin chỉ được xem thống kê tổng hợp, không được tự ý sửa điểm học viên.<br>- Học viên A không thể xem bài nộp hoặc điểm số của học viên B. |

---

### NHÓM 4: LUYỆN TẬP TRẮC NGHIỆM, FLASHCARD, GÕ PHÍM & SỔ TAY LỖI SAI

#### UC-12: Luyện tập trắc nghiệm theo chủ đề

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-12 |
| **Tên Use Case** | Luyện tập trắc nghiệm theo chủ đề |
| **Tác nhân chính** | Học viên (Student) |
| **Mô tả tóm tắt** | Học viên chọn bài luyện tập/quiz theo chủ đề hoặc tự cấu hình phiên luyện tập, trả lời câu hỏi, nộp bài để hệ thống chấm tự động và lưu lịch sử. |
| **Điều kiện tiên quyết** | Học viên đã đăng nhập; bộ câu hỏi/quiz đang ở trạng thái công khai. |
| **Điều kiện sau** | Kết quả bài làm được chấm tại Backend, lưu vào lịch sử luyện tập; các câu trả lời sai được tự động đồng bộ vào **Sổ tay lỗi sai**. |
| **Luồng sự kiện chính** | 1. Học viên truy cập mục **Luyện tập** (`/practice`), chọn chủ đề hoặc bài quiz và nhấn **Bắt đầu làm bài**.<br>2. Hệ thống gọi `/api/web/practice/quizzes/{id}/start`, trả về danh sách câu hỏi và các phương án trả lời (**không kèm đáp án đúng**).<br>3. Học viên chọn đáp án cho từng câu hỏi.<br>4. Học viên nhấn **Nộp bài**.<br>5. Hệ thống chấm điểm 100% tại Backend, tính điểm số, tỷ lệ đúng/sai và lưu lịch sử.<br>6. Hệ thống tự động ghi nhận các câu làm sai vào module Sổ tay lỗi sai (`MistakeNotebook`) và hiển thị trang kết quả chi tiết kèm đáp án đúng và giải thích. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Xem lịch sử)**: Học viên xem lại các lượt luyện tập trước đó tại `PracticeHistoryPage` và `PracticeResultDetailPage`.<br>- **E1 (Chưa chọn hết câu hỏi)**: Hệ thống hiển thị hộp thoại xác nhận trước khi nộp bài. |
| **Quy tắc nghiệp vụ** | - Tuyệt đối không trả về đáp án đúng cho Client trước khi học viên nộp bài. |

---

#### UC-13: Học Flashcard và Luyện gõ phím

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-13 |
| **Tên Use Case** | Học Flashcard và Luyện gõ phím |
| **Tác nhân chính** | Học viên (Student) |
| **Mô tả tóm tắt** | Học viên ôn tập kiến thức qua thẻ ghi nhớ (Flashcard) với chế độ lật thẻ/đánh dấu và rèn luyện tốc độ gõ phím (WPM, độ chính xác) tại phân hệ Typing Practice. |
| **Điều kiện tiên quyết** | Học viên đã đăng nhập. |
| **Điều kiện sau** | Trạng thái thẻ đã học/đánh dấu và kết quả luyện gõ (WPM, accuracy, lịch sử) được lưu vào CSDL. |
| **Luồng sự kiện chính** | **Luồng A — Học Flashcard:**<br>1. Học viên mở trang **Flashcard** (`FlashcardsPage`), chọn bộ thẻ có sẵn hoặc tự tạo bộ thẻ mới.<br>2. Học viên vào chế độ học (`FlashcardStudyPage`), lật thẻ xem thuật ngữ/định nghĩa và đánh dấu thẻ cần ôn lại.<br>3. Hệ thống cập nhật tiến độ ôn tập của bộ thẻ.<br>**Luồng B — Luyện gõ phím:**<br>1. Học viên mở trang **Luyện gõ phím** (`TypingPage`), chọn bài tập/ngôn ngữ/mức độ.<br>2. Học viên gõ theo đoạn văn bản hiển thị; hệ thống tính thời gian thực tốc độ gõ (WPM), độ chính xác (%) và số lỗi.<br>3. Khi hoàn thành đoạn văn bản, hệ thống lưu kết quả phiên gõ và cập nhật bảng thống kê cá nhân. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Tạo/Sửa/Xóa thẻ cá nhân)**: Học viên tự thêm hoặc xóa thẻ trong bộ flashcard do mình tạo.<br>- **E1 (Thoát giữa chừng)**: Phiên gõ chưa hoàn tất sẽ không được tính vào kỷ lục cá nhân. |
| **Quy tắc nghiệp vụ** | - Kết quả luyện gõ và bộ flashcard cá nhân được gắn với `currentUser.id`. |

---

#### UC-14: Quản lý Sổ tay lỗi sai và Ôn tập câu sai (Mistake Notebook)

| Thành phần | Nội dung |
| :--- | :--- |
| **Mã Use Case** | UC-14 |
| **Tên Use Case** | Quản lý Sổ tay lỗi sai và Ôn tập câu sai |
| **Tác nhân chính** | Học viên (Student) |
| **Tác nhân phụ** | AI-RAG Service, Giảng viên (theo dõi & gợi ý ôn tập) |
| **Mô tả tóm tắt** | Cho phép học viên tổng hợp toàn bộ các câu hỏi đã làm sai từ luyện tập/thi thử, xem giải thích AI, ghi chú cá nhân, đặt lịch nhắc ôn tập, đẩy vào lộ trình học và tạo phiên ôn tập lại. |
| **Điều kiện tiên quyết** | Học viên đã đăng nhập và có ít nhất một câu làm sai được ghi nhận trong hệ thống. |
| **Điều kiện sau** | Các câu ôn tập đạt yêu cầu được cập nhật trạng thái thành thạo; ghi chú, lịch nhắc hoặc mục tiêu lộ trình được lưu. |
| **Luồng sự kiện chính** | 1. Học viên mở trang **Sổ tay lỗi sai** (`MistakeNotebookPage`, `GET /api/mistakes/me`).<br>2. Hệ thống hiển thị danh sách lỗi sai phân nhóm theo chủ đề, mức độ thành thạo và số lần sai.<br>3. Học viên mở chi tiết một lỗi sai, có thể nhấn **Giải thích bằng AI** (`POST /api/mistakes/{id}/explain`), thêm **Ghi chú cá nhân**, đặt **Lịch nhắc ôn tập** hoặc nhấn **Đẩy vào Lộ trình học tập** (`push-to-path`).<br>4. Học viên nhấn **Tạo phiên ôn tập** (`POST /api/mistakes/review-sessions`) để làm lại các câu hay sai.<br>5. Học viên hoàn thành và nộp phiên ôn tập (`POST /api/mistakes/review-sessions/{sessionId}/submit`).<br>6. Hệ thống chấm điểm, cập nhật mức độ thành thạo và giảm ưu tiên cho các câu đã trả lời đúng. |
| **Luồng thay thế / Ngoại lệ** | - **A1 (Giảng viên theo dõi & khuyến nghị)**: Giảng viên xem thống kê lỗi sai của học viên thuộc lớp mình (`/api/mistakes/instructor/overview`) và gửi khuyến nghị ôn tập (`/recommend`).<br>- **E1 (Không có lỗi sai cần ôn)**: Hệ thống hiển thị thông báo học viên đã làm chủ tất cả các câu hỏi. |
| **Quy tắc nghiệp vụ** | - Học viên chỉ truy cập được sổ tay lỗi sai của chính mình. |
