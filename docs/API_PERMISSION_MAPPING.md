# BẢN ĐỒ PHÂN QUYỀN API (API PERMISSION MAPPING)

## 1. Nhóm Công khai (Public — `permitAll()`)
Chỉ bao gồm xác thực và các endpoint đọc dữ liệu công khai (đã lọc bỏ nội dung chưa duyệt/ẩn).

| Method | Endpoint | Ghi chú |
| :--- | :--- | :--- |
| POST | `/api/web/auth/login`, `/register`, `/logout`, `/forgot-password/**`, `/force-change-password` | Xác thực Web (Session) |
| POST/GET | `/api/mobile/auth/login`, `/register`, `/logout`, `/oauth2/**` | Xác thực Mobile (HMAC-SHA256 Bearer) |
| GET | `/api/web/me`, `/api/web/home`, `/api/web/search` | Khởi tạo & tìm kiếm công khai |
| GET | `/api/web/courses`, `/api/web/courses/{id}` | Chỉ trả khóa `APPROVED`/`PUBLISHED` & `isActive=true` (trừ chủ sở hữu & Admin) |
| GET | `/api/web/community`, `/api/web/community/posts/{id}` | Bài viết thảo luận công khai (`isHidden=false`) |
| GET | `/api/coding-practice/meta`, `/problems`, `/problems/{id}` | Bài lập trình đã xuất bản; ẩn hidden test cases & lời giải mẫu |
| GET | `/api/assessments/meta`, `/api/assessments/public/**` | Danh sách bài đánh giá năng lực công khai |
| GET | `/api/web/certificates/verify/**` | Tra cứu/xác thực mã chứng chỉ |
| GET | `/api/ai/status` | Kiểm tra trạng thái hoạt động AI Service (không lộ API Key) |

## 2. Nhóm Quản trị viên (`ROLE_ADMIN`)
Bảo vệ ở cả `SecurityConfig` (`/api/web/admin/**`, `/api/assessments/admin/**`) và `@PreAuthorize("hasRole('ADMIN')")`.

| Method | Endpoint | Chức năng |
| :--- | :--- | :--- |
| GET | `/api/web/admin/dashboard`, `/analytics` | Tổng quan & báo cáo thống kê toàn hệ thống |
| GET/POST/PUT/DELETE | `/api/web/admin/accounts/**` | Quản lý người dùng, phân quyền, khóa/mở khóa, reset mật khẩu (ghi `AuditLog`) |
| GET/POST/PUT/DELETE | `/api/web/admin/categories/**`, `/tags/**` | Quản lý danh mục, chủ đề, tags |
| GET/POST | `/api/web/admin/courses`, `/courses/{id}/approve`, `/reject`, `/toggle-active` | Kiểm duyệt khóa học (`PUT /courses/{id}` bị chặn với khóa của GV — 403) |
| GET/POST | `/api/web/admin/lessons`, `/lessons/{id}/approve`, `/reject` | Kiểm duyệt bài giảng |
| GET/POST/DELETE | `/api/web/admin/community/**` | Kiểm duyệt thảo luận: ghim, ẩn/hiện, gỡ bài/bình luận vi phạm (ghi `AuditLog`) |
| GET/POST/DELETE | `/api/web/admin/documents/**` | Quản lý tài liệu & nguồn tri thức RAG |
| POST | `/api/ai/index-all` | Đồng bộ & lập chỉ mục toàn bộ dữ liệu RAG (chỉ `ADMIN`) |
| GET/POST | `/api/web/admin/settings`, `/settings/test-mail`, `/audit-logs` | Cấu hình hệ thống & xem nhật ký hoạt động |
| GET/POST | `/api/assessments/admin/**` | Giám sát, thống kê, ẩn/hiện bài đánh giá năng lực |
| POST | `/api/web/classrooms/{id}/toggle-lock` | Đình chỉ/mở khóa lớp học vi phạm |

