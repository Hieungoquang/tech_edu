package com.ngoquanghieu.itlearning.course.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.AI.service.AsyncAiIndexingService;
import com.ngoquanghieu.itlearning.course.util.LessonContentSanitizer;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.support.ServletUriComponentsBuilder;

import java.io.File;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCommentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonNoteRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.course.service.LessonDocumentParserService;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.gamification.entity.Certificate;
import com.ngoquanghieu.itlearning.gamification.repository.CertificateRepository;
import com.ngoquanghieu.itlearning.gamification.service.CertificateService;
import com.ngoquanghieu.itlearning.gamification.service.GamificationService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import com.ngoquanghieu.itlearning.practice.service.QuizFileParserService;

@RestController
@RequestMapping("/api/web")
public class WebCourseLessonApiController {

    private static final ObjectMapper CHECKPOINT_MAPPER = new ObjectMapper();

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TagRepository tagRepository;

    @Autowired
    private CertificateRepository certificateRepository;

    @Autowired
    private CertificateService certificateService;

    @Autowired
    private LessonCommentRepository lessonCommentRepository;

    @Autowired
    private LessonNoteRepository lessonNoteRepository;

    @Autowired
    private GamificationService gamificationService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private QuizFileParserService quizFileParserService;

    @Autowired
    private LessonDocumentParserService lessonDocumentParserService;

    @Autowired(required = false)
    private AsyncAiIndexingService asyncAiIndexingService;

    // =========================================================================
    // HELPERS
    // =========================================================================

    private String getBaseUrl(HttpServletRequest request) {
        try {
            String baseUrl = ServletUriComponentsBuilder.fromRequestUri(request)
                    .replacePath(null)
                    .build()
                    .toUriString();
            if (baseUrl != null && !baseUrl.trim().isEmpty()) {
                return baseUrl;
            }
        } catch (Exception ignored) {}
        return "http://localhost:8080";
    }

