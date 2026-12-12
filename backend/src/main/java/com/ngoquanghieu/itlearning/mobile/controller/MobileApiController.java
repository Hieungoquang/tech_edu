package com.ngoquanghieu.itlearning.mobile.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.gamification.service.CertificateService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService;
import com.ngoquanghieu.itlearning.gamification.service.GamificationService;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import com.ngoquanghieu.itlearning.auth.service.OAuth2LoginService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.gamification.entity.Certificate;
import com.ngoquanghieu.itlearning.gamification.entity.UserXpLog;
import com.ngoquanghieu.itlearning.notification.entity.Notification;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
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
    private final CertificateService certificateService;
    private final CodingChallengeService codingChallengeService;
    private final GamificationService gamificationService;
    private final NotificationService notificationService;
    private final OAuth2LoginService oAuth2LoginService;
    private final MobileTokenService mobileTokenService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private String hashPassword(String password) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hashedBytes = md.digest(password.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(hashedBytes);
    }

    private Long resolveUserId(HttpSession session, String authHeader) {
        Long uid = null;
        if (session != null && session.getAttribute("userId") instanceof Long sid) {
            uid = sid;
        }
        if (uid == null) {
            uid = mobileTokenService.verifyAndExtractUserId(authHeader);
        }
        if (uid != null) {
            Optional<User> u = userRepository.findById(uid);
            if (u.isEmpty() || Boolean.FALSE.equals(u.get().getIsActive())) {
                return null;
            }
        }
        return uid;
    }

    private Map<String, Object> toUserDto(User u) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("userName", u.getUserName());
        m.put("email", u.getEmail());
        m.put("fullName", u.getFullName() != null && !u.getFullName().isBlank() ? u.getFullName() : u.getUserName());
        m.put("phone", u.getPhone() != null ? u.getPhone() : "");
        m.put("authProvider", u.getAuthProvider() != null ? u.getAuthProvider().toUpperCase() : "LOCAL");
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
            res.put("token", mobileTokenService.issueToken(user.getId(), user.getRole()));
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
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("user", toUserDto(saved));
            res.put("token", mobileTokenService.issueToken(saved.getId(), saved.getRole()));
            res.put("message", "Đăng ký thành công!");
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().body(Map.of("success", false, "message", e.getMessage()));
        }
    }

    @PostMapping("/auth/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpSession session) {
        if (session != null) session.invalidate();
        return ResponseEntity.ok(Map.of("success", true));
    }

    @GetMapping("/auth/oauth2/{provider}")
    public void initiateMobileOAuth2(
            @PathVariable("provider") String provider,
            @RequestParam("appRedirect") String appRedirect,
            HttpServletRequest request,
            HttpServletResponse response) throws Exception {
        String p = provider.trim().toLowerCase();
        if (!"google".equals(p) && !"facebook".equals(p)) {
            response.sendError(HttpServletResponse.SC_BAD_REQUEST, "Provider không được hỗ trợ.");
            return;
        }
        String configuredDefault = "google".equals(p)
                ? oAuth2LoginService.getGoogleRedirectUri()
                : oAuth2LoginService.getFacebookRedirectUri();
        String path = "/auth/oauth2/callback/" + p;
        String callbackUri = (configuredDefault != null && !configuredDefault.isBlank()
                && !configuredDefault.contains("localhost:") && !configuredDefault.contains("127.0.0.1:"))
                ? configuredDefault
                : request.getScheme() + "://" + request.getServerName() + ":" + request.getServerPort() + path;

        String state = oAuth2LoginService.createMobileState(appRedirect, callbackUri);
        String authUrl = "google".equals(p)
                ? oAuth2LoginService.getGoogleAuthUrl(state, callbackUri)
                : oAuth2LoginService.getFacebookAuthUrl(state, callbackUri);
        response.sendRedirect(authUrl);
    }

    @GetMapping("/auth/oauth2/exchange")
    public ResponseEntity<Map<String, Object>> exchangeMobileOAuthTicket(
            @RequestParam("ticket") String ticket,
            HttpSession session) {
        Long userId = oAuth2LoginService.consumeMobileTicket(ticket);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Phiên đăng nhập đã hết hạn hoặc không hợp lệ."));
        }
        Optional<User> opt = userRepository.findById(userId);
        if (opt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "Không tìm thấy tài khoản."));
        }
        User user = opt.get();
        if (Boolean.FALSE.equals(user.getIsActive())) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "Tài khoản đã bị khóa."));
        }
        session.setAttribute("userId", user.getId());
        session.setAttribute("userName", user.getUserName());
        session.setAttribute("userFullName", user.getFullName() != null ? user.getFullName() : user.getUserName());
        session.setAttribute("userEmail", user.getEmail());
        session.setAttribute("userRole", user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT");

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("user", toUserDto(user));
        res.put("token", mobileTokenService.issueToken(user.getId(), user.getRole()));
        return ResponseEntity.ok(res);
    }

    // ==================== DASHBOARD ====================

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> dashboard(
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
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
                    boolean isPrivate = "PRIVATE".equalsIgnoreCase(c.getAccessType());
                    m.put("meetingUrl", isPrivate ? null : c.getMeetingUrl());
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
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "category", required = false) String category) {
        Long userId = resolveUserId(session, authHeader);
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

        Map<Long, Long> enrolledPerCourse = new HashMap<>();
        enrollmentRepository.findAll().forEach(e -> {
            if (e.getCourseId() != null) {
                enrolledPerCourse.merge(e.getCourseId(), 1L, Long::sum);
            }
        });

        List<Map<String, Object>> out = new ArrayList<>();
        for (Course c : courseRepository.findByIsActiveTrue()) {
            if (!kw.isEmpty() && (c.getTitle() == null || !c.getTitle().toLowerCase().contains(kw))) continue;
            if (!cat.isEmpty() && !"all".equals(cat) && (c.getCategory() == null || !c.getCategory().toLowerCase().contains(cat))) continue;

            int realLessons = (int) lessonRepository.findByCourseId(c.getId()).stream()
                    .filter(l -> !Boolean.FALSE.equals(l.getIsPublished()))
                    .count();
            int total = realLessons > 0 ? realLessons : (c.getTotalLessons() != null ? c.getTotalLessons() : 0);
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
            m.put("enrolledCount", enrolledPerCourse.getOrDefault(c.getId(), 0L));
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
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        Course c = opt.get();
        Long userId = resolveUserId(session, authHeader);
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
                    m.put("chapterTitle", l.getChapterTitle() != null ? l.getChapterTitle() : "");
                    m.put("pdfUrl", l.getPdfUrl() != null ? l.getPdfUrl() : "");
                    m.put("duration", l.getDuration() != null ? l.getDuration() : 0);
                    m.put("lessonType", l.getLessonType() != null ? l.getLessonType() : "THEORY");
                    m.put("practiceFileUrl", l.getPracticeFileUrl() != null ? l.getPracticeFileUrl() : "");
                    m.put("allowNotesComments", !Boolean.FALSE.equals(l.getAllowNotesComments()));
                    boolean hasQuiz = l.getExamId() != null;
                    boolean hasPractice = (l.getPracticeFileUrl() != null && !l.getPracticeFileUrl().trim().isEmpty())
                            || (l.getPracticeInstructions() != null && !l.getPracticeInstructions().trim().isEmpty())
                            || (l.getPracticeCompiler() != null && !l.getPracticeCompiler().trim().isEmpty());
                    m.put("hasQuiz", hasQuiz);
                    m.put("hasPractice", hasPractice);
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
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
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
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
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
    public ResponseEntity<Map<String, Object>> examQuestions(
            @PathVariable("id") Long id,
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "error", "Vui lòng đăng nhập để làm bài."));
        }
        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty() || !Boolean.TRUE.equals(opt.get().getIsActive())) {
            return ResponseEntity.notFound().build();
        }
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
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "error", "Vui lòng đăng nhập để nộp bài."));
        }
        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty() || !Boolean.TRUE.equals(opt.get().getIsActive())) {
            return ResponseEntity.notFound().build();
        }
        MockExam exam = opt.get();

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
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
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
                    boolean isPrivate = "PRIVATE".equalsIgnoreCase(c.getAccessType());
                    m.put("meetingUrl", isPrivate ? null : c.getMeetingUrl());
                    m.put("scheduleText", c.getScheduleText() != null ? c.getScheduleText() : "");
                    return m;
                }).toList();
        return ResponseEntity.ok(out);
    }

    @GetMapping("/notifications")
    public ResponseEntity<List<Notification>> listNotifications(
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) return ResponseEntity.ok(List.of());
        return ResponseEntity.ok(notificationService.getUserNotifications(userId));
    }

    @GetMapping("/leaderboard")
    public ResponseEntity<List<Map<String, Object>>> leaderboard() {
        return ResponseEntity.ok(gamificationService.getLeaderboard(20));
    }

    // ==================== ACHIEVEMENTS & BADGES ====================

    @GetMapping("/achievements")
    public ResponseEntity<Map<String, Object>> achievements(
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Vui lòng đăng nhập để xem thành tích."));
        }
        try {
            gamificationService.retroCheckAllBadges(userId);
        } catch (Exception ignored) {}

        List<Map<String, Object>> badgeCatalog = gamificationService.getBadgeCatalog(userId);
        int totalXp = gamificationService.getUserTotalXp(userId);
        int level = gamificationService.getUserLevel(userId);
        int levelProgress = gamificationService.getUserLevelProgress(userId);
        int streak = gamificationService.calculateStreak(userId);
        int longestStreak = gamificationService.calculateLongestStreak(userId);
        int earnedCount = gamificationService.getUserBadges(userId).size();
        int totalBadges = GamificationService.ALL_BADGES.size();

        List<UserXpLog> rawXpHistory = gamificationService.getUserXpHistory(userId);
        if (rawXpHistory.size() > 50) {
            rawXpHistory = rawXpHistory.subList(0, 50);
        }
        List<Map<String, Object>> xpHistory = rawXpHistory.stream().map(log -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", log.getId());
            m.put("xpAmount", log.getXpAmount());
            m.put("actionType", log.getActionType());
            m.put("description", log.getActionDescription());
            m.put("createdAt", log.getCreatedAt() != null ? log.getCreatedAt().toString() : "");
            return m;
        }).toList();

        List<Map<String, Object>> leaderboard = gamificationService.getLeaderboard(20);
        int myRank = 0;
        for (int i = 0; i < leaderboard.size(); i++) {
            Object uid = leaderboard.get(i).get("userId");
            if (uid != null && String.valueOf(uid).equals(String.valueOf(userId))) {
                myRank = i + 1;
                break;
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("totalXp", totalXp);
        res.put("level", level);
        res.put("levelProgress", levelProgress);
        res.put("streak", streak);
        res.put("longestStreak", longestStreak);
        res.put("earnedCount", earnedCount);
        res.put("totalBadges", totalBadges);
        res.put("badgeCatalog", badgeCatalog);
        res.put("xpHistory", xpHistory);
        res.put("leaderboard", leaderboard);
        res.put("myRank", myRank);
        return ResponseEntity.ok(res);
    }

    // ==================== PROFILE & ACCOUNT ====================

    @GetMapping("/profile")
    public ResponseEntity<Map<String, Object>> getProfile(
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Vui lòng đăng nhập."));
        }
        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "Không tìm thấy tài khoản."));
        }
        User u = userOpt.get();
        int enrolledCount = enrollmentRepository.findByUserId(userId).size();
        int completedLessonsCount = lessonCompletionRepository.findByUserId(userId).size();
        int earnedBadgesCount = gamificationService.getUserBadges(userId).size();
        int certificatesCount = certificateService.getUserCertificates(userId).size();

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("enrolledCoursesCount", enrolledCount);
        stats.put("completedLessonsCount", completedLessonsCount);
        stats.put("earnedBadgesCount", earnedBadgesCount);
        stats.put("certificatesCount", certificatesCount);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "user", toUserDto(u),
                "stats", stats
        ));
    }

    @PostMapping("/profile/update")
    public ResponseEntity<Map<String, Object>> updateProfile(
            @RequestBody Map<String, Object> body,
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Vui lòng đăng nhập."));
        }
        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "Không tìm thấy tài khoản."));
        }
        User u = userOpt.get();
        String fullName = body.get("fullName") != null ? body.get("fullName").toString().trim() : "";
        String phone = body.get("phone") != null ? body.get("phone").toString().trim() : "";
        String avatarUrl = body.get("avatarUrl") != null ? body.get("avatarUrl").toString().trim() : null;

        if (fullName.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Họ và tên không được để trống."));
        }
        if (phone.length() > 20) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Số điện thoại không hợp lệ."));
        }
        u.setFullName(fullName);
        u.setPhone(phone);
        if (avatarUrl != null && !avatarUrl.isEmpty()) {
            u.setAvatarUrl(avatarUrl);
        }
        userRepository.save(u);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Cập nhật hồ sơ thành công!",
                "user", toUserDto(u)
        ));
    }

    @PostMapping("/profile/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @RequestBody Map<String, Object> body,
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Vui lòng đăng nhập."));
        }
        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND)
                    .body(Map.of("success", false, "message", "Không tìm thấy tài khoản."));
        }
        User u = userOpt.get();
        String provider = u.getAuthProvider() != null ? u.getAuthProvider().toUpperCase() : "LOCAL";
        if (!"LOCAL".equals(provider)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Tài khoản đăng nhập qua " + provider + " không sử dụng mật khẩu nội bộ."
            ));
        }

        String oldPassword = body.get("oldPassword") != null ? body.get("oldPassword").toString() : "";
        String newPassword = body.get("newPassword") != null ? body.get("newPassword").toString() : "";
        String confirmPassword = body.get("confirmPassword") != null ? body.get("confirmPassword").toString() : "";

        if (oldPassword.isEmpty() || newPassword.length() < 8) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Vui lòng nhập mật khẩu hiện tại và mật khẩu mới tối thiểu 8 ký tự."
            ));
        }
        if (!newPassword.equals(confirmPassword)) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", "Mật khẩu xác nhận không khớp."
            ));
        }
        try {
            if (u.getPasswordHash() == null || !u.getPasswordHash().equals(hashPassword(oldPassword))) {
                return ResponseEntity.badRequest().body(Map.of(
                        "success", false,
                        "message", "Mật khẩu hiện tại không chính xác."
                ));
            }
            u.setPasswordHash(hashPassword(newPassword));
            u.setMustChangePassword(false);
            userRepository.save(u);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã thay đổi mật khẩu thành công!"
            ));
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "message", "Không thể đổi mật khẩu lúc này."));
        }
    }

    // ==================== CERTIFICATES ====================

    @GetMapping("/certificates")
    public ResponseEntity<Map<String, Object>> certificates(
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            HttpServletRequest request) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Vui lòng đăng nhập để xem chứng chỉ."));
        }

        String baseUrl = request.getScheme() + "://" + request.getServerName() + ":" + request.getServerPort();
        List<Certificate> certs = certificateService.getUserCertificates(userId);
        Set<Long> certifiedCourseIds = new HashSet<>();
        List<Map<String, Object>> certDtos = new ArrayList<>();
        for (Certificate cert : certs) {
            certifiedCourseIds.add(cert.getCourseId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", cert.getId());
            m.put("certificateCode", cert.getCertificateCode());
            m.put("courseId", cert.getCourseId());
            m.put("courseTitle", cert.getCourseTitle());
            m.put("studentName", cert.getStudentName());
            m.put("instructorName", cert.getIssuerName() != null ? cert.getIssuerName() : "TechEdu");
            m.put("issuedAt", cert.getIssueDate() != null ? cert.getIssueDate().toString() : "");
            m.put("viewUrl", baseUrl + "/certificates/view/" + cert.getCertificateCode());
            m.put("verifyUrl", baseUrl + "/certificates/verify/" + cert.getCertificateCode());
            certDtos.add(m);
        }

        List<Map<String, Object>> courseProgressList = new ArrayList<>();
        for (Enrollment enrollment : enrollmentRepository.findByUserId(userId)) {
            Optional<Course> cOpt = courseRepository.findById(enrollment.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                Map<String, Object> progress = new LinkedHashMap<>(certificateService.checkCourseEligibility(userId, course.getId()));
                progress.put("courseId", course.getId());
                progress.put("courseTitle", course.getTitle());
                progress.put("hasCertificate", certifiedCourseIds.contains(course.getId()));
                courseProgressList.add(progress);
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("totalCertificates", certDtos.size());
        res.put("certificates", certDtos);
        res.put("courseProgressList", courseProgressList);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/certificates/claim/{courseId}")
    public ResponseEntity<Map<String, Object>> claimCertificate(
            @PathVariable("courseId") Long courseId,
            HttpSession session,
            @RequestHeader(value = "Authorization", required = false) String authHeader,
            HttpServletRequest request) {
        Long userId = resolveUserId(session, authHeader);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                    .body(Map.of("success", false, "message", "Vui lòng đăng nhập."));
        }
        String baseUrl = request.getScheme() + "://" + request.getServerName() + ":" + request.getServerPort();
        try {
            Certificate cert = certificateService.issueCertificate(userId, courseId, baseUrl);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Cấp chứng chỉ thành công!");
            res.put("certificateCode", cert.getCertificateCode());
            res.put("viewUrl", baseUrl + "/certificates/view/" + cert.getCertificateCode());
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return ResponseEntity.badRequest().body(Map.of(
                    "success", false,
                    "message", e.getMessage() != null ? e.getMessage() : "Chưa đủ điều kiện nhận chứng chỉ."
            ));
        }
    }
}
