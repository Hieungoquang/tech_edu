# BÁO CÁO KIỂM THỬ BẢO MẬT & PHÂN QUYỀN (SECURITY TEST REPORT)

## 1. Kết quả Build & Kiểm thử thực tế

| Thành phần | Lệnh thực thi | Kết quả | Thời gian / Ghi chú |
| :--- | :--- | :---: | :--- |
| **Backend (Gradle + JUnit 5)** | `.\gradlew.bat test --tests RbacSecurityTest --tests OwnershipAuthorizationTest --tests CodingPracticeModuleTest --tests CompetencyAssessmentTest --tests CertExamScale10Test` | **PASS** | `BUILD SUCCESSFUL in 21s` — 100% test cases đạt |
| **Frontend Web (Vite Production Build)** | `npm run build` (`fe_web`) | **PASS** | `✓ 231 modules transformed`, built in `5.40s` |
| **Mobile (TypeScript Typecheck)** | `npx tsc --noEmit` (`mobile/techedu_mobile`) | **PASS** | Exit code `0`, 0 lỗi biên dịch TypeScript |

---

## 2. Chi tiết kịch bản kiểm thử phân quyền đã xác minh

| # | Kịch bản kiểm thử bảo mật | Bộ test thực thi | Kết quả mong đợi | Trạng thái |
| :-: | :--- | :--- | :--- | :---: |
| 1 | ADMIN truy cập dashboard & API quản trị | `RbacSecurityTest#adminAccessesAdminDashboardSuccessfully` | HTTP `200 OK` | **PASS** |
| 2 | STUDENT truy cập API quản trị (`/api/web/admin/**`) | `RbacSecurityTest#studentAndInstructorAreForbiddenFromAdminApis` | HTTP `403 Forbidden` | **PASS** |
| 3 | INSTRUCTOR truy cập API ADMIN | `RbacSecurityTest#studentAndInstructorAreForbiddenFromAdminApis` | HTTP `403 Forbidden` | **PASS** |
| 4 | ADMIN sửa trực tiếp nội dung khóa học của giảng viên | `RbacSecurityTest#adminCannotDirectlyEditInstructorCourseContent`, `OwnershipAuthorizationTest#instructorBCannotEditOrDeleteInstructorACourseButAdminCan` | HTTP `403 Forbidden` (chỉ được phê duyệt/từ chối/ẩn) | **PASS** |
| 5 | Giảng viên A sửa / xóa / gửi duyệt khóa học của giảng viên B | `RbacSecurityTest#instructorACannotModifyOrSubmitInstructorBCourse`, `OwnershipAuthorizationTest` | HTTP `403 Forbidden` | **PASS** |
| 6 | Giảng viên tự phê duyệt khóa học của mình | `RbacSecurityTest#instructorSubmittingCourseSetsPendingApprovalNeverSelfApproved` | Trạng thái `PENDING_APPROVAL`, `isActive=false` | **PASS** |
| 7 | Giảng viên A xem danh sách học viên thuộc khóa học của giảng viên B | `RbacSecurityTest#instructorACannotViewStudentsOfInstructorBCourse` | HTTP `403 Forbidden` | **PASS** |
| 8 | Giảng viên B khóa phòng / gửi broadcast vào lớp của giảng viên A (kể cả giả mạo tên) | `OwnershipAuthorizationTest#instructorBCannotBroadcastOrLockInstructorAClassroom` | HTTP `403 Forbidden` | **PASS** |
| 9 | Người dùng B sửa / xóa bài viết hoặc bình luận của người dùng A | `OwnershipAuthorizationTest#userBCanViewAndCommentOnPostAButGets403OnEditOrDelete`, `postOwnerACannotEditOrDeleteBCommentWhileBCanEditAndDeleteOwnComment` | HTTP `403 Forbidden` | **PASS** |
| 10 | ADMIN sửa nội dung bình luận bài giảng của người dùng khác | `RbacSecurityTest#adminCannotEditAnotherUsersLessonComment` | HTTP `403 Forbidden` | **PASS** |
| 11 | Học viên xem đáp án đúng trước khi nộp bài thi/luyện tập | `RbacSecurityTest#quizStartDoesNotExposeCorrectAnswerOrExplanation`, `CompetencyAssessmentTest` | Response không chứa `correctAnswer`, `correct_answer`, `explanation` | **PASS** |
| 12 | Học viên xem test case ẩn hoặc lời giải mẫu lập trình | `CodingPracticeModuleTest` | Chỉ trả `publicTestCases`; ẩn hidden tests & `referenceSolution` | **PASS** |
| 13 | Học viên hoặc GV khác truy cập khóa học chưa công khai (`DRAFT`/`PENDING_APPROVAL`/`REJECTED`) | `RbacSecurityTest#unpublishedCourseBlockedForStudentAndOtherInstructorButAllowedForOwnerAndAdmin` | HTTP `403 Forbidden` | **PASS** |
| 14 | Người dùng chưa đăng nhập gọi API yêu cầu xác thực | `RbacSecurityTest#unauthenticatedRequestsReceive401`, `OwnershipAuthorizationTest#unauthenticatedUserCannotCreateEditDeletePostOrCommentOrPin` | HTTP `401 Unauthorized` | **PASS** |
| 15 | Tài khoản bị khóa (`isActive=false`) tiếp tục gọi API bằng Session hoặc Bearer Token cũ | `RbacSecurityTest#lockedAccountIsBlockedImmediatelyBySecurityFilter` | Filter chặn ngay với HTTP `403 Forbidden` (`accountLocked: true`) và hủy Session | **PASS** |
| 16 | Giả mạo `userId` trong body tạo bài viết & giả mạo Bearer Token Mobile | `OwnershipAuthorizationTest#userACreatesPostIgnoringSpoofedUserIdAndCanEditAndDeleteOwnPost`, `mobileTokenServiceIssuesVerifiesAndRejectsTamperedTokens` | Bỏ qua `userId` từ client; từ chối chữ ký HMAC không hợp lệ | **PASS** |
| 17 | Chỉ `ADMIN` được kích hoạt `POST /api/ai/index-all` | `RbacSecurityTest#aiRagIndexAllRestrictedToAdminOnly` | `STUDENT` & `INSTRUCTOR` bị từ chối `403 Forbidden` | **PASS** |
| 18 | Chuẩn hóa tên Role tránh trùng lặp/giả mạo | `RbacSecurityTest#roleNormalizationStandardizesAllRoles` | Chuẩn về `ADMIN`, `INSTRUCTOR`, `STUDENT` | **PASS** |
