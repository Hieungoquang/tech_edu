# 📚 Hướng dẫn Controllers - IT-Certify Hub

## 🎯 Tổng Quan
Bạn có **8 Controllers** chính để quản lý tất cả các trang và chức năng của hệ thống.

---

## 📋 Danh Sách Controllers

### 1. **AuthController** - Quản lý Xác Thực
**Đường dẫn**: `/auth`

#### Endpoints:
- `GET /auth/login` - Trang đăng nhập
- `POST /auth/login` - Xử lý đăng nhập
- `GET /auth/register` - Trang đăng ký
- `POST /auth/register` - Xử lý đăng ký
- `GET /auth/forgot-password` - Trang quên mật khẩu
- `POST /auth/forgot-password` - Gửi mã xác minh
- `POST /auth/verify-code` - Xác minh mã
- `POST /auth/reset-password` - Đặt lại mật khẩu
- `GET /auth/logout` - Đăng xuất

**Features:**
- ✅ Đăng nhập/Đăng ký
- ✅ Khôi phục mật khẩu (3 bước)
- ✅ Validation đầu vào
- ✅ Session management
- ✅ Remember me

---

### 2. **CourseController** - Quản lý Khóa Học
**Đường dẫn**: `/courses`

#### Endpoints:
- `GET /courses` - Danh sách khóa học
- `GET /courses/{id}` - Chi tiết khóa học
- `GET /courses/create` - Form tạo khóa học
- `POST /courses/create` - Lưu khóa học
- `GET /courses/{id}/edit` - Form chỉnh sửa
- `POST /courses/{id}/edit` - Cập nhật khóa học
- `POST /courses/{id}/delete` - Xóa khóa học
- `POST /courses/{id}/enroll` - Đăng ký khóa học

**Features:**
- ✅ Xem danh sách khóa học
- ✅ Tạo/Chỉnh sửa/Xóa khóa học (Instructor/Admin)
- ✅ Đăng ký khóa học
- ✅ Hiển thị tiến độ
- ✅ Role-based access

---

### 3. **LessonController** - Quản lý Bài Học
**Đường dẫn**: `/lessons`

#### Endpoints:
- `GET /lessons/course/{courseId}` - Danh sách bài học
- `GET /lessons/{id}` - Chi tiết bài học
- `GET /lessons/create?courseId=X` - Form tạo bài học
- `POST /lessons/create` - Lưu bài học
- `GET /lessons/{id}/edit` - Form chỉnh sửa
- `POST /lessons/{id}/edit` - Cập nhật bài học
- `POST /lessons/{id}/delete` - Xóa bài học
- `POST /lessons/{id}/complete` - Đánh dấu hoàn thành

**Features:**
- ✅ Xem bài học
- ✅ Tạo/Chỉnh sửa bài học
- ✅ Theo dõi tiến độ
- ✅ Đánh dấu hoàn thành

---

### 4. **PracticeController** - Luyện Tập
**Đường dẫn**: `/practice`

#### Endpoints:
- `GET /practice` - Trang luyện tập
- `GET /practice/quizzes` - Danh sách quiz
- `GET /practice/quiz/{quizId}` - Chi tiết quiz
- `POST /practice/quiz/{quizId}/submit` - Nộp bài
- `GET /practice/history` - Lịch sử luyện tập
- `GET /practice/result/{resultId}` - Chi tiết kết quả
- `GET /practice/analytics` - Phân tích hiệu suất

**Features:**
- ✅ Làm quiz/bài luyện
- ✅ Tự động chấm điểm
- ✅ Lưu lịch sử
- ✅ Phân tích tiến bộ

---

### 5. **ExamController** - Thi Thử
**Đường dẫn**: `/mock-exam`

#### Endpoints:
- `GET /mock-exam` - Trang thi thử
- `GET /mock-exam/list` - Danh sách kỳ thi
- `GET /mock-exam/info/{examId}` - Thông tin kỳ thi
- `POST /mock-exam/{examId}/start` - Bắt đầu thi
- `POST /mock-exam/{examId}/save-answer` - Lưu câu trả lời
- `POST /mock-exam/{examId}/submit` - Nộp bài thi
- `GET /mock-exam/history` - Lịch sử thi
- `GET /mock-exam/result/{resultId}` - Chi tiết kết quả
- `GET /mock-exam/statistics` - Thống kê
- `POST /mock-exam/{examId}/cancel` - Hủy bài thi

**Features:**
- ✅ Phòng thi với timer
- ✅ Tự động lưu câu trả lời
- ✅ Tính điểm tự động
- ✅ Lịch sử thi chi tiết

---

### 6. **FlashcardController** - Flashcard
**Đường dẫn**: `/flashcards`

