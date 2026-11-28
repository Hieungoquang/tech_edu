package com.ngoquanghieu.itlearning.controller.api;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.entity.*;
import com.ngoquanghieu.itlearning.repository.*;
import com.ngoquanghieu.itlearning.service.GamificationService;
import com.ngoquanghieu.itlearning.service.MailService;
import com.ngoquanghieu.itlearning.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;

@RestController
@RequestMapping("/api/web")
public class WebHomeProfileProgressApiController {

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private CertExamRepository certExamRepository;

    @Autowired
    private DiscussionPostRepository discussionPostRepository;

    @Autowired
    private GamificationService gamificationService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private MailService mailService;

    // ==================== HOME ====================
    @GetMapping("/home")
    public ResponseEntity<Map<String, Object>> getHomeData(HttpSession session) {
        Map<String, Object> res = new LinkedHashMap<>();

        List<Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
        for (Course c : courses) {
            long count = lessonRepository.countByCourseId(c.getId());
            if (count > 0 && (c.getTotalLessons() == null || c.getTotalLessons() != (int) count)) {
                c.setTotalLessons((int) count);
                courseRepository.save(c);
            }
        }

        List<MockExam> mockExams = mockExamRepository.findByIsActiveAndStatusOrderByCreatedAtDesc(true, "PUBLISHED");
        if (mockExams.isEmpty()) {
            mockExams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        }
        List<CertExam> certExams = certExamRepository.findByStatusOrderByPublishedAtDesc(CertConstants.EXAM_PUBLISHED);

        List<Map<String, Object>> communityPosts = discussionPostRepository
                .findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc()
                .stream()
                .limit(5)
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", p.getId());
                    m.put("title", p.getTitle());
                    m.put("category", p.getCategory() != null ? p.getCategory() : "Hỏi đáp");
                    m.put("authorName", p.getAuthorName() != null ? p.getAuthorName() : "Học viên");
                    m.put("commentCount", p.getCommentCount() != null ? p.getCommentCount() : 0);
                    m.put("createdAt", p.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());

        Long userId = WebApiHelper.getUserId(session);
        Set<Long> enrolledCourseIds = new HashSet<>();
        Set<Long> completedCourseIds = new HashSet<>();

        if (userId != null) {
            res.put("authenticated", true);
            userRepository.findById(userId).ifPresent(u -> res.put("user", WebApiHelper.toUserDto(u)));

            Set<Long> activeCourseIds = courses.stream().map(Course::getId).collect(Collectors.toSet());
            List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
            enrolledCourseIds = enrollments.stream()
                    .map(Enrollment::getCourseId)
                    .filter(activeCourseIds::contains)
                    .collect(Collectors.toSet());

            List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
            int completedLessonsCount = completions.size();

            int enrolledTotalLessons = 0;
            for (Course c : courses) {
                if (enrolledCourseIds.contains(c.getId())) {
                    enrolledTotalLessons += (c.getTotalLessons() != null ? c.getTotalLessons() : 0);
                }
            }
            if (enrolledTotalLessons == 0) {
                enrolledTotalLessons = courses.stream().mapToInt(c -> c.getTotalLessons() != null ? c.getTotalLessons() : 0).sum();
            }

            int displayTotalLessons = Math.max(completedLessonsCount, enrolledTotalLessons);
            int lessonCompletionPercent = displayTotalLessons > 0
                    ? Math.min(100, (completedLessonsCount * 100) / displayTotalLessons)
                    : 0;

            Map<Long, Long> completionsPerCourse = completions.stream()
                    .filter(c -> c.getCourseId() != null)
                    .collect(Collectors.groupingBy(LessonCompletion::getCourseId, Collectors.counting()));

            completedCourseIds = courses.stream()
                    .filter(c -> {
                        int total = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
                        long done = completionsPerCourse.getOrDefault(c.getId(), 0L);
                        return total > 0 && done >= total;
                    })
                    .map(Course::getId)
                    .collect(Collectors.toSet());

            List<ExamResult> examResults = examResultRepository.findByUserId(userId);
            long passedExamsCount = examResults.stream().filter(er -> Boolean.TRUE.equals(er.getIsPassed())).count();
            List<Map<String, Object>> recentExamResults = examResults.stream()
                    .sorted((a, b) -> {
                        if (a.getCompletedAt() == null && b.getCompletedAt() == null) return 0;
                        if (a.getCompletedAt() == null) return 1;
                        if (b.getCompletedAt() == null) return -1;
                        return b.getCompletedAt().compareTo(a.getCompletedAt());
                    })
                    .limit(5)
                    .map(er -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("id", er.getId());
                        m.put("examId", er.getExamId());
                        m.put("examTitle", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử kỹ năng CNTT");
                        m.put("score", er.getScore() != null ? er.getScore() : 0);
                        m.put("correctAnswers", er.getCorrectAnswers() != null ? er.getCorrectAnswers() : 0);
                        m.put("totalQuestions", er.getTotalQuestions() != null ? er.getTotalQuestions() : 0);
                        m.put("isPassed", Boolean.TRUE.equals(er.getIsPassed()));
                        m.put("completedAt", er.getCompletedAt());
                        return m;
                    })
                    .collect(Collectors.toList());

            try {
                gamificationService.retroCheckAllBadges(userId);
            } catch (Exception ignored) {}

            int userXp = gamificationService.getUserTotalXp(userId);
            int userLevel = gamificationService.getUserLevel(userId);
            int levelProgress = gamificationService.getUserLevelProgress(userId);
            int xpPercent = Math.max(5, (levelProgress * 100) / 200);
            int streak = gamificationService.calculateStreak(userId);
            List<UserBadge> userBadges = gamificationService.getUserBadges(userId);
            List<Map<String, Object>> badgeDtos = userBadges.stream().map(ub -> {
                Map<String, Object> b = new LinkedHashMap<>();
                b.put("id", ub.getId());
                b.put("badgeCode", ub.getBadgeCode());
                b.put("badgeName", ub.getBadgeName());
                b.put("badgeDescription", ub.getBadgeDescription());
                b.put("badgeIcon", ub.getBadgeIcon());
                b.put("badgeColor", ub.getBadgeColor());
                b.put("badgeCategory", ub.getBadgeCategory());
                b.put("xpReward", ub.getXpReward());
                b.put("earnedAt", ub.getEarnedAt());
                return b;
            }).collect(Collectors.toList());

            res.put("enrolledCourseIds", enrolledCourseIds);
            res.put("completedCourseIds", completedCourseIds);
            res.put("enrolledCount", enrolledCourseIds.size());
            res.put("completedCourseCount", completedCourseIds.size());
            res.put("completedLessonsCount", completedLessonsCount);
            res.put("enrolledTotalLessons", displayTotalLessons);
            res.put("lessonCompletionPercent", lessonCompletionPercent);
            res.put("examCount", examResults.size());
            res.put("passedExamsCount", passedExamsCount);
            res.put("recentExamResults", recentExamResults);
            res.put("userXp", userXp);
            res.put("userLevel", userLevel);
            res.put("levelProgress", levelProgress);
            res.put("xpPercent", xpPercent);
            res.put("streak", streak);
            res.put("userBadges", badgeDtos);
            res.put("earnedBadgesCount", userBadges.size());
            res.put("userActivitiesCount", completions.size() + examResults.size());
            res.put("leaderboardSnippet", gamificationService.getLeaderboard(5));
        } else {
            res.put("authenticated", false);
            res.put("enrolledCourseIds", List.of());
            res.put("completedCourseIds", List.of());
            res.put("enrolledCount", 0);
            res.put("completedCourseCount", 0);
            res.put("completedLessonsCount", 0);
            res.put("enrolledTotalLessons", 0);
            res.put("lessonCompletionPercent", 0);
            res.put("examCount", 0);
            res.put("passedExamsCount", 0);
            res.put("recentExamResults", List.of());
            res.put("userXp", 0);
            res.put("userLevel", 1);
            res.put("levelProgress", 0);
            res.put("xpPercent", 5);
            res.put("streak", 0);
            res.put("userBadges", List.of());
            res.put("earnedBadgesCount", 0);
            res.put("userActivitiesCount", 0);
        }

        final Set<Long> finalEnrolled = enrolledCourseIds;
        final Set<Long> finalCompleted = completedCourseIds;
        List<Map<String, Object>> courseDtos = courses.stream().map(c -> {
            Map<String, Object> dto = WebApiHelper.toCourseDto(c);
            dto.put("isEnrolled", finalEnrolled.contains(c.getId()));
            dto.put("isCompleted", finalCompleted.contains(c.getId()));
            return dto;
        }).collect(Collectors.toList());

        int totalLessonsCount = courses.stream().mapToInt(c -> c.getTotalLessons() != null ? c.getTotalLessons() : 0).sum();

        res.put("courses", courseDtos);
        res.put("communityPosts", communityPosts);
        res.put("totalOpenExams", mockExams.size() + certExams.size());
        res.put("totalLessonsCount", totalLessonsCount);
        res.put("stats", Map.of(
                "courses", courses.size(),
                "questions", questionRepository.count(),
                "learners", Math.max(1280L, userRepository.count())
        ));

        return ResponseEntity.ok(res);
    }

