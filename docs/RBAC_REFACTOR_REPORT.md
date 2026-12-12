# BÁO CÁO TÁI CẤU TRÚC PHÂN QUYỀN & CHỨC NĂNG (RBAC REFACTOR REPORT)

## 1. Tóm tắt kiến trúc trước và sau tái cấu trúc

### Các lỗ hổng & chồng chéo phát hiện trước khi tái cấu trúc
1. **`SecurityConfig.java` mở toàn bộ (`anyRequest().permitAll()`)**: Không kích hoạt kiểm soát URL theo role và không bật `@EnableMethodSecurity`.
2. **Không đồng bộ `SecurityContext` và không kiểm tra trạng thái khóa tài khoản theo thời gian thực**: Tài khoản bị Admin khóa (`isActive = false`) vẫn có thể tiếp tục gọi API bằng Session hoặc Bearer Token cũ.
3. **Chồng chéo quyền giữa `ADMIN` và `INSTRUCTOR`**:
   - `WebApiHelper.canModifyInstructorResource` và `WebAdminApiController.updateCourse` cho phép `ADMIN` trực tiếp sửa nội dung khóa học của giảng viên.
   - `LessonCommentApiController` cho phép `ADMIN` sửa trực tiếp nội dung bình luận của người dùng khác.
   - `fe_web/src/App.jsx` thiếu `RouteGuard`, cho phép truy cập trực tiếp URL `/admin/*`, `/instructor/*`; `AdminLayout` và `InstructorLayout` có nhiều menu trùng lặp và vẫn chứa đường dẫn tạo khóa học/lớp học cho Admin.
   - `mobile/src/utils/permissions.ts` không đồng bộ với Web (vẫn cấp quyền `canEditPost`/`canEditComment`/`canModifyCourse` cho `ADMIN`).
4. **Thiếu phạm vi dữ liệu (Data Scoping) cho Giảng viên**:
   - `WebInstructorApiController.dashboard()`, `listCourses()`, `listStudents()`, `exportStudentsCsv()` truy vấn `findAll()` thay vì lọc theo `instructorId` đang đăng nhập.
   - `WebCourseLessonApiController` cho phép bất kỳ giảng viên nào xem trước khóa học chưa duyệt của giảng viên khác.
5. **Thiếu bảo vệ trên một số API Mobile, Classroom và AI**:
   - `MobileApiController`: `GET /api/mobile/exams/{id}/questions` và `POST /api/mobile/exams/{id}/submit` thiếu bắt buộc xác thực và thiếu kiểm tra tài khoản bị khóa.
   - `AiChatController`: `POST /api/ai/ask` và `POST /api/ai/explain-error` cho phép gọi ẩn danh; `POST /api/ai/index-all` cho phép cả `INSTRUCTOR`.
6. **Thiếu nhật ký kiểm duyệt & quản trị (`audit_logs`)**.

---

## 2. Các thay đổi đã triển khai

### 2.1. Database & Entity (Migration không phá hủy dữ liệu)
- Tạo mới Flyway migration [V7__rbac_audit_and_moderation.sql](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/resources/db/migration/V7__rbac_audit_and_moderation.sql):
  - Bảng `audit_logs` lưu nhật ký hành động quản trị & kiểm duyệt.
  - Bổ sung cột `approved_by`, `approved_at`, `created_at`, `updated_at` vào bảng `courses`.
  - Bổ sung cột `hidden_by`, `hidden_at`, `moderation_reason`, `report_count` vào `discussion_posts` và `is_hidden`, `moderation_reason` vào `discussion_comments`.
- Tạo mới [AuditLog.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/entity/AuditLog.java), [AuditLogRepository.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/repository/AuditLogRepository.java), [AuditLogService.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/service/AuditLogService.java).

### 2.2. Backend Security & RBAC
- Chuẩn hóa enum vai trò [Role.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/security/Role.java) (`ADMIN`, `INSTRUCTOR`, `STUDENT`) và principal [AuthenticatedUser.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/security/AuthenticatedUser.java).
- Xây dựng filter [SessionAndTokenAuthenticationFilter.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/security/SessionAndTokenAuthenticationFilter.java):
  - Đồng bộ Web `HttpSession` và Mobile HMAC-SHA256 `Bearer` token vào `SecurityContextHolder`.
  - Luôn tải `User` từ DB để xác thực role thực tế và **chặn ngay tài khoản bị khóa (`isActive = false`) với HTTP 403**.
- Tái cấu trúc [SecurityConfig.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/config/SecurityConfig.java):
  - Bật `@EnableMethodSecurity`, siết chặt `permitAll()`, phân quyền rõ `/api/web/admin/**` (`ROLE_ADMIN`), `/api/web/instructor/**` (`ROLE_INSTRUCTOR`), `/api/**` (`authenticated`), trả JSON chuẩn `401`/`403`.