#### Endpoints:
- `GET /flashcards` - Trang flashcard
- `GET /flashcards/sets` - Danh sách bộ flashcard
- `GET /flashcards/set/{setId}` - Học flashcard
- `POST /flashcards/create` - Tạo bộ flashcard
- `GET /flashcards/create` - Form tạo
- `POST /flashcards/set/{setId}/add-card` - Thêm thẻ
- `POST /flashcards/card/{cardId}/delete` - Xóa thẻ
- `POST /flashcards/card/{cardId}/mark` - Đánh dấu
- `POST /flashcards/card/{cardId}/flip` - Lật thẻ
- `GET /flashcards/statistics` - Thống kê
- `GET /flashcards/set/{setId}/share` - Chia sẻ
- `POST /flashcards/set/{setId}/duplicate` - Sao chép

**Features:**
- ✅ Tạo/Quản lý bộ flashcard
- ✅ Học với chế độ flip card
- ✅ Đánh dấu thẻ quan trọng
- ✅ Chia sẻ/Sao chép bộ

---

### 7. **ProgressController** - Tiến Độ Học Tập
**Đường dẫn**: `/progress`

#### Endpoints:
- `GET /progress` - Trang tiến độ
- `GET /progress/overview` - Tổng quan
- `GET /progress/course/{courseId}` - Tiến độ khóa học
- `GET /progress/history` - Lịch sử học tập
- `GET /progress/statistics` - Thống kê chi tiết
- `GET /progress/leaderboard` - Bảng xếp hạng
- `GET /progress/achievements` - Huy hiệu & Thành tích
- `POST /progress/{courseId}/reset` - Reset tiến độ
- `GET /progress/api/data` - API lấy dữ liệu
- `GET /progress/report/export` - Xuất báo cáo

**Features:**
- ✅ Hiển thị tiến độ toàn bộ
- ✅ Thống kê chi tiết
- ✅ Bảng xếp hạng
- ✅ Badges & Achievements
- ✅ Xuất báo cáo

---

### 8. **CommunityController** - Thảo Luận
**Đường dẫn**: `/community`

#### Endpoints:
- `GET /community` - Trang thảo luận
- `GET /community/posts?page=X&sort=latest` - Danh sách bài viết
- `GET /community/post/{postId}` - Chi tiết bài viết
- `GET /community/post/create` - Form tạo bài
- `POST /community/post/create` - Lưu bài viết
- `GET /community/post/{postId}/edit` - Form chỉnh sửa
- `POST /community/post/{postId}/edit` - Cập nhật bài viết
- `POST /community/post/{postId}/delete` - Xóa bài viết
- `POST /community/post/{postId}/comment` - Bình luận
- `POST /community/post/{postId}/like` - Thích bài viết
- `POST /community/comment/{commentId}/like` - Thích bình luận
- `GET /community/search?q=keyword` - Tìm kiếm
- `GET /community/categories` - Danh sách chủ đề
- `GET /community/category/{categoryId}` - Bài viết theo chủ đề
- `GET /community/user/{userId}` - Hồ sơ người dùng
- `POST /community/user/{userId}/follow` - Theo dõi
- `GET /community/following` - Bài viết từ người theo dõi

**Features:**
- ✅ Tạo/Chỉnh sửa/Xóa bài viết
- ✅ Bình luận
- ✅ Thích bài viết/Bình luận
- ✅ Tìm kiếm
- ✅ Phân loại theo chủ đề
- ✅ Theo dõi người dùng

---

### 9. **UserController** - Quản Lý Hồ Sơ
**Đường dẫn**: `/user`

#### Endpoints:
- `GET /user/profile` - Hồ sơ người dùng
- `POST /user/profile/update` - Cập nhật hồ sơ
- `POST /user/change-password` - Đổi mật khẩu
- `GET /user/settings` - Cài đặt
- `POST /user/settings/update` - Cập nhật cài đặt
- `POST /user/delete-account` - Xóa tài khoản
- `GET /user/api/info` - API lấy thông tin
- `POST /user/toggle-active` - Kích hoạt/Vô hiệu
- `POST /user/logout-all-devices` - Đăng xuất tất cả

**Features:**
- ✅ Cập nhật hồ sơ
- ✅ Đổi mật khẩu
- ✅ Cài đặt (ngôn ngữ, theme, thông báo)
- ✅ Quản lý tài khoản
- ✅ Đăng xuất tất cả thiết bị

---

### 10. **PageController** - Trang Tĩnh & Navigation
**Không cần path cụ thể - Routes root**