    // ==================== PROFILE ====================
    @GetMapping("/profile")
    public ResponseEntity<Map<String, Object>> getProfile(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        User user = userOpt.get();
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        List<ExamResult> examResults = examResultRepository.findByUserId(userId);

        Map<Long, Long> doneByCourse = completions.stream()
                .filter(lc -> lc.getCourseId() != null)
                .collect(Collectors.groupingBy(LessonCompletion::getCourseId, Collectors.counting()));

        List<Map<String, Object>> enrolledCourses = new ArrayList<>();
        int completedCoursesCount = 0;
        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course c = cOpt.get();
                int total = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
                long done = doneByCourse.getOrDefault(c.getId(), 0L);
                int percent = total > 0 ? Math.min(100, (int) ((done * 100) / total)) : 0;
                if (total > 0 && done >= total) completedCoursesCount++;

                Map<String, Object> cm = WebApiHelper.toCourseDto(c);
                cm.put("completedLessons", done);
                cm.put("progressPercent", percent);
                cm.put("enrolledAt", e.getEnrolledAt());
                enrolledCourses.add(cm);
            }
        }

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("enrolledCount", enrolledCourses.size());
        stats.put("completedCoursesCount", completedCoursesCount);
        stats.put("completedLessonsCount", completions.size());
        stats.put("examCount", examResults.size());
        try {
            stats.put("totalXp", gamificationService.getUserTotalXp(userId));
            stats.put("level", gamificationService.getUserLevel(userId));
            stats.put("streak", gamificationService.calculateStreak(userId));
            stats.put("earnedBadgesCount", gamificationService.getUserBadges(userId).size());
        } catch (Exception ignored) {
            stats.put("totalXp", 0);
            stats.put("level", 1);
            stats.put("streak", 0);
            stats.put("earnedBadgesCount", 0);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("user", WebApiHelper.toUserDto(user));
        res.put("stats", stats);
        res.put("enrolledCourses", enrolledCourses);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/profile/update")
    public ResponseEntity<Map<String, Object>> updateProfile(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        try {
            User user = userOpt.get();
            String fullName = body.get("fullName") != null ? body.get("fullName").toString().trim() : "";
            String phone = body.get("phone") != null ? body.get("phone").toString().trim() : "";
            String avatarUrl = body.get("avatarUrl") != null ? body.get("avatarUrl").toString().trim() : null;

            String cleanFullName = !fullName.isEmpty() ? fullName : user.getUserName();
            user.setFullName(cleanFullName);
            user.setPhone(phone);
            if (avatarUrl != null && !avatarUrl.isEmpty()) {
                user.setAvatarUrl(avatarUrl);
            }

            userRepository.save(user);
            WebApiHelper.establishUserSession(user, session);
            session.setAttribute("userPhone", phone);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Cập nhật thông tin thành công!",
                    "user", WebApiHelper.toUserDto(user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật: " + e.getMessage());
        }
    }

    @PostMapping("/profile/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        try {
            String oldPassword = body.get("oldPassword") != null ? body.get("oldPassword").toString() : "";
            String newPassword = body.get("newPassword") != null ? body.get("newPassword").toString() : "";
            String confirmPassword = body.get("confirmPassword") != null ? body.get("confirmPassword").toString() : "";

            if (newPassword.length() < 8) {
                return WebApiHelper.badRequest("Mật khẩu mới phải có ít nhất 8 ký tự!");
            }
            if (!newPassword.equals(confirmPassword)) {
                return WebApiHelper.badRequest("Mật khẩu xác nhận không khớp!");
            }

            User user = userOpt.get();
            String hashedOld = WebApiHelper.hashPassword(oldPassword);
            if (user.getPasswordHash() == null || !user.getPasswordHash().equals(hashedOld)) {
                return WebApiHelper.badRequest("Mật khẩu cũ không chính xác!");
            }

            user.setPasswordHash(WebApiHelper.hashPassword(newPassword));
            userRepository.save(user);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã thay đổi mật khẩu thành công!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi hệ thống: " + e.getMessage());
        }
    }

    @PostMapping("/profile/avatar")
    public ResponseEntity<Map<String, Object>> uploadAvatar(
            @RequestParam("avatarFile") MultipartFile avatarFile,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        if (avatarFile == null || avatarFile.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp ảnh đại diện.");
        }

        try {
            String originalName = avatarFile.getOriginalFilename();
            String ext = ".jpg";
            if (originalName != null && originalName.contains(".")) {
                ext = originalName.substring(originalName.lastIndexOf(".")).toLowerCase();
            }
            if (!Set.of(".jpg", ".jpeg", ".png", ".gif", ".webp").contains(ext)) {
                return WebApiHelper.badRequest("Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG, GIF hoặc WEBP!");
            }

            String filename = "avatar_" + userId + "_" + System.currentTimeMillis() + ext;
            Path uploadPath = Paths.get("uploads", "avatars");
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }
            Path targetPath = uploadPath.resolve(filename);
            Files.copy(avatarFile.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

            String finalAvatarUrl = "/uploads/avatars/" + filename;
            User user = userOpt.get();
            user.setAvatarUrl(finalAvatarUrl);
            userRepository.save(user);

            WebApiHelper.establishUserSession(user, session);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Cập nhật ảnh đại diện thành công!",
                    "avatarUrl", finalAvatarUrl,
                    "user", WebApiHelper.toUserDto(user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tải ảnh đại diện: " + e.getMessage());
        }
    }

    // ==================== CONTACT ====================
    @PostMapping("/contact")
    public ResponseEntity<Map<String, Object>> submitContact(@RequestBody Map<String, Object> body) {
        String cleanName = body.get("name") != null ? body.get("name").toString().trim() : "";
        String cleanEmail = body.get("email") != null ? body.get("email").toString().trim() : "";
        String cleanMsg = body.get("message") != null ? body.get("message").toString().trim() : "";

        if (cleanName.isEmpty() || cleanEmail.isEmpty() || cleanMsg.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng điền đầy đủ họ tên, email và nội dung cần hỗ trợ.");
        }

        String notifTitle = "Liên hệ hỗ trợ mới từ " + cleanName;
        String notifBody = "[" + cleanEmail + "] " + cleanMsg;
        userRepository.findAll().stream()
                .filter(u -> "ADMIN".equalsIgnoreCase(u.getRole()))
                .forEach(admin -> {
                    try {
                        notificationService.sendNotification(admin.getId(), notifTitle, notifBody, "SYSTEM", "/admin/dashboard");
                    } catch (Exception ignored) {}
                    try {
                        if (admin.getEmail() != null && !admin.getEmail().isBlank()) {
                            mailService.sendPlainEmail(admin.getEmail(), "[TechEdu Contact] " + notifTitle, notifBody);
                        }
                    } catch (Exception ignored) {}
                });

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Cảm ơn " + cleanName + "! Yêu cầu hỗ trợ của bạn đã được gửi tới đội ngũ quản trị."
        ));
    }

    // ==================== PROGRESS ====================
    @GetMapping("/progress")
    public ResponseEntity<Map<String, Object>> getProgress(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        int totalCourses = enrollments.size();

        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        int lessonsCompleted = completions.size();

        int totalLessonsInEnrolled = 0;
        int completedLessonsInEnrolled = 0;
        List<Map<String, Object>> courseProgressList = new ArrayList<>();

        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                int cTotal = course.getTotalLessons() != null ? course.getTotalLessons() : 0;
                List<LessonCompletion> lcs = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
                int cDone = lcs.size();
                totalLessonsInEnrolled += cTotal;
                completedLessonsInEnrolled += cDone;

                Map<String, Object> cp = new LinkedHashMap<>();
                cp.put("courseId", course.getId());
                cp.put("title", course.getTitle());
                cp.put("category", course.getCategory());
                cp.put("level", course.getLevel());
                cp.put("completedLessons", cDone);
                cp.put("totalLessons", cTotal);
                cp.put("percent", cTotal > 0 ? Math.min(100, (cDone * 100) / cTotal) : 0);
                courseProgressList.add(cp);
            }
        }
        int completionRate = totalLessonsInEnrolled > 0
                ? Math.min(100, (completedLessonsInEnrolled * 100) / totalLessonsInEnrolled)
                : 0;

        List<ExamResult> examResults = examResultRepository.findByUserId(userId);
        Integer averageScore = null;
        if (!examResults.isEmpty()) {
            double sum = 0;
            for (ExamResult er : examResults) {
                sum += (er.getScore() != null ? er.getScore() : 0);
            }
            int avg = (int) Math.round(sum / examResults.size());
            averageScore = avg == 0 ? null : avg;
        }

        // Streak calculation
        Set<LocalDate> activeDates = new HashSet<>();
        for (LessonCompletion lc : completions) {
            if (lc.getCompletedAt() != null) activeDates.add(lc.getCompletedAt().toLocalDate());
        }
        for (ExamResult er : examResults) {
            if (er.getCompletedAt() != null) activeDates.add(er.getCompletedAt().toLocalDate());
        }

        int learningStreak = 0;
        if (!activeDates.isEmpty()) {
            LocalDate today = LocalDate.now();
            LocalDate checkDate = today;
            if (activeDates.contains(today) || activeDates.contains(today.minusDays(1))) {
                if (!activeDates.contains(today)) {
                    checkDate = today.minusDays(1);
                }
                while (activeDates.contains(checkDate)) {
                    learningStreak++;
                    checkDate = checkDate.minusDays(1);
                }
            }
        }

        // Weak topics
        List<Map<String, String>> weakTopics = new ArrayList<>();
        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                List<LessonCompletion> lcs = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
                if (course.getTotalLessons() == null || lcs.size() < course.getTotalLessons()) {
                    Map<String, String> topic = new LinkedHashMap<>();
                    String category = course.getCategory() != null ? course.getCategory() : "Khác";
                    topic.put("subject", category + ": ");
                    if ("Word".equalsIgnoreCase(category)) {
                        topic.put("items", "Định dạng trang văn bản, Phím tắt, Trộn thư (Mail Merge)");
                    } else if ("Excel".equalsIgnoreCase(category)) {
                        topic.put("items", "Hàm VLOOKUP, HLOOKUP, PivotTable, Vẽ biểu đồ, Hàm IF");
                    } else if ("PowerPoint".equalsIgnoreCase(category)) {
                        topic.put("items", "Hiệu ứng Slide (Transitions), Animations, Thiết kế Slide Master");
                    } else {
                        topic.put("items", "Khái niệm căn bản và các bài thực hành liên quan");
                    }
                    weakTopics.add(topic);
                }
            }
        }
        if (weakTopics.isEmpty()) {
            Map<String, String> topic = new LinkedHashMap<>();
            topic.put("subject", "Gợi ý: ");
            topic.put("items", "Bạn chưa đăng ký khóa học nào hoặc đã hoàn thành xuất sắc tất cả!");
            weakTopics.add(topic);
        }

        // Last 7 days activity chart
        List<Map<String, Object>> last7DaysActivity = new ArrayList<>();
        LocalDate today = LocalDate.now();
        for (int i = 6; i >= 0; i--) {
            LocalDate date = today.minusDays(i);
            int count = 0;
            for (LessonCompletion lc : completions) {
                if (lc.getCompletedAt() != null && lc.getCompletedAt().toLocalDate().equals(date)) count++;
            }
            for (ExamResult er : examResults) {
                if (er.getCompletedAt() != null && er.getCompletedAt().toLocalDate().equals(date)) count++;
            }
            Map<String, Object> dayActivity = new LinkedHashMap<>();
            dayActivity.put("date", date.format(DateTimeFormatter.ofPattern("dd/MM")));
            dayActivity.put("count", count);
            int percentage = Math.min(100, count * 20);
            dayActivity.put("percentage", percentage == 0 ? 5 : percentage);
            String label = switch (date.getDayOfWeek()) {
                case MONDAY -> "T2";
                case TUESDAY -> "T3";
                case WEDNESDAY -> "T4";
                case THURSDAY -> "T5";
                case FRIDAY -> "T6";
                case SATURDAY -> "T7";
                case SUNDAY -> "CN";
            };
            dayActivity.put("label", label);
            last7DaysActivity.add(dayActivity);
        }

        // Exam history
        List<ExamResult> sortedResults = examResultRepository.findByUserIdOrderByCompletedAtDesc(userId);
        List<Map<String, Object>> examHistory = new ArrayList<>();
        for (ExamResult er : sortedResults) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", er.getId());
            map.put("title", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            map.put("date", er.getCompletedAt() != null ? er.getCompletedAt().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) : "--");
            map.put("score", (er.getScore() != null ? er.getScore() : 0) / 10.0);
            map.put("scorePercent", er.getScore() != null ? er.getScore() : 0);
            map.put("isPassed", Boolean.TRUE.equals(er.getIsPassed()));
            examHistory.add(map);
        }

        // Unified activity log
        List<Map<String, Object>> activities = new ArrayList<>();
        DateTimeFormatter actFmt = DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy");
        for (LessonCompletion lc : completions) {
            Map<String, Object> act = new LinkedHashMap<>();
            act.put("id", "lc_" + lc.getId());
            act.put("type", "LESSON");
            act.put("typeName", "Bài học");
            act.put("icon", "fa-solid fa-book-open");
            act.put("color", "#0284c7");
            act.put("bgColor", "#e0f2fe");
            String title = "Hoàn thành bài học";
            if (lc.getLessonId() != null) {
                Optional<Lesson> lOpt = lessonRepository.findById(lc.getLessonId());
                if (lOpt.isPresent()) title = lOpt.get().getTitle();
            }
            act.put("title", title);
            act.put("dateTime", lc.getCompletedAt());
            act.put("dateStr", lc.getCompletedAt() != null ? lc.getCompletedAt().format(actFmt) : "");
            act.put("linkUrl", "/courses/lesson?lessonId=" + lc.getLessonId());
            act.put("status", "HOÀN THÀNH");
            activities.add(act);
        }

        for (ExamResult er : sortedResults) {
            Map<String, Object> act = new LinkedHashMap<>();
            act.put("id", "er_" + er.getId());
            act.put("type", "EXAM");
            act.put("typeName", "Thi thử");
            act.put("icon", "fa-solid fa-trophy");
            act.put("color", "#d97706");
            act.put("bgColor", "#fef3c7");
            act.put("title", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            act.put("score", (er.getScore() != null ? er.getScore() : 0) + "%");
            act.put("dateTime", er.getCompletedAt());
            act.put("dateStr", er.getCompletedAt() != null ? er.getCompletedAt().format(actFmt) : "");
            act.put("linkUrl", "/mock-exam/result/" + er.getId());
            act.put("status", Boolean.TRUE.equals(er.getIsPassed()) ? "ĐẠT" : "KHÔNG ĐẠT");
            activities.add(act);
        }

        for (Enrollment e : enrollments) {
            Map<String, Object> act = new LinkedHashMap<>();
            act.put("id", "en_" + e.getId());
            act.put("type", "COURSE");
            act.put("typeName", "Khóa học");
            act.put("icon", "fa-solid fa-graduation-cap");
            act.put("color", "#15803d");
            act.put("bgColor", "#dcfce7");
            String title = "Đăng ký khóa học";
            if (e.getCourseId() != null) {
                Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
                if (cOpt.isPresent()) title = cOpt.get().getTitle();
            }
            act.put("title", title);
            act.put("dateTime", e.getEnrolledAt());
            act.put("dateStr", e.getEnrolledAt() != null ? e.getEnrolledAt().format(actFmt) : "");
            act.put("linkUrl", "/courses/lesson?courseId=" + e.getCourseId());
            act.put("status", "ĐÃ ĐĂNG KÝ");
            activities.add(act);
        }

        activities.sort((a, b) -> {
            LocalDateTime dtA = (LocalDateTime) a.get("dateTime");
            LocalDateTime dtB = (LocalDateTime) b.get("dateTime");
            if (dtA == null) return 1;
            if (dtB == null) return -1;
            return dtB.compareTo(dtA);
        });

        // User skills
        Map<String, Integer> userSkills = new LinkedHashMap<>();
        if (!completions.isEmpty()) {
            Map<Long, Long> completionsPerCourse = new HashMap<>();
            for (LessonCompletion lc : completions) {
                if (lc.getCourseId() != null) {
                    completionsPerCourse.put(lc.getCourseId(), completionsPerCourse.getOrDefault(lc.getCourseId(), 0L) + 1);
                }
            }
            List<Course> allCourses = courseRepository.findAll();
            for (Course c : allCourses) {
                long done = completionsPerCourse.getOrDefault(c.getId(), 0L);
                if (done > 0) {
                    int courseTotal = c.getTotalLessons() != null ? c.getTotalLessons() : 1;
                    int stars = Math.min(5, Math.max(1, (int) Math.round((done * 5.0) / Math.max(1, courseTotal))));
                    userSkills.put(c.getCategory() != null ? c.getCategory() : c.getTitle(), stars);
                }
            }
        }

        int totalXp = 0;
        int level = 1;
        int earnedBadgesCount = 0;
        try {
            gamificationService.retroCheckAllBadges(userId);
            totalXp = gamificationService.getUserTotalXp(userId);
            level = gamificationService.getUserLevel(userId);
            earnedBadgesCount = gamificationService.getUserBadges(userId).size();
        } catch (Exception ignored) {}

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("totalCourses", totalCourses);
        res.put("completionRate", completionRate);
        res.put("lessonsCompleted", lessonsCompleted);
        res.put("averageScore", averageScore);
        res.put("learningStreak", learningStreak);
        res.put("courseProgressList", courseProgressList);
        res.put("weakTopics", weakTopics);
        res.put("last7DaysActivity", last7DaysActivity);
        res.put("examHistory", examHistory);
        res.put("activities", activities);
        res.put("userSkills", userSkills);
        res.put("userActivitiesCount", activities.size());
        res.put("totalXp", totalXp);
        res.put("level", level);
        res.put("earnedBadgesCount", earnedBadgesCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/progress/{courseId}/reset")
    @Transactional
    public ResponseEntity<Map<String, Object>> resetCourseProgress(
            @PathVariable("courseId") Long courseId,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        try {
            List<LessonCompletion> toDelete = lessonCompletionRepository.findByUserId(userId).stream()
                    .filter(lc -> courseId.equals(lc.getCourseId()))
                    .toList();
            if (!toDelete.isEmpty()) {
                lessonCompletionRepository.deleteAll(toDelete);
            }
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã đặt lại tiến độ khóa học (" + toDelete.size() + " bài học)."
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi đặt lại tiến độ: " + e.getMessage());
        }
    }

    // ==================== ACHIEVEMENTS ====================
    @GetMapping("/progress/achievements")
    public ResponseEntity<Map<String, Object>> getAchievements(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        try {
            gamificationService.retroCheckAllBadges(userId);
        } catch (Exception ignored) {}

        List<Map<String, Object>> badgeCatalog = gamificationService.getBadgeCatalog(userId);
        int totalXp = gamificationService.getUserTotalXp(userId);
        int level = gamificationService.getUserLevel(userId);
        int levelProgress = gamificationService.getUserLevelProgress(userId);
        int streak = gamificationService.calculateStreak(userId);
        int earnedCount = gamificationService.getUserBadges(userId).size();
        int totalBadges = GamificationService.ALL_BADGES.size();

        List<UserXpLog> rawXpHistory = gamificationService.getUserXpHistory(userId);
        if (rawXpHistory.size() > 30) {
            rawXpHistory = rawXpHistory.subList(0, 30);
        }
        List<Map<String, Object>> xpHistory = rawXpHistory.stream().map(xp -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", xp.getId());
            m.put("xpAmount", xp.getXpAmount());
            m.put("actionType", xp.getActionType());
            m.put("actionDescription", xp.getActionDescription());
            m.put("createdAt", xp.getCreatedAt());
            return m;
        }).collect(Collectors.toList());

        List<Map<String, Object>> leaderboard = gamificationService.getLeaderboard(20);
        int myRank = 0;
        for (Map<String, Object> entry : leaderboard) {
            Object uid = entry.get("userId");
            if (uid != null && userId.toString().equals(uid.toString())) {
                Object rankObj = entry.get("rank");
                if (rankObj instanceof Number) {
                    myRank = ((Number) rankObj).intValue();
                }
                break;
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("badgeCatalog", badgeCatalog);
        res.put("totalXp", totalXp);
        res.put("level", level);
        res.put("levelProgress", levelProgress);
        res.put("streak", streak);
        res.put("earnedCount", earnedCount);
        res.put("totalBadges", totalBadges);
        res.put("xpHistory", xpHistory);
        res.put("leaderboard", leaderboard);
        res.put("myRank", myRank);
        res.put("currentUserId", userId);
        return ResponseEntity.ok(res);
    }
}
