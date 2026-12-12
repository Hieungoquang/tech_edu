package com.ngoquanghieu.itlearning.instructor.controller;

import com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService.ChallengeInput;
import com.ngoquanghieu.itlearning.common.service.MailService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import com.ngoquanghieu.itlearning.course.util.LessonContentSanitizer;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAssignmentRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomQuestionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomSubmissionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodeSubmission;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.codingchallenge.repository.CodeSubmissionRepository;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.notification.entity.Notification;
import com.ngoquanghieu.itlearning.notification.repository.NotificationRepository;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import java.util.*;

@RestController
@RequestMapping("/api/web/instructor")
@PreAuthorize("hasRole('INSTRUCTOR')")
public class WebInstructorApiController {

    @Autowired private CourseRepository courseRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private CategoryRepository categoryRepository;
    @Autowired private TagRepository tagRepository;
    @Autowired private MockExamRepository mockExamRepository;
    @Autowired private QuestionRepository questionRepository;
    @Autowired private EnrollmentRepository enrollmentRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private LessonCompletionRepository lessonCompletionRepository;
    @Autowired private ExamResultRepository examResultRepository;
    @Autowired private ClassroomSubmissionRepository classroomSubmissionRepository;
    @Autowired private ClassroomAssignmentRepository classroomAssignmentRepository;
    @Autowired private ClassroomQuestionRepository classroomQuestionRepository;
    @Autowired private OnlineClassroomRepository onlineClassroomRepository;
    @Autowired private NotificationRepository notificationRepository;
    @Autowired private CodeSubmissionRepository codeSubmissionRepository;

    @Autowired private NotificationService notificationService;
    @Autowired private MailService mailService;
    @Autowired private CodingChallengeService codingChallengeService;
    @Autowired private CodeRunnerService codeRunnerService;
    @Autowired private ExcelQuestionImportService excelQuestionImportService;

    // ======================= Helpers =======================

    private ResponseEntity<Map<String, Object>> requireInstructor(HttpSession session) {
        return WebApiHelper.requireInstructorOnly(session);
    }

    private String currentDisplayName(HttpSession session) {
        if (session == null) return "Giảng viên";
        Object full = session.getAttribute("userFullName");
        if (full instanceof String f && !f.isBlank()) return f.trim();
        Object un = session.getAttribute("userName");
        if (un instanceof String u && !u.isBlank()) return u.trim();
        return "Giảng viên";
    }

    private boolean canModifyExam(MockExam exam, HttpSession session) {
        if (exam == null || session == null) return false;
        return WebApiHelper.canModifyInstructorResource(session, exam.getCreatedById());
    }

    private boolean canModifyChallenge(CodingChallenge c, HttpSession session) {
        if (c == null || session == null) return false;
        return WebApiHelper.canModifyInstructorResource(session, c.getCreatedById());
    }

    private Map<String, Object> toMockExamDto(MockExam e) {
        return toMockExamDto(e, null);
    }

