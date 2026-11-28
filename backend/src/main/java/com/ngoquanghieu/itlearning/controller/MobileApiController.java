package com.ngoquanghieu.itlearning.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.entity.*;
import com.ngoquanghieu.itlearning.repository.*;
import com.ngoquanghieu.itlearning.service.CodingChallengeService;
import com.ngoquanghieu.itlearning.service.GamificationService;
import com.ngoquanghieu.itlearning.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.*;

/**
 * REST JSON API dành cho ứng dụng Flutter (Mobile & iPad/Tablet).
 */
@RestController
@RequestMapping("/api/mobile")
@RequiredArgsConstructor
public class MobileApiController {

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonCompletionRepository lessonCompletionRepository;
    private final MockExamRepository mockExamRepository;
    private final QuestionRepository questionRepository;
    private final ExamResultRepository examResultRepository;
    private final OnlineClassroomRepository onlineClassroomRepository;
    private final CodingChallengeService codingChallengeService;
    private final GamificationService gamificationService;
    private final NotificationService notificationService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String hashPassword(String password) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hashedBytes = md.digest(password.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(hashedBytes);
    }

    private Long resolveUserId(HttpSession session, Long headerUserId) {
        if (session != null && session.getAttribute("userId") != null) {
            return (Long) session.getAttribute("userId");
        }
        return headerUserId;
    }

    private Map<String, Object> toUserDto(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("userName", u.getUserName());
        m.put("email", u.getEmail());
        m.put("fullName", u.getFullName() != null && !u.getFullName().isBlank() ? u.getFullName() : u.getUserName());
        m.put("role", u.getRole() != null ? u.getRole().toUpperCase() : "STUDENT");
        m.put("avatarUrl", u.getAvatarUrl() != null ? u.getAvatarUrl() : "");
        return m;
    }

    // ==================== AUTH ====================