#### Endpoints:
- `GET /` - Trang chủ
- `GET /about` - Giới thiệu
- `GET /contact` - Liên hệ
- `GET /privacy` - Chính sách bảo mật
- `GET /terms` - Điều khoản sử dụng
- `GET /faq` - Hướng dẫn & FAQ
- `GET /dashboard` - Bảng điều khiển (Admin/Instructor)
- `GET /profile` - Hồ sơ
- `GET /settings` - Cài đặt

**Features:**
- ✅ Các trang tĩnh
- ✅ Navigation
- ✅ Dashboard role-based

---

## 🔐 Security Features

### Role-Based Access Control
```java
// Kiểm tra login
if (session.getAttribute("userId") == null) {
    return "redirect:/auth/login";
}

// Kiểm tra vai trò
String role = (String) session.getAttribute("userRole");
if (!"INSTRUCTOR".equals(role) && !"ADMIN".equals(role)) {
    return "redirect:/courses";
}
```

### Dữ Liệu Lưu trong Session
- `userId` - ID người dùng
- `userName` - Tên đăng nhập
- `userRole` - Vai trò (STUDENT, INSTRUCTOR, ADMIN)
- `examId` - ID kỳ thi đang làm
- `examStartTime` - Thời gian bắt đầu thi
- `resetPasswordEmail` - Email đặt lại mật khẩu

---

## 🗂️ Cấu Trúc Thư Mục

```
src/main/java/com/ngoquanghieu/itlearning/
├── controller/
│   ├── AuthController.java         ✅
│   ├── CourseController.java        ✅
│   ├── LessonController.java        ✅
│   ├── PracticeController.java      ✅
│   ├── ExamController.java          ✅
│   ├── FlashcardController.java     ✅
│   ├── ProgressController.java      ✅
│   ├── CommunityController.java     ✅
│   └── UserController.java          ✅
├── web/
│   └── PageController.java          ✅ (Updated)
├── dto/
│   ├── LoginRequest.java            ✅
│   ├── RegisterRequest.java         ✅
│   └── ForgotPasswordRequest.java   ✅
├── entity/
│   └── User.java                    ✅ (Updated)
└── repository/
    └── UserRepository.java          ✅ (Updated)
```

---

## 📝 Ví Dụ Sử Dụng

### 1. Đăng Nhập
```
GET /auth/login → Hiển thị form đăng nhập
POST /auth/login → Xử lý đăng nhập
```

### 2. Xem Khóa Học
```
GET /courses → Danh sách khóa học (yêu cầu login)
GET /courses/1 → Chi tiết khóa học 1
POST /courses/1/enroll → Đăng ký khóa học 1
```

### 3. Làm Quiz
```
GET /practice/quiz/1 → Xem quiz 1
POST /practice/quiz/1/submit → Nộp bài
GET /practice/result/1 → Xem kết quả
```

### 4. Thi Thử
```
GET /mock-exam/list → Danh sách kỳ thi
POST /mock-exam/1/start → Bắt đầu thi kỳ 1
POST /mock-exam/1/save-answer → Tự động lưu
POST /mock-exam/1/submit → Nộp bài thi
```

### 5. Thảo Luận
```
GET /community → Danh sách bài viết
POST /community/post/create → Tạo bài viết
POST /community/post/1/comment → Bình luận
POST /community/post/1/like → Thích bài
```

---

## 🚀 Cách Deploy

1. **Copy tất cả controllers** vào thư mục `src/main/java/com/ngoquanghieu/itlearning/controller/`
2. **Copy updated files** (User.java, UserRepository.java, etc.)
3. **Build project**: `./gradlew clean build`
4. **Chạy ứng dụng**: `./gradlew bootRun`

---

## 📌 TODO Items (Backend)

Những phần còn lại cần implement:

- [ ] Tạo Entity cho Course, Lesson, Question, Quiz, Exam, etc.
- [ ] Tạo Repository cho các Entity
- [ ] Tạo Service layer cho business logic
- [ ] Cấu hình Email (gửi verification code)
- [ ] Cấu hình Database (PostgreSQL migrations)
- [ ] Tạo HTML templates cho tất cả trang
- [ ] Implement frontend JavaScript (flip card, timer, etc.)
- [ ] Tạo REST APIs
- [ ] Unit tests
- [ ] Security (CSRF, XSS protection)

---

## 💡 Mẹo Phát Triển

1. **Tạo Entity trước**, sau đó Repository, rồi Controller
2. **Sử dụng Lombok** để giảm boilerplate code
3. **Tạo Service layer** để tách business logic
4. **Dùng DTOs** cho request/response
5. **Implement thêm validation** ở client & server
6. **Thêm logging** để debug dễ hơn

---

**Tạo bởi**: Claude AI
**Phiên bản**: 1.0
**Ngày**: 2026-08-18