## 3. Nhóm Giảng viên (`ROLE_INSTRUCTOR`)
Bảo vệ ở cả `SecurityConfig` (`/api/web/instructor/**`, `/api/assessments/instructor/**`) và `@PreAuthorize("hasRole('INSTRUCTOR')")`, kết hợp kiểm tra ownership (`instructorId` / `createdByUserId`).

| Method | Endpoint | Chức năng & Phạm vi |
| :--- | :--- | :--- |
| GET | `/api/web/instructor/dashboard` | Thống kê khóa học, lớp học, học viên, bài chấm thuộc phạm vi của GV |
| GET/POST/PUT/DELETE | `/api/web/instructor/courses/**` | Quản lý khóa học của mình; `POST /courses/{id}/submit-approval` gửi duyệt |
| GET/POST/PUT/DELETE | `/api/web/instructor/courses/{courseId}/lessons/**`, `/lessons/{lessonId}` | Quản lý chương & bài giảng thuộc khóa của mình |
| GET/POST/PUT/DELETE | `/api/web/instructor/quizzes/**`, `/challenges/**`, `/mock-exams/**` | Quản lý luyện tập, bài tập & đề đánh giá của mình |
| GET/POST | `/api/web/instructor/grading/**` | Xem & chấm điểm bài nộp thuộc lớp học của mình |
| GET | `/api/web/instructor/students`, `/students/export` | Xem & xuất danh sách học viên thuộc khóa học của mình |
| GET/POST/DELETE | `/api/web/instructor/qna/**`, `/announcements/**` | Hỏi đáp & thông báo lớp học của mình |
| GET/POST/PUT/DELETE | `/api/assessments/instructor/**` | Tạo/sửa bài đánh giá năng lực & xuất kết quả của mình |
| POST/PUT/DELETE | `/api/web/classrooms/create`, `/{id}/update`, `/{id}`, `/{id}/members/**` | Tạo & quản lý lớp học online do mình phụ trách |
| POST | `/api/ai/generate-quiz`, `/api/ai/save-quiz`, `/api/ai/quiz-sources` | AI hỗ trợ soạn câu hỏi (GV kiểm tra trước khi công khai) |

## 4. Nhóm Người dùng đã xác thực (`AUTHENTICATED` — Học viên / GV / Admin)

| Method | Endpoint | Chức năng & Quy tắc sở hữu |
| :--- | :--- | :--- |
| GET/PUT/POST | `/api/web/profile/**`, `/notifications/**`, `/progress/**`, `/certificates/**` | Hồ sơ, đổi mật khẩu, thông báo, tiến độ & chứng chỉ của chính mình |
| GET/POST | `/api/web/courses/{courseId}/lessons/**`, `/practice/**`, `/quizzes/{id}/start`, `/submit` | Học bài, luyện tập, làm bài (ẩn đáp án trước khi nộp) |
| GET/POST | `/api/assessments/student/**` | Làm bài đánh giá năng lực, auto-save, nộp bài, xem điểm cá nhân |
| POST/GET | `/api/coding-practice/problems/{id}/run`, `/submit`, `/submissions/**` | Chạy thử & nộp code Python/Java qua Judge0; chỉ xem lịch sử của mình |
| POST | `/api/ai/ask`, `/api/ai/explain-error`, `/api/ai/proactive-tip` | Trò chuyện AI Tutor & giải thích lỗi (yêu cầu đăng nhập) |
| POST/PUT/DELETE | `/api/web/community/posts/**`, `/community/comments/**`, `/community/my-posts` | Đăng bài, bình luận, báo cáo; **chỉ tác giả** được sửa/xóa bài & bình luận |
| POST/PUT/DELETE | `/api/lesson-comments/**`, `/api/lesson-notes/**` | Bình luận bài giảng (**chỉ tác giả** được sửa), ghi chú cá nhân |
| GET/POST | `/api/mobile/dashboard`, `/courses/{id}/enroll`, `/lessons/{id}/complete`, `/exams/{id}/questions`, `/submit` | API Mobile có xác thực HMAC-SHA256 Bearer + kiểm tra `isActive` |