    @PostMapping("/auth/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, String> body, HttpSession session) {
        String email = body.getOrDefault("email", "").trim();
        String password = body.getOrDefault("password", "");
        if (email.isEmpty() || password.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Vui lòng nhập email và mật khẩu."));
        }
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isEmpty()) {
            userOpt = userRepository.findByUserName(email);
        }
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("success", false, "message", "Email hoặc mật khẩu không chính xác."));
        }
        try {
            User user = userOpt.get();
            if (!hashPassword(password).equals(user.getPasswordHash())) {
                return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("success", false, "message", "Email hoặc mật khẩu không chính xác."));
            }
            if (Boolean.FALSE.equals(user.getIsActive())) {
                return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("success", false, "message", "Tài khoản đã bị khóa."));
            }
            session.setAttribute("userId", user.getId());
            session.setAttribute("userName", user.getUserName());
            session.setAttribute("userFullName", user.getFullName() != null ? user.getFullName() : user.getUserName());
            session.setAttribute("userEmail", user.getEmail());
            session.setAttribute("userRole", user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT");

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("user", toUserDto(user));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PostMapping("/auth/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, String> body) {
        String fullName = body.getOrDefault("fullName", "").trim();
        String email = body.getOrDefault("email", "").trim().toLowerCase();
        String password = body.getOrDefault("password", "");
        if (fullName.isEmpty() || email.isEmpty() || password.length() < 6) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Họ tên, email hợp lệ và mật khẩu tối thiểu 6 ký tự."));
        }
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "message", "Email này đã được đăng ký."));
        }
        try {
            User u = new User();
            u.setUserName(email);
            u.setEmail(email);
            u.setFullName(fullName);
            u.setPasswordHash(hashPassword(password));
            u.setRole("STUDENT");
            u.setIsActive(true);
            User saved = userRepository.save(u);
            return ResponseEntity.ok(Map.of("success", true, "user", toUserDto(saved), "message", "Đăng ký thành công!"));
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpSession session) {
        if (session != null) session.invalidate();
        return ResponseEntity.ok(Map.of("success", true));
    }

    // ==================== DASHBOARD ====================

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> dashboard(
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Long userId = resolveUserId(session, headerUserId);
        Map<String, Object> data = new LinkedHashMap<>();

        List<Course> activeCourses = courseRepository.findByIsActiveTrue();
        data.put("totalCourses", activeCourses.size());

        if (userId != null) {
            List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
            List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
            List<ExamResult> exams = examResultRepository.findByUserId(userId);
            int xp = gamificationService.getUserTotalXp(userId);
            int level = gamificationService.getUserLevel(userId);
            int streak = gamificationService.calculateStreak(userId);
            long unreadNotifs = notificationService.getUnreadCount(userId);

            data.put("xp", xp);
            data.put("level", level);
            data.put("streak", streak);
            data.put("enrolledCount", enrollments.size());
            data.put("completedLessonsCount", completions.size());
            data.put("examCount", exams.size());
            data.put("unreadNotifications", unreadNotifs);
        } else {
            data.put("xp", 0);
            data.put("level", 1);
            data.put("streak", 0);
            data.put("enrolledCount", 0);
            data.put("completedLessonsCount", 0);
            data.put("examCount", 0);
            data.put("unreadNotifications", 0);
        }

        List<Map<String, Object>> liveClasses = onlineClassroomRepository.findAll().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()) && !"ENDED".equalsIgnoreCase(c.getStatus()))
                .limit(4)
                .map(c -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", c.getId());
                    m.put("title", c.getTitle());
                    m.put("subject", c.getSubject());
                    m.put("instructorName", c.getInstructorName());
                    m.put("status", c.getStatus());
                    m.put("meetingUrl", c.getMeetingUrl());
                    m.put("scheduleText", c.getScheduleText());
                    return m;
                }).toList();
        data.put("upcomingClassrooms", liveClasses);
        return ResponseEntity.ok(data);
    }

    // ==================== COURSES & LESSONS ====================

    @GetMapping("/courses")
    public ResponseEntity<List<Map<String, Object>>> listCourses(
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "category", required = false) String category) {
        Long userId = resolveUserId(session, headerUserId);
        Set<Long> enrolledIds = new HashSet<>();
        Map<Long, Long> donePerCourse = new HashMap<>();
        if (userId != null) {
            enrollmentRepository.findByUserId(userId).forEach(e -> enrolledIds.add(e.getCourseId()));
            lessonCompletionRepository.findByUserId(userId).forEach(lc -> {
                if (lc.getCourseId() != null) {
                    donePerCourse.merge(lc.getCourseId(), 1L, Long::sum);
                }
            });
        }

        String kw = search != null ? search.trim().toLowerCase() : "";
        String cat = category != null ? category.trim().toLowerCase() : "";

        List<Map<String, Object>> out = new ArrayList<>();
        for (Course c : courseRepository.findByIsActiveTrue()) {
            if (!kw.isEmpty() && (c.getTitle() == null || !c.getTitle().toLowerCase().contains(kw))) continue;
            if (!cat.isEmpty() && !"all".equals(cat) && (c.getCategory() == null || !c.getCategory().toLowerCase().contains(cat))) continue;

            int total = c.getTotalLessons() != null ? c.getTotalLessons() : lessonRepository.findByCourseId(c.getId()).size();
            long done = donePerCourse.getOrDefault(c.getId(), 0L);
            int pct = total > 0 ? (int) Math.min(100, Math.round(done * 100.0 / total)) : 0;

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("title", c.getTitle());
            m.put("description", c.getDescription() != null ? c.getDescription() : "");
            m.put("category", c.getCategory() != null ? c.getCategory() : "Tin học");
            m.put("level", c.getLevel() != null ? c.getLevel() : "Cơ bản");
            m.put("instructor", c.getInstructor() != null ? c.getInstructor() : "Giảng viên TechEdu");
            m.put("totalLessons", total);
            m.put("enrolled", enrolledIds.contains(c.getId()));
            m.put("completedLessons", done);
            m.put("progressPct", pct);
            out.add(m);
        }
        return ResponseEntity.ok(out);
    }

    @GetMapping("/courses/{id}")
    public ResponseEntity<Map<String, Object>> courseDetail(
            @PathVariable("id") Long id,
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Course c = opt.get();
        Long userId = resolveUserId(session, headerUserId);
        Set<Long> completedLessonIds = new HashSet<>();
        boolean enrolled = false;
        if (userId != null) {
            enrolled = enrollmentRepository.existsByUserIdAndCourseId(userId, id);
            lessonCompletionRepository.findByUserId(userId).forEach(lc -> completedLessonIds.add(lc.getLessonId()));
        }

        List<Map<String, Object>> lessons = lessonRepository.findByCourseIdOrderByOrderIndex(id).stream()
                .filter(l -> !Boolean.FALSE.equals(l.getIsPublished()))
                .map(l -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", l.getId());
                    m.put("courseId", l.getCourseId());
                    m.put("title", l.getTitle());
                    m.put("description", l.getDescription() != null ? l.getDescription() : "");
                    m.put("content", l.getContent() != null ? l.getContent() : "");
                    m.put("videoUrl", l.getVideoUrl() != null ? l.getVideoUrl() : "");
                    m.put("orderIndex", l.getOrderIndex() != null ? l.getOrderIndex() : 0);
                    m.put("completed", completedLessonIds.contains(l.getId()));
                    return m;
                }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("id", c.getId());
        res.put("title", c.getTitle());
        res.put("description", c.getDescription() != null ? c.getDescription() : "");
        res.put("category", c.getCategory() != null ? c.getCategory() : "Tin học");
        res.put("instructor", c.getInstructor() != null ? c.getInstructor() : "Giảng viên TechEdu");
        res.put("enrolled", enrolled);
        res.put("lessons", lessons);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/courses/{id}/enroll")
    public ResponseEntity<Map<String, Object>> enrollCourse(
            @PathVariable("id") Long id,
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Long userId = resolveUserId(session, headerUserId);
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "message", "Vui lòng đăng nhập."));
        }
        if (!enrollmentRepository.existsByUserIdAndCourseId(userId, id)) {
            Enrollment en = new Enrollment();
            en.setUserId(userId);
            en.setCourseId(id);
            en.setEnrolledAt(LocalDateTime.now());
            enrollmentRepository.save(en);
            try { gamificationService.onCourseEnrolled(userId); } catch (Exception ignored) {}
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã đăng ký khóa học thành công!"));
    }

    @PostMapping("/lessons/{id}/complete")
    public ResponseEntity<Map<String, Object>> completeLesson(
            @PathVariable("id") Long id,
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Long userId = resolveUserId(session, headerUserId);
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "message", "Vui lòng đăng nhập."));
        }
        Optional<Lesson> opt = lessonRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Lesson lesson = opt.get();
        boolean already = lessonCompletionRepository.findByUserId(userId).stream()
                .anyMatch(lc -> id.equals(lc.getLessonId()));
        if (!already) {
            LessonCompletion lc = new LessonCompletion();
            lc.setUserId(userId);
            lc.setLessonId(id);
            lc.setCourseId(lesson.getCourseId());
            lc.setCompletedAt(LocalDateTime.now());
            lessonCompletionRepository.save(lc);
            try { gamificationService.onLessonCompleted(userId, id, lesson.getCourseId()); } catch (Exception ignored) {}
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã đánh dấu hoàn thành bài học!"));
    }

    // ==================== MOCK EXAMS ====================

    @GetMapping("/exams")
    public ResponseEntity<List<Map<String, Object>>> listExams() {
        List<MockExam> exams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        List<Map<String, Object>> out = new ArrayList<>();
        for (MockExam e : exams) {
            int qCount = questionRepository.findByQuizId(e.getId()).size();
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", e.getId());
            m.put("title", e.getTitle());
            m.put("description", e.getDescription() != null ? e.getDescription() : "");
            m.put("category", e.getCategory());
            m.put("durationMinutes", e.getDurationMinutes() != null ? e.getDurationMinutes() : 45);
            m.put("totalQuestions", qCount > 0 ? qCount : (e.getTotalQuestions() != null ? e.getTotalQuestions() : 0));
            m.put("passMark", e.getPassMark());
            out.add(m);
        }
        return ResponseEntity.ok(out);
    }

    @GetMapping("/exams/{id}/questions")
    public ResponseEntity<Map<String, Object>> examQuestions(@PathVariable("id") Long id) {
        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        MockExam exam = opt.get();
        List<Map<String, Object>> qs = questionRepository.findByQuizId(id).stream().map(q -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", q.getId());
            m.put("questionText", q.getQuestionText());
            m.put("optionA", q.getOptionA());
            m.put("optionB", q.getOptionB());
            m.put("optionC", q.getOptionC());
            m.put("optionD", q.getOptionD());
            return m;
        }).toList();
        return ResponseEntity.ok(Map.of(
                "examId", exam.getId(),
                "title", exam.getTitle(),
                "durationMinutes", exam.getDurationMinutes() != null ? exam.getDurationMinutes() : 45,
                "passMark", exam.getPassMark(),
                "questions", qs
        ));
    }

    @PostMapping("/exams/{id}/submit")
    public ResponseEntity<Map<String, Object>> submitExam(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return ResponseEntity.notFound().build();
        MockExam exam = opt.get();
        Long userId = resolveUserId(session, headerUserId);

        @SuppressWarnings("unchecked")
        Map<String, String> submittedAnswers = body.get("answers") instanceof Map
                ? (Map<String, String>) body.get("answers")
                : Collections.emptyMap();

        List<Question> questions = questionRepository.findByQuizId(id);
        int correct = 0;
        List<Map<String, Object>> reviews = new ArrayList<>();
        Map<String, String> storedMap = new HashMap<>();

        for (Question q : questions) {
            String choice = submittedAnswers.get(String.valueOf(q.getId()));
            if (choice != null && !choice.isBlank()) {
                storedMap.put("q_" + q.getId(), choice.trim().toUpperCase());
            }
            boolean isCorrect = choice != null && q.getCorrectAnswer() != null
                    && choice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim());
            if (isCorrect) correct++;

            Map<String, Object> rev = new LinkedHashMap<>();
            rev.put("questionId", q.getId());
            rev.put("questionText", q.getQuestionText());
            rev.put("userChoice", choice != null ? choice : "");
            rev.put("correctAnswer", q.getCorrectAnswer());
            rev.put("isCorrect", isCorrect);
            rev.put("explanation", q.getExplanation() != null ? q.getExplanation() : "");
            reviews.add(rev);
        }

        int total = questions.size();
        int scorePct = total > 0 ? (int) Math.round(correct * 100.0 / total) : 0;
        int passMark = exam.getPassMark() != null ? exam.getPassMark() : 70;
        boolean passed = scorePct >= passMark;

        if (userId != null) {
            try {
                ExamResult er = new ExamResult();
                er.setUserId(userId);
                er.setExamId(id);
                er.setExamTitle(exam.getTitle());
                er.setScore(scorePct);
                er.setCorrectAnswers(correct);
                er.setTotalQuestions(total);
                er.setPassMark(passMark);
                er.setIsPassed(passed);
                er.setUserAnswersJson(objectMapper.writeValueAsString(storedMap));
                er.setCompletedAt(LocalDateTime.now());
                examResultRepository.save(er);
                try { gamificationService.onExamCompleted(userId, id, scorePct, passed); } catch (Exception ignored) {}
            } catch (Exception ignored) {}
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("score", scorePct);
        res.put("correct", correct);
        res.put("total", total);
        res.put("passMark", passMark);
        res.put("passed", passed);
        res.put("reviews", reviews);
        return ResponseEntity.ok(res);
    }

    // ==================== CODING CHALLENGES ====================

    @GetMapping("/challenges")
    public ResponseEntity<List<Map<String, Object>>> listChallenges(
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Long userId = resolveUserId(session, headerUserId);
        Set<Long> solved = codingChallengeService.solvedIds(userId);
        List<Map<String, Object>> out = new ArrayList<>();
        for (CodingChallenge c : codingChallengeService.listPublished(null)) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("title", c.getTitle());
            m.put("description", c.getDescription() != null ? c.getDescription() : "");
            m.put("difficulty", c.getDifficulty() != null ? c.getDifficulty() : "EASY");
            m.put("points", c.getPoints() != null ? c.getPoints() : 100);
            m.put("allowedLanguages", codingChallengeService.getAllowedLanguages(c));
            m.put("starterCodes", codingChallengeService.getStarterCodes(c));
            m.put("solved", solved.contains(c.getId()));
            out.add(m);
        }
        return ResponseEntity.ok(out);
    }

    // ==================== CLASSROOMS & NOTIFICATIONS & LEADERBOARD ====================

    @GetMapping("/classrooms")
    public ResponseEntity<List<Map<String, Object>>> listClassrooms() {
        List<Map<String, Object>> out = onlineClassroomRepository.findAll().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()))
                .map(c -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", c.getId());
                    m.put("title", c.getTitle());
                    m.put("description", c.getDescription() != null ? c.getDescription() : "");
                    m.put("subject", c.getSubject() != null ? c.getSubject() : "CNTT");
                    m.put("instructorName", c.getInstructorName());
                    m.put("status", c.getStatus());
                    m.put("platform", c.getPlatform());
                    m.put("meetingUrl", c.getMeetingUrl());
                    m.put("scheduleText", c.getScheduleText() != null ? c.getScheduleText() : "");
                    return m;
                }).toList();
        return ResponseEntity.ok(out);
    }

    @GetMapping("/notifications")
    public ResponseEntity<List<Notification>> listNotifications(
            HttpSession session,
            @RequestHeader(value = "X-User-Id", required = false) Long headerUserId) {
        Long userId = resolveUserId(session, headerUserId);
        if (userId == null) return ResponseEntity.ok(List.of());
        return ResponseEntity.ok(notificationService.getUserNotifications(userId));
    }

    @GetMapping("/leaderboard")
    public ResponseEntity<List<Map<String, Object>>> leaderboard() {
        return ResponseEntity.ok(gamificationService.getLeaderboard(20));
    }
}
