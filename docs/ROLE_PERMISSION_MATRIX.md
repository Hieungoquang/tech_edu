# MA TRẬN PHÂN QUYỀN HỆ THỐNG ITLEARNING_SYSTEM (ROLE PERMISSION MATRIX)

Hệ thống áp dụng mô hình **RBAC (Role-Based Access Control)** kết hợp **Resource Ownership Check** với 3 vai trò chuẩn hóa (`com.ngoquanghieu.itlearning.security.Role`): `ADMIN`, `INSTRUCTOR`, `STUDENT`.

| Phân hệ / Chức năng | ADMIN (Quản trị viên) | INSTRUCTOR (Giảng viên) | STUDENT (Học viên) | Quy tắc sở hữu & Kiểm soát |
| :--- | :---: | :---: | :---: | :--- |
| **Tổng quan & Dashboard** | Toàn hệ thống | Trong phạm vi lớp/khóa học của mình | Trang chủ & tiến độ cá nhân | Scope lọc theo `instructorId` / `userId` |
| **Quản lý người dùng & Phân quyền** | Toàn quyền (Thêm, Sửa, Khóa/Mở, Reset MK, Đổi Role) | Không | Không | Không cho tự khóa/xóa chính mình; ghi `AuditLog` |
| **Quản lý danh mục, chủ đề, ngôn ngữ** | Toàn quyền | Xem & sử dụng | Xem & lọc | Chỉ `ADMIN` được thêm/sửa/xóa |
| **Lớp học online — Tạo / Sửa / Giảng dạy** | Không trực tiếp giảng dạy thay GV | Tạo, sửa, quản lý lớp của mình | Xem, xin tham gia, học | Kiểm tra `createdByUserId === currentUser.id` |
| **Lớp học online — Giám sát / Khóa vi phạm** | Xem toàn bộ, Khóa/Đình chỉ lớp vi phạm | Khóa/Mở lớp của mình | Không | `ADMIN` chỉ giám sát & đình chỉ |
| **Khóa học & Bài giảng — Soạn thảo** | Không sửa nội dung chuyên môn của GV | Tạo, sửa, xóa, sắp xếp bài giảng của mình; Lưu nháp; Gửi duyệt | Xem & học khóa đã công khai | `instructorId === currentUser.id`; GV không thể tự phê duyệt |
| **Khóa học & Bài giảng — Kiểm duyệt** | Phê duyệt, Từ chối (có lý do), Ẩn/Đình chỉ | Xem lý do từ chối & gửi duyệt lại | Không | Lưu `approvedBy`, `approvedAt`, `rejectionReason`, `AuditLog` |
| **Luyện tập trắc nghiệm** | Xem, Kiểm duyệt, Ẩn vi phạm, Quản lý ngân hàng chung | Tạo/Sửa/Xóa bài & câu hỏi của mình | Làm bài, xem điểm & lịch sử cá nhân | Không trả đáp án trước khi nộp bài |
| **Đánh giá năng lực (Thang điểm 10)** | Xem tổng quan, Kiểm duyệt, Ẩn vi phạm, Thống kê (Không sửa điểm) | Tạo/Sửa đề của mình, Xem kết quả & xuất báo cáo | Làm bài, đếm ngược, auto-save, xem điểm cá nhân | Chấm 100% Backend; không gửi đáp án về Client trước khi nộp |
| **Ngân hàng câu hỏi** | Quản lý ngân hàng dùng chung | Quản lý câu hỏi cá nhân, dùng ngân hàng chung | Không | GV A không sửa/xóa câu hỏi của GV B |
| **Luyện tập lập trình (Python & Java)** | Quản lý danh mục/ngôn ngữ, Kiểm duyệt, Giám sát Judge0 | Tạo/Sửa bài tập, test case ẩn/công khai của mình | Đọc đề, chạy thử, nộp bài, xem lịch sử cá nhân | Cô lập thực thi qua Judge0; ẩn hidden test cases & lời giải mẫu |
| **Quản lý học viên & Chấm bài** | Xem thống kê tổng hợp (Không tự ý sửa điểm HV) | Xem HV & chấm bài thuộc khóa/lớp mình phụ trách | Chỉ xem kết quả của chính mình | Scope `instructorId`; HV A không xem điểm HV B |
| **Thảo luận — Bài viết & Bình luận** | Xem toàn bộ, Ghim, Ẩn/Gỡ vi phạm (KHÔNG sửa nội dung người khác) | Xem, Đăng bài, Bình luận, Sửa/Xóa bài & BL của chính mình | Xem, Đăng bài, Bình luận, Báo cáo, Sửa/Xóa của chính mình | **Chặt chẽ theo tác giả**: chỉ `authorId === currentUser.id` được sửa |
| **Bài viết của tôi** | Bài viết của chính mình | Bài viết của chính mình | Bài viết của chính mình | `GET /api/web/community/my-posts` |
| **AI Tutor — LLM & RAG** | Quản lý tài liệu RAG, Đồng bộ/Lập chỉ mục (`index-all`), Giám sát | Hỏi đáp AI, Tạo câu hỏi AI (duyệt trước khi công khai) | Trò chuyện AI Tutor, Giải thích lỗi, Xem nguồn RAG | Bắt buộc đăng nhập; không lộ API Key trên UI |
| **Nhật ký hoạt động & Cấu hình hệ thống** | Xem `AuditLog`, Quản lý cấu hình (không lộ mật khẩu/API Key) | Không | Không | Chỉ `ADMIN` (`ROLE_ADMIN`) |
| **Hồ sơ cá nhân & Đổi mật khẩu** | Của chính mình | Của chính mình | Của chính mình | Không cho phép Client tự gửi `role` hoặc `isActive` |