    private Map<String, Object> toMockExamDto(MockExam e, HttpSession session) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("title", e.getTitle());
        m.put("description", e.getDescription());
        m.put("category", e.getCategory());
        m.put("type", e.getType());
        m.put("totalQuestions", e.getTotalQuestions() != null ? e.getTotalQuestions() : 0);
        m.put("durationMinutes", e.getDurationMinutes() != null ? e.getDurationMinutes() : 60);
        m.put("createdBy", e.getCreatedBy());
        m.put("createdById", e.getCreatedById());
        m.put("createdByRole", e.getCreatedByRole());
        m.put("isActive", e.getIsActive());
        m.put("status", e.getStatus());
        m.put("passMark", e.getPassMark());
        m.put("createdAt", e.getCreatedAt());
        if (session != null) {
            boolean canMod = canModifyExam(e, session);
            m.put("canModify", canMod);
            m.put("canEdit", canMod);
            m.put("canDelete", canMod);
        }
        return m;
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
        m.put("difficultyLabel", q.getDifficultyLabel());
        m.put("points", q.getPoints());
        return m;
    }

    private Map<String, Object> toSubmissionDto(ClassroomSubmission s,
                                                Map<Long, String> assignmentTitles,
                                                Map<Long, String> classroomTitles) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("assignmentId", s.getAssignmentId());
        m.put("assignmentTitle", assignmentTitles.getOrDefault(s.getAssignmentId(), "Bài tập #" + s.getAssignmentId()));
        m.put("classroomId", s.getClassroomId());
        m.put("classroomTitle", classroomTitles.getOrDefault(s.getClassroomId(), "Lớp #" + s.getClassroomId()));
        m.put("userId", s.getUserId());
        m.put("userName", s.getUserName());
        m.put("userFullName", (s.getUserFullName() != null && !s.getUserFullName().isBlank()) ? s.getUserFullName() : s.getUserName());
        m.put("submissionUrl", s.getSubmissionUrl());
        m.put("fileName", s.getFileName());
        m.put("note", s.getNote());
        m.put("score", s.getScore());
        m.put("score10", s.getScore() != null ? Math.round((s.getScore() > 10.0 ? s.getScore() / 10.0 : s.getScore()) * 10.0) / 10.0 : null);
        m.put("feedback", s.getFeedback());
        m.put("gradedBy", s.getGradedBy());
        m.put("status", s.getStatus());
        m.put("submittedAt", s.getSubmittedAt());
        m.put("gradedAt", s.getGradedAt());
        return m;
    }

    private Map<String, Object> toQnaDto(ClassroomQuestion q, Map<Long, String> classroomTitles) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", q.getId());
        m.put("classroomId", q.getClassroomId());
        m.put("classroomTitle", classroomTitles.getOrDefault(q.getClassroomId(), "Phòng #" + q.getClassroomId()));
        m.put("parentId", q.getParentId());
        m.put("userId", q.getUserId());
        m.put("userName", q.getUserName());
        m.put("userFullName", (q.getUserFullName() != null && !q.getUserFullName().isBlank()) ? q.getUserFullName() : q.getUserName());
        m.put("userRole", q.getUserRole());
        m.put("content", q.getContent());
        m.put("createdAt", q.getCreatedAt());
        return m;
    }

    private String str(Map<String, Object> body, String key) {
        Object v = body.get(key);
        return v == null ? null : v.toString().trim();
    }

    private Integer intVal(Map<String, Object> body, String key, Integer def) {
        Object v = body.get(key);
        if (v == null || v.toString().isBlank()) return def;
        if (v instanceof Number n) return n.intValue();
        try { return Integer.parseInt(v.toString().trim()); } catch (Exception e) { return def; }
    }

    private Double doubleVal(Map<String, Object> body, String key, Double def) {
        Object v = body.get(key);
        if (v == null || v.toString().isBlank()) return def;
        if (v instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(v.toString().trim()); } catch (Exception e) { return def; }
    }

    private Long longVal(Map<String, Object> body, String key) {
        Object v = body.get(key);
        if (v == null || v.toString().isBlank()) return null;
        if (v instanceof Number n) return n.longValue();
        try { return Long.parseLong(v.toString().trim()); } catch (Exception e) { return null; }
    }

    private Boolean boolVal(Map<String, Object> body, String key, Boolean def) {
        Object v = body.get(key);
        if (v == null) return def;
        if (v instanceof Boolean b) return b;
        return Boolean.parseBoolean(v.toString());
    }

    // ======================= 1. DASHBOARD =======================

    @GetMapping("/dashboard")
    public ResponseEntity<?> dashboard(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Long instructorId = WebApiHelper.getUserId(session);
        List<Course> courses = courseRepository.findAll().stream()
                .filter(c -> WebApiHelper.isOwner(instructorId, c.getInstructorId()))
                .toList();
        Set<Long> myCourseIds = courses.stream().map(Course::getId).collect(java.util.stream.Collectors.toSet());

        long totalLessons = courses.stream()
                .mapToLong(c -> lessonRepository.countByCourseId(c.getId()))
                .sum();
        long totalStudents = enrollmentRepository.findAll().stream()
                .filter(e -> myCourseIds.contains(e.getCourseId()))
                .map(Enrollment::getUserId)
                .filter(Objects::nonNull)
                .distinct()
                .count();

        double avgRating = courses.stream()
                .filter(c -> c.getRating() != null && c.getRating() > 0)
                .mapToDouble(Course::getRating)
                .average()
                .orElse(5.0);
        avgRating = Math.round(avgRating * 100.0) / 100.0;

        Map<Long, String> assignmentTitles = new HashMap<>();
        classroomAssignmentRepository.findAll().forEach(a -> assignmentTitles.put(a.getId(), a.getTitle()));
        Map<Long, String> classroomTitles = new HashMap<>();
        Set<Long> myClassroomIds = new HashSet<>();
        List<Map<String, Object>> upcomingClassrooms = new ArrayList<>();
        onlineClassroomRepository.findAll().forEach(c -> {
            if (WebApiHelper.isOwner(instructorId, c.getCreatedByUserId())) {
                myClassroomIds.add(c.getId());
                classroomTitles.put(c.getId(), c.getTitle());
                if (!"ENDED".equalsIgnoreCase(c.getStatus())) {
                    Map<String, Object> cm = new LinkedHashMap<>();
                    cm.put("id", c.getId());
                    cm.put("title", c.getTitle());
                    cm.put("subject", c.getSubject());
                    cm.put("status", c.getStatus());
                    cm.put("platform", c.getPlatform());
                    cm.put("startTime", c.getStartTime());
                    cm.put("scheduleText", c.getScheduleText());
                    upcomingClassrooms.add(cm);
                }
            }
        });

        List<ClassroomSubmission> allSubs = new ArrayList<>(classroomSubmissionRepository.findAll().stream()
                .filter(s -> s.getClassroomId() != null && myClassroomIds.contains(s.getClassroomId()))
                .toList());
        allSubs.sort((a, b) -> {
            if (a.getSubmittedAt() == null) return 1;
            if (b.getSubmittedAt() == null) return -1;
            return b.getSubmittedAt().compareTo(a.getSubmittedAt());
        });
        long pendingGradingCount = allSubs.stream()
                .filter(s -> !"GRADED".equalsIgnoreCase(s.getStatus()))
                .count();
        List<Map<String, Object>> recentSubmissions = allSubs.stream()
                .limit(6)
                .map(s -> toSubmissionDto(s, assignmentTitles, classroomTitles))
                .toList();

        List<ClassroomQuestion> allQs = classroomQuestionRepository.findAll().stream()
                .filter(q -> q.getClassroomId() != null && myClassroomIds.contains(q.getClassroomId()))
                .toList();
        Set<Long> answeredIds = new HashSet<>();
        List<ClassroomQuestion> rootQs = new ArrayList<>();
        for (ClassroomQuestion q : allQs) {
            if (q.getParentId() != null) {
                answeredIds.add(q.getParentId());
            } else {
                rootQs.add(q);
            }
        }
        rootQs.sort((a, b) -> {
            if (a.getCreatedAt() == null) return 1;
            if (b.getCreatedAt() == null) return -1;
            return b.getCreatedAt().compareTo(a.getCreatedAt());
        });
        long unansweredQnaCount = rootQs.stream().filter(q -> !answeredIds.contains(q.getId())).count();

        List<Map<String, Object>> recentQuestions = new ArrayList<>();
        for (ClassroomQuestion q : rootQs.stream().limit(5).toList()) {
            Map<String, Object> dto = toQnaDto(q, classroomTitles);
            dto.put("answered", answeredIds.contains(q.getId()));
            recentQuestions.add(dto);
        }

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalCourses", courses.size());
        stats.put("totalClassrooms", myClassroomIds.size());
        stats.put("totalLessons", totalLessons);
        stats.put("totalStudents", totalStudents);
        stats.put("pendingGradingCount", pendingGradingCount);
        stats.put("unansweredQnaCount", unansweredQnaCount);
        stats.put("totalQnaCount", rootQs.size());
        stats.put("avgRating", avgRating);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("stats", stats);
        out.put("courses", courses.stream().map(c -> WebApiHelper.toCourseDto(c, session)).toList());
        out.put("upcomingClassrooms", upcomingClassrooms.stream().limit(5).toList());
        out.put("recentSubmissions", recentSubmissions);
        out.put("recentQuestions", recentQuestions);
        return ResponseEntity.ok(out);
    }

    // ======================= 2. COURSES =======================

    @GetMapping("/courses")
    public ResponseEntity<?> listCourses(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Long instructorId = WebApiHelper.getUserId(session);
        List<Map<String, Object>> courses = courseRepository.findAll().stream()
                .filter(c -> WebApiHelper.isOwner(instructorId, c.getInstructorId()))
                .map(c -> WebApiHelper.toCourseDto(c, session))
                .toList();
        List<Map<String, Object>> categories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                .map(WebApiHelper::toCategoryDto)
                .toList();
        List<Map<String, Object>> tags = tagRepository.findAll().stream()
                .map(WebApiHelper::toTagDto)
                .toList();

        return ResponseEntity.ok(Map.of(
                "success", true,
                "courses", courses,
                "categories", categories,
                "tags", tags
        ));
    }

    @PostMapping("/courses")
    @Transactional
    public ResponseEntity<?> createCourse(@RequestBody Map<String, Object> body, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        String title = str(body, "title");
        if (title == null || title.isBlank()) {
            return WebApiHelper.badRequest("Tiêu đề khóa học không được để trống.");
        }
        String category = str(body, "category");
        if (category == null || category.isBlank()) category = "Microsoft Word";
        String level = str(body, "level");
        if (level == null || level.isBlank()) level = "Cơ bản";
        String instructor = str(body, "instructor");
        if (instructor == null || instructor.isBlank()) instructor = currentDisplayName(session);

        boolean isAdmin = WebApiHelper.isAdmin(session);
        Course course = new Course();
        course.setTitle(title);
        course.setDescription(str(body, "description"));
        course.setCategory(category);
        course.setLevel(level);
        course.setInstructor(instructor);
        course.setInstructorId(WebApiHelper.getUserId(session));
        if (isAdmin) {
            course.setApprovalStatus("APPROVED");
            course.setIsActive(boolVal(body, "isActive", true));
        } else {
            course.setApprovalStatus("PENDING");
            course.setIsActive(false);
        }
        course.setRejectionReason(null);
        course.setTotalLessons(0);
        course.setRating(5.0);
        course.setEnrolledCount(0);
        String password = str(body, "password");
        if (password != null && !password.isBlank()) {
            course.setPassword(password);
        }
        courseRepository.save(course);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", isAdmin
                        ? "Đã tạo khóa học thành công!"
                        : "Đã gửi khóa học chờ Quản trị viên kiểm duyệt!",
                "course", WebApiHelper.toCourseDto(course)
        ));
    }

    @PutMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<?> updateCourse(@PathVariable Long id,
                                          @RequestBody Map<String, Object> body,
                                          HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học.");

        Course course = opt.get();
        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, course.getInstructorId(), "Bạn không có quyền chỉnh sửa khóa học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;
        String title = str(body, "title");
        if (title != null && !title.isBlank()) course.setTitle(title);
        if (body.containsKey("description")) course.setDescription(str(body, "description"));
        String category = str(body, "category");
        if (category != null && !category.isBlank()) course.setCategory(category);
        String level = str(body, "level");
        if (level != null && !level.isBlank()) course.setLevel(level);
        String instructor = str(body, "instructor");
        if (instructor != null && !instructor.isBlank()) course.setInstructor(instructor);
        boolean isAdmin = WebApiHelper.isAdmin(session);
        String currentApproval = course.getApprovalStatus() != null ? course.getApprovalStatus() : "APPROVED";
        if (isAdmin) {
            if (body.containsKey("isActive")) course.setIsActive(boolVal(body, "isActive", course.getIsActive()));
        } else {
            if ("REJECTED".equalsIgnoreCase(currentApproval)) {
                course.setApprovalStatus("PENDING");
                course.setRejectionReason(null);
                course.setIsActive(false);
            } else if ("APPROVED".equalsIgnoreCase(currentApproval)) {
                if (body.containsKey("isActive")) course.setIsActive(boolVal(body, "isActive", course.getIsActive()));
            } else {
                course.setIsActive(false);
            }
        }
        if (body.containsKey("password")) {
            String pwd = str(body, "password");
            course.setPassword(pwd != null && !pwd.isBlank() ? pwd : null);
        }
        courseRepository.save(course);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", (!isAdmin && "PENDING".equalsIgnoreCase(course.getApprovalStatus()))
                        ? "Đã cập nhật và gửi lại khóa học chờ Quản trị viên kiểm duyệt!"
                        : "Đã cập nhật khóa học thành công!",
                "course", WebApiHelper.toCourseDto(course)
        ));
    }

    @DeleteMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<?> deleteCourse(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học.");

        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, opt.get().getInstructorId(), "Bạn không có quyền xóa khóa học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;

        List<Lesson> lessons = lessonRepository.findByCourseId(id);
        if (!lessons.isEmpty()) lessonRepository.deleteAll(lessons);
        courseRepository.deleteById(id);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa khóa học thành công!"));
    }

    @PostMapping("/courses/{id}/submit-approval")
    @Transactional
    public ResponseEntity<?> submitCourseForApproval(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học.");

        Course course = opt.get();
        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, course.getInstructorId(), "Bạn không có quyền gửi kiểm duyệt khóa học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;

        course.setApprovalStatus("PENDING_APPROVAL");
        course.setRejectionReason(null);
        course.setIsActive(false);
        course.setUpdatedAt(LocalDateTime.now());
        courseRepository.save(course);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã gửi khóa học cho Quản trị viên kiểm duyệt!",
                "course", WebApiHelper.toCourseDto(course, session)
        ));
    }

    // ======================= 3. CURRICULUM & LESSONS =======================

    @GetMapping({"/courses/curriculum", "/courses/curriculum/{courseId}"})
    public ResponseEntity<?> getCurriculum(@PathVariable(required = false) Long courseId,
                                           @RequestParam(value = "courseId", required = false) Long queryCourseId,
                                           HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Long targetCourseId = courseId != null ? courseId : queryCourseId;
        List<Course> courses = courseRepository.findAll();
        Course selected = null;
        List<Lesson> lessons = List.of();

        if (targetCourseId != null) {
            selected = courseRepository.findById(targetCourseId).orElse(null);
            if (selected != null) {
                lessons = lessonRepository.findByCourseIdOrderByOrderIndex(selected.getId());
            }
        } else if (!courses.isEmpty()) {
            selected = courses.get(0);
            lessons = lessonRepository.findByCourseIdOrderByOrderIndex(selected.getId());
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("courses", courses.stream().map(WebApiHelper::toCourseDto).toList());
        out.put("selectedCourse", WebApiHelper.toCourseDto(selected));
        out.put("lessons", lessons.stream().map(WebApiHelper::toLessonDto).toList());
        return ResponseEntity.ok(out);
    }

    @PostMapping("/courses/{courseId}/lessons")
    @Transactional
    public ResponseEntity<?> createLesson(@PathVariable Long courseId,
                                          @RequestBody Map<String, Object> body,
                                          HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Course> cOpt = courseRepository.findById(courseId);
        if (cOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học.");

        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, cOpt.get().getInstructorId(), "Bạn không có quyền thêm bài học vào khóa học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;

        String title = str(body, "title");
        if (title == null || title.isBlank()) {
            return WebApiHelper.badRequest("Tên bài học không được để trống.");
        }

        boolean isAdmin = WebApiHelper.isAdmin(session);
        int nextIdx = (int) lessonRepository.countByCourseId(courseId) + 1;
        Lesson lesson = new Lesson();
        lesson.setCourseId(courseId);
        lesson.setTitle(title);
        lesson.setOrderIndex(intVal(body, "orderIndex", nextIdx));
        lesson.setDuration(intVal(body, "duration", 20));
        lesson.setVideoUrl(str(body, "videoUrl"));
        lesson.setPdfUrl(str(body, "pdfUrl"));
        lesson.setDescription(str(body, "description"));
        lesson.setContent(LessonContentSanitizer.sanitizeLessonHtml(str(body, "content")));
        if (isAdmin) {
            lesson.setApprovalStatus("APPROVED");
            lesson.setIsPublished(boolVal(body, "isPublished", true));
        } else {
            lesson.setApprovalStatus("PENDING");
            lesson.setIsPublished(false);
        }
        lesson.setRejectionReason(null);
        lesson.setCreatedAt(LocalDateTime.now());
        lesson.setUpdatedAt(LocalDateTime.now());
        lessonRepository.save(lesson);

        Course course = cOpt.get();
        course.setTotalLessons((int) lessonRepository.countByCourseId(courseId));
        courseRepository.save(course);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", isAdmin
                        ? "Đã thêm bài học mới!"
                        : "Đã gửi bài học chờ Quản trị viên kiểm duyệt!",
                "lesson", WebApiHelper.toLessonDto(lesson)
        ));
    }

    @PutMapping("/lessons/{lessonId}")
    @Transactional
    public ResponseEntity<?> updateLesson(@PathVariable Long lessonId,
                                          @RequestBody Map<String, Object> body,
                                          HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Lesson> lOpt = lessonRepository.findById(lessonId);
        if (lOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học.");

        Lesson lesson = lOpt.get();
        Course parentCourse = lesson.getCourseId() != null ? courseRepository.findById(lesson.getCourseId()).orElse(null) : null;
        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, parentCourse != null ? parentCourse.getInstructorId() : null,
                "Bạn không có quyền chỉnh sửa bài học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;
        String title = str(body, "title");
        if (title != null && !title.isBlank()) lesson.setTitle(title);
        if (body.containsKey("chapterTitle")) {
            String ct = str(body, "chapterTitle");
            lesson.setChapterTitle(ct != null && !ct.isBlank() ? ct : null);
        }
        if (body.containsKey("orderIndex")) lesson.setOrderIndex(intVal(body, "orderIndex", lesson.getOrderIndex()));
        if (body.containsKey("duration")) lesson.setDuration(intVal(body, "duration", lesson.getDuration()));
        if (body.containsKey("videoUrl")) lesson.setVideoUrl(str(body, "videoUrl"));
        if (body.containsKey("pdfUrl")) lesson.setPdfUrl(str(body, "pdfUrl"));
        if (body.containsKey("description")) lesson.setDescription(str(body, "description"));
        if (body.containsKey("content")) lesson.setContent(LessonContentSanitizer.sanitizeLessonHtml(str(body, "content")));
        boolean isAdmin = WebApiHelper.isAdmin(session);
        String currentApproval = lesson.getApprovalStatus() != null ? lesson.getApprovalStatus() : "APPROVED";
        if (isAdmin) {
            if (body.containsKey("isPublished")) lesson.setIsPublished(boolVal(body, "isPublished", lesson.getIsPublished()));
        } else {
            if ("REJECTED".equalsIgnoreCase(currentApproval)) {
                lesson.setApprovalStatus("PENDING");
                lesson.setRejectionReason(null);
                lesson.setIsPublished(false);
            } else if ("APPROVED".equalsIgnoreCase(currentApproval)) {
                if (body.containsKey("isPublished")) lesson.setIsPublished(boolVal(body, "isPublished", lesson.getIsPublished()));
            } else {
                lesson.setIsPublished(false);
            }
        }
        lesson.setUpdatedAt(LocalDateTime.now());
        lessonRepository.save(lesson);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", (!isAdmin && "PENDING".equalsIgnoreCase(lesson.getApprovalStatus()))
                        ? "Đã cập nhật và gửi lại bài học chờ Quản trị viên kiểm duyệt!"
                        : "Đã cập nhật bài học!",
                "lesson", WebApiHelper.toLessonDto(lesson)
        ));
    }

    @DeleteMapping("/lessons/{lessonId}")
    @Transactional
    public ResponseEntity<?> deleteLesson(@PathVariable Long lessonId, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Lesson> lOpt = lessonRepository.findById(lessonId);
        if (lOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học.");

        Long courseId = lOpt.get().getCourseId();
        Course parentCourse = courseId != null ? courseRepository.findById(courseId).orElse(null) : null;
        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, parentCourse != null ? parentCourse.getInstructorId() : null,
                "Bạn không có quyền xóa bài học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;

        lessonRepository.deleteById(lessonId);

        courseRepository.findById(courseId).ifPresent(c -> {
            c.setTotalLessons((int) lessonRepository.countByCourseId(courseId));
            courseRepository.save(c);
        });

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài học!"));
    }

    @PostMapping("/courses/{courseId}/lessons/reorder")
    @Transactional
    public ResponseEntity<?> reorderLessons(@PathVariable Long courseId,
                                            @RequestBody Map<String, Object> body,
                                            HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Course> cOpt = courseRepository.findById(courseId);
        if (cOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học.");
        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, cOpt.get().getInstructorId(), "Bạn không có quyền sắp xếp bài học của khóa học khác.");
        if (ownerDeny != null) return ownerDeny;

        Object rawIds = body.get("lessonIds");
        if (!(rawIds instanceof List<?> list) || list.isEmpty()) {
            return WebApiHelper.badRequest("Danh sách lessonIds không hợp lệ.");
        }

        Map<Long, Lesson> map = new HashMap<>();
        lessonRepository.findByCourseId(courseId).forEach(l -> map.put(l.getId(), l));

        int idx = 1;
        for (Object item : list) {
            Long lid = item instanceof Number n ? n.longValue() : Long.parseLong(item.toString());
            Lesson l = map.get(lid);
            if (l != null) {
                l.setOrderIndex(idx++);
                l.setUpdatedAt(LocalDateTime.now());
                lessonRepository.save(l);
            }
        }

        List<Lesson> updated = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã cập nhật thứ tự bài học!",
                "lessons", updated.stream().map(WebApiHelper::toLessonDto).toList()
        ));
    }

    // ======================= 4. CODING CHALLENGES =======================

    @GetMapping("/challenges")
    public ResponseEntity<?> listChallenges(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        List<Map<String, Object>> items = new ArrayList<>();
        for (CodingChallenge c : codingChallengeService.listAll()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("challenge", c);
            m.put("allowedLanguages", codingChallengeService.getAllowedLanguages(c));
            m.put("stats", codingChallengeService.stats(c));
            items.add(m);
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "challenges", items,
                "courses", courseRepository.findAll().stream().map(WebApiHelper::toCourseDto).toList(),
                "languages", codeRunnerService.describeLanguages()
        ));
    }

    @GetMapping("/challenges/{id}")
    public ResponseEntity<?> getChallengeDetail(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        try {
            CodingChallenge c = codingChallengeService.getOrThrow(id);
            if (!canModifyChallenge(c, session)) {
                return WebApiHelper.forbidden("Bạn không có quyền quản lý bài tập này.");
            }
            Map<String, Object> out = new LinkedHashMap<>();
            out.put("success", true);
            out.put("challenge", c);
            out.put("allowedLanguages", codingChallengeService.getAllowedLanguages(c));
            out.put("starterCodes", codingChallengeService.getStarterCodes(c));
            out.put("testCases", codingChallengeService.getTestCases(c.getId()));
            out.put("stats", codingChallengeService.stats(c));
            return ResponseEntity.ok(out);
        } catch (NoSuchElementException e) {
            return WebApiHelper.notFound(e.getMessage());
        }
    }

    @PostMapping("/challenges")
    public ResponseEntity<?> createChallenge(@RequestBody ChallengeInput input, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        try {
            CodingChallenge c = codingChallengeService.create(input, WebApiHelper.getUserId(session), currentDisplayName(session));
            return ResponseEntity.ok(Map.of("success", true, "id", c.getId(), "message", "Đã tạo bài tập lập trình!"));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PutMapping("/challenges/{id}")
    public ResponseEntity<?> updateChallenge(@PathVariable Long id,
                                             @RequestBody ChallengeInput input,
                                             HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        try {
            CodingChallenge existing = codingChallengeService.getOrThrow(id);
            if (!canModifyChallenge(existing, session)) {
                return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa bài tập này.");
            }
            codingChallengeService.update(id, input);
            return ResponseEntity.ok(Map.of("success", true, "id", id, "message", "Đã cập nhật bài tập lập trình!"));
        } catch (NoSuchElementException e) {
            return WebApiHelper.notFound(e.getMessage());
        } catch (IllegalArgumentException | IllegalStateException e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @DeleteMapping("/challenges/{id}")
    public ResponseEntity<?> deleteChallenge(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        try {
            CodingChallenge existing = codingChallengeService.getOrThrow(id);
            if (!canModifyChallenge(existing, session)) {
                return WebApiHelper.forbidden("Bạn không có quyền xóa bài tập này.");
            }
            codingChallengeService.delete(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài tập lập trình!"));
        } catch (NoSuchElementException e) {
            return WebApiHelper.notFound(e.getMessage());
        }
    }

    @PostMapping("/challenges/{id}/toggle-publish")
    public ResponseEntity<?> toggleChallengePublish(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        try {
            CodingChallenge existing = codingChallengeService.getOrThrow(id);
            if (!canModifyChallenge(existing, session)) {
                return WebApiHelper.forbidden("Bạn không có quyền thay đổi trạng thái bài tập này.");
            }
            CodingChallenge updated = codingChallengeService.togglePublish(id);
            return ResponseEntity.ok(Map.of("success", true, "isPublished", updated.getIsPublished()));
        } catch (NoSuchElementException e) {
            return WebApiHelper.notFound(e.getMessage());
        } catch (IllegalStateException e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @GetMapping("/challenges/{id}/submissions")
    public ResponseEntity<?> listChallengeSubmissions(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        List<CodeSubmission> subs = codeSubmissionRepository.findByChallengeIdOrderByCreatedAtDesc(id);
        return ResponseEntity.ok(Map.of("success", true, "submissions", subs));
    }

    // ======================= 5. QUIZZES =======================

    @GetMapping("/quizzes")
    public ResponseEntity<?> listQuizzes(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        List<MockExam> allExams = mockExamRepository.findAllByOrderByCreatedAtDesc();
        List<Map<String, Object>> quizItems = new ArrayList<>();
        for (MockExam ex : allExams) {
            if (!canModifyExam(ex, session)) continue;
            List<ExamResult> results = examResultRepository.findByExamId(ex.getId());
            double avg = results.stream()
                    .filter(r -> r.getScore() != null)
                    .mapToDouble(r -> r.getScore() / 10.0)
                    .average().orElse(0.0);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("exam", toMockExamDto(ex));
            row.put("attemptCount", results.size());
            row.put("avgScore", Math.round(avg * 10.0) / 10.0);
            quizItems.add(row);
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "quizItems", quizItems,
                "courses", courseRepository.findAll().stream().map(WebApiHelper::toCourseDto).toList()
        ));
    }

    @PostMapping("/quizzes")
    @Transactional
    public ResponseEntity<?> createQuiz(@RequestBody Map<String, Object> body, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        String title = str(body, "title");
        if (title == null || title.isBlank()) {
            return WebApiHelper.badRequest("Tiêu đề bài kiểm tra không được để trống.");
        }
        String type = str(body, "type");
        if (type == null || type.isBlank()) type = "Quiz bài học";
        String category = str(body, "category");

        MockExam exam = new MockExam();
        exam.setTitle(title);
        exam.setDescription(str(body, "description") != null ? str(body, "description") : "");
        exam.setType(type);
        if (category != null && !category.isBlank()) exam.setCategory(category);
        exam.setTotalQuestions(0);
        exam.setDurationMinutes(intVal(body, "durationMinutes", 20));
        exam.setCreatedBy(currentDisplayName(session));
        exam.setCreatedByRole(WebApiHelper.isAdmin(session) ? "ADMIN" : "INSTRUCTOR");
        exam.setIsActive(true);
        mockExamRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã tạo bộ đề trắc nghiệm thành công!",
                "exam", toMockExamDto(exam)
        ));
    }

    @DeleteMapping("/quizzes/{id}")
    @Transactional
    public ResponseEntity<?> deleteQuiz(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty() || !canModifyExam(opt.get(), session)) {
            return WebApiHelper.forbidden("Không tìm thấy bộ đề hoặc bạn không có quyền xóa.");
        }
        List<Question> qs = questionRepository.findByQuizId(id);
        if (!qs.isEmpty()) questionRepository.deleteAll(qs);
        mockExamRepository.deleteById(id);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bộ đề trắc nghiệm thành công!"));
    }

    // ======================= 6. GRADING =======================

    @GetMapping("/grading")
    public ResponseEntity<?> listGrading(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Map<Long, OnlineClassroom> classroomMap = new HashMap<>();
        Map<Long, String> classroomTitles = new HashMap<>();
        onlineClassroomRepository.findAll().forEach(c -> {
            classroomMap.put(c.getId(), c);
            classroomTitles.put(c.getId(), c.getTitle());
        });

        boolean isAdmin = WebApiHelper.isAdmin(session);
        List<ClassroomSubmission> allSubs = new ArrayList<>(classroomSubmissionRepository.findAll().stream()
                .filter(s -> {
                    if (isAdmin) return true;
                    OnlineClassroom cls = s.getClassroomId() != null ? classroomMap.get(s.getClassroomId()) : null;
                    return cls != null && WebApiHelper.canModifyInstructorResource(session, cls.getCreatedByUserId());
                })
                .toList());
        allSubs.sort((a, b) -> {
            if (a.getSubmittedAt() == null) return 1;
            if (b.getSubmittedAt() == null) return -1;
            return b.getSubmittedAt().compareTo(a.getSubmittedAt());
        });

        Map<Long, String> assignmentTitles = new HashMap<>();
        classroomAssignmentRepository.findAll().forEach(a -> assignmentTitles.put(a.getId(), a.getTitle()));

        long pendingCount = allSubs.stream().filter(s -> !"GRADED".equalsIgnoreCase(s.getStatus())).count();
        List<Map<String, Object>> dtos = allSubs.stream()
                .map(s -> toSubmissionDto(s, assignmentTitles, classroomTitles))
                .toList();

        return ResponseEntity.ok(Map.of(
                "success", true,
                "submissions", dtos,
                "pendingCount", pendingCount
        ));
    }

    @PostMapping("/grading/{id}")
    @Transactional
    public ResponseEntity<?> submitGrade(@PathVariable Long id,
                                         @RequestBody Map<String, Object> body,
                                         HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<ClassroomSubmission> opt = classroomSubmissionRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài nộp cần chấm.");

        ClassroomSubmission sub = opt.get();
        OnlineClassroom cls = sub.getClassroomId() != null
                ? onlineClassroomRepository.findById(sub.getClassroomId()).orElse(null) : null;
        var ownerDeny = WebApiHelper.requireInstructorOwnerOrAdmin(
                session, cls != null ? cls.getCreatedByUserId() : null,
                "Bạn không có quyền chấm điểm bài nộp thuộc lớp học của giảng viên khác.");
        if (ownerDeny != null) return ownerDeny;

        Double score = doubleVal(body, "score", null);
        if (score == null || score < 0 || score > 100) {
            return WebApiHelper.badRequest("Điểm số phải từ 0 đến 100.");
        }
        String feedback = str(body, "feedback");

        sub.setScore(score);
        sub.setFeedback(feedback != null ? feedback : "");
        sub.setStatus("GRADED");
        sub.setGradedBy(currentDisplayName(session));
        sub.setGradedAt(LocalDateTime.now());
        classroomSubmissionRepository.save(sub);

        if (sub.getUserId() != null) {
            notificationService.sendNotification(
                    sub.getUserId(),
                    "Bài nộp của bạn đã được chấm điểm (" + score + " điểm)",
                    (feedback != null && !feedback.isBlank() ? "Nhận xét: " + feedback : "Xem chi tiết điểm số trong lớp học."),
                    "COURSE",
                    "/classrooms/" + sub.getClassroomId()
            );
        }

        Map<Long, String> assignmentTitles = new HashMap<>();
        classroomAssignmentRepository.findById(sub.getAssignmentId())
                .ifPresent(a -> assignmentTitles.put(a.getId(), a.getTitle()));
        Map<Long, String> classroomTitles = new HashMap<>();
        onlineClassroomRepository.findById(sub.getClassroomId())
                .ifPresent(c -> classroomTitles.put(c.getId(), c.getTitle()));

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã lưu điểm (" + score + ") và gửi thông báo cho học viên!",
                "submission", toSubmissionDto(sub, assignmentTitles, classroomTitles)
        ));
    }

    // ======================= 7. STUDENTS =======================

    @GetMapping("/students")
    public ResponseEntity<?> listStudents(@RequestParam(value = "search", required = false) String search,
                                          @RequestParam(value = "courseId", required = false) Long courseId,
                                          HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Long instructorId = WebApiHelper.getUserId(session);
        List<Course> courses = courseRepository.findAll().stream()
                .filter(c -> WebApiHelper.isOwner(instructorId, c.getInstructorId()))
                .toList();
        Map<Long, Course> courseMap = new HashMap<>();
        courses.forEach(c -> courseMap.put(c.getId(), c));

        if (courseId != null && !courseMap.containsKey(courseId)) {
            return WebApiHelper.forbidden("Bạn chỉ được xem danh sách học viên thuộc các khóa học do mình phụ trách.");
        }

        Map<Long, User> userMap = new HashMap<>();
        userRepository.findAll().forEach(u -> userMap.put(u.getId(), u));

        List<Enrollment> enrollments = (courseId != null)
                ? enrollmentRepository.findByCourseId(courseId)
                : enrollmentRepository.findAll().stream()
                        .filter(e -> courseMap.containsKey(e.getCourseId()))
                        .toList();

        String kw = search != null ? search.trim().toLowerCase() : "";
        List<Map<String, Object>> studentRows = new ArrayList<>();
        for (Enrollment en : enrollments) {
            User u = userMap.get(en.getUserId());
            Course c = courseMap.get(en.getCourseId());
            if (u == null || c == null) continue;
            if (!kw.isEmpty()) {
                String full = (u.getFullName() != null ? u.getFullName() : "").toLowerCase();
                String uname = (u.getUserName() != null ? u.getUserName() : "").toLowerCase();
                String em = (u.getEmail() != null ? u.getEmail() : "").toLowerCase();
                if (!full.contains(kw) && !uname.contains(kw) && !em.contains(kw)) continue;
            }
            long completed = lessonCompletionRepository.findByUserId(u.getId()).stream()
                    .filter(lc -> c.getId().equals(lc.getCourseId())).count();
            int total = c.getTotalLessons() != null && c.getTotalLessons() > 0 ? c.getTotalLessons() : 1;
            int progressPct = (int) Math.min(100, Math.round((completed * 100.0) / total));

            double avgScore = examResultRepository.findByUserId(u.getId()).stream()
                    .filter(r -> r.getScore() != null)
                    .mapToDouble(r -> r.getScore() / 10.0)
                    .average().orElse(0.0);

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("enrollmentId", en.getId());
            row.put("user", WebApiHelper.toUserDto(u));
            row.put("course", WebApiHelper.toCourseDto(c));
            row.put("completedLessons", completed);
            row.put("totalLessons", c.getTotalLessons() != null ? c.getTotalLessons() : 0);
            row.put("progressPct", progressPct);
            row.put("avgScore", Math.round(avgScore * 10.0) / 10.0);
            row.put("enrolledAt", en.getEnrolledAt());
            studentRows.add(row);
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "courses", courses.stream().map(WebApiHelper::toCourseDto).toList(),
                "studentRows", studentRows
        ));
    }

    @GetMapping("/students/export")
    public ResponseEntity<byte[]> exportStudentsCsv(HttpSession session) {
        Long instructorId = WebApiHelper.getUserId(session);
        if (instructorId == null) {
            return ResponseEntity.status(401).build();
        }
        if (!WebApiHelper.isInstructorOnly(session)) {
            return ResponseEntity.status(403).build();
        }
        Map<Long, Course> courseMap = new HashMap<>();
        courseRepository.findAll().stream()
                .filter(c -> WebApiHelper.isOwner(instructorId, c.getInstructorId()))
                .forEach(c -> courseMap.put(c.getId(), c));
        Map<Long, User> userMap = new HashMap<>();
        userRepository.findAll().forEach(u -> userMap.put(u.getId(), u));

        StringBuilder sb = new StringBuilder("\uFEFFHọ tên,Email,Khóa học,Ngày đăng ký\n");
        for (Enrollment en : enrollmentRepository.findAll()) {
            User u = userMap.get(en.getUserId());
            Course c = courseMap.get(en.getCourseId());
            if (u == null || c == null) continue;
            String name = (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName() : u.getUserName();
            sb.append('"').append((name != null ? name : "").replace("\"", "\"\"")).append("\",");
            sb.append('"').append((u.getEmail() != null ? u.getEmail() : "").replace("\"", "\"\"")).append("\",");
            sb.append('"').append((c.getTitle() != null ? c.getTitle() : "").replace("\"", "\"\"")).append("\",");
            sb.append('"').append(en.getEnrolledAt() != null ? en.getEnrolledAt().toString() : "").append("\"\n");
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"danh_sach_hoc_vien.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(sb.toString().getBytes(StandardCharsets.UTF_8));
    }

    // ======================= 8. Q&A =======================

    @GetMapping("/qna")
    public ResponseEntity<?> listQna(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Map<Long, String> classroomTitles = new HashMap<>();
        onlineClassroomRepository.findAll().forEach(c -> classroomTitles.put(c.getId(), c.getTitle()));

        List<ClassroomQuestion> allQs = classroomQuestionRepository.findAll();
        Map<Long, List<ClassroomQuestion>> repliesMap = new HashMap<>();
        List<ClassroomQuestion> rootQs = new ArrayList<>();
        for (ClassroomQuestion q : allQs) {
            if (q.getParentId() != null) {
                repliesMap.computeIfAbsent(q.getParentId(), k -> new ArrayList<>()).add(q);
            } else {
                rootQs.add(q);
            }
        }
        rootQs.sort((a, b) -> {
            if (a.getCreatedAt() == null) return 1;
            if (b.getCreatedAt() == null) return -1;
            return b.getCreatedAt().compareTo(a.getCreatedAt());
        });

        List<Map<String, Object>> items = new ArrayList<>();
        long unansweredCount = 0;
        for (ClassroomQuestion q : rootQs) {
            List<ClassroomQuestion> reps = repliesMap.getOrDefault(q.getId(), List.of());
            reps = new ArrayList<>(reps);
            reps.sort(Comparator.comparing(ClassroomQuestion::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())));
            if (reps.isEmpty()) unansweredCount++;

            Map<String, Object> dto = toQnaDto(q, classroomTitles);
            dto.put("answered", !reps.isEmpty());
            dto.put("replies", reps.stream().map(r -> toQnaDto(r, classroomTitles)).toList());
            items.add(dto);
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "questions", items,
                "unansweredCount", unansweredCount
        ));
    }

    @PostMapping("/qna/{commentId}/reply")
    @Transactional
    public ResponseEntity<?> replyQna(@PathVariable Long commentId,
                                      @RequestBody Map<String, Object> body,
                                      HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        String content = str(body, "content");
        if (content == null || content.isBlank()) content = str(body, "replyContent");
        if (content == null || content.isBlank()) {
            return WebApiHelper.badRequest("Nội dung trả lời không được để trống.");
        }

        Optional<ClassroomQuestion> parentOpt = classroomQuestionRepository.findById(commentId);
        if (parentOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy câu hỏi cần phản hồi.");
        }
        ClassroomQuestion parent = parentOpt.get();
        Long userId = WebApiHelper.getUserId(session);
        String userName = (String) session.getAttribute("userName");
        String fullName = currentDisplayName(session);
        String role = WebApiHelper.getUserRole(session);

        ClassroomQuestion reply = ClassroomQuestion.builder()
                .classroomId(parent.getClassroomId())
                .parentId(parent.getId())
                .userId(userId)
                .userName(userName)
                .userFullName(fullName)
                .userRole(role)
                .content(content)
                .build();
        classroomQuestionRepository.save(reply);

        if (parent.getUserId() != null) {
            notificationService.sendNotification(
                    parent.getUserId(),
                    "Giảng viên đã trả lời câu hỏi của bạn",
                    content,
                    "COURSE",
                    "/classrooms/" + parent.getClassroomId()
            );
        }

        Map<Long, String> classroomTitles = new HashMap<>();
        onlineClassroomRepository.findById(parent.getClassroomId())
                .ifPresent(c -> classroomTitles.put(c.getId(), c.getTitle()));

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã gửi phản hồi thành công!",
                "reply", toQnaDto(reply, classroomTitles)
        ));
    }

    // ======================= 9. ANNOUNCEMENTS =======================

    @GetMapping("/announcements")
    public ResponseEntity<?> listAnnouncements(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        List<Map<String, Object>> courseDtos = new ArrayList<>();
        for (Course c : courseRepository.findAll()) {
            Map<String, Object> m = WebApiHelper.toCourseDto(c);
            m.put("enrollCount", enrollmentRepository.countByCourseId(c.getId()));
            courseDtos.add(m);
        }

        List<Map<String, Object>> recent = notificationRepository.findAll().stream()
                .filter(n -> "ANNOUNCEMENT".equalsIgnoreCase(n.getType()))
                .sorted((a, b) -> {
                    if (a.getCreatedAt() == null) return 1;
                    if (b.getCreatedAt() == null) return -1;
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .limit(30)
                .map(WebApiHelper::toNotificationDto)
                .toList();

        return ResponseEntity.ok(Map.of(
                "success", true,
                "courses", courseDtos,
                "recentAnnouncements", recent
        ));
    }

    @PostMapping("/announcements")
    @Transactional
    public ResponseEntity<?> sendAnnouncement(@RequestBody Map<String, Object> body, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        String title = str(body, "title");
        String content = str(body, "content");
        if (title == null || title.isBlank() || content == null || content.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.");
        }
        Long courseId = longVal(body, "courseId");
        boolean sendEmail = Boolean.TRUE.equals(boolVal(body, "sendEmail", false));

        Set<Long> targetUserIds = new LinkedHashSet<>();
        if (courseId != null) {
            enrollmentRepository.findByCourseId(courseId).forEach(e -> targetUserIds.add(e.getUserId()));
        } else {
            enrollmentRepository.findAll().forEach(e -> targetUserIds.add(e.getUserId()));
        }

        String link = courseId != null ? "/courses/" + courseId : "/courses";
        int sentCount = 0;
        for (Long uid : targetUserIds) {
            notificationService.sendNotification(uid, title, content, "ANNOUNCEMENT", link);
            if (sendEmail) {
                userRepository.findById(uid).ifPresent(u -> {
                    if (u.getEmail() != null && !u.getEmail().isBlank()) {
                        mailService.sendPlainEmail(u.getEmail(), "[TechEdu Thông báo] " + title, content);
                    }
                });
            }
            sentCount++;
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "sentCount", sentCount,
                "message", "Đã phát thông báo tới " + sentCount + " học viên!"
        ));
    }

    @DeleteMapping("/announcements/{id}")
    @Transactional
    public ResponseEntity<?> deleteAnnouncement(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Notification> opt = notificationRepository.findById(id);
        if (opt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy thông báo.");
        }
        Notification notif = opt.get();
        boolean isOwn = WebApiHelper.isOwner(session, notif.getUserId());
        if (!WebApiHelper.isAdmin(session) && !isOwn) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa thông báo của người dùng khác.");
        }
        notificationRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa thông báo!"));
    }

    // ======================= 10. MOCK EXAMS & QUESTIONS =======================

    @GetMapping("/mock-exams")
    public ResponseEntity<?> listMockExams(HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        List<MockExam> exams;
        if (WebApiHelper.isAdmin(session)) {
            exams = mockExamRepository.findAllByOrderByCreatedAtDesc();
        } else {
            exams = mockExamRepository.findAllByOrderByCreatedAtDesc().stream()
                    .filter(e -> canModifyExam(e, session))
                    .toList();
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "exams", exams.stream().map(e -> toMockExamDto(e, session)).toList(),
                "totalExams", exams.size()
        ));
    }

    @PostMapping("/mock-exams")
    @Transactional
    public ResponseEntity<?> createMockExam(@RequestBody Map<String, Object> body, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        String title = str(body, "title");
        if (title == null || title.isBlank()) {
            return WebApiHelper.badRequest("Tên đề thi không được để trống.");
        }
        String type = str(body, "type");
        if (type == null || type.isBlank()) type = "Đề thi thử";

        MockExam exam = new MockExam();
        exam.setTitle(title);
        exam.setDescription(str(body, "description") != null ? str(body, "description") : "");
        exam.setType(type);
        String category = str(body, "category");
        if (category != null && !category.isBlank()) exam.setCategory(category);
        exam.setTotalQuestions(0);
        exam.setDurationMinutes(intVal(body, "durationMinutes", 60));
        exam.setCreatedBy(currentDisplayName(session));
        exam.setCreatedById(WebApiHelper.getUserId(session));
        exam.setCreatedByRole(WebApiHelper.isAdmin(session) ? "ADMIN" : "INSTRUCTOR");
        exam.setIsActive(true);
        mockExamRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã tạo đề thi: " + title,
                "exam", toMockExamDto(exam, session)
        ));
    }

    @DeleteMapping("/mock-exams/{id}")
    @Transactional
    public ResponseEntity<?> deleteMockExam(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!canModifyExam(opt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa đề thi của người khác.");
        }
        List<Question> qs = questionRepository.findByQuizId(id);
        if (!qs.isEmpty()) questionRepository.deleteAll(qs);
        mockExamRepository.deleteById(id);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa đề thi thành công!"));
    }

    @GetMapping("/mock-exams/{id}/questions")
    public ResponseEntity<?> listMockExamQuestions(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!canModifyExam(opt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền truy cập đề thi này.");
        }

        List<Question> questions = questionRepository.findByQuizId(id);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "exam", toMockExamDto(opt.get(), session),
                "questions", questions.stream().map(this::toQuestionDto).toList()
        ));
    }

    @PostMapping("/mock-exams/{id}/questions")
    @Transactional
    public ResponseEntity<?> addMockExamQuestion(@PathVariable Long id,
                                                 @RequestBody Map<String, Object> body,
                                                 HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!canModifyExam(opt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");
        }

        String questionText = str(body, "questionText");
        String optionA = str(body, "optionA");
        String optionB = str(body, "optionB");
        String correctAnswer = str(body, "correctAnswer");
        if (questionText == null || questionText.isBlank() || optionA == null || optionB == null || correctAnswer == null) {
            return WebApiHelper.badRequest("Vui lòng nhập nội dung câu hỏi, đáp án A, B và đáp án đúng.");
        }

        MockExam exam = opt.get();
        Question q = new Question();
        q.setQuizId(id);
        q.setQuestionText(questionText);
        q.setOptionA(optionA);
        q.setOptionB(optionB);
        String optionC = str(body, "optionC");
        String optionD = str(body, "optionD");
        q.setOptionC(optionC != null && !optionC.isBlank() ? optionC : null);
        q.setOptionD(optionD != null && !optionD.isBlank() ? optionD : null);
        q.setCorrectAnswer(correctAnswer.toUpperCase());
        q.setExplanation(str(body, "explanation"));
        q.setDifficulty(intVal(body, "difficulty", 1));
        q.setCategory(exam.getCategory());
        q.setType("MULTIPLE_CHOICE");
        q.setPoints(1);
        questionRepository.save(q);

        exam.setTotalQuestions(questionRepository.findByQuizId(id).size());
        mockExamRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã thêm câu hỏi thành công!",
                "question", toQuestionDto(q),
                "totalQuestions", exam.getTotalQuestions()
        ));
    }

    @DeleteMapping("/mock-exams/questions/{qId}")
    @Transactional
    public ResponseEntity<?> deleteMockExamQuestion(@PathVariable Long qId, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<Question> qOpt = questionRepository.findById(qId);
        if (qOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");

        Question q = qOpt.get();
        Long examId = q.getQuizId();
        if (examId != null) {
            Optional<MockExam> exOpt = mockExamRepository.findById(examId);
            if (exOpt.isPresent() && !canModifyExam(exOpt.get(), session)) {
                return WebApiHelper.forbidden("Bạn không có quyền xóa câu hỏi trong đề thi này.");
            }
        } else if (!WebApiHelper.isAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Quản trị viên mới có quyền xóa câu hỏi chung trong ngân hàng.");
        }

        questionRepository.deleteById(qId);

        if (examId != null) {
            mockExamRepository.findById(examId).ifPresent(exam -> {
                exam.setTotalQuestions(questionRepository.findByQuizId(examId).size());
                mockExamRepository.save(exam);
            });
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa câu hỏi!"));
    }

    @GetMapping("/mock-exams/{id}/questions/template")
    public ResponseEntity<byte[]> downloadMockExamTemplate(@PathVariable Long id, HttpSession session) {
        if (WebApiHelper.getUserId(session) == null || !WebApiHelper.isInstructorOrAdmin(session)) {
            return ResponseEntity.status(403).build();
        }
        try {
            byte[] bytes = excelQuestionImportService.generateSampleExcelTemplate();
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Mau_Import_Cau_Hoi_Thi_Thu.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/mock-exams/{id}/questions/import/preview")
    public ResponseEntity<?> previewMockExamImport(@PathVariable Long id,
                                                   @RequestParam("file") MultipartFile file,
                                                   HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty() || !canModifyExam(opt.get(), session)) {
            return WebApiHelper.forbidden("Không tìm thấy đề thi hoặc bạn không có quyền!");
        }

        ExcelQuestionImportService.ImportPreviewResult result = excelQuestionImportService.previewFile(file, null);
        if (result.globalError() != null && !result.globalError().isBlank()) {
            return WebApiHelper.badRequest(result.globalError());
        }

        session.setAttribute("INSTRUCTOR_MOCK_EXAM_PREVIEW_" + id, result);

        List<Map<String, Object>> rows = new ArrayList<>();
        if (result.rows() != null) {
            for (var r : result.rows()) {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("rowNum", r.rowNum());
                m.put("content", r.content());
                m.put("optionA", r.optionA());
                m.put("optionB", r.optionB());
                m.put("optionC", r.optionC());
                m.put("optionD", r.optionD());
                m.put("answer", r.answer());
                m.put("topicName", r.topicName());
                m.put("difficultyStr", r.difficultyStr());
                m.put("explanation", r.explanation());
                m.put("error", r.error());
                m.put("hasError", r.hasError());
                rows.add(m);
            }
        }

        Map<String, Object> previewDto = new LinkedHashMap<>();
        previewDto.put("valid", result.valid());
        previewDto.put("totalRows", result.totalRows());
        previewDto.put("validRows", result.validRows());
        previewDto.put("errorRows", result.errorRows());
        previewDto.put("globalError", result.globalError());
        previewDto.put("fileName", file != null ? file.getOriginalFilename() : "");
        previewDto.put("rows", rows);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "exam", toMockExamDto(opt.get()),
                "preview", previewDto
        ));
    }

    @PostMapping("/mock-exams/{id}/questions/import/commit")
    @Transactional
    public ResponseEntity<?> commitMockExamImport(@PathVariable Long id, HttpSession session) {
        var deny = requireInstructor(session);
        if (deny != null) return deny;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty() || !canModifyExam(opt.get(), session)) {
            return WebApiHelper.forbidden("Không tìm thấy đề thi hoặc bạn không có quyền!");
        }

        MockExam exam = opt.get();
        var preview = (ExcelQuestionImportService.ImportPreviewResult) session.getAttribute("INSTRUCTOR_MOCK_EXAM_PREVIEW_" + id);
        if (preview == null || preview.rows() == null) {
            return WebApiHelper.badRequest("Phiên import đã hết hạn, vui lòng tải lại file.");
        }

        List<Question> toSave = new ArrayList<>();
        for (var row : preview.rows()) {
            if (!row.hasError()) {
                Question q = new Question();
                q.setQuizId(id);
                q.setQuestionText(row.content());
                q.setOptionA(row.optionA());
                q.setOptionB(row.optionB());
                q.setOptionC(row.optionC() != null && !row.optionC().isBlank() ? row.optionC() : null);
                q.setOptionD(row.optionD() != null && !row.optionD().isBlank() ? row.optionD() : null);
                q.setCorrectAnswer(row.answer() != null && !row.answer().isBlank() ? row.answer() : "A");
                q.setExplanation(row.explanation());
                q.setType("MULTIPLE_CHOICE");
                q.setPoints(1);
                q.setCategory(exam.getCategory());
                int diff = 1;
                if ("Trung bình".equalsIgnoreCase(row.difficultyStr()) || "Medium".equalsIgnoreCase(row.difficultyStr())) diff = 2;
                else if ("Khó".equalsIgnoreCase(row.difficultyStr()) || "Hard".equalsIgnoreCase(row.difficultyStr())) diff = 3;
                q.setDifficulty(diff);
                toSave.add(q);
            }
        }

        if (!toSave.isEmpty()) {
            questionRepository.saveAll(toSave);
            exam.setTotalQuestions(questionRepository.findByQuizId(id).size());
            mockExamRepository.save(exam);
        }

        session.removeAttribute("INSTRUCTOR_MOCK_EXAM_PREVIEW_" + id);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "importedCount", toSave.size(),
                "message", "Đã nhập thành công " + toSave.size() + " câu hỏi trắc nghiệm từ file Excel!"
        ));
    }
}