    private Map<String, Object> toQuestionDto(Question q) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", q.getId());
        m.put("quizId", q.getQuizId());
        m.put("questionText", q.getQuestionText());
        m.put("optionA", q.getOptionA());
        m.put("optionB", q.getOptionB());
        m.put("optionC", q.getOptionC());
        m.put("optionD", q.getOptionD());
        m.put("correctAnswer", q.getCorrectAnswer());
        m.put("explanation", q.getExplanation());
        m.put("type", q.getType());
        m.put("category", q.getCategory());
        m.put("difficulty", q.getDifficulty());
        m.put("points", q.getPoints());
        return m;
    }

    private Map<String, Object> toMockExamDto(MockExam ex) {
        if (ex == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ex.getId());
        m.put("title", ex.getTitle());
        m.put("description", ex.getDescription());
        m.put("category", ex.getCategory());
        m.put("type", ex.getType());
        m.put("totalQuestions", ex.getTotalQuestions());
        m.put("durationMinutes", ex.getDurationMinutes());
        m.put("passMark", ex.getPassMark());
        return m;
    }

    private Map<String, Object> toCertificateDto(Certificate c) {
        if (c == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("certificateCode", c.getCertificateCode());
        m.put("userId", c.getUserId());
        m.put("studentName", c.getStudentName());
        m.put("studentEmail", c.getStudentEmail());
        m.put("courseId", c.getCourseId());
        m.put("courseTitle", c.getCourseTitle());
        m.put("courseCategory", c.getCourseCategory());
        m.put("courseLevel", c.getCourseLevel());
        m.put("completedLessonsCount", c.getCompletedLessonsCount());
        m.put("totalLessonsCount", c.getTotalLessonsCount());
        m.put("grade", c.getGrade());
        m.put("issueDate", c.getIssueDate());
        m.put("verificationUrl", c.getVerificationUrl());
        m.put("qrCodeBase64", c.getQrCodeBase64());
        m.put("issuerName", c.getIssuerName());
        m.put("createdAt", c.getCreatedAt());
        return m;
    }

    private boolean isCoursePasswordRequired(Course course, HttpSession session) {
        if (course == null || course.getPassword() == null || course.getPassword().trim().isEmpty()) {
            return false;
        }
        if (WebApiHelper.isInstructorOrAdmin(session)) {
            return false;
        }
        Object unlocked = session != null ? session.getAttribute("unlocked_course_" + course.getId()) : null;
        return !Boolean.TRUE.equals(unlocked);
    }

    private boolean matchesCategory(String courseCategory, String filterCategory) {
        if (filterCategory == null || filterCategory.trim().isEmpty()) return true;
        String cCat = courseCategory != null ? courseCategory.toLowerCase() : "";
        String catKey = filterCategory.trim().toLowerCase();
        if ("word".equals(catKey)) return cCat.contains("word");
        if ("excel".equals(catKey)) return cCat.contains("excel");
        if ("powerpoint".equals(catKey)) return cCat.contains("powerpoint") || cCat.contains("ppt");
        if ("cntt".equals(catKey)) return cCat.contains("cntt") || cCat.contains("office") || cCat.contains("ic3");
        if ("javascript".equals(catKey)) return cCat.contains("javascript") || cCat.contains("js");
        if ("sql".equals(catKey)) return cCat.contains("sql") || cCat.contains("database") || cCat.contains("cơ sở dữ liệu");
        if ("algorithms".equals(catKey)) return cCat.contains("algorithm") || cCat.contains("giải thuật") || cCat.contains("cấu trúc");
        if ("c++".equals(catKey)) return cCat.contains("c++") || cCat.contains("c/");
        if ("c#".equals(catKey)) return cCat.contains("c#") || cCat.contains(".net");
        return cCat.contains(catKey) || catKey.contains(cCat);
    }

    private boolean matchesLevel(String courseLevel, String filterLevel) {
        if (filterLevel == null || filterLevel.trim().isEmpty()) return true;
        String cLvl = courseLevel != null ? courseLevel.toLowerCase() : "";
        String lvlKey = filterLevel.trim().toLowerCase();
        if (lvlKey.contains("cơ bản") || lvlKey.contains("beginner")) {
            return cLvl.contains("cơ bản") || cLvl.contains("beginner") || cLvl.contains("người mới");
        }
        if (lvlKey.contains("trung cấp") || lvlKey.contains("intermediate")) {
            return cLvl.contains("trung cấp") || cLvl.contains("intermediate");
        }
        if (lvlKey.contains("nâng cao") || lvlKey.contains("advanced")) {
            return cLvl.contains("nâng cao") || cLvl.contains("advanced") || cLvl.contains("chuyên sâu");
        }
        return cLvl.contains(lvlKey) || lvlKey.contains(cLvl);
    }

    // =========================================================================
    // 1. COURSES ENDPOINTS
    // =========================================================================

    @GetMapping("/courses")
    public ResponseEntity<Map<String, Object>> listCourses(
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "level", required = false) String level,
            @RequestParam(value = "search", required = false) String search,
            HttpSession session) {

        Long userId = WebApiHelper.getUserId(session);
        List<Course> allCourses = courseRepository.findByIsActiveTrueOrderByIdDesc();

        Set<Long> enrolledCourseIds = new HashSet<>();
        Map<Long, Set<Long>> completedByCourse = new HashMap<>();

        if (userId != null) {
            for (Enrollment e : enrollmentRepository.findByUserId(userId)) {
                enrolledCourseIds.add(e.getCourseId());
            }
            for (LessonCompletion lc : lessonCompletionRepository.findByUserId(userId)) {
                completedByCourse.computeIfAbsent(lc.getCourseId(), k -> new HashSet<>()).add(lc.getLessonId());
            }
        }

        String keyword = search != null ? search.trim().toLowerCase() : "";
        List<Map<String, Object>> courseDtos = new ArrayList<>();

        for (Course c : allCourses) {
            if (!WebApiHelper.isCoursePubliclyAccessible(c)) {
                continue;
            }
            if (!matchesCategory(c.getCategory(), category)) continue;
            if (!matchesLevel(c.getLevel(), level)) continue;
            if (!keyword.isEmpty()) {
                String haystack = String.join(" ",
                        c.getTitle() != null ? c.getTitle() : "",
                        c.getDescription() != null ? c.getDescription() : "",
                        c.getCategory() != null ? c.getCategory() : "",
                        c.getLevel() != null ? c.getLevel() : "",
                        c.getInstructor() != null ? c.getInstructor() : ""
                ).toLowerCase();
                if (!haystack.contains(keyword)) continue;
            }

            Map<String, Object> dto = WebApiHelper.toCourseDto(c, session);
            boolean enrolled = enrolledCourseIds.contains(c.getId());
            int actualLessonCount = (int) lessonRepository.countByCourseId(c.getId());
            int totalLessons = actualLessonCount > 0 ? actualLessonCount : (c.getTotalLessons() != null ? c.getTotalLessons() : 0);
            int completedCount = completedByCourse.getOrDefault(c.getId(), Collections.emptySet()).size();
            if (completedCount > totalLessons && totalLessons > 0) completedCount = totalLessons;
            int progressPercent = totalLessons > 0 ? Math.min(100, (completedCount * 100) / totalLessons) : 0;

            dto.put("totalLessons", totalLessons);
            dto.put("enrolled", enrolled);
            dto.put("completedLessonsCount", completedCount);
            dto.put("progressPercent", progressPercent);
            dto.put("requirePassword", isCoursePasswordRequired(c, session));
            courseDtos.add(dto);
        }

        List<Map<String, Object>> categories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                .map(WebApiHelper::toCategoryDto)
                .collect(Collectors.toList());

        List<Map<String, Object>> tags = tagRepository.findAll().stream()
                .map(WebApiHelper::toTagDto)
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("courses", courseDtos);
        res.put("categories", categories);
        res.put("tags", tags);
        res.put("total", courseDtos.size());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/courses/{id}")
    public ResponseEntity<Map<String, Object>> getCourseDetail(@PathVariable("id") Long id, HttpSession session) {
        Optional<Course> courseOpt = courseRepository.findById(id);
        if (courseOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy khóa học.");
        }

        Course course = courseOpt.get();
        boolean canPreviewUnapproved = WebApiHelper.isAdmin(session) || WebApiHelper.isOwner(session, course.getInstructorId());
        if (!canPreviewUnapproved && !WebApiHelper.isCoursePubliclyAccessible(course)) {
            return WebApiHelper.forbidden("Khóa học này đang chờ Quản trị viên kiểm duyệt hoặc chưa được xuất bản.");
        }
        List<Lesson> allLessons = lessonRepository.findByCourseIdOrderByOrderIndex(id);
        List<Lesson> lessons = canPreviewUnapproved
                ? allLessons
                : allLessons.stream()
                        .filter(WebApiHelper::isLessonPubliclyAccessible)
                        .collect(Collectors.toList());
        Long userId = WebApiHelper.getUserId(session);

        boolean enrolled = userId != null && enrollmentRepository.existsByUserIdAndCourseId(userId, id);
        Set<Long> completedLessonIds = new HashSet<>();
        Certificate cert = null;

        if (userId != null) {
            for (LessonCompletion lc : lessonCompletionRepository.findByUserIdAndCourseId(userId, id)) {
                completedLessonIds.add(lc.getLessonId());
            }
            cert = certificateRepository.findByUserIdAndCourseId(userId, id).orElse(null);
        }

        int totalLessons = lessons.size();
        int completedCount = Math.min(completedLessonIds.size(), totalLessons);
        int progressPercent = totalLessons > 0 ? Math.min(100, (completedCount * 100) / totalLessons) : 0;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("course", WebApiHelper.toCourseDto(course, session));
        res.put("lessons", lessons.stream().map(WebApiHelper::toLessonDto).collect(Collectors.toList()));
        res.put("enrolled", enrolled);
        res.put("requirePassword", isCoursePasswordRequired(course, session));
        res.put("completedLessonIds", completedLessonIds);
        res.put("completedLessonsCount", completedCount);
        res.put("totalLessonsCount", totalLessons);
        res.put("progressPercent", progressPercent);
        res.put("certificate", toCertificateDto(cert));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/courses/{id}/enroll")
    public ResponseEntity<Map<String, Object>> enrollCourse(
            @PathVariable("id") Long id,
            @RequestBody(required = false) Map<String, String> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        Optional<Course> courseOpt = courseRepository.findById(id);
        if (courseOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy khóa học.");
        }

        Course course = courseOpt.get();
        String submittedPassword = body != null ? body.get("password") : null;

        if (isCoursePasswordRequired(course, session)) {
            if (submittedPassword == null || !course.getPassword().equals(submittedPassword.trim())) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("success", false);
                err.put("requirePassword", true);
                err.put("error", submittedPassword == null || submittedPassword.isBlank()
                        ? "Khóa học này yêu cầu mật khẩu truy cập."
                        : "Mật khẩu khóa học không chính xác!");
                return ResponseEntity.badRequest().body(err);
            }
            session.setAttribute("unlocked_course_" + id, true);
        }

        boolean newlyEnrolled = false;
        if (!enrollmentRepository.existsByUserIdAndCourseId(userId, id)) {
            Enrollment e = new Enrollment();
            e.setUserId(userId);
            e.setCourseId(id);
            e.setEnrolledAt(LocalDateTime.now());
            enrollmentRepository.save(e);

            course.setEnrolledCount((course.getEnrolledCount() == null ? 0 : course.getEnrolledCount()) + 1);
            courseRepository.save(course);
            newlyEnrolled = true;

            try {
                gamificationService.onCourseEnrolled(userId);
            } catch (Exception ignored) {}
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("enrolled", true);
        res.put("newlyEnrolled", newlyEnrolled);
        res.put("unlocked", true);
        res.put("message", newlyEnrolled ? "Đăng ký khóa học thành công!" : "Bạn đã mở khóa khóa học thành công!");
        return ResponseEntity.ok(res);
    }

    @PostMapping("/courses/{id}/verify-password")
    public ResponseEntity<Map<String, Object>> verifyCoursePassword(
            @PathVariable("id") Long id,
            @RequestBody Map<String, String> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }
        Optional<Course> courseOpt = courseRepository.findById(id);
        if (courseOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy khóa học.");
        }
        Course c = courseOpt.get();
        String password = body != null && body.get("password") != null ? body.get("password").trim() : "";
        if (c.getPassword() == null || c.getPassword().isBlank() || c.getPassword().equals(password)) {
            session.setAttribute("unlocked_course_" + id, true);
            return ResponseEntity.ok(Map.of("success", true, "unlocked", true, "message", "Nhập mật khẩu thành công!"));
        }
        return WebApiHelper.badRequest("Mật khẩu khóa học không chính xác!");
    }

    @PostMapping("/courses/create")
    public ResponseEntity<Map<String, Object>> createCourse(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có thể tạo khóa học.");
        }

        String title = body.get("title") != null ? body.get("title").toString().trim() : "";
        if (title.isEmpty()) {
            return WebApiHelper.badRequest("Tên khóa học không được để trống.");
        }

        Course course = new Course();
        course.setTitle(title);
        course.setDescription(body.get("description") != null ? body.get("description").toString().trim() : "");
        course.setCategory(body.get("category") != null && !body.get("category").toString().isBlank()
                ? body.get("category").toString().trim() : "Microsoft Word");
        course.setLevel(body.get("level") != null && !body.get("level").toString().isBlank()
                ? body.get("level").toString().trim() : "Cơ bản");

        String instructor = body.get("instructor") != null ? body.get("instructor").toString().trim() : "";
        if (instructor.isEmpty()) {
            Object fullName = session.getAttribute("userFullName");
            instructor = fullName != null ? fullName.toString() : "Giảng viên";
        }
        course.setInstructor(instructor);
        course.setInstructorId(userId);

        int totalLessons = 0;
        if (body.get("totalLessons") != null) {
            try {
                totalLessons = Math.max(0, Integer.parseInt(body.get("totalLessons").toString()));
            } catch (NumberFormatException ignored) {}
        }
        boolean isAdmin = WebApiHelper.isAdmin(session);
        course.setTotalLessons(totalLessons);
        course.setRating(0.0);
        course.setEnrolledCount(0);
        if (isAdmin) {
            course.setApprovalStatus("APPROVED");
            course.setIsActive(body.get("isActive") == null || Boolean.parseBoolean(body.get("isActive").toString()));
        } else {
            course.setApprovalStatus("PENDING");
            course.setIsActive(false);
        }
        course.setRejectionReason(null);

        String password = body.get("password") != null ? body.get("password").toString().trim() : "";
        course.setPassword(password.isEmpty() ? null : password);

        Course saved = courseRepository.save(course);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("course", WebApiHelper.toCourseDto(saved, session));
        res.put("message", isAdmin ? "Tạo khóa học thành công!" : "Đã gửi khóa học chờ Quản trị viên kiểm duyệt!");
        return ResponseEntity.ok(res);
    }

    @PutMapping("/courses/{id}")
    public ResponseEntity<Map<String, Object>> updateCourse(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học.");

        Course c = opt.get();
        ResponseEntity<Map<String, Object>> ownerErr = WebApiHelper.requireCourseOwnerOrAdmin(
                session, c.getInstructorId(), "Bạn không có quyền chỉnh sửa khóa học của giảng viên khác.");
        if (ownerErr != null) return ownerErr;

        if (body.containsKey("title") && body.get("title") != null && !body.get("title").toString().trim().isEmpty()) {
            c.setTitle(body.get("title").toString().trim());
        }
        if (body.containsKey("description") && body.get("description") != null) {
            c.setDescription(body.get("description").toString());
        }
        if (body.containsKey("category") && body.get("category") != null) {
            c.setCategory(body.get("category").toString().trim());
        }
        if (body.containsKey("level") && body.get("level") != null) {
            c.setLevel(body.get("level").toString().trim());
        }
        if (body.containsKey("instructor") && body.get("instructor") != null && !body.get("instructor").toString().trim().isEmpty()) {
            c.setInstructor(body.get("instructor").toString().trim());
        }
        if (body.containsKey("password")) {
            String pwd = body.get("password") != null ? body.get("password").toString().trim() : "";
            c.setPassword(pwd.isEmpty() ? null : pwd);
        }
        if (WebApiHelper.isAdmin(session) && body.containsKey("isActive") && body.get("isActive") != null) {
            c.setIsActive(Boolean.parseBoolean(body.get("isActive").toString()));
        }

        Course saved = courseRepository.save(c);
        return ResponseEntity.ok(Map.of("success", true, "course", WebApiHelper.toCourseDto(saved, session), "message", "Cập nhật khóa học thành công!"));
    }

    @DeleteMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCourse(@PathVariable("id") Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy khóa học.");
        }
        ResponseEntity<Map<String, Object>> ownerErr = WebApiHelper.requireCourseOwnerOrAdmin(
                session, opt.get().getInstructorId(), "Bạn không có quyền xóa khóa học của giảng viên khác.");
        if (ownerErr != null) return ownerErr;

        List<Lesson> childLessons = lessonRepository.findByCourseId(id);
        if (childLessons != null && !childLessons.isEmpty()) {
            lessonRepository.deleteAll(childLessons);
        }
        courseRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Xóa khóa học thành công!"));
    }

    // =========================================================================
    // 2. LESSONS ENDPOINTS
    // =========================================================================

    @GetMapping("/courses/{courseId}/lessons/{lessonId}")
    public ResponseEntity<Map<String, Object>> getCourseLesson(
            @PathVariable("courseId") Long courseId,
            @PathVariable("lessonId") Long lessonId,
            HttpSession session) {
        return buildLessonPlayerResponse(courseId, lessonId, session);
    }

    @GetMapping("/courses/{courseId}/lessons")
    public ResponseEntity<Map<String, Object>> getFirstCourseLesson(
            @PathVariable("courseId") Long courseId,
            HttpSession session) {
        return buildLessonPlayerResponse(courseId, null, session);
    }

    @GetMapping("/lessons/{lessonId}")
    public ResponseEntity<Map<String, Object>> getLessonById(
            @PathVariable("lessonId") Long lessonId,
            HttpSession session) {
        return buildLessonPlayerResponse(null, lessonId, session);
    }

    private ResponseEntity<Map<String, Object>> buildLessonPlayerResponse(Long courseId, Long lessonId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        Course course = null;
        List<Lesson> lessons = Collections.emptyList();
        Lesson currentLesson = null;

        if (lessonId != null) {
            Optional<Lesson> lOpt = lessonRepository.findById(lessonId);
            if (lOpt.isPresent()) {
                currentLesson = lOpt.get();
                if (courseId == null) {
                    courseId = currentLesson.getCourseId();
                }
            }
        }

        if (courseId != null) {
            Optional<Course> cOpt = courseRepository.findById(courseId);
            if (cOpt.isPresent()) {
                course = cOpt.get();
                lessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
            }
        }

        if (course == null) {
            List<Course> activeCourses = courseRepository.findByIsActiveTrueOrderByIdDesc();
            if (activeCourses.isEmpty()) {
                activeCourses = courseRepository.findAllByOrderByIdDesc();
            }
            if (!activeCourses.isEmpty()) {
                course = activeCourses.get(0);
                lessons = lessonRepository.findByCourseIdOrderByOrderIndex(course.getId());
            }
        }

        if (course == null) {
            return WebApiHelper.notFound("Không tìm thấy khóa học hoặc bài học.");
        }

        boolean canPreviewUnapproved = WebApiHelper.isAdmin(session) || WebApiHelper.isOwner(session, course.getInstructorId());
        if (!canPreviewUnapproved) {
            if (!WebApiHelper.isCoursePubliclyAccessible(course)) {
                return WebApiHelper.forbidden("Khóa học này đang chờ Quản trị viên kiểm duyệt hoặc chưa được xuất bản.");
            }
            lessons = lessons.stream()
                    .filter(WebApiHelper::isLessonPubliclyAccessible)
                    .collect(Collectors.toList());
            if (currentLesson != null && !WebApiHelper.isLessonPubliclyAccessible(currentLesson)) {
                currentLesson = null;
            }
        }

        if (currentLesson == null && !lessons.isEmpty()) {
            currentLesson = lessons.get(0);
        }

        // Enforce sequential progression for students (must complete previous lessons before advancing)
        if (!canPreviewUnapproved && currentLesson != null && !lessons.isEmpty()) {
            Set<Long> doneIds = lessonCompletionRepository.findByUserIdAndCourseId(userId, course.getId())
                    .stream().map(LessonCompletion::getLessonId).collect(Collectors.toSet());
            if (!doneIds.contains(currentLesson.getId()) && !Boolean.TRUE.equals(currentLesson.getAllowPreview())) {
                Lesson firstUncompleted = null;
                for (Lesson item : lessons) {
                    if (!doneIds.contains(item.getId()) && !Boolean.TRUE.equals(item.getAllowPreview())) {
                        firstUncompleted = item;
                        break;
                    }
                }
                if (firstUncompleted != null && !firstUncompleted.getId().equals(currentLesson.getId())) {
                    currentLesson = firstUncompleted;
                }
            }
        }

        // Check password protection
        boolean requirePassword = isCoursePasswordRequired(course, session);

        // Auto-enroll if not password-locked and not already enrolled
        if (!requirePassword && !enrollmentRepository.existsByUserIdAndCourseId(userId, course.getId())) {
            Enrollment e = new Enrollment();
            e.setUserId(userId);
            e.setCourseId(course.getId());
            e.setEnrolledAt(LocalDateTime.now());
            enrollmentRepository.save(e);

            course.setEnrolledCount((course.getEnrolledCount() == null ? 0 : course.getEnrolledCount()) + 1);
            courseRepository.save(course);
            try {
                gamificationService.onCourseEnrolled(userId);
            } catch (Exception ignored) {}
        }

        // Prev / Next lesson
        Lesson prevLesson = null;
        Lesson nextLesson = null;
        boolean isFirstLesson = false;
        boolean isLastLesson = false;
        if (currentLesson != null && !lessons.isEmpty()) {
            for (int i = 0; i < lessons.size(); i++) {
                if (lessons.get(i).getId().equals(currentLesson.getId())) {
                    if (i > 0) prevLesson = lessons.get(i - 1);
                    else isFirstLesson = true;

                    if (i < lessons.size() - 1) nextLesson = lessons.get(i + 1);
                    else isLastLesson = true;
                    break;
                }
            }
        }

        // Completion progress
        int totalLessonsCount = lessons.size();
        Set<Long> completedLessonIds = new HashSet<>();
        if (totalLessonsCount > 0) {
            for (LessonCompletion lc : lessonCompletionRepository.findByUserIdAndCourseId(userId, course.getId())) {
                completedLessonIds.add(lc.getLessonId());
            }
        }
        int completedLessonsCount = Math.min(completedLessonIds.size(), totalLessonsCount);
        int courseProgressPercent = totalLessonsCount > 0 ? Math.min(100, (completedLessonsCount * 100) / totalLessonsCount) : 0;
        boolean isCompleted = currentLesson != null && completedLessonIds.contains(currentLesson.getId());

        // Linked quiz & practice info
        Map<String, Object> linkedExamDto = null;
        List<Map<String, Object>> linkedQuestions = new ArrayList<>();
        boolean hasQuiz = false;
        if (currentLesson != null && currentLesson.getExamId() != null) {
            Optional<MockExam> exOpt = mockExamRepository.findById(currentLesson.getExamId());
            if (exOpt.isPresent()) {
                MockExam ex = exOpt.get();
                linkedExamDto = toMockExamDto(ex);
                linkedQuestions = questionRepository.findByQuizId(ex.getId()).stream()
                        .map(this::toQuestionDto)
                        .collect(Collectors.toList());
                hasQuiz = !linkedQuestions.isEmpty();
            }
        }

        boolean hasPractice = currentLesson != null && (
                (currentLesson.getPracticeFileUrl() != null && !currentLesson.getPracticeFileUrl().trim().isEmpty()) ||
                (currentLesson.getPracticeInstructions() != null && !currentLesson.getPracticeInstructions().trim().isEmpty()) ||
                (currentLesson.getPracticeCompiler() != null && !currentLesson.getPracticeCompiler().trim().isEmpty())
        );
        boolean hasExercise = hasQuiz || hasPractice;

        // Comments & Notes metadata counts
        int commentsCount = 0;
        int notesCount = 0;
        if (currentLesson != null) {
            try {
                commentsCount = lessonCommentRepository.findByLessonIdAndParentIdIsNullOrderByCreatedAtDesc(currentLesson.getId()).size()
                        + lessonCommentRepository.findByLessonIdAndParentIdIsNotNullOrderByCreatedAtAsc(currentLesson.getId()).size();
            } catch (Exception ignored) {}
            try {
                notesCount = lessonNoteRepository.findByUserIdAndLessonIdOrderByTimestampSecondsAscCreatedAtAsc(userId, currentLesson.getId()).size();
            } catch (Exception ignored) {}
        }

        Certificate cert = certificateRepository.findByUserIdAndCourseId(userId, course.getId()).orElse(null);

        List<Map<String, Object>> parsedCheckpoint = currentLesson != null
                ? parseCheckpointQuestions(currentLesson.getCheckpointQuestionsJson())
                : List.of();
        boolean hasCheckpoint = currentLesson != null
                && Boolean.TRUE.equals(currentLesson.getRequireCheckpoint())
                && !parsedCheckpoint.isEmpty();
        int checkpointPassPercent = (currentLesson != null && currentLesson.getCheckpointPassPercent() != null)
                ? Math.max(1, Math.min(100, currentLesson.getCheckpointPassPercent()))
                : 70;
        boolean viewerIsStaff = WebApiHelper.isInstructorOrAdmin(session);
        List<Map<String, Object>> publicCheckpointQuestions = parsedCheckpoint.stream().map(q -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("id", q.get("id"));
            item.put("type", q.get("type"));
            item.put("questionText", q.get("questionText"));
            item.put("optionA", q.get("optionA"));
            item.put("optionB", q.get("optionB"));
            item.put("optionC", q.get("optionC"));
            item.put("optionD", q.get("optionD"));
            if (viewerIsStaff || isCompleted) {
                item.put("correctAnswer", q.get("correctAnswer"));
                item.put("explanation", q.get("explanation"));
            }
            return item;
        }).collect(Collectors.toList());

        Map<String, Object> currentLessonDto = requirePassword ? null : WebApiHelper.toLessonDto(currentLesson);
        if (currentLessonDto != null && !viewerIsStaff) {
            currentLessonDto.remove("checkpointQuestionsJson");
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("course", WebApiHelper.toCourseDto(course, session));
        res.put("lesson", currentLessonDto);
        res.put("lessons", lessons.stream().map(l -> {
            Map<String, Object> dto = WebApiHelper.toLessonDto(l);
            if (!viewerIsStaff && dto != null) dto.remove("checkpointQuestionsJson");
            return dto;
        }).collect(Collectors.toList()));
        res.put("prevLesson", prevLesson != null ? WebApiHelper.toLessonDto(prevLesson) : null);
        res.put("nextLesson", nextLesson != null ? WebApiHelper.toLessonDto(nextLesson) : null);
        res.put("isFirstLesson", isFirstLesson);
        res.put("isLastLesson", isLastLesson);
        res.put("isCompleted", isCompleted);
        res.put("completedLessonIds", completedLessonIds);
        res.put("completedLessonsCount", completedLessonsCount);
        res.put("totalLessonsCount", totalLessonsCount);
        res.put("courseProgressPercent", courseProgressPercent);
        res.put("requirePassword", requirePassword);
        res.put("hasQuiz", hasQuiz);
        res.put("hasPractice", hasPractice);
        res.put("hasExercise", hasExercise);
        res.put("hasCheckpoint", hasCheckpoint);
        res.put("requireCheckpoint", hasCheckpoint);
        res.put("checkpointPassPercent", checkpointPassPercent);
        res.put("checkpointQuestions", publicCheckpointQuestions);
        res.put("linkedExam", linkedExamDto);
        res.put("linkedQuestions", linkedQuestions);
        res.put("commentsCount", commentsCount);
        res.put("notesCount", notesCount);
        res.put("certificate", toCertificateDto(cert));
        res.put("canClaimCertificate", totalLessonsCount > 0 && completedLessonsCount >= totalLessonsCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/lessons/{lessonId}/complete")
    public ResponseEntity<Map<String, Object>> completeLesson(
            @PathVariable("lessonId") Long lessonId,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<Lesson> lessonOpt = lessonRepository.findById(lessonId);
        if (lessonOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy bài học.");
        }

        Lesson lesson = lessonOpt.get();
        boolean isStaff = WebApiHelper.isInstructorOrAdmin(session);
        List<Map<String, Object>> checkpointQs = parseCheckpointQuestions(lesson.getCheckpointQuestionsJson());
        boolean requiresCheckpoint = !isStaff
                && Boolean.TRUE.equals(lesson.getRequireCheckpoint())
                && !checkpointQs.isEmpty();

        if (requiresCheckpoint && !lessonCompletionRepository.existsByUserIdAndLessonId(userId, lessonId)) {
            int passPct = lesson.getCheckpointPassPercent() != null ? lesson.getCheckpointPassPercent() : 70;
            return WebApiHelper.badRequest(
                    "Bài giảng này yêu cầu vượt qua bài kiểm tra cuối bài (đạt tối thiểu " + passPct + "%) mới được qua bài tiếp theo.");
        }

        Map<String, Object> res = recordLessonCompletionAndBuildProgress(userId, lesson);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/lessons/{lessonId}/checkpoint/submit")
    public ResponseEntity<Map<String, Object>> submitLessonCheckpoint(
            @PathVariable("lessonId") Long lessonId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<Lesson> lessonOpt = lessonRepository.findById(lessonId);
        if (lessonOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy bài học.");
        }

        Lesson lesson = lessonOpt.get();
        List<Map<String, Object>> questions = parseCheckpointQuestions(lesson.getCheckpointQuestionsJson());
        if (questions.isEmpty()) {
            return WebApiHelper.badRequest("Bài giảng này chưa có câu hỏi kiểm tra cuối bài.");
        }

        Map<String, Object> rawAnswers = new HashMap<>();
        if (body != null && body.get("answers") instanceof Map<?, ?> m) {
            for (Map.Entry<?, ?> e : m.entrySet()) {
                if (e.getKey() != null) {
                    rawAnswers.put(String.valueOf(e.getKey()), e.getValue() != null ? String.valueOf(e.getValue()) : "");
                }
            }
        }

        int correctCount = 0;
        List<Map<String, Object>> results = new ArrayList<>();
        for (Map<String, Object> q : questions) {
            String qId = String.valueOf(q.get("id"));
            String qType = String.valueOf(q.getOrDefault("type", "SHORT_ANSWER")).toUpperCase();
            String expected = String.valueOf(q.getOrDefault("correctAnswer", "")).trim();
            String userAnswer = rawAnswers.getOrDefault(qId, "").toString().trim();

            boolean isRight;
            if ("MCQ".equals(qType)) {
                isRight = !userAnswer.isEmpty() && userAnswer.equalsIgnoreCase(expected);
            } else {
                isRight = matchesShortAnswer(userAnswer, expected);
            }
            if (isRight) correctCount++;

            Map<String, Object> r = new LinkedHashMap<>();
            r.put("id", qId);
            r.put("correct", isRight);
            r.put("userAnswer", userAnswer);
            r.put("correctAnswer", expected);
            r.put("explanation", q.getOrDefault("explanation", ""));
            results.add(r);
        }

        int total = questions.size();
        int percent = total > 0 ? (int) Math.round((correctCount * 100.0) / total) : 0;
        int passPercent = lesson.getCheckpointPassPercent() != null
                ? Math.max(1, Math.min(100, lesson.getCheckpointPassPercent()))
                : 70;
        boolean passed = percent >= passPercent;

        Map<String, Object> res = new LinkedHashMap<>();
        if (passed) {
            res.putAll(recordLessonCompletionAndBuildProgress(userId, lesson));
            res.put("message", "Đạt yêu cầu (" + correctCount + "/" + total + " câu đúng - " + percent + "%). Bài học tiếp theo đã được mở khóa!");
        } else {
            res.put("success", true);
            res.put("message", "Chưa đạt (" + correctCount + "/" + total + " câu đúng - " + percent + "%). Cần đạt tối thiểu " + passPercent + "% để qua bài tiếp theo.");
        }
        res.put("passed", passed);
        res.put("correct", correctCount);
        res.put("total", total);
        res.put("percent", percent);
        res.put("passPercent", passPercent);
        res.put("results", results);
        return ResponseEntity.ok(res);
    }

    private Map<String, Object> recordLessonCompletionAndBuildProgress(Long userId, Lesson lesson) {
        Long lessonId = lesson.getId();
        Map<String, Object> res = new LinkedHashMap<>();

        if (!lessonCompletionRepository.existsByUserIdAndLessonId(userId, lessonId)) {
            LessonCompletion lc = new LessonCompletion();
            lc.setUserId(userId);
            lc.setLessonId(lessonId);
            lc.setCourseId(lesson.getCourseId());
            lc.setCompletedAt(LocalDateTime.now());
            lessonCompletionRepository.save(lc);

            try {
                String notifTitle = "Hoàn thành bài học!";
                String notifMsg = "Bạn đã hoàn thành bài học '" + lesson.getTitle() + "'. Tiếp tục phát huy nhé!";
                notificationService.sendNotification(userId, notifTitle, notifMsg, "LESSON",
                        "/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId());
            } catch (Exception ignored) {}

            try {
                List<String> newBadges = gamificationService.onLessonCompleted(userId, lessonId, lesson.getCourseId());
                if (newBadges != null && !newBadges.isEmpty()) {
                    List<String> badgeNames = newBadges.stream()
                            .map(gamificationService::getBadgeDisplayName)
                            .collect(Collectors.toList());
                    res.put("newBadges", badgeNames);
                }
                res.put("streak", gamificationService.calculateStreak(userId));
                res.put("totalXp", gamificationService.getUserTotalXp(userId));
                res.put("level", gamificationService.getUserLevel(userId));
            } catch (Exception ignored) {}
        }

        List<Lesson> siblingLessons = lessonRepository.findByCourseIdOrderByOrderIndex(lesson.getCourseId());
        Set<Long> completedIds = lessonCompletionRepository.findByUserIdAndCourseId(userId, lesson.getCourseId())
                .stream().map(LessonCompletion::getLessonId).collect(Collectors.toSet());

        int totalCount = siblingLessons.size();
        int completedCount = Math.min(completedIds.size(), totalCount);
        int progressPercent = totalCount > 0 ? Math.min(100, (completedCount * 100) / totalCount) : 0;
        boolean courseCompleted = totalCount > 0 && completedCount >= totalCount;

        Lesson nextLesson = null;
        for (int i = 0; i < siblingLessons.size(); i++) {
            if (siblingLessons.get(i).getId().equals(lesson.getId()) && i < siblingLessons.size() - 1) {
                nextLesson = siblingLessons.get(i + 1);
                break;
            }
        }

        Optional<Certificate> existingCert = certificateRepository.findByUserIdAndCourseId(userId, lesson.getCourseId());

        res.put("success", true);
        res.put("message", courseCompleted
                ? "Chúc mừng bạn đã hoàn thành toàn bộ khóa học! Bạn có thể nhận Chứng chỉ số ngay."
                : "Đã hoàn thành bài học thành công!");
        res.put("completedLessonIds", completedIds);
        res.put("completedLessonsCount", completedCount);
        res.put("totalLessonsCount", totalCount);
        res.put("courseProgressPercent", progressPercent);
        res.put("courseCompleted", courseCompleted);
        res.put("nextLesson", nextLesson != null ? WebApiHelper.toLessonDto(nextLesson) : null);
        res.put("certificate", existingCert.map(this::toCertificateDto).orElse(null));
        return res;
    }

    private List<Map<String, Object>> parseCheckpointQuestions(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            List<Map<String, Object>> raw = CHECKPOINT_MAPPER.readValue(json, new TypeReference<>() {});
            List<Map<String, Object>> clean = new ArrayList<>();
            int idx = 1;
            for (Map<String, Object> item : raw) {
                if (item == null) continue;
                String qText = item.get("questionText") != null ? String.valueOf(item.get("questionText")).trim() : "";
                String ans = item.get("correctAnswer") != null ? String.valueOf(item.get("correctAnswer")).trim() : "";
                if (qText.isEmpty() || ans.isEmpty()) continue;
                String id = item.get("id") != null && !String.valueOf(item.get("id")).isBlank()
                        ? String.valueOf(item.get("id")).trim()
                        : ("cp_" + idx);
                String type = item.get("type") != null ? String.valueOf(item.get("type")).trim().toUpperCase() : "SHORT_ANSWER";
                if (!"MCQ".equals(type) && !"SHORT_ANSWER".equals(type)) type = "SHORT_ANSWER";
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("id", id);
                m.put("type", type);
                m.put("questionText", qText);
                m.put("optionA", item.get("optionA") != null ? String.valueOf(item.get("optionA")).trim() : "");
                m.put("optionB", item.get("optionB") != null ? String.valueOf(item.get("optionB")).trim() : "");
                m.put("optionC", item.get("optionC") != null ? String.valueOf(item.get("optionC")).trim() : "");
                m.put("optionD", item.get("optionD") != null ? String.valueOf(item.get("optionD")).trim() : "");
                m.put("correctAnswer", ans);
                m.put("explanation", item.get("explanation") != null ? String.valueOf(item.get("explanation")).trim() : "");
                clean.add(m);
                idx++;
            }
            return clean;
        } catch (Exception ignored) {
            return List.of();
        }
    }

    private String normalizeShortAnswer(String raw) {
        if (raw == null) return "";
        String s = raw.trim().toLowerCase(Locale.ROOT);
        s = s.replaceAll("\\s*\\+\\s*", "+");
        s = s.replaceAll("\\s+", " ");
        return s;
    }

    private boolean matchesShortAnswer(String userAnswer, String expectedRaw) {
        String normUser = normalizeShortAnswer(userAnswer);
        if (normUser.isEmpty() || expectedRaw == null || expectedRaw.isBlank()) return false;
        String[] candidates = expectedRaw.split("\\|");
        for (String c : candidates) {
            String normCand = normalizeShortAnswer(c);
            if (!normCand.isEmpty() && normUser.equals(normCand)) {
                return true;
            }
        }
        return false;
    }

    private static final long MAX_LESSON_IMAGE_BYTES = 10L * 1024 * 1024; // 10 MB

    @PostMapping("/lessons/upload-image")
    public ResponseEntity<Map<String, Object>> uploadLessonImage(
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có quyền tải ảnh bài giảng.");
        }
        if (file == null || file.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp hình ảnh.");
        }
        if (file.getSize() > MAX_LESSON_IMAGE_BYTES) {
            return WebApiHelper.badRequest("Dung lượng ảnh vượt quá giới hạn cho phép (tối đa 10MB).");
        }

        String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename().trim() : "image.png";
        int dotIdx = originalName.lastIndexOf('.');
        String ext = dotIdx >= 0 ? originalName.substring(dotIdx).toLowerCase() : "";
        if (!ext.equals(".png") && !ext.equals(".jpg") && !ext.equals(".jpeg") && !ext.equals(".webp") && !ext.equals(".svg")) {
            return WebApiHelper.badRequest("Chỉ hỗ trợ định dạng ảnh PNG, JPG, JPEG, WebP hoặc SVG.");
        }

        try {
            byte[] bytes = file.getBytes();
            if (!LessonContentSanitizer.isValidImageContent(bytes, ext)) {
                return WebApiHelper.badRequest("Nội dung tệp không khớp với định dạng ảnh " + ext.toUpperCase() + ".");
            }
            if (ext.equals(".svg")) {
                bytes = LessonContentSanitizer.sanitizeSvg(bytes);
                if (bytes.length == 0) {
                    return WebApiHelper.badRequest("Tệp SVG không hợp lệ sau khi làm sạch.");
                }
            }

            Path uploadDir = Paths.get("uploads", "lesson-images").toAbsolutePath();
            File uploadDirFile = uploadDir.toFile();
            if (!uploadDirFile.exists()) uploadDirFile.mkdirs();

            String safeId = UUID.randomUUID().toString().replace("-", "").substring(0, 10);
            String filename = "lesson_img_" + System.currentTimeMillis() + "_" + safeId + ext;
            Path targetPath = uploadDir.resolve(filename);
            java.nio.file.Files.write(targetPath, bytes);

            String url = "/uploads/lesson-images/" + filename;
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("url", url);
            res.put("fileName", filename);
            res.put("originalName", originalName);
            res.put("size", bytes.length);
            res.put("mimeType", file.getContentType() != null ? file.getContentType() : "image/" + ext.substring(1));
            res.put("sanitized", ext.equals(".svg"));
            res.put("message", "Tải ảnh thành công!");
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi lưu hình ảnh: " + e.getMessage());
        }
    }

    @PostMapping("/lessons/parse-document")
    public ResponseEntity<Map<String, Object>> parseLessonDocument(
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có thể trích xuất tài liệu.");
        }
        if (file == null || file.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp tài liệu.");
        }
        var parseRes = lessonDocumentParserService.parseDocument(file);
        if (!parseRes.isSuccess()) {
            return WebApiHelper.badRequest(parseRes.getMessage());
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("htmlContent", parseRes.getHtmlContent());
        res.put("plainText", parseRes.getPlainText());
        res.put("suggestedTitle", parseRes.getSuggestedTitle());
        res.put("fileName", parseRes.getFileName());
        res.put("message", parseRes.getMessage());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/lessons/create-meta")
    public ResponseEntity<Map<String, Object>> getLessonCreateMeta(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có thể tạo bài học.");
        }

        List<Map<String, Object>> courses = courseRepository.findAllByOrderByIdDesc().stream()
                .map(WebApiHelper::toCourseDto)
                .collect(Collectors.toList());

        List<Map<String, Object>> documents = documentRepository.findAll().stream()
                .map(d -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", d.getId());
                    m.put("title", d.getTitle());
                    m.put("fileName", d.getFileName());
                    m.put("filePath", d.getFilePath());
                    return m;
                }).collect(Collectors.toList());

        return ResponseEntity.ok(Map.of("success", true, "courses", courses, "documents", documents));
    }

    @PostMapping("/lessons/create")
    public ResponseEntity<Map<String, Object>> createLesson(
            @RequestParam("courseId") Long courseId,
            @RequestParam("title") String title,
            @RequestParam(value = "chapterTitle", required = false) String chapterTitle,
            @RequestParam(value = "lessonType", required = false, defaultValue = "VIDEO") String lessonType,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam(value = "orderIndex", required = false) Integer orderIndex,
            @RequestParam(value = "duration", required = false, defaultValue = "15") Integer duration,
            @RequestParam(value = "videoUrl", required = false) String videoUrl,
            @RequestParam(value = "pdfUrl", required = false) String pdfUrl,
            @RequestParam(value = "practiceCompiler", required = false) String practiceCompiler,
            @RequestParam(value = "practiceInstructions", required = false) String practiceInstructions,
            @RequestParam(value = "selectedDocumentUrl", required = false) String selectedDocumentUrl,
            @RequestParam(value = "isPublished", required = false, defaultValue = "true") Boolean isPublished,
            @RequestParam(value = "allowPreview", required = false, defaultValue = "false") Boolean allowPreview,
            @RequestParam(value = "isRequired", required = false, defaultValue = "true") Boolean isRequired,
            @RequestParam(value = "allowNotesComments", required = false, defaultValue = "true") Boolean allowNotesComments,
            @RequestParam(value = "useForRag", required = false, defaultValue = "true") Boolean useForRag,
            @RequestParam(value = "requireCheckpoint", required = false, defaultValue = "false") Boolean requireCheckpoint,
            @RequestParam(value = "checkpointPassPercent", required = false, defaultValue = "70") Integer checkpointPassPercent,
            @RequestParam(value = "checkpointQuestionsJson", required = false) String checkpointQuestionsJson,
            @RequestParam(value = "videoFile", required = false) MultipartFile videoFile,
            @RequestParam(value = "documentFile", required = false) MultipartFile documentFile,
            @RequestParam(value = "contentFile", required = false) MultipartFile contentFile,
            @RequestParam(value = "quizFile", required = false) MultipartFile quizFile,
            @RequestParam(value = "practiceFile", required = false) MultipartFile practiceFile,
            HttpSession session) {

        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có thể tạo bài học.");
        }

        if (title == null || title.trim().isEmpty()) {
            return WebApiHelper.badRequest("Tiêu đề bài học không được để trống.");
        }
        Optional<Course> targetCourseOpt = courseRepository.findById(courseId);
        if (targetCourseOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy khóa học đã chọn.");
        }
        ResponseEntity<Map<String, Object>> ownerErr = WebApiHelper.requireCourseOwnerOrAdmin(
                session, targetCourseOpt.get().getInstructorId(), "Bạn không có quyền thêm bài học vào khóa học của giảng viên khác.");
        if (ownerErr != null) return ownerErr;

        try {
            Lesson lesson = new Lesson();
            lesson.setCourseId(courseId);
            lesson.setTitle(title.trim());
            lesson.setChapterTitle(chapterTitle != null && !chapterTitle.trim().isEmpty() ? chapterTitle.trim() : null);
            lesson.setLessonType(lessonType != null && !lessonType.trim().isEmpty() ? lessonType.trim().toUpperCase() : "VIDEO");
            lesson.setDescription(description != null ? description.trim() : "");
            lesson.setContent(LessonContentSanitizer.sanitizeLessonHtml(content != null ? content : ""));
            int nextOrderIndex = lessonRepository.findByCourseId(courseId).stream()
                    .mapToInt(l -> l.getOrderIndex() != null ? l.getOrderIndex() : 0)
                    .max()
                    .orElse(0) + 1;
            lesson.setOrderIndex(orderIndex != null && orderIndex > 0 ? orderIndex : nextOrderIndex);
            lesson.setDuration(duration != null && duration > 0 ? duration : 15);
            lesson.setVideoUrl(videoUrl != null && !videoUrl.trim().isEmpty() ? videoUrl.trim() : null);
            lesson.setPdfUrl(pdfUrl != null && !pdfUrl.trim().isEmpty() ? pdfUrl.trim() : null);
            lesson.setPracticeCompiler(practiceCompiler != null && !practiceCompiler.trim().isEmpty() ? practiceCompiler.trim() : null);
            lesson.setPracticeInstructions(practiceInstructions != null && !practiceInstructions.trim().isEmpty() ? practiceInstructions.trim() : null);
            boolean isAdmin = WebApiHelper.isAdmin(session);
            if (isAdmin) {
                lesson.setApprovalStatus("APPROVED");
                lesson.setIsPublished(isPublished != null ? isPublished : true);
            } else {
                lesson.setApprovalStatus("PENDING");
                lesson.setIsPublished(false);
            }
            lesson.setRejectionReason(null);
            lesson.setAllowPreview(Boolean.TRUE.equals(allowPreview));
            lesson.setIsRequired(isRequired == null || Boolean.TRUE.equals(isRequired));
            lesson.setAllowNotesComments(allowNotesComments == null || Boolean.TRUE.equals(allowNotesComments));
            lesson.setUseForRag(useForRag == null || Boolean.TRUE.equals(useForRag));
            List<Map<String, Object>> cleanedCheckpointCreate = parseCheckpointQuestions(checkpointQuestionsJson);
            lesson.setRequireCheckpoint(Boolean.TRUE.equals(requireCheckpoint) && !cleanedCheckpointCreate.isEmpty());
            lesson.setCheckpointPassPercent(checkpointPassPercent != null ? Math.max(1, Math.min(100, checkpointPassPercent)) : 70);
            lesson.setCheckpointQuestionsJson(cleanedCheckpointCreate.isEmpty() ? null : CHECKPOINT_MAPPER.writeValueAsString(cleanedCheckpointCreate));

            if (videoFile != null && !videoFile.isEmpty()) {
                String orig = videoFile.getOriginalFilename() != null ? videoFile.getOriginalFilename().toLowerCase() : "";
                if (!orig.endsWith(".mp4") && !orig.endsWith(".webm")) {
                    return WebApiHelper.badRequest("Chỉ hỗ trợ tải video định dạng MP4 hoặc WebM.");
                }
                Path uploadDir = Paths.get("uploads", "videos").toAbsolutePath();
                File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) uploadDirFile.mkdirs();
                String ext = orig.substring(orig.lastIndexOf('.'));
                String filename = "lesson_" + System.currentTimeMillis() + ext;
                videoFile.transferTo(new File(uploadDirFile, filename));
                lesson.setVideoUrl("/uploads/videos/" + filename);
            }

            if (documentFile != null && !documentFile.isEmpty()) {
                Path uploadDir = Paths.get("uploads", "documents").toAbsolutePath();
                File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) uploadDirFile.mkdirs();
                String orig = documentFile.getOriginalFilename();
                String ext = (orig != null && orig.contains(".")) ? orig.substring(orig.lastIndexOf(".")) : "";
                String filename = "doc_" + System.currentTimeMillis() + ext;
                documentFile.transferTo(new File(uploadDirFile, filename));
                lesson.setPdfUrl("/uploads/documents/" + filename);
            }

            if (contentFile != null && !contentFile.isEmpty()) {
                var parseRes = lessonDocumentParserService.parseDocument(contentFile);
                if (!parseRes.isSuccess()) {
                    return WebApiHelper.badRequest(parseRes.getMessage());
                }
                lesson.setContent(parseRes.getHtmlContent());
            }

            if (quizFile != null && !quizFile.isEmpty()) {
                List<Question> questions = quizFileParserService.parseFile(quizFile, null);
                if (!questions.isEmpty()) {
                    MockExam exam = new MockExam();
                    String createdBy = (String) session.getAttribute("userFullName");
                    if (createdBy == null || createdBy.isBlank()) {
                        createdBy = (String) session.getAttribute("userName");
                    }
                    exam.setTitle("Bài tập: " + lesson.getTitle());
                    exam.setDescription("Bài tập trắc nghiệm đính kèm từ file '" + quizFile.getOriginalFilename() + "' (" + questions.size() + " câu)");
                    exam.setCategory("Chung");
                    exam.setType("Bài tập đính kèm");
                    exam.setDurationMinutes(15);
                    exam.setCreatedBy(createdBy != null ? createdBy : "Giảng viên");
                    exam.setCreatedByRole(WebApiHelper.getUserRole(session) != null ? WebApiHelper.getUserRole(session) : "INSTRUCTOR");
                    exam.setIsActive(true);
                    exam.setTotalQuestions(questions.size());
                    mockExamRepository.save(exam);

                    for (Question q : questions) {
                        q.setQuizId(exam.getId());
                    }
                    questionRepository.saveAll(questions);
                    lesson.setExamId(exam.getId());
                }
            }

            if (practiceFile != null && !practiceFile.isEmpty()) {
                Path uploadDir = Paths.get("uploads", "practice").toAbsolutePath();
                File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) uploadDirFile.mkdirs();
                String originalFilename = practiceFile.getOriginalFilename();
                String ext = (originalFilename != null && originalFilename.contains("."))
                        ? originalFilename.substring(originalFilename.lastIndexOf(".")) : "";
                String filename = "sample_" + System.currentTimeMillis() + ext;
                File dest = new File(uploadDirFile, filename);
                practiceFile.transferTo(dest);
                lesson.setPracticeFileUrl("/uploads/practice/" + filename);
            } else if (selectedDocumentUrl != null && !selectedDocumentUrl.trim().isEmpty()) {
                lesson.setPracticeFileUrl(selectedDocumentUrl.trim());
            }

            lesson.setCreatedAt(LocalDateTime.now());
            lesson.setUpdatedAt(LocalDateTime.now());
            Lesson saved = lessonRepository.save(lesson);

            if (asyncAiIndexingService != null && Boolean.TRUE.equals(saved.getUseForRag())) {
                try {
                    asyncAiIndexingService.indexLessonAsync(saved.getId());
                } catch (Exception ignored) {}
            }

            courseRepository.findById(courseId).ifPresent(c -> {
                c.setTotalLessons(lessonRepository.findByCourseId(courseId).size());
                courseRepository.save(c);
            });

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "lesson", WebApiHelper.toLessonDto(saved),
                    "message", isAdmin ? "Tạo bài học thành công!" : "Đã gửi bài học chờ Quản trị viên kiểm duyệt!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo bài học: " + e.getMessage());
        }
    }

    @PostMapping("/lessons/{lessonId}/update")
    public ResponseEntity<Map<String, Object>> updateLessonMultipart(
            @PathVariable("lessonId") Long lessonId,
            @RequestParam(value = "courseId", required = false) Long courseId,
            @RequestParam("title") String title,
            @RequestParam(value = "chapterTitle", required = false) String chapterTitle,
            @RequestParam(value = "lessonType", required = false) String lessonType,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "content", required = false) String content,
            @RequestParam(value = "orderIndex", required = false) Integer orderIndex,
            @RequestParam(value = "duration", required = false) Integer duration,
            @RequestParam(value = "videoUrl", required = false) String videoUrl,
            @RequestParam(value = "pdfUrl", required = false) String pdfUrl,
            @RequestParam(value = "practiceCompiler", required = false) String practiceCompiler,
            @RequestParam(value = "practiceInstructions", required = false) String practiceInstructions,
            @RequestParam(value = "selectedDocumentUrl", required = false) String selectedDocumentUrl,
            @RequestParam(value = "allowPreview", required = false) Boolean allowPreview,
            @RequestParam(value = "isRequired", required = false) Boolean isRequired,
            @RequestParam(value = "allowNotesComments", required = false) Boolean allowNotesComments,
            @RequestParam(value = "useForRag", required = false) Boolean useForRag,
            @RequestParam(value = "requireCheckpoint", required = false) Boolean requireCheckpoint,
            @RequestParam(value = "checkpointPassPercent", required = false) Integer checkpointPassPercent,
            @RequestParam(value = "checkpointQuestionsJson", required = false) String checkpointQuestionsJson,
            @RequestParam(value = "videoFile", required = false) MultipartFile videoFile,
            @RequestParam(value = "documentFile", required = false) MultipartFile documentFile,
            @RequestParam(value = "contentFile", required = false) MultipartFile contentFile,
            @RequestParam(value = "quizFile", required = false) MultipartFile quizFile,
            @RequestParam(value = "practiceFile", required = false) MultipartFile practiceFile,
            HttpSession session) {

        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có thể chỉnh sửa bài học.");
        }

        Optional<Lesson> opt = lessonRepository.findById(lessonId);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học.");
        if (title == null || title.trim().isEmpty()) {
            return WebApiHelper.badRequest("Tiêu đề bài học không được để trống.");
        }

        Lesson lesson = opt.get();
        Course currentCourse = lesson.getCourseId() != null ? courseRepository.findById(lesson.getCourseId()).orElse(null) : null;
        ResponseEntity<Map<String, Object>> ownerErr = WebApiHelper.requireCourseOwnerOrAdmin(
                session, currentCourse != null ? currentCourse.getInstructorId() : null,
                "Bạn không có quyền chỉnh sửa bài học của giảng viên khác.");
        if (ownerErr != null) return ownerErr;

        if (courseId != null && !courseId.equals(lesson.getCourseId())) {
            Optional<Course> newCourseOpt = courseRepository.findById(courseId);
            if (newCourseOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học đích.");
            ResponseEntity<Map<String, Object>> newOwnerErr = WebApiHelper.requireCourseOwnerOrAdmin(
                    session, newCourseOpt.get().getInstructorId(),
                    "Bạn không có quyền chuyển bài học sang khóa học của giảng viên khác.");
            if (newOwnerErr != null) return newOwnerErr;
        }

        try {
            if (courseId != null && courseRepository.existsById(courseId)) {
                lesson.setCourseId(courseId);
            }
            lesson.setTitle(title.trim());
            lesson.setChapterTitle(chapterTitle != null && !chapterTitle.trim().isEmpty() ? chapterTitle.trim() : null);
            if (lessonType != null && !lessonType.trim().isEmpty()) {
                lesson.setLessonType(lessonType.trim().toUpperCase());
            }
            if (description != null) lesson.setDescription(description.trim());
            if (content != null) lesson.setContent(LessonContentSanitizer.sanitizeLessonHtml(content));
            if (orderIndex != null && orderIndex > 0) lesson.setOrderIndex(orderIndex);
            if (duration != null && duration > 0) lesson.setDuration(duration);
            if (videoUrl != null) lesson.setVideoUrl(videoUrl.trim().isEmpty() ? null : videoUrl.trim());
            if (pdfUrl != null) lesson.setPdfUrl(pdfUrl.trim().isEmpty() ? null : pdfUrl.trim());
            if (practiceCompiler != null) {
                lesson.setPracticeCompiler(practiceCompiler.trim().isEmpty() ? null : practiceCompiler.trim());
            }
            if (practiceInstructions != null) {
                lesson.setPracticeInstructions(practiceInstructions.trim().isEmpty() ? null : practiceInstructions.trim());
            }
            if (allowPreview != null) lesson.setAllowPreview(allowPreview);
            if (isRequired != null) lesson.setIsRequired(isRequired);
            if (allowNotesComments != null) lesson.setAllowNotesComments(allowNotesComments);
            if (useForRag != null) lesson.setUseForRag(useForRag);
            if (checkpointQuestionsJson != null) {
                List<Map<String, Object>> cleanedCheckpointUpdate = parseCheckpointQuestions(checkpointQuestionsJson);
                lesson.setCheckpointQuestionsJson(cleanedCheckpointUpdate.isEmpty() ? null : CHECKPOINT_MAPPER.writeValueAsString(cleanedCheckpointUpdate));
                if (requireCheckpoint != null) {
                    lesson.setRequireCheckpoint(Boolean.TRUE.equals(requireCheckpoint) && !cleanedCheckpointUpdate.isEmpty());
                }
            } else if (requireCheckpoint != null) {
                lesson.setRequireCheckpoint(Boolean.TRUE.equals(requireCheckpoint));
            }
            if (checkpointPassPercent != null) {
                lesson.setCheckpointPassPercent(Math.max(1, Math.min(100, checkpointPassPercent)));
            }

            if (videoFile != null && !videoFile.isEmpty()) {
                String orig = videoFile.getOriginalFilename() != null ? videoFile.getOriginalFilename().toLowerCase() : "";
                if (!orig.endsWith(".mp4") && !orig.endsWith(".webm")) {
                    return WebApiHelper.badRequest("Chỉ hỗ trợ tải video định dạng MP4 hoặc WebM.");
                }
                Path uploadDir = Paths.get("uploads", "videos").toAbsolutePath();
                File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) uploadDirFile.mkdirs();
                String ext = orig.substring(orig.lastIndexOf('.'));
                String filename = "lesson_" + System.currentTimeMillis() + ext;
                videoFile.transferTo(new File(uploadDirFile, filename));
                lesson.setVideoUrl("/uploads/videos/" + filename);
            }

            if (documentFile != null && !documentFile.isEmpty()) {
                Path uploadDir = Paths.get("uploads", "documents").toAbsolutePath();
                File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) uploadDirFile.mkdirs();
                String orig = documentFile.getOriginalFilename();
                String ext = (orig != null && orig.contains(".")) ? orig.substring(orig.lastIndexOf(".")) : "";
                String filename = "doc_" + System.currentTimeMillis() + ext;
                documentFile.transferTo(new File(uploadDirFile, filename));
                lesson.setPdfUrl("/uploads/documents/" + filename);
            }

            if (contentFile != null && !contentFile.isEmpty()) {
                var parseRes = lessonDocumentParserService.parseDocument(contentFile);
                if (!parseRes.isSuccess()) {
                    return WebApiHelper.badRequest(parseRes.getMessage());
                }
                lesson.setContent(parseRes.getHtmlContent());
            }

            if (quizFile != null && !quizFile.isEmpty()) {
                List<Question> questions = quizFileParserService.parseFile(quizFile, null);
                if (!questions.isEmpty()) {
                    MockExam exam = new MockExam();
                    String createdBy = (String) session.getAttribute("userFullName");
                    if (createdBy == null || createdBy.isBlank()) {
                        createdBy = (String) session.getAttribute("userName");
                    }
                    exam.setTitle("Bài tập: " + lesson.getTitle());
                    exam.setDescription("Bài tập trắc nghiệm đính kèm từ file '" + quizFile.getOriginalFilename() + "' (" + questions.size() + " câu)");
                    exam.setCategory("Chung");
                    exam.setType("Bài tập đính kèm");
                    exam.setDurationMinutes(15);
                    exam.setCreatedBy(createdBy != null ? createdBy : "Giảng viên");
                    exam.setCreatedByRole(WebApiHelper.getUserRole(session) != null ? WebApiHelper.getUserRole(session) : "INSTRUCTOR");
                    exam.setIsActive(true);
                    exam.setTotalQuestions(questions.size());
                    mockExamRepository.save(exam);

                    for (Question q : questions) {
                        q.setQuizId(exam.getId());
                    }
                    questionRepository.saveAll(questions);
                    lesson.setExamId(exam.getId());
                }
            }

            if (practiceFile != null && !practiceFile.isEmpty()) {
                Path uploadDir = Paths.get("uploads", "practice").toAbsolutePath();
                File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) uploadDirFile.mkdirs();
                String originalFilename = practiceFile.getOriginalFilename();
                String ext = (originalFilename != null && originalFilename.contains("."))
                        ? originalFilename.substring(originalFilename.lastIndexOf(".")) : "";
                String filename = "sample_" + System.currentTimeMillis() + ext;
                File dest = new File(uploadDirFile, filename);
                practiceFile.transferTo(dest);
                lesson.setPracticeFileUrl("/uploads/practice/" + filename);
            } else if (selectedDocumentUrl != null && !selectedDocumentUrl.trim().isEmpty()) {
                lesson.setPracticeFileUrl(selectedDocumentUrl.trim());
            }

            boolean isAdmin = WebApiHelper.isAdmin(session);
            if (!isAdmin && "REJECTED".equalsIgnoreCase(lesson.getApprovalStatus())) {
                lesson.setApprovalStatus("PENDING");
                lesson.setRejectionReason(null);
                lesson.setIsPublished(false);
            }

            lesson.setUpdatedAt(LocalDateTime.now());
            Lesson saved = lessonRepository.save(lesson);

            if (asyncAiIndexingService != null && Boolean.TRUE.equals(saved.getUseForRag())) {
                try {
                    asyncAiIndexingService.indexLessonAsync(saved.getId());
                } catch (Exception ignored) {}
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "lesson", WebApiHelper.toLessonDto(saved),
                    "message", (!isAdmin && "PENDING".equalsIgnoreCase(saved.getApprovalStatus()))
                            ? "Đã cập nhật và gửi lại bài học chờ Quản trị viên kiểm duyệt!"
                            : "Đã cập nhật bài giảng thành công!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật bài học: " + e.getMessage());
        }
    }

    @DeleteMapping("/lessons/{lessonId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteLesson(@PathVariable("lessonId") Long lessonId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có thể xóa bài học.");
        }

        Optional<Lesson> opt = lessonRepository.findById(lessonId);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học.");

        Long courseId = opt.get().getCourseId();
        Course parentCourse = courseId != null ? courseRepository.findById(courseId).orElse(null) : null;
        ResponseEntity<Map<String, Object>> ownerErr = WebApiHelper.requireCourseOwnerOrAdmin(
                session, parentCourse != null ? parentCourse.getInstructorId() : null,
                "Bạn không có quyền xóa bài học của giảng viên khác.");
        if (ownerErr != null) return ownerErr;
        if (asyncAiIndexingService != null) {
            try {
                asyncAiIndexingService.deleteLessonChunksAsync(lessonId);
            } catch (Exception ignored) {}
        }
        lessonRepository.deleteById(lessonId);

        if (courseId != null) {
            courseRepository.findById(courseId).ifPresent(c -> {
                c.setTotalLessons(lessonRepository.findByCourseId(courseId).size());
                courseRepository.save(c);
            });
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài học thành công!"));
    }

    // =========================================================================
    // 3. FLASHCARDS ENDPOINTS (Backed by Question Bank / Exams + Curated Sets)
    // =========================================================================

    private List<Map<String, Object>> getBuiltInFlashcardSets() {
        List<Map<String, Object>> sets = new ArrayList<>();

        sets.add(createBuiltInSet("builtin-excel", "Microsoft Excel - Hàm & Công thức cốt lõi", "Excel",
                "Ôn tập nhanh các hàm xử lý dữ liệu thường gặp trong thi chứng chỉ MOS & công việc văn phòng.",
                List.of(
                        card("ex-1", "Hàm VLOOKUP dùng để làm gì?", "Tìm kiếm một giá trị ở cột đầu tiên bên trái của bảng và trả về giá trị tương ứng ở cột chỉ định cùng hàng. Cú pháp: =VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup])", "Nhớ tham số cuối FALSE (0) để tìm chính xác.", "Excel"),
                        card("ex-2", "Sự khác biệt giữa tham chiếu tương đối (A1) và tuyệt đối ($A$1)?", "Tham chiếu tương đối thay đổi khi sao chép công thức sang ô khác; tham chiếu tuyệt đối ($A$1) giữ cố định cả cột và hàng (phím tắt F4).", "Dùng $ trước tên cột hoặc số dòng.", "Excel"),
                        card("ex-3", "Hàm SUMIFS khác gì hàm SUMIF?", "SUMIF chỉ tính tổng theo 1 điều kiện; SUMIFS tính tổng theo nhiều điều kiện đồng thời, với vùng tính tổng (sum_range) đặt ở tham số ĐẦU TIÊN.", "SUMIFS(sum_range, criteria_range1, criteria1, ...)", "Excel"),
                        card("ex-4", "Hàm IFERROR dùng trong trường hợp nào?", "Bắt và thay thế các lỗi công thức (#DIV/0!, #N/A, #VALUE!...) bằng một giá trị thân thiện hơn. Cú pháp: =IFERROR(value, value_if_error)", "Thường bọc bên ngoài VLOOKUP.", "Excel"),
                        card("ex-5", "PivotTable trong Excel giúp làm gì?", "Tổng hợp, phân tích, nhóm dữ liệu và tạo báo cáo động từ bảng dữ liệu lớn chỉ bằng thao tác kéo thả mà không cần viết công thức phức tạp.", "Insert → PivotTable.", "Excel"),
                        card("ex-6", "Phím tắt Ctrl + Shift + L trong Excel có tác dụng gì?", "Bật hoặc tắt nhanh bộ lọc (AutoFilter) trên dòng tiêu đề của bảng dữ liệu.", "Rất hữu ích khi lọc bảng lớn.", "Excel")
                )));

        sets.add(createBuiltInSet("builtin-word", "Microsoft Word - Soạn thảo & Trình bày chuẩn", "Word",
                "Các phím tắt, Styles, Mail Merge và kỹ thuật định dạng văn bản chuyên nghiệp.",
                List.of(
                        card("wd-1", "Mail Merge (Trộn thư) trong Word dùng để làm gì?", "Tạo hàng loạt tài liệu cá nhân hóa (thư mời, giấy chứng nhận, bảng lương) bằng cách kết hợp 1 mẫu Word với nguồn dữ liệu (Excel/Access).", "Tab Mailings → Start Mail Merge.", "Word"),
                        card("wd-2", "Làm thế nào để tạo Mục lục tự động (Table of Contents)?", "Áp dụng các Style tiêu đề (Heading 1, Heading 2, Heading 3...) cho các đề mục, sau đó vào tab References → Table of Contents.", "Cập nhật mục lục bằng Update Table (F9).", "Word"),
                        card("wd-3", "Section Break khác Page Break ở điểm nào?", "Page Break chỉ ngắt sang trang mới; Section Break chia tài liệu thành các phần độc lập để định dạng khác nhau (ví dụ: trang ngang/dọc, Header/Footer riêng).", "Layout → Breaks → Section Breaks.", "Word"),
                        card("wd-4", "Phím tắt Ctrl + Shift + C và Ctrl + Shift + V trong Word làm gì?", "Sao chép định dạng (Format Painter) và dán định dạng sang đoạn văn bản khác.", "Nhanh hơn bấm nút chổi sơn trên thanh công cụ.", "Word"),
                        card("wd-5", "Track Changes trong tab Review có công dụng gì?", "Ghi lại toàn bộ lịch sử chỉnh sửa (thêm, xóa, định dạng) để nhiều người cùng rà soát và chấp nhận/từ chối thay đổi.", "Phím tắt Ctrl + Shift + E.", "Word")
                )));

        sets.add(createBuiltInSet("builtin-powerpoint", "Microsoft PowerPoint - Thiết kế Slide hiệu quả", "PowerPoint",
                "Slide Master, hiệu ứng chuyển cảnh, căn chỉnh và phím tắt trình chiếu.",
                List.of(
                        card("pp-1", "Slide Master trong PowerPoint dùng để làm gì?", "Thiết lập đồng bộ phông chữ, màu sắc, logo, bố cục nền cho toàn bộ bài trình chiếu từ một mẫu gốc duy nhất.", "Tab View → Slide Master.", "PowerPoint"),
                        card("pp-2", "Phím tắt F5 và Shift + F5 khác nhau như thế nào?", "F5 bắt đầu trình chiếu từ slide đầu tiên; Shift + F5 bắt đầu trình chiếu ngay từ slide hiện tại.", "Nhấn Esc để thoát trình chiếu.", "PowerPoint"),
                        card("pp-3", "Hiệu ứng Transition khác Animation ở điểm nào?", "Transition là hiệu ứng chuyển tiếp giữa các slide; Animation là hiệu ứng chuyển động áp dụng cho từng đối tượng (chữ, hình, biểu đồ) bên trong slide.", "Nên dùng tối giản để giữ sự chuyên nghiệp.", "PowerPoint"),
                        card("pp-4", "Morph Transition hoạt động như thế nào?", "Tạo chuyển động mượt mà giữa hai slide liên tiếp bằng cách tự động nội suy vị trí, kích thước, màu sắc của các đối tượng giống nhau.", "Nhân đôi slide rồi di chuyển đối tượng.", "PowerPoint")
                )));

        sets.add(createBuiltInSet("builtin-it", "Kiến thức CNTT & Lập trình nền tảng", "CNTT",
                "Hệ điều hành, mạng máy tính, cơ sở dữ liệu và cấu trúc dữ liệu cơ bản.",
                List.of(
                        card("it-1", "HTTP và HTTPS khác nhau ở điểm cốt lõi nào?", "HTTPS bổ sung lớp mã hóa SSL/TLS giúp bảo vệ dữ liệu truyền giữa trình duyệt và máy chủ khỏi bị nghe lén hoặc giả mạo.", "Cổng mặc định: HTTP 80, HTTPS 443.", "CNTT"),
                        card("it-2", "Khóa chính (Primary Key) trong SQL có đặc điểm gì?", "Định danh duy nhất mỗi bản ghi trong bảng, không được trùng lặp (UNIQUE) và không được chứa giá trị NULL.", "Mỗi bảng chỉ có 1 Primary Key (có thể gồm nhiều cột).", "CNTT"),
                        card("it-3", "Độ phức tạp thời gian của Tìm kiếm nhị phân (Binary Search)?", "O(log n) — yêu cầu mảng đầu vào phải được sắp xếp trước.", "Mỗi bước loại bỏ một nửa không gian tìm kiếm.", "CNTT"),
                        card("it-4", "RAM và ROM khác nhau như thế nào?", "RAM là bộ nhớ truy cập ngẫu nhiên, mất dữ liệu khi tắt nguồn (volatile); ROM là bộ nhớ chỉ đọc, giữ nguyên dữ liệu (BIOS/firmware) khi mất điện.", "RAM càng lớn càng đa nhiệm tốt.", "CNTT"),
                        card("it-5", "REST API sử dụng các phương thức HTTP cơ bản nào?", "GET (đọc), POST (tạo mới), PUT/PATCH (cập nhật), DELETE (xóa) — tương ứng với các thao tác CRUD.", "Trạng thái 200 OK, 201 Created, 404 Not Found.", "CNTT")
                )));

        return sets;
    }

    private Map<String, Object> createBuiltInSet(String id, String title, String category, String description, List<Map<String, Object>> cards) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", id);
        m.put("title", title);
        m.put("category", category);
        m.put("description", description);
        m.put("cardCount", cards.size());
        m.put("source", "CURATED");
        m.put("cards", cards);
        return m;
    }

    private Map<String, Object> card(String id, String front, String back, String hint, String category) {
        Map<String, Object> c = new LinkedHashMap<>();
        c.put("id", id);
        c.put("front", front);
        c.put("back", back);
        c.put("hint", hint);
        c.put("category", category);
        return c;
    }

    private Map<String, Object> questionToFlashcard(Question q) {
        String correctKey = q.getCorrectAnswer() != null ? q.getCorrectAnswer().trim().toUpperCase() : "";
        String answerText = correctKey;
        if ("A".equals(correctKey) && q.getOptionA() != null) answerText = "A. " + q.getOptionA();
        else if ("B".equals(correctKey) && q.getOptionB() != null) answerText = "B. " + q.getOptionB();
        else if ("C".equals(correctKey) && q.getOptionC() != null) answerText = "C. " + q.getOptionC();
        else if ("D".equals(correctKey) && q.getOptionD() != null) answerText = "D. " + q.getOptionD();

        if (q.getExplanation() != null && !q.getExplanation().trim().isEmpty()) {
            answerText += "\n\nGiải thích: " + q.getExplanation().trim();
        }

        return card("q-" + q.getId(), q.getQuestionText(), answerText,
                "Độ khó: " + q.getDifficultyLabel(), q.getCategory());
    }

    @GetMapping({"/flashcards", "/flashcards/sets"})
    public ResponseEntity<Map<String, Object>> getFlashcardSets() {
        List<Map<String, Object>> sets = new ArrayList<>();
        int totalCards = 0;

        // 1. Dynamic sets from active MockExams that have questions
        try {
            List<MockExam> exams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
            for (MockExam ex : exams) {
                List<Question> qs = questionRepository.findByQuizId(ex.getId());
                if (qs != null && !qs.isEmpty()) {
                    Map<String, Object> setDto = new LinkedHashMap<>();
                    setDto.put("id", "exam-" + ex.getId());
                    setDto.put("title", ex.getTitle());
                    setDto.put("category", ex.getCategory());
                    setDto.put("description", ex.getDescription() != null && !ex.getDescription().isBlank()
                            ? ex.getDescription() : "Bộ thẻ ôn tập tự động trích xuất từ ngân hàng câu hỏi.");
                    setDto.put("cardCount", qs.size());
                    setDto.put("source", "EXAM");
                    sets.add(setDto);
                    totalCards += qs.size();
                }
            }
        } catch (Exception ignored) {}

        // 2. Curated built-in sets (always available)
        for (Map<String, Object> builtIn : getBuiltInFlashcardSets()) {
            Map<String, Object> summary = new LinkedHashMap<>(builtIn);
            summary.remove("cards");
            sets.add(summary);
            totalCards += (Integer) builtIn.get("cardCount");
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("sets", sets);
        res.put("totalSets", sets.size());
        res.put("totalCards", totalCards);
        res.put("todayCount", Math.min(totalCards, 15));
        return ResponseEntity.ok(res);
    }

    @GetMapping("/flashcards/study/{id}")
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, Object>> studyFlashcardSet(@PathVariable("id") String id) {
        // 1. Check built-in sets
        for (Map<String, Object> builtIn : getBuiltInFlashcardSets()) {
            if (builtIn.get("id").equals(id)) {
                List<Map<String, Object>> cards = (List<Map<String, Object>>) builtIn.get("cards");
                Map<String, Object> setInfo = new LinkedHashMap<>(builtIn);
                setInfo.remove("cards");
                return ResponseEntity.ok(Map.of("success", true, "set", setInfo, "cards", cards));
            }
        }

        // 2. Check exam-backed sets ("exam-123" or "123")
        Long examId = null;
        try {
            if (id.startsWith("exam-")) {
                examId = Long.parseLong(id.substring(5));
            } else {
                examId = Long.parseLong(id);
            }
        } catch (NumberFormatException ignored) {}

        if (examId != null) {
            Optional<MockExam> exOpt = mockExamRepository.findById(examId);
            if (exOpt.isPresent()) {
                MockExam ex = exOpt.get();
                List<Question> qs = questionRepository.findByQuizId(ex.getId());
                List<Map<String, Object>> cards = qs.stream().map(this::questionToFlashcard).collect(Collectors.toList());
                Map<String, Object> setInfo = new LinkedHashMap<>();
                setInfo.put("id", "exam-" + ex.getId());
                setInfo.put("title", ex.getTitle());
                setInfo.put("category", ex.getCategory());
                setInfo.put("description", ex.getDescription());
                setInfo.put("cardCount", cards.size());
                setInfo.put("source", "EXAM");
                return ResponseEntity.ok(Map.of("success", true, "set", setInfo, "cards", cards));
            }
        }

        // 3. Special "all" / "today" review deck
        if ("all".equalsIgnoreCase(id) || "today".equalsIgnoreCase(id)) {
            List<Map<String, Object>> cards = new ArrayList<>();
            for (Map<String, Object> builtIn : getBuiltInFlashcardSets()) {
                cards.addAll((List<Map<String, Object>>) builtIn.get("cards"));
            }
            Collections.shuffle(cards);
            List<Map<String, Object>> selected = cards.stream().limit(15).collect(Collectors.toList());
            Map<String, Object> setInfo = new LinkedHashMap<>();
            setInfo.put("id", "today");
            setInfo.put("title", "Ôn tập tổng hợp hôm nay");
            setInfo.put("category", "Tổng hợp");
            setInfo.put("description", "Các thẻ kiến thức trọng tâm được chọn ngẫu nhiên để ôn tập nhanh.");
            setInfo.put("cardCount", selected.size());
            return ResponseEntity.ok(Map.of("success", true, "set", setInfo, "cards", selected));
        }

        return WebApiHelper.notFound("Không tìm thấy bộ Flashcard này.");
    }

    // =========================================================================
    // 4. CERTIFICATES ENDPOINTS
    // =========================================================================

    @GetMapping("/certificates")
    public ResponseEntity<Map<String, Object>> getMyCertificates(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Certificate> certificates = certificateService.getUserCertificates(userId);
        Set<Long> certifiedCourseIds = certificates.stream()
                .map(Certificate::getCourseId)
                .collect(Collectors.toSet());

        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        List<Map<String, Object>> courseProgressList = new ArrayList<>();

        for (Enrollment enrollment : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(enrollment.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                Map<String, Object> eligibility = certificateService.checkCourseEligibility(userId, course.getId());
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("course", WebApiHelper.toCourseDto(course));
                item.put("totalLessons", eligibility.get("totalLessons"));
                item.put("completedLessons", eligibility.get("completedLessons"));
                item.put("percentage", eligibility.get("percentage"));
                item.put("eligible", eligibility.get("eligible"));
                item.put("alreadyIssued", eligibility.get("alreadyIssued"));
                item.put("hasCertificate", certifiedCourseIds.contains(course.getId()));
                if (eligibility.get("certificate") instanceof Certificate certObj) {
                    item.put("certificate", toCertificateDto(certObj));
                }
                courseProgressList.add(item);
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("certificates", certificates.stream().map(this::toCertificateDto).collect(Collectors.toList()));
        res.put("courseProgressList", courseProgressList);
        res.put("totalCertificates", certificates.size());
        return ResponseEntity.ok(res);
    }

    @PostMapping("/certificates/claim/{courseId}")
    public ResponseEntity<Map<String, Object>> claimCertificate(
            @PathVariable("courseId") Long courseId,
            HttpSession session,
            HttpServletRequest request) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        try {
            String baseUrl = getBaseUrl(request);
            Certificate cert = certificateService.issueCertificate(userId, courseId, baseUrl);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "certificate", toCertificateDto(cert),
                    "message", "Chúc mừng! Chứng chỉ số của bạn đã được cấp thành công."
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Không thể cấp chứng chỉ: " + e.getMessage());
        }
    }

    @GetMapping("/certificates/verify/{code}")
    public ResponseEntity<Map<String, Object>> verifyCertificate(@PathVariable("code") String code) {
        Optional<Certificate> certOpt = certificateService.getCertificateByCode(code);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("searchCode", code);
        if (certOpt.isPresent()) {
            res.put("verified", true);
            res.put("certificate", toCertificateDto(certOpt.get()));
        } else {
            res.put("verified", false);
            res.put("errorMessage", "Chứng chỉ không tồn tại hoặc mã số xác thực không hợp lệ trên hệ thống TechEdu.");
        }
        return ResponseEntity.ok(res);
    }

    @GetMapping("/certificates/{idOrCode}")
    public ResponseEntity<Map<String, Object>> viewCertificate(
            @PathVariable("idOrCode") String idOrCode,
            HttpServletRequest request) {
        Optional<Certificate> certOpt = certificateService.getCertificateByCode(idOrCode);
        if (certOpt.isEmpty()) {
            try {
                Long numericId = Long.parseLong(idOrCode);
                certOpt = certificateRepository.findById(numericId);
            } catch (NumberFormatException ignored) {}
        }

        if (certOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy chứng chỉ với mã: " + idOrCode);
        }

        Certificate cert = certOpt.get();
        if (cert.getQrCodeBase64() == null || cert.getQrCodeBase64().isEmpty()) {
            String baseUrl = getBaseUrl(request);
            String verifyUrl = baseUrl + "/certificates/verify/" + cert.getCertificateCode();
            cert.setVerificationUrl(verifyUrl);
            cert.setQrCodeBase64(certificateService.generateQrCodeBase64(verifyUrl, 300, 300));
            certificateRepository.save(cert);
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "certificate", toCertificateDto(cert),
                "verifyUrl", cert.getVerificationUrl() != null ? cert.getVerificationUrl() : ""
        ));
    }
}