- Cập nhật [WebApiHelper.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/api/WebApiHelper.java) và các controller:
  - [WebAdminApiController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/api/WebAdminApiController.java): `@PreAuthorize("hasRole('ADMIN')")`, chặn Admin sửa trực tiếp khóa học của GV, ghi `AuditLog`, thêm `GET /api/web/admin/audit-logs`.
  - [WebInstructorApiController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/api/WebInstructorApiController.java): `@PreAuthorize("hasRole('INSTRUCTOR')")`, lọc dữ liệu theo `instructorId`, thêm `POST /api/web/instructor/courses/{id}/submit-approval`.
  - [WebCourseLessonApiController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/api/WebCourseLessonApiController.java): Chặn truy cập khóa/bài giảng `DRAFT`/`PENDING_APPROVAL`/`REJECTED`/`HIDDEN`/`ARCHIVED`; chỉ chủ sở hữu hoặc Admin được xem trước.
  - [WebClassroomCommunityApiController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/api/WebClassroomCommunityApiController.java): Bổ sung auth cho `check-conflict`/`generate-meet`, loại bỏ fallback theo tên, thêm `GET /api/web/community/my-posts` và `POST /api/web/community/posts/{id}/report`.
  - [LessonCommentApiController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/LessonCommentApiController.java): Chỉ tác giả mới được sửa bình luận (`PUT`), Admin không sửa thay người tạo.
  - [MobileApiController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/controller/MobileApiController.java) & [AiChatController.java](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/backend/src/main/java/com/ngoquanghieu/itlearning/AI/controller/AiChatController.java): Bắt buộc xác thực và kiểm tra tài khoản khóa; giới hạn `index-all` cho `ADMIN`.

### 2.3. Frontend Web (`fe_web`)
- Đồng bộ [permissions.js](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/utils/permissions.js) & [AuthContext.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/context/AuthContext.jsx) (tách bạch `isAdmin`, `isInstructor`, `isStudent`).
- Bổ sung [RouteGuard.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/components/RouteGuard.jsx), bảo vệ toàn bộ route trong [App.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/App.jsx), xử lý thống nhất 401/403/accountLocked trong [client.js](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/api/client.js).
- Điều hướng tự động sau đăng nhập theo vai trò trong [LoginPage.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/pages/auth/LoginPage.jsx).
- Tái cấu trúc Sidebar theo đúng nhóm chức năng cho [AdminLayout.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/layouts/AdminLayout.jsx), [InstructorLayout.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/layouts/InstructorLayout.jsx) và [Header.jsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/fe_web/src/components/Header.jsx).

### 2.4. Mobile (`mobile/techedu_mobile`)
- Đồng bộ quy tắc ownership trong [permissions.ts](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/mobile/techedu_mobile/src/utils/permissions.ts) khớp 100% với Web và Backend.
- Xử lý tự động đăng xuất khi nhận HTTP 401 hoặc HTTP 403 (`accountLocked`) trong [api.ts](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/mobile/techedu_mobile/src/services/api.ts) và [AuthContext.tsx](file:///d:/2224802010330_NgoQuangHieu_DoAnTotNghiep/ITLearning_System/mobile/techedu_mobile/src/context/AuthContext.tsx).

---

## 3. Chức năng hiện có được giữ nguyên & Hạng mục cần bổ sung thêm trong tương lai

### Chức năng giữ nguyên hoạt động ổn định
- Hệ thống đánh giá năng lực thang điểm 10 (`CompetencyAssessmentApiController`), tự động chấm bài, phân tích AI, xuất Excel.
- Hệ thống luyện tập lập trình Python & Java tích hợp Judge0 CE + Monaco Editor (`CodingPracticeApiController`) với giới hạn tốc độ & ẩn hidden test cases.
- Hệ thống lớp học trực tuyến (Google Meet / MS Teams, điểm danh, tài liệu, bài tập, thảo luận lớp).
- Hệ thống AI Tutor LLM & RAG (`ai-rag-service` Python FastAPI + pgvector).
- Flashcards, Luyện gõ phím, Gamification (XP, Huy hiệu, Bảng xếp hạng), Chứng chỉ QR Code.

### Hạng mục ghi nhận cho các giai đoạn mở rộng tiếp theo
- Trang giao diện riêng xem bảng `AuditLog` (`GET /api/web/admin/audit-logs` đã sẵn sàng ở Backend) tích hợp vào tab Nhật ký trong `AdminSettingsPage`.
- Quy trình lưu phiên bản song song (versioning) khi giảng viên chỉnh sửa khóa học đã `PUBLISHED` (hiện tại chỉnh sửa khóa `REJECTED` sẽ chuyển về `PENDING_APPROVAL`).
- Chuyển đổi dần các trang Thymeleaf cũ (`/admin/**`, `/instructor/**`) sang hoàn toàn React SPA.
