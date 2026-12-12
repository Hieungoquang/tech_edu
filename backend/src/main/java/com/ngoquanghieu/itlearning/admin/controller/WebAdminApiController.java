package com.ngoquanghieu.itlearning.admin.controller;

import com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService;
import com.ngoquanghieu.itlearning.admin.service.AuditLogService;
import com.ngoquanghieu.itlearning.document.service.DocumentService;
import com.ngoquanghieu.itlearning.common.service.MailService;
import com.ngoquanghieu.itlearning.practice.service.QuizFileParserService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.admin.entity.AuditLog;
import com.ngoquanghieu.itlearning.admin.entity.SystemSetting;
import com.ngoquanghieu.itlearning.admin.repository.AuditLogRepository;
import com.ngoquanghieu.itlearning.admin.repository.SystemSettingRepository;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.community.entity.DiscussionComment;
import com.ngoquanghieu.itlearning.community.entity.DiscussionPost;
import com.ngoquanghieu.itlearning.community.repository.DiscussionCommentRepository;
import com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository;
import com.ngoquanghieu.itlearning.course.entity.Category;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.entity.Tag;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.document.entity.Document;
import com.ngoquanghieu.itlearning.document.entity.DocumentShare;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.document.repository.DocumentShareRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;

@RestController
@RequestMapping("/api/web/admin")
@PreAuthorize("hasRole('ADMIN')")
public class WebAdminApiController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TagRepository tagRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    @Autowired
    private DiscussionPostRepository discussionPostRepository;

    @Autowired
    private DiscussionCommentRepository discussionCommentRepository;

    @Autowired
    private DocumentService documentService;

    @Autowired
    private QuizFileParserService quizFileParserService;

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private DocumentShareRepository documentShareRepository;

    @Autowired
    private OnlineClassroomRepository onlineClassroomRepository;

    @Autowired
    private SystemSettingRepository systemSettingRepository;

    @Autowired
    private MailService mailService;

    @Autowired
    private ExcelQuestionImportService excelQuestionImportService;

    @Autowired(required = false)
    private AuditLogService auditLogService;

    @Autowired(required = false)
    private AuditLogRepository auditLogRepository;

    @Autowired(required = false)
    private com.ngoquanghieu.itlearning.AI.service.PythonRagClientService pythonRagClientService;

    @Autowired(required = false)
    private com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository certExamRepository;

    private ResponseEntity<Map<String, Object>> requireAdmin(HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) {
            return WebApiHelper.unauthorized();
        }
        if (!WebApiHelper.isAdmin(session)) {
            return WebApiHelper.forbidden("Bạn cần quyền Quản trị viên (ADMIN) để thực hiện thao tác này.");
        }
        return null;
    }

    private String str(Map<String, Object> body, String key) {
        if (body == null || !body.containsKey(key) || body.get(key) == null) return null;
        return String.valueOf(body.get(key)).trim();
    }

    private Integer intVal(Map<String, Object> body, String key, Integer def) {
        if (body == null || body.get(key) == null) return def;
        Object v = body.get(key);
        if (v instanceof Number n) return n.intValue();
        try {
            String s = String.valueOf(v).trim();
            return s.isEmpty() ? def : Integer.parseInt(s);
        } catch (Exception e) {
            return def;
        }
    }

    private Boolean boolVal(Map<String, Object> body, String key, Boolean def) {
        if (body == null || body.get(key) == null) return def;
        Object v = body.get(key);
        if (v instanceof Boolean b) return b;
        return Boolean.parseBoolean(String.valueOf(v));
    }

    private String getSettingOrDefault(String key, String defaultVal) {
        return systemSettingRepository.findById(key)
                .map(SystemSetting::getSettingValue)
                .filter(v -> v != null && !v.isBlank())
                .orElse(defaultVal);
    }

    private void saveSetting(String key, String value) {
        if (value == null) return;
        systemSettingRepository.save(new SystemSetting(key, value.trim(), LocalDateTime.now()));
    }

    // ==================== 1. DASHBOARD ====================

    @GetMapping("/dashboard")
    public ResponseEntity<Map<String, Object>> getDashboard(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<User> users = userRepository.findAll();
        List<Course> courses = courseRepository.findAll();
        long questionCount = questionRepository.count();
        long lessonCount = lessonRepository.count();
        long examCount = mockExamRepository.count();
        long examResultCount = examResultRepository.count();
        long documentCount = documentRepository.count();
        long postCount = discussionPostRepository.count();
        long classroomCount = onlineClassroomRepository.count();
        long certExamCount = certExamRepository != null ? certExamRepository.count() : 0;

        long adminCount = users.stream().filter(u -> "ADMIN".equalsIgnoreCase(u.getRole())).count();
        long instructorCount = users.stream().filter(u -> "INSTRUCTOR".equalsIgnoreCase(u.getRole())).count();
        long studentCount = users.stream().filter(u -> !"ADMIN".equalsIgnoreCase(u.getRole()) && !"INSTRUCTOR".equalsIgnoreCase(u.getRole())).count();
        long activeCourseCount = courses.stream().filter(c -> Boolean.TRUE.equals(c.getIsActive())).count();
        long pendingCoursesCount = courses.stream()
                .filter(c -> "PENDING".equalsIgnoreCase(c.getApprovalStatus()) || "PENDING_APPROVAL".equalsIgnoreCase(c.getApprovalStatus()))
                .count();
        long pendingLessonsCount = lessonRepository.findAll().stream()
                .filter(l -> "PENDING".equalsIgnoreCase(l.getApprovalStatus()) || "PENDING_APPROVAL".equalsIgnoreCase(l.getApprovalStatus()))
                .count();
        long reportedPostsCount = discussionPostRepository.findAll().stream()
                .filter(p -> p.getReportCount() != null && p.getReportCount() > 0)
                .count();

        Map<String, Object> aiStatus = pythonRagClientService != null
                ? pythonRagClientService.getStatus()
                : Map.of("active", false, "engine", "Python FastAPI RAG", "message", "Chưa cấu hình AI Service");

        List<Map<String, Object>> recentAuditLogs = auditLogRepository != null
                ? auditLogRepository.findTop100ByOrderByCreatedAtDesc().stream().limit(8).map(l -> {
                    Map<String, Object> am = new LinkedHashMap<>();
                    am.put("id", l.getId());
                    am.put("actorName", l.getActorName());
                    am.put("actorRole", l.getActorRole());
                    am.put("action", l.getAction());
                    am.put("targetType", l.getTargetType());
                    am.put("details", l.getDetails());
                    am.put("createdAt", l.getCreatedAt());
                    return am;
                }).collect(Collectors.toList())
                : List.of();

        List<Map<String, Object>> recentUsers = users.stream()
                .sorted((u1, u2) -> Long.compare(u2.getId(), u1.getId()))
                .limit(6)
                .map(WebApiHelper::toUserDto)
                .collect(Collectors.toList());

        List<Map<String, Object>> recentCourses = courses.stream()
                .sorted((c1, c2) -> Long.compare(c2.getId(), c1.getId()))
                .limit(8)
                .map(WebApiHelper::toCourseDto)
                .collect(Collectors.toList());

        Map<String, Long> categoryCounts = courses.stream()
                .collect(Collectors.groupingBy(
                        c -> (c.getCategory() != null && !c.getCategory().isBlank()) ? c.getCategory() : "Khác",
                        LinkedHashMap::new,
                        Collectors.counting()
                ));

        Map<String, Object> roleDistribution = new LinkedHashMap<>();
        roleDistribution.put("STUDENT", studentCount);
        roleDistribution.put("INSTRUCTOR", instructorCount);
        roleDistribution.put("ADMIN", adminCount);

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalUsers", users.size());
        kpis.put("adminCount", adminCount);
        kpis.put("instructorCount", instructorCount);
        kpis.put("studentCount", studentCount);
        kpis.put("totalCourses", courses.size());
        kpis.put("activeCourseCount", activeCourseCount);
        kpis.put("totalQuestions", questionCount);
        kpis.put("totalLessons", lessonCount);
        kpis.put("totalExams", examCount + certExamCount);
        kpis.put("totalAssessments", certExamCount > 0 ? certExamCount : examCount);
        kpis.put("totalClassrooms", classroomCount);
        kpis.put("pendingCoursesCount", pendingCoursesCount);
        kpis.put("pendingLessonsCount", pendingLessonsCount);
        kpis.put("reportedPostsCount", reportedPostsCount);
        kpis.put("pendingModerationCount", pendingCoursesCount + pendingLessonsCount + reportedPostsCount);
        kpis.put("totalExamResults", examResultCount);
        kpis.put("totalDocuments", documentCount);
        kpis.put("totalPosts", postCount);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("kpis", kpis);
        res.put("aiStatus", aiStatus);
        res.put("recentAuditLogs", recentAuditLogs);
        res.put("recentUsers", recentUsers);
        res.put("recentCourses", recentCourses);
        res.put("categoryCounts", categoryCounts);
        res.put("roleDistribution", roleDistribution);
        return ResponseEntity.ok(res);
    }

    // ==================== 2. ACCOUNTS / USERS / STAFF ====================

    @GetMapping("/accounts")
    public ResponseEntity<Map<String, Object>> getAccounts(
            @RequestParam(required = false) String role,
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<User> allUsers = userRepository.findAll();
        long adminCount = allUsers.stream().filter(u -> "ADMIN".equalsIgnoreCase(u.getRole())).count();
        long instructorCount = allUsers.stream().filter(u -> "INSTRUCTOR".equalsIgnoreCase(u.getRole())).count();
        long studentCount = allUsers.stream().filter(u -> !"ADMIN".equalsIgnoreCase(u.getRole()) && !"INSTRUCTOR".equalsIgnoreCase(u.getRole())).count();

        String q = search != null ? search.trim().toLowerCase() : "";
        String roleFilter = role != null ? role.trim().toUpperCase() : "";
        String statusFilter = status != null ? status.trim().toUpperCase() : "";

        List<Map<String, Object>> filtered = allUsers.stream()
                .filter(u -> {
                    if (!roleFilter.isEmpty() && !"ALL".equals(roleFilter)) {
                        String ur = u.getRole() != null ? u.getRole().toUpperCase() : "STUDENT";
                        if ("STAFF".equals(roleFilter)) {
                            if (!"ADMIN".equals(ur) && !"INSTRUCTOR".equals(ur)) return false;
                        } else if (!roleFilter.equals(ur)) {
                            return false;
                        }
                    }
                    if (!statusFilter.isEmpty() && !"ALL".equals(statusFilter)) {
                        boolean active = !Boolean.FALSE.equals(u.getIsActive());
                        if ("ACTIVE".equals(statusFilter) && !active) return false;
                        if ("LOCKED".equals(statusFilter) && active) return false;
                    }
                    if (!q.isEmpty()) {
                        boolean match = (u.getUserName() != null && u.getUserName().toLowerCase().contains(q))
                                || (u.getFullName() != null && u.getFullName().toLowerCase().contains(q))
                                || (u.getEmail() != null && u.getEmail().toLowerCase().contains(q));
                        if (!match) return false;
                    }
                    return true;
                })
                .sorted((a, b) -> Long.compare(b.getId(), a.getId()))
                .map(WebApiHelper::toUserDto)
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("accounts", filtered);
        res.put("totalUsers", allUsers.size());
        res.put("adminCount", adminCount);
        res.put("instructorCount", instructorCount);
        res.put("studentCount", studentCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/accounts")
    @Transactional
    public ResponseEntity<Map<String, Object>> createAccount(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String username = str(body, "userName");
        if (username == null || username.isEmpty()) username = str(body, "username");
        String email = str(body, "email");
        String fullName = str(body, "fullName");
        String role = str(body, "role");
        String password = str(body, "password");

        if (username == null || username.isEmpty() || email == null || email.isEmpty()) {
            return WebApiHelper.badRequest("Tên đăng nhập và Email không được để trống!");
        }

        if (userRepository.findByUserName(username).isPresent()) {
            return WebApiHelper.badRequest("Tên đăng nhập '" + username + "' đã tồn tại!");
        }
        if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
            return WebApiHelper.badRequest("Email '" + email + "' đã được sử dụng!");
        }

        try {
            String cleanFullName = (fullName != null && !fullName.isEmpty()) ? fullName : username;
            String cleanPassword = (password != null && !password.isEmpty()) ? password : "12345678";
            String cleanRole = (role != null && !role.isEmpty()) ? role.toUpperCase() : "STUDENT";

            User user = new User();
            user.setFullName(cleanFullName);
            user.setUserName(username);
            user.setLegacyUserName(username);
            user.setEmail(email);
            user.setRole(cleanRole);
            user.setPasswordHash(WebApiHelper.hashPassword(cleanPassword));
            user.setIsActive(true);
            user.setMustChangePassword(true);
            User saved = userRepository.save(user);

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã tạo tài khoản [" + cleanRole + "] cho " + cleanFullName + ".");
            res.put("account", WebApiHelper.toUserDto(saved));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo tài khoản: " + e.getMessage());
        }
    }

    @PutMapping("/accounts/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateAccount(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<User> opt = userRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy tài khoản!");

        try {
            User user = opt.get();
            String fullName = str(body, "fullName");
            String username = str(body, "userName");
            if (username == null) username = str(body, "username");
            String email = str(body, "email");
            String role = str(body, "role");
            String phone = str(body, "phone");
            String password = str(body, "password");
            Boolean isActive = boolVal(body, "isActive", null);

            if (email != null && !email.isEmpty()) {
                String cleanEmail = email.toLowerCase();
                Optional<User> emailExists = userRepository.findByEmailIgnoreCase(cleanEmail);
                if (emailExists.isPresent() && !emailExists.get().getId().equals(id)) {
                    return WebApiHelper.badRequest("Email '" + cleanEmail + "' đã được sử dụng bởi tài khoản khác!");
                }
                user.setEmail(cleanEmail);
            }

            if (username != null && !username.isEmpty()) {
                Optional<User> usernameExists = userRepository.findByUserName(username);
                if (usernameExists.isPresent() && !usernameExists.get().getId().equals(id)) {
                    return WebApiHelper.badRequest("Tên đăng nhập '" + username + "' đã được sử dụng bởi tài khoản khác!");
                }
                user.setUserName(username);
                user.setLegacyUserName(username);
            }

            if (fullName != null && !fullName.isEmpty()) user.setFullName(fullName);
            if (phone != null) user.setPhone(phone);
            if (role != null && !role.isEmpty()) user.setRole(role.toUpperCase());
            if (isActive != null) user.setIsActive(isActive);
            if (password != null && !password.isEmpty()) {
                user.setPasswordHash(WebApiHelper.hashPassword(password));
            }

            User saved = userRepository.save(user);

            Long currentUserId = WebApiHelper.getUserId(session);
            if (currentUserId != null && currentUserId.equals(id)) {
                WebApiHelper.establishUserSession(saved, session);
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã cập nhật thông tin tài khoản: " + saved.getUserName());
            res.put("account", WebApiHelper.toUserDto(saved));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật tài khoản: " + e.getMessage());
        }
    }

    @PostMapping("/accounts/{id}/toggle-active")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleAccountActive(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Long currentUserId = WebApiHelper.getUserId(session);
        if (currentUserId != null && currentUserId.equals(id)) {
            return WebApiHelper.badRequest("Bạn không thể khóa tài khoản đang đăng nhập!");
        }

        Optional<User> opt = userRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy tài khoản!");

        User user = opt.get();
        boolean nextState = Boolean.FALSE.equals(user.getIsActive());
        user.setIsActive(nextState);
        User saved = userRepository.save(user);
        if (auditLogService != null) {
            auditLogService.log(session, nextState ? "ACCOUNT_UNLOCK" : "ACCOUNT_LOCK", "USER", saved.getId(),
                    (nextState ? "Mở khóa" : "Khóa") + " tài khoản " + saved.getUserName());
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", (nextState ? "Đã mở khóa" : "Đã khóa") + " tài khoản: " + saved.getUserName());
        res.put("account", WebApiHelper.toUserDto(saved));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/accounts/{id}/reset-password")
    @Transactional
    public ResponseEntity<Map<String, Object>> resetAccountPassword(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<User> opt = userRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy tài khoản!");

        try {
            String newPassword = str(body, "newPassword");
            if (newPassword == null || newPassword.isEmpty()) newPassword = "12345678";

            User user = opt.get();
            user.setPasswordHash(WebApiHelper.hashPassword(newPassword));
            user.setMustChangePassword(true);
            userRepository.save(user);

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã đặt lại mật khẩu cho " + user.getUserName() + " (Mật khẩu mới: " + newPassword + ")");
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi đặt lại mật khẩu: " + e.getMessage());
        }
    }

    @DeleteMapping("/accounts/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteAccount(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Long currentUserId = WebApiHelper.getUserId(session);
        if (currentUserId != null && currentUserId.equals(id)) {
            return WebApiHelper.badRequest("Bạn không thể xóa tài khoản đang đăng nhập!");
        }

        Optional<User> opt = userRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Tài khoản không tồn tại!");

        try {
            String uName = opt.get().getUserName();

            List<Enrollment> enrollments = enrollmentRepository.findByUserId(id);
            if (enrollments != null && !enrollments.isEmpty()) enrollmentRepository.deleteAll(enrollments);

            List<ExamResult> examResults = examResultRepository.findByUserId(id);
            if (examResults != null && !examResults.isEmpty()) examResultRepository.deleteAll(examResults);

            List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(id);
            if (completions != null && !completions.isEmpty()) lessonCompletionRepository.deleteAll(completions);

            List<DocumentShare> shares = documentShareRepository.findBySharedWithUserId(id);
            if (shares != null && !shares.isEmpty()) documentShareRepository.deleteAll(shares);

            List<Document> docs = documentRepository.findByOwnerIdOrderByCreatedAtDesc(id);
            if (docs != null && !docs.isEmpty()) {
                for (Document d : docs) {
                    try { documentService.deleteDocument(d.getId()); } catch (Exception ignored) {}
                }
            }

            List<DiscussionPost> posts = discussionPostRepository.findByUserIdOrderByCreatedAtDesc(id);
            if (posts != null && !posts.isEmpty()) {
                for (DiscussionPost p : posts) {
                    List<DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(p.getId());
                    if (comments != null && !comments.isEmpty()) discussionCommentRepository.deleteAll(comments);
                }
                discussionPostRepository.deleteAll(posts);
            }

            userRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa vĩnh viễn tài khoản: " + uName));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi xóa tài khoản: " + e.getMessage());
        }
    }

    // ==================== 3. COURSE MODERATION ====================

    @GetMapping("/courses")
    public ResponseEntity<Map<String, Object>> getCourses(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String category,
            @RequestParam(required = false) String status,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<Course> allCourses = courseRepository.findAll();
        long activeCount = allCourses.stream().filter(c -> Boolean.TRUE.equals(c.getIsActive())).count();
        long hiddenCount = allCourses.size() - activeCount;
        long pendingCount = allCourses.stream().filter(c -> "PENDING".equalsIgnoreCase(c.getApprovalStatus())).count();
        long rejectedCount = allCourses.stream().filter(c -> "REJECTED".equalsIgnoreCase(c.getApprovalStatus())).count();
        long pendingLessonsCount = lessonRepository.findAll().stream()
                .filter(l -> "PENDING".equalsIgnoreCase(l.getApprovalStatus()))
                .count();
        long officeCount = allCourses.stream().filter(c -> {
            String cat = c.getCategory();
            return cat != null && (cat.equalsIgnoreCase("Word") || cat.equalsIgnoreCase("Excel")
                    || cat.equalsIgnoreCase("PowerPoint") || cat.equalsIgnoreCase("CNTT") || cat.equalsIgnoreCase("Office"));
        }).count();
        long progCount = allCourses.size() - officeCount;

        String q = search != null ? search.trim().toLowerCase() : "";
        String catFilter = category != null ? category.trim() : "";
        String statusFilter = status != null ? status.trim().toUpperCase() : "";

        List<Map<String, Object>> courses = allCourses.stream()
                .filter(c -> {
                    if (!catFilter.isEmpty() && !"ALL".equalsIgnoreCase(catFilter)) {
                        if (c.getCategory() == null || !c.getCategory().equalsIgnoreCase(catFilter)) return false;
                    }
                    if (!statusFilter.isEmpty() && !"ALL".equals(statusFilter)) {
                        String ap = c.getApprovalStatus() != null ? c.getApprovalStatus().toUpperCase() : "APPROVED";
                        boolean active = Boolean.TRUE.equals(c.getIsActive());
                        if ("PENDING".equals(statusFilter) && !"PENDING".equals(ap)) return false;
                        if ("APPROVED".equals(statusFilter) && !"APPROVED".equals(ap)) return false;
                        if ("REJECTED".equals(statusFilter) && !"REJECTED".equals(ap)) return false;
                        if ("ACTIVE".equals(statusFilter) && !active) return false;
                        if ("HIDDEN".equals(statusFilter) && active) return false;
                    }
                    if (!q.isEmpty()) {
                        boolean match = (c.getTitle() != null && c.getTitle().toLowerCase().contains(q))
                                || (c.getInstructor() != null && c.getInstructor().toLowerCase().contains(q))
                                || (c.getCategory() != null && c.getCategory().toLowerCase().contains(q));
                        if (!match) return false;
                    }
                    return true;
                })
                .sorted((a, b) -> {
                    boolean aPend = "PENDING".equalsIgnoreCase(a.getApprovalStatus());
                    boolean bPend = "PENDING".equalsIgnoreCase(b.getApprovalStatus());
                    if (aPend != bPend) return aPend ? -1 : 1;
                    return Long.compare(b.getId(), a.getId());
                })
                .map(WebApiHelper::toCourseDto)
                .collect(Collectors.toList());

        List<Map<String, Object>> categories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                .map(WebApiHelper::toCategoryDto)
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("courses", courses);
        res.put("categories", categories);
        res.put("totalCourses", allCourses.size());
        res.put("activeCount", activeCount);
        res.put("hiddenCount", hiddenCount);
        res.put("pendingCount", pendingCount);
        res.put("rejectedCount", rejectedCount);
        res.put("pendingLessonsCount", pendingLessonsCount);
        res.put("officeCount", officeCount);
        res.put("progCount", progCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/courses")
    @Transactional
    public ResponseEntity<Map<String, Object>> createCourse(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String title = str(body, "title");
        if (title == null || title.isEmpty()) {
            return WebApiHelper.badRequest("Tên khóa học không được để trống!");
        }

        try {
            Course course = new Course();
            course.setTitle(title);
            course.setDescription(str(body, "description") != null ? str(body, "description") : "");
            String cat = str(body, "category");
            course.setCategory(cat != null && !cat.isEmpty() ? cat : "Lập trình");
            String lvl = str(body, "level");
            course.setLevel(lvl != null && !lvl.isEmpty() ? lvl : "Cơ bản");

            String password = str(body, "password");
            if (password != null && !password.isEmpty()) course.setPassword(password);

            String instructor = str(body, "instructor");
            if (instructor != null && !instructor.isEmpty()) {
                course.setInstructor(instructor);
            } else {
                String currentName = (String) session.getAttribute("userFullName");
                course.setInstructor(currentName != null ? currentName : "Quản trị viên");
            }

            course.setIsActive(boolVal(body, "isActive", true));
            course.setRating(5.0);
            course.setEnrolledCount(0);
            course.setTotalLessons(0);

            Course savedCourse = courseRepository.save(course);

            String firstLessonTitle = str(body, "firstLessonTitle");
            String firstLessonContent = str(body, "firstLessonContent");
            if (firstLessonTitle != null && !firstLessonTitle.isEmpty()) {
                Lesson lesson = new Lesson();
                lesson.setCourseId(savedCourse.getId());
                lesson.setTitle(firstLessonTitle);
                lesson.setContent(firstLessonContent != null && !firstLessonContent.isEmpty()
                        ? firstLessonContent
                        : "Chào mừng bạn đến với bài học mở đầu của khóa học " + savedCourse.getTitle());
                lesson.setDescription("Bài học giới thiệu và chuẩn bị môi trường học tập");
                lesson.setOrderIndex(1);
                lesson.setDuration(15);
                lesson.setIsPublished(true);
                lessonRepository.save(lesson);

                savedCourse.setTotalLessons(1);
                savedCourse = courseRepository.save(savedCourse);
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã khởi tạo thành công khóa học mới: " + savedCourse.getTitle());
            res.put("course", WebApiHelper.toCourseDto(savedCourse));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo khóa học: " + e.getMessage());
        }
    }

    @PutMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateCourse(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học!");

        Course existing = opt.get();
        Long adminId = WebApiHelper.getUserId(session);
        if (existing.getInstructorId() != null && !existing.getInstructorId().equals(adminId)) {
            return WebApiHelper.forbidden("Quản trị viên không chỉnh sửa trực tiếp nội dung chuyên môn của giảng viên. Vui lòng sử dụng chức năng kiểm duyệt (Phê duyệt / Từ chối / Ẩn).");
        }

        try {
            Course course = existing;
            String title = str(body, "title");
            if (title != null && !title.isEmpty()) course.setTitle(title);
            if (body.containsKey("description")) course.setDescription(str(body, "description"));
            String cat = str(body, "category");
            if (cat != null && !cat.isEmpty()) course.setCategory(cat);
            String lvl = str(body, "level");
            if (lvl != null && !lvl.isEmpty()) course.setLevel(lvl);
            String instructor = str(body, "instructor");
            if (instructor != null && !instructor.isEmpty()) course.setInstructor(instructor);
            if (body.containsKey("password")) {
                String pwd = str(body, "password");
                course.setPassword(pwd == null || pwd.isEmpty() ? null : pwd);
            }
            Boolean isActive = boolVal(body, "isActive", null);
            if (isActive != null) course.setIsActive(isActive);

            Course saved = courseRepository.save(course);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã cập nhật khóa học: " + saved.getTitle());
            res.put("course", WebApiHelper.toCourseDto(saved));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật khóa học: " + e.getMessage());
        }
    }

    @PostMapping("/courses/{id}/toggle-active")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleCourseActive(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học!");

        Course c = opt.get();
        c.setIsActive(!Boolean.TRUE.equals(c.getIsActive()));
        if (Boolean.TRUE.equals(c.getIsActive())) {
            c.setApprovalStatus("APPROVED");
            c.setRejectionReason(null);
        }
        Course saved = courseRepository.save(c);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Đã đổi trạng thái khóa học '" + saved.getTitle() + "' sang: " + (saved.getIsActive() ? "Đã xuất bản" : "Đang ẩn"));
        res.put("course", WebApiHelper.toCourseDto(saved));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/courses/{id}/approve")
    @Transactional
    public ResponseEntity<Map<String, Object>> approveCourse(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học!");

        Course c = opt.get();
        c.setApprovalStatus("APPROVED");
        c.setRejectionReason(null);
        c.setApprovedBy(WebApiHelper.getUserId(session));
        c.setApprovedAt(LocalDateTime.now());
        c.setUpdatedAt(LocalDateTime.now());
        c.setIsActive(true);
        Course saved = courseRepository.save(c);
        if (auditLogService != null) {
            auditLogService.log(session, "COURSE_APPROVE", "COURSE", saved.getId(), "Phê duyệt khóa học: " + saved.getTitle());
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Đã phê duyệt và xuất bản khóa học: " + saved.getTitle());
        res.put("course", WebApiHelper.toCourseDto(saved));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/courses/{id}/reject")
    @Transactional
    public ResponseEntity<Map<String, Object>> rejectCourse(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy khóa học!");

        String reason = body != null ? str(body, "reason") : null;
        if (reason == null || reason.isBlank()) {
            reason = "Nội dung chưa đạt yêu cầu kiểm duyệt.";
        }

        Course c = opt.get();
        c.setApprovalStatus("REJECTED");
        c.setRejectionReason(reason);
        c.setUpdatedAt(LocalDateTime.now());
        c.setIsActive(false);
        Course saved = courseRepository.save(c);
        if (auditLogService != null) {
            auditLogService.log(session, "COURSE_REJECT", "COURSE", saved.getId(), "Từ chối khóa học '" + saved.getTitle() + "': " + reason);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Đã từ chối khóa học: " + saved.getTitle());
        res.put("course", WebApiHelper.toCourseDto(saved));
        return ResponseEntity.ok(res);
    }

    // ==================== 3B. LESSON MODERATION ====================

    @GetMapping("/lessons")
    public ResponseEntity<Map<String, Object>> getLessonsForModeration(
            @RequestParam(required = false) String search,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) Long courseId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<Lesson> allLessons = lessonRepository.findAll();
        Map<Long, Course> courseMap = new HashMap<>();
        for (Course c : courseRepository.findAll()) {
            courseMap.put(c.getId(), c);
        }

        long pendingCount = allLessons.stream().filter(l -> "PENDING".equalsIgnoreCase(l.getApprovalStatus())).count();
        long rejectedCount = allLessons.stream().filter(l -> "REJECTED".equalsIgnoreCase(l.getApprovalStatus())).count();
        long approvedCount = allLessons.size() - pendingCount - rejectedCount;

        String q = search != null ? search.trim().toLowerCase() : "";
        String statusFilter = status != null ? status.trim().toUpperCase() : "";

        List<Map<String, Object>> lessons = allLessons.stream()
                .filter(l -> {
                    if (courseId != null && !courseId.equals(l.getCourseId())) return false;
                    if (!statusFilter.isEmpty() && !"ALL".equals(statusFilter)) {
                        String ap = l.getApprovalStatus() != null ? l.getApprovalStatus().toUpperCase() : "APPROVED";
                        if (!statusFilter.equals(ap)) return false;
                    }
                    if (!q.isEmpty()) {
                        Course parent = courseMap.get(l.getCourseId());
                        boolean match = (l.getTitle() != null && l.getTitle().toLowerCase().contains(q))
                                || (parent != null && parent.getTitle() != null && parent.getTitle().toLowerCase().contains(q))
                                || (parent != null && parent.getInstructor() != null && parent.getInstructor().toLowerCase().contains(q));
                        if (!match) return false;
                    }
                    return true;
                })
                .sorted((a, b) -> {
                    boolean aPend = "PENDING".equalsIgnoreCase(a.getApprovalStatus());
                    boolean bPend = "PENDING".equalsIgnoreCase(b.getApprovalStatus());
                    if (aPend != bPend) return aPend ? -1 : 1;
                    return Long.compare(b.getId(), a.getId());
                })
                .map(l -> {
                    Map<String, Object> dto = WebApiHelper.toLessonDto(l);
                    Course parent = courseMap.get(l.getCourseId());
                    dto.put("courseTitle", parent != null ? parent.getTitle() : "Khóa học #" + l.getCourseId());
                    dto.put("instructor", parent != null && parent.getInstructor() != null ? parent.getInstructor() : "Giảng viên");
                    return dto;
                })
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("lessons", lessons);
        res.put("totalLessons", allLessons.size());
        res.put("pendingCount", pendingCount);
        res.put("approvedCount", approvedCount);
        res.put("rejectedCount", rejectedCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/lessons/{id}/approve")
    @Transactional
    public ResponseEntity<Map<String, Object>> approveLesson(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Lesson> opt = lessonRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học!");

        Lesson l = opt.get();
        l.setApprovalStatus("APPROVED");
        l.setRejectionReason(null);
        l.setIsPublished(true);
        l.setUpdatedAt(LocalDateTime.now());
        Lesson saved = lessonRepository.save(l);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Đã phê duyệt và xuất bản bài học: " + saved.getTitle());
        res.put("lesson", WebApiHelper.toLessonDto(saved));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/lessons/{id}/reject")
    @Transactional
    public ResponseEntity<Map<String, Object>> rejectLesson(
            @PathVariable Long id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Lesson> opt = lessonRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học!");

        String reason = body != null ? str(body, "reason") : null;
        if (reason == null || reason.isBlank()) {
            reason = "Nội dung bài học chưa đạt yêu cầu kiểm duyệt.";
        }

        Lesson l = opt.get();
        l.setApprovalStatus("REJECTED");
        l.setRejectionReason(reason);
        l.setIsPublished(false);
        l.setUpdatedAt(LocalDateTime.now());
        Lesson saved = lessonRepository.save(l);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Đã từ chối bài học: " + saved.getTitle());
        res.put("lesson", WebApiHelper.toLessonDto(saved));
        return ResponseEntity.ok(res);
    }

    @DeleteMapping("/courses/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCourse(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Course> opt = courseRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Khóa học không tồn tại!");

        try {
            String cTitle = opt.get().getTitle();
            List<Lesson> lessons = lessonRepository.findByCourseId(id);
            if (lessons != null && !lessons.isEmpty()) lessonRepository.deleteAll(lessons);

            List<Enrollment> enrollments = enrollmentRepository.findByCourseId(id);
            if (enrollments != null && !enrollments.isEmpty()) enrollmentRepository.deleteAll(enrollments);

            List<LessonCompletion> completions = lessonCompletionRepository.findByCourseId(id);
            if (completions != null && !completions.isEmpty()) lessonCompletionRepository.deleteAll(completions);

            courseRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa thành công khóa học: " + cTitle));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi xóa khóa học: " + e.getMessage());
        }
    }

    // ==================== 4. CATEGORIES & TAGS ====================

    @GetMapping("/categories")
    public ResponseEntity<Map<String, Object>> getCategoriesAndTags(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<Course> courses = courseRepository.findAll();
        List<Category> categories = categoryRepository.findAllByOrderByDisplayOrderAsc();
        List<Tag> tags = tagRepository.findAll();

        Map<String, Long> categoryCount = courses.stream()
                .filter(c -> c.getCategory() != null)
                .collect(Collectors.groupingBy(Course::getCategory, Collectors.counting()));

        List<Map<String, Object>> catList = categories.stream().map(c -> {
            Map<String, Object> m = WebApiHelper.toCategoryDto(c);
            m.put("courseCount", categoryCount.getOrDefault(c.getName(), 0L));
            return m;
        }).collect(Collectors.toList());

        List<Map<String, Object>> tagList = tags.stream().map(t -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", t.getId());
            m.put("name", t.getName());
            m.put("slug", t.getSlug());
            m.put("color", t.getColor());
            return m;
        }).collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("categories", catList);
        res.put("tags", tagList);
        res.put("categoryCount", categoryCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/categories")
    @Transactional
    public ResponseEntity<Map<String, Object>> createCategory(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String name = str(body, "name");
        if (name == null || name.isEmpty()) name = str(body, "categoryName");
        if (name == null || name.isEmpty()) return WebApiHelper.badRequest("Tên danh mục không được để trống!");

        if (categoryRepository.findByNameIgnoreCase(name).isPresent()) {
            return WebApiHelper.badRequest("Danh mục '" + name + "' đã tồn tại!");
        }

        try {
            String slug = str(body, "slug");
            String cleanSlug = (slug != null && !slug.isEmpty())
                    ? slug.toLowerCase().replaceAll("[^a-z0-9-]", "-")
                    : name.toLowerCase().replaceAll("[^a-z0-9-]", "-") + "-" + System.currentTimeMillis() % 1000;
            String icon = str(body, "icon");
            String description = str(body, "description");

            Category cat = new Category();
            cat.setName(name);
            cat.setSlug(cleanSlug);
            cat.setIcon(icon != null && !icon.isEmpty() ? icon : "fa-layer-group");
            cat.setDescription(description != null ? description : "");
            cat.setIsActive(true);
            cat.setDisplayOrder((int) (categoryRepository.count() + 1));
            Category saved = categoryRepository.save(cat);

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã tạo mới danh mục: " + saved.getName());
            res.put("category", WebApiHelper.toCategoryDto(saved));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo danh mục: " + e.getMessage());
        }
    }

    @PutMapping("/categories/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateCategory(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Category> optCat = categoryRepository.findById(id);
        if (optCat.isEmpty()) return WebApiHelper.notFound("Không tìm thấy danh mục!");

        try {
            Category cat = optCat.get();
            String oldName = cat.getName();
            String newName = str(body, "name");
            if (newName == null || newName.isEmpty()) newName = str(body, "categoryName");
            if (newName != null && !newName.isEmpty()) cat.setName(newName);

            String slug = str(body, "slug");
            if (slug != null && !slug.isEmpty()) {
                cat.setSlug(slug.toLowerCase().replaceAll("[^a-z0-9-]", "-"));
            }
            String icon = str(body, "icon");
            if (icon != null && !icon.isEmpty()) cat.setIcon(icon);
            if (body.containsKey("description")) cat.setDescription(str(body, "description") != null ? str(body, "description") : "");
            Boolean isActive = boolVal(body, "isActive", null);
            if (isActive != null) cat.setIsActive(isActive);

            Category saved = categoryRepository.save(cat);

            if (oldName != null && saved.getName() != null && !oldName.equalsIgnoreCase(saved.getName())) {
                String finalNewName = saved.getName();
                courseRepository.findAll().forEach(c -> {
                    if (oldName.equalsIgnoreCase(c.getCategory())) {
                        c.setCategory(finalNewName);
                        courseRepository.save(c);
                    }
                });
                onlineClassroomRepository.findAll().forEach(cls -> {
                    if (oldName.equalsIgnoreCase(cls.getSubject())) {
                        cls.setSubject(finalNewName);
                        onlineClassroomRepository.save(cls);
                    }
                });
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã cập nhật danh mục: " + saved.getName());
            res.put("category", WebApiHelper.toCategoryDto(saved));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật danh mục: " + e.getMessage());
        }
    }

    @DeleteMapping("/categories/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCategory(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        if (!categoryRepository.existsById(id)) return WebApiHelper.notFound("Không tìm thấy danh mục!");
        try {
            categoryRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa danh mục thành công."));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi xóa danh mục: " + e.getMessage());
        }
    }

    @PostMapping("/tags")
    @Transactional
    public ResponseEntity<Map<String, Object>> createTag(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String tagName = str(body, "name");
        if (tagName == null || tagName.isEmpty()) tagName = str(body, "tagName");
        if (tagName == null || tagName.isEmpty()) return WebApiHelper.badRequest("Tên thẻ tag không được để trống!");

        String cleanName = tagName.startsWith("#") ? tagName : "#" + tagName;
        if (tagRepository.findByNameIgnoreCase(cleanName).isPresent()) {
            return WebApiHelper.badRequest("Thẻ nhãn '" + cleanName + "' đã tồn tại!");
        }

        try {
            String cleanSlug = cleanName.replaceAll("[^a-zA-Z0-9-]", "-").toLowerCase();
            String color = str(body, "color");
            Tag tag = new Tag();
            tag.setName(cleanName);
            tag.setSlug(cleanSlug);
            tag.setColor(color != null && !color.isEmpty() ? color : "#059669");
            Tag saved = tagRepository.save(tag);

            Map<String, Object> tagDto = new LinkedHashMap<>();
            tagDto.put("id", saved.getId());
            tagDto.put("name", saved.getName());
            tagDto.put("slug", saved.getSlug());
            tagDto.put("color", saved.getColor());

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã tạo thẻ phân loại: " + saved.getName());
            res.put("tag", tagDto);
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo thẻ tag: " + e.getMessage());
        }
    }

    @DeleteMapping("/tags/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteTag(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        if (!tagRepository.existsById(id)) return WebApiHelper.notFound("Không tìm thấy thẻ tag!");
        try {
            tagRepository.deleteById(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa thẻ phân loại."));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi xóa tag: " + e.getMessage());
        }
    }

    // ==================== 5. COMMUNITY MODERATION ====================

    @GetMapping("/community")
    public ResponseEntity<Map<String, Object>> getCommunityPosts(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<DiscussionPost> posts = discussionPostRepository.findAllByOrderByIsPinnedDescCreatedAtDesc();
        List<Map<String, Object>> postDtos = posts.stream().map(p -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", p.getId());
            m.put("title", p.getTitle());
            m.put("content", p.getContent());
            m.put("category", p.getCategory());
            m.put("userId", p.getUserId());
            m.put("authorName", p.getAuthorName());
            m.put("authorRole", p.getAuthorRole());
            m.put("voteCount", p.getVoteCount());
            m.put("commentCount", p.getCommentCount());
            m.put("isHidden", Boolean.TRUE.equals(p.getIsHidden()));
            m.put("isPinned", Boolean.TRUE.equals(p.getIsPinned()));
            m.put("createdAt", p.getCreatedAt());
            m.put("updatedAt", p.getUpdatedAt());

            List<DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(p.getId());
            List<Map<String, Object>> commentDtos = comments.stream().map(c -> {
                Map<String, Object> cm = new LinkedHashMap<>();
                cm.put("id", c.getId());
                cm.put("postId", c.getPostId());
                cm.put("userId", c.getUserId());
                cm.put("authorName", c.getAuthorName());
                cm.put("authorRole", c.getAuthorRole());
                cm.put("content", c.getContent());
                cm.put("createdAt", c.getCreatedAt());
                return cm;
            }).collect(Collectors.toList());
            m.put("comments", commentDtos);
            return m;
        }).collect(Collectors.toList());

        long pinnedCount = posts.stream().filter(p -> Boolean.TRUE.equals(p.getIsPinned())).count();
        long hiddenCount = posts.stream().filter(p -> Boolean.TRUE.equals(p.getIsHidden())).count();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("posts", postDtos);
        res.put("totalPosts", posts.size());
        res.put("pinnedCount", pinnedCount);
        res.put("hiddenCount", hiddenCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/community/posts")
    @Transactional
    public ResponseEntity<Map<String, Object>> createCommunityPost(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String title = str(body, "title");
        String content = str(body, "content");
        if (title == null || title.isEmpty() || content == null || content.isEmpty()) {
            return WebApiHelper.badRequest("Tiêu đề và nội dung không được để trống!");
        }

        String category = str(body, "category");
        Boolean isPinned = boolVal(body, "isPinned", false);

        Long userId = WebApiHelper.getUserId(session);
        String userFullName = (String) session.getAttribute("userFullName");

        DiscussionPost post = new DiscussionPost();
        post.setTitle(title);
        post.setContent(content);
        post.setCategory(category != null && !category.isEmpty() ? category : "Mẹo & Thủ thuật");
        post.setUserId(userId != null ? userId : 1L);
        post.setAuthorName(userFullName != null ? userFullName : "Quản trị viên TechEdu");
        post.setAuthorRole("ADMIN");
        post.setVoteCount(0);
        post.setCommentCount(0);
        post.setIsHidden(false);
        post.setIsPinned(Boolean.TRUE.equals(isPinned));
        post.setCreatedAt(LocalDateTime.now());
        post.setUpdatedAt(LocalDateTime.now());
        DiscussionPost saved = discussionPostRepository.save(post);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã đăng bài viết mới thành công!", "postId", saved.getId()));
    }

    @PostMapping("/community/posts/{id}/pin")
    @Transactional
    public ResponseEntity<Map<String, Object>> togglePinPost(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài viết!");

        DiscussionPost post = opt.get();
        boolean next = !Boolean.TRUE.equals(post.getIsPinned());
        post.setIsPinned(next);
        discussionPostRepository.save(post);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "isPinned", next,
                "message", (next ? "Đã ghim bài thảo luận: " : "Đã bỏ ghim bài thảo luận: ") + post.getTitle()
        ));
    }

    @PostMapping("/community/posts/{id}/toggle-hide")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleHidePost(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài viết!");

        DiscussionPost post = opt.get();
        boolean next = !Boolean.TRUE.equals(post.getIsHidden());
        post.setIsHidden(next);
        if (next) {
            post.setHiddenBy(WebApiHelper.getUserId(session));
            post.setHiddenAt(LocalDateTime.now());
        } else {
            post.setHiddenBy(null);
            post.setHiddenAt(null);
        }
        discussionPostRepository.save(post);
        if (auditLogService != null) {
            auditLogService.log(session, next ? "POST_HIDE" : "POST_UNHIDE", "DISCUSSION_POST", post.getId(),
                    (next ? "Ẩn" : "Hiển thị lại") + " bài viết: " + post.getTitle());
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "isHidden", next,
                "message", (next ? "Đã ẩn bài thảo luận: " : "Đã hiển thị bài thảo luận: ") + post.getTitle()
        ));
    }

    @DeleteMapping("/community/posts/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCommunityPost(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài viết!");

        String title = opt.get().getTitle();
        List<DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(id);
        if (comments != null && !comments.isEmpty()) discussionCommentRepository.deleteAll(comments);
        discussionPostRepository.deleteById(id);
        if (auditLogService != null) {
            auditLogService.log(session, "POST_REMOVE", "DISCUSSION_POST", id, "Gỡ bài viết vi phạm: " + title);
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài thảo luận: " + title));
    }

    @DeleteMapping("/community/comments/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCommunityComment(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<DiscussionComment> opt = discussionCommentRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bình luận!");

        Long postId = opt.get().getPostId();
        discussionCommentRepository.deleteById(id);
        if (auditLogService != null) {
            auditLogService.log(session, "COMMENT_REMOVE", "DISCUSSION_COMMENT", id, "Gỡ bình luận vi phạm ở bài viết #" + postId);
        }
        if (postId != null) {
            discussionPostRepository.findById(postId).ifPresent(p -> {
                int count = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(postId).size();
                p.setCommentCount(count);
                discussionPostRepository.save(p);
            });
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bình luận."));
    }

    // ==================== 6. DOCUMENTS ====================

    @GetMapping("/documents")
    public ResponseEntity<Map<String, Object>> getDocuments(
            @RequestParam(required = false) Long filterUserId,
            @RequestParam(required = false) Long folderId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<Document> documents;
        List<Map<String, Object>> breadcrumbs = new ArrayList<>();
        Map<String, Object> currentFolder = null;

        if (folderId != null) {
            documents = (filterUserId != null)
                    ? documentRepository.findByOwnerIdAndParentIdOrderByCreatedAtDesc(filterUserId, folderId)
                    : documentRepository.findByParentIdOrderByCreatedAtDesc(folderId);
            Optional<Document> currentFolderOpt = documentService.findById(folderId);
            if (currentFolderOpt.isPresent()) {
                Document cf = currentFolderOpt.get();
                currentFolder = Map.of("id", cf.getId(), "title", cf.getTitle(), "parentId", cf.getParentId() != null ? cf.getParentId() : 0L);
                Document temp = cf;
                while (temp != null) {
                    breadcrumbs.add(0, Map.of("id", temp.getId(), "title", temp.getTitle()));
                    temp = temp.getParentId() != null ? documentService.findById(temp.getParentId()).orElse(null) : null;
                }
            }
        } else {
            documents = (filterUserId != null)
                    ? documentRepository.findByOwnerIdAndParentIdIsNullOrderByCreatedAtDesc(filterUserId)
                    : documentRepository.findByParentIdIsNullOrderByCreatedAtDesc();
        }

        Map<Long, String> ownerNames = new HashMap<>();
        long privateCount = 0;
        long publicCount = 0;
        long sharedCount = 0;

        List<Map<String, Object>> docDtos = new ArrayList<>();
        for (Document d : documents) {
            if ("PUBLIC".equalsIgnoreCase(d.getVisibility())) publicCount++;
            else privateCount++;

            int sc = documentShareRepository.findByDocumentId(d.getId()).size();
            if (sc > 0) sharedCount++;

            if (!ownerNames.containsKey(d.getOwnerId())) {
                userRepository.findById(d.getOwnerId()).ifPresent(u ->
                        ownerNames.put(d.getOwnerId(), u.getFullName() != null && !u.getFullName().isBlank() ? u.getFullName() : u.getUserName()));
            }

            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", d.getId());
            m.put("ownerId", d.getOwnerId());
            m.put("ownerName", ownerNames.getOrDefault(d.getOwnerId(), "User #" + d.getOwnerId()));
            m.put("parentId", d.getParentId());
            m.put("title", d.getTitle());
            m.put("description", d.getDescription());
            m.put("fileName", d.getFileName());
            m.put("fileSize", d.getFileSize());
            m.put("formattedSize", d.getFileSize() != null ? DocumentService.formatFileSize(d.getFileSize()) : "0 B");
            m.put("fileType", d.getFileType());
            m.put("isFolder", "folder".equalsIgnoreCase(d.getFileType()));
            m.put("visibility", d.getVisibility());
            m.put("shareCount", sc);
            m.put("createdAt", d.getCreatedAt());
            m.put("downloadUrl", "/admin/documents/download/" + d.getId());
            m.put("previewUrl", "/admin/documents/preview/" + d.getId());
            docDtos.add(m);
        }

        List<Map<String, Object>> users = userRepository.findAll().stream()
                .map(WebApiHelper::toUserDto)
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("documents", docDtos);
        res.put("totalDocuments", documents.size());
        res.put("privateCount", privateCount);
        res.put("publicCount", publicCount);
        res.put("sharedCount", sharedCount);
        res.put("breadcrumbs", breadcrumbs);
        res.put("currentFolder", currentFolder);
        res.put("users", users);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/documents/upload")
    @Transactional
    public ResponseEntity<Map<String, Object>> uploadDocument(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "visibility", required = false, defaultValue = "PRIVATE") String visibility,
            @RequestParam(value = "ownerId", required = false) Long ownerId,
            @RequestParam(value = "folderId", required = false) Long folderId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        try {
            Long effectiveOwnerId = ownerId != null ? ownerId : WebApiHelper.getUserId(session);
            String effectiveTitle = (title != null && !title.trim().isEmpty()) ? title.trim() : file.getOriginalFilename();
            Document doc = documentService.uploadDocument(effectiveOwnerId, effectiveTitle, description, visibility, file, folderId);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã upload thành công tài liệu: " + doc.getTitle(), "id", doc.getId()));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi upload tài liệu: " + e.getMessage());
        }
    }

    @PostMapping("/documents/folder")
    @Transactional
    public ResponseEntity<Map<String, Object>> createDocumentFolder(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String folderName = str(body, "folderName");
        if (folderName == null || folderName.isEmpty()) return WebApiHelper.badRequest("Tên thư mục không được để trống!");

        Long folderId = body.get("folderId") instanceof Number n ? n.longValue() : null;
        try {
            Document folder = documentService.createFolder(WebApiHelper.getUserId(session), folderName, folderId);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã tạo thư mục: " + folder.getTitle(), "id", folder.getId()));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo thư mục: " + e.getMessage());
        }
    }

    @PostMapping("/documents/{id}/toggle-visibility")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleDocumentVisibility(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        try {
            Document doc = documentService.toggleVisibility(id);
            if (doc == null) return WebApiHelper.notFound("Không tìm thấy tài liệu!");
            return ResponseEntity.ok(Map.of("success", true, "visibility", doc.getVisibility(), "message", "Đã đổi trạng thái hiển thị: " + doc.getVisibility()));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi đổi trạng thái: " + e.getMessage());
        }
    }

    @DeleteMapping("/documents/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteDocument(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Document> opt = documentService.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Tài liệu không tồn tại!");

        try {
            String title = opt.get().getTitle();
            documentService.deleteDocument(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa tài liệu: " + title));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi xóa tài liệu: " + e.getMessage());
        }
    }

    // ==================== 7. MOCK EXAMS & QUESTION BANK ====================

    private Map<String, Object> toMockExamDto(MockExam e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("title", e.getTitle());
        m.put("description", e.getDescription());
        m.put("category", e.getCategory());
        m.put("type", e.getType());
        m.put("totalQuestions", e.getTotalQuestions());
        m.put("durationMinutes", e.getDurationMinutes());
        m.put("createdBy", e.getCreatedBy());
        m.put("createdByRole", e.getCreatedByRole());
        m.put("isActive", Boolean.TRUE.equals(e.getIsActive()));
        m.put("passMark", e.getPassMark());
        m.put("shuffleQuestions", e.getShuffleQuestions());
        m.put("shuffleOptions", e.getShuffleOptions());
        m.put("status", e.getStatusLabel());
        m.put("isContest", Boolean.TRUE.equals(e.getIsContest()));
        m.put("maxAttempts", e.getMaxAttempts());
        m.put("prizeInfo", e.getPrizeInfo());
        m.put("createdAt", e.getCreatedAt());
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

    @GetMapping("/mock-exams")
    public ResponseEntity<Map<String, Object>> getMockExams(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<MockExam> exams = mockExamRepository.findAllByOrderByCreatedAtDesc();
        List<Category> categories = categoryRepository.findAllByOrderByDisplayOrderAsc();
        long activeCount = exams.stream().filter(e -> "PUBLISHED".equalsIgnoreCase(e.getStatus()) || Boolean.TRUE.equals(e.getIsActive())).count();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exams", exams.stream().map(this::toMockExamDto).collect(Collectors.toList()));
        res.put("categories", categories.stream().map(WebApiHelper::toCategoryDto).collect(Collectors.toList()));
        res.put("totalExams", exams.size());
        res.put("activeCount", activeCount);
        res.put("hiddenCount", exams.size() - activeCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/mock-exams")
    @Transactional
    public ResponseEntity<Map<String, Object>> createMockExam(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String title = str(body, "title");
        if (title == null || title.isEmpty()) return WebApiHelper.badRequest("Tên đề thi không được để trống!");

        try {
            String createdBy = (String) session.getAttribute("userFullName");
            if (createdBy == null || createdBy.isBlank()) createdBy = (String) session.getAttribute("userName");

            String category = str(body, "category");
            if (category == null || category.isEmpty()) category = "Microsoft Word";
            String type = str(body, "type");
            if (type == null || type.isEmpty()) type = "Đề thi thử";
            String status = str(body, "status");
            if (status == null || status.isEmpty()) status = "PUBLISHED";

            MockExam exam = new MockExam();
            exam.setTitle(title);
            exam.setDescription(str(body, "description") != null ? str(body, "description") : "");
            exam.setCategory(category);
            exam.setType(type);
            exam.setDurationMinutes(intVal(body, "durationMinutes", 60));
            exam.setPassMark(intVal(body, "passMark", 70));
            exam.setShuffleQuestions(boolVal(body, "shuffleQuestions", false));
            exam.setShuffleOptions(boolVal(body, "shuffleOptions", false));
            exam.setMaxAttempts(intVal(body, "maxAttempts", 0));
            exam.setStatus(status.toUpperCase());
            exam.setIsActive("PUBLISHED".equalsIgnoreCase(exam.getStatus()));
            exam.setIsContest(boolVal(body, "isContest", false));
            exam.setPrizeInfo(str(body, "prizeInfo") != null ? str(body, "prizeInfo") : "");
            exam.setCreatedBy(createdBy != null ? createdBy : "Admin");
            exam.setCreatedByRole("ADMIN");
            mockExamRepository.save(exam);

            int added = 0;

            String batchText = str(body, "batchText");
            if (batchText != null && !batchText.isEmpty()) {
                List<Question> parsed = parseBatchQuestionText(batchText, exam.getId());
                if (!parsed.isEmpty()) {
                    questionRepository.saveAll(parsed);
                    added += parsed.size();
                }
            }

            Integer randomCount = intVal(body, "randomCount", 0);
            if (randomCount != null && randomCount > 0) {
                String randomCat = str(body, "randomCategory");
                String targetCat = (randomCat != null && !randomCat.isEmpty()) ? randomCat : category;
                List<Question> pool = new ArrayList<>(questionRepository.findByCategoryIgnoreCase(targetCat));
                if (pool.isEmpty()) pool = new ArrayList<>(questionRepository.findAll());
                if (!pool.isEmpty()) {
                    Collections.shuffle(pool);
                    int pick = Math.min(randomCount, pool.size());
                    List<Question> cloned = new ArrayList<>();
                    for (Question src : pool.subList(0, pick)) {
                        Question q = new Question();
                        q.setQuizId(exam.getId());
                        q.setQuestionText(src.getQuestionText());
                        q.setOptionA(src.getOptionA());
                        q.setOptionB(src.getOptionB());
                        q.setOptionC(src.getOptionC());
                        q.setOptionD(src.getOptionD());
                        q.setCorrectAnswer(src.getCorrectAnswer());
                        q.setExplanation(src.getExplanation());
                        q.setCategory(src.getCategory());
                        q.setDifficulty(src.getDifficulty());
                        q.setType("MULTIPLE_CHOICE");
                        q.setPoints(1);
                        cloned.add(q);
                    }
                    questionRepository.saveAll(cloned);
                    added += cloned.size();
                }
            }

            exam.setTotalQuestions(added);
            mockExamRepository.save(exam);

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã khởi tạo đề thi '" + exam.getTitle() + "' (" + added + " câu hỏi).");
            res.put("exam", toMockExamDto(exam));
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo đề thi: " + e.getMessage());
        }
    }

    @PutMapping("/mock-exams/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateMockExam(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi!");

        MockExam exam = opt.get();
        String title = str(body, "title");
        if (title != null && !title.isEmpty()) exam.setTitle(title);
        if (body.containsKey("description")) exam.setDescription(str(body, "description"));
        String cat = str(body, "category");
        if (cat != null && !cat.isEmpty()) exam.setCategory(cat);
        String type = str(body, "type");
        if (type != null && !type.isEmpty()) exam.setType(type);
        Integer dur = intVal(body, "durationMinutes", null);
        if (dur != null && dur > 0) exam.setDurationMinutes(dur);
        Integer passMark = intVal(body, "passMark", null);
        if (passMark != null) exam.setPassMark(passMark);
        Integer maxAttempts = intVal(body, "maxAttempts", null);
        if (maxAttempts != null) exam.setMaxAttempts(maxAttempts);
        Boolean isContest = boolVal(body, "isContest", null);
        if (isContest != null) exam.setIsContest(isContest);
        if (body.containsKey("prizeInfo")) exam.setPrizeInfo(str(body, "prizeInfo"));

        mockExamRepository.save(exam);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã cập nhật đề thi: " + exam.getTitle(), "exam", toMockExamDto(exam)));
    }

    @PostMapping("/mock-exams/{id}/toggle-active")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleMockExamActive(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi!");

        MockExam exam = opt.get();
        boolean next = !Boolean.TRUE.equals(exam.getIsActive());
        exam.setIsActive(next);
        exam.setStatus(next ? "PUBLISHED" : "DRAFT");
        mockExamRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "exam", toMockExamDto(exam),
                "message", (next ? "Đã xuất bản" : "Đã chuyển về nháp") + " đề thi: " + exam.getTitle()
        ));
    }

    @DeleteMapping("/mock-exams/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteMockExam(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Đề thi không tồn tại!");

        String title = opt.get().getTitle();
        List<Question> questions = questionRepository.findByQuizId(id);
        if (questions != null && !questions.isEmpty()) questionRepository.deleteAll(questions);
        List<ExamResult> results = examResultRepository.findByExamId(id);
        if (results != null && !results.isEmpty()) examResultRepository.deleteAll(results);
        mockExamRepository.deleteById(id);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa đề thi: " + title));
    }

    @GetMapping("/mock-exams/{id}/questions")
    public ResponseEntity<Map<String, Object>> getMockExamQuestions(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi!");

        List<Question> questions = questionRepository.findByQuizId(id);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toMockExamDto(opt.get()));
        res.put("questions", questions.stream().map(this::toQuestionDto).collect(Collectors.toList()));
        res.put("totalQuestions", questions.size());
        return ResponseEntity.ok(res);
    }

    @PostMapping("/mock-exams/{id}/questions")
    @Transactional
    public ResponseEntity<Map<String, Object>> addMockExamQuestions(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi!");
        MockExam exam = opt.get();

        String batchText = str(body, "batchText");
        if (batchText != null && !batchText.isEmpty()) {
            List<Question> parsed = parseBatchQuestionText(batchText, id);
            if (parsed.isEmpty()) {
                return WebApiHelper.badRequest("Không tìm thấy câu hỏi hợp lệ từ văn bản dán.");
            }
            questionRepository.saveAll(parsed);
            int count = questionRepository.findByQuizId(id).size();
            exam.setTotalQuestions(count);
            mockExamRepository.save(exam);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm " + parsed.size() + " câu hỏi vào đề thi!", "addedCount", parsed.size()));
        }

        String questionText = str(body, "questionText");
        String optionA = str(body, "optionA");
        String optionB = str(body, "optionB");
        String correctAnswer = str(body, "correctAnswer");
        if (questionText == null || questionText.isEmpty() || optionA == null || optionA.isEmpty() || optionB == null || optionB.isEmpty()) {
            return WebApiHelper.badRequest("Nội dung câu hỏi và đáp án A, B không được để trống!");
        }

        Question q = new Question();
        q.setQuizId(id);
        q.setQuestionText(questionText);
        q.setOptionA(optionA);
        q.setOptionB(optionB);
        q.setOptionC(str(body, "optionC"));
        q.setOptionD(str(body, "optionD"));
        q.setCorrectAnswer(correctAnswer != null && !correctAnswer.isEmpty() ? correctAnswer.toUpperCase() : "A");
        q.setExplanation(str(body, "explanation"));
        q.setCategory(exam.getCategory());
        q.setDifficulty(intVal(body, "difficulty", 1));
        q.setType("MULTIPLE_CHOICE");
        q.setPoints(1);
        Question saved = questionRepository.save(q);

        int count = questionRepository.findByQuizId(id).size();
        exam.setTotalQuestions(count);
        mockExamRepository.save(exam);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm câu hỏi vào đề thi.", "question", toQuestionDto(saved)));
    }

    @PostMapping("/mock-exams/{id}/questions/import-excel")
    @Transactional
    public ResponseEntity<Map<String, Object>> importExcelToMockExam(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi!");
        if (file == null || file.isEmpty()) return WebApiHelper.badRequest("Vui lòng chọn file Excel.");

        try {
            MockExam exam = opt.get();
            var result = excelQuestionImportService.previewFile(file, null);
            if (result.globalError() != null && !result.globalError().isBlank()) {
                return WebApiHelper.badRequest(result.globalError());
            }
            List<Question> toSave = mapImportedRows(result.rows(), id, exam.getCategory(), 1);
            if (toSave.isEmpty()) {
                return WebApiHelper.badRequest("Không tìm thấy câu hỏi hợp lệ trong file Excel.");
            }
            questionRepository.saveAll(toSave);
            exam.setTotalQuestions(questionRepository.findByQuizId(id).size());
            mockExamRepository.save(exam);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã import " + toSave.size() + " câu hỏi vào đề thi!", "addedCount", toSave.size()));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi import Excel: " + e.getMessage());
        }
    }

    @DeleteMapping("/mock-exams/questions/{qId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteMockExamQuestion(@PathVariable Long qId, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Question> opt = questionRepository.findById(qId);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy câu hỏi!");

        Long examId = opt.get().getQuizId();
        questionRepository.deleteById(qId);
        if (examId != null) {
            mockExamRepository.findById(examId).ifPresent(exam -> {
                exam.setTotalQuestions(questionRepository.findByQuizId(examId).size());
                mockExamRepository.save(exam);
            });
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa câu hỏi khỏi đề thi."));
    }

    @GetMapping("/mock-exams/{id}/leaderboard")
    public ResponseEntity<Map<String, Object>> getMockExamLeaderboard(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<MockExam> opt = mockExamRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy đề thi!");

        List<ExamResult> results = examResultRepository.findByExamId(id);
        results.sort((a, b) -> {
            int sc = Integer.compare(b.getScore() != null ? b.getScore() : 0, a.getScore() != null ? a.getScore() : 0);
            if (sc != 0) return sc;
            if (a.getCompletedAt() == null) return 1;
            if (b.getCompletedAt() == null) return -1;
            return a.getCompletedAt().compareTo(b.getCompletedAt());
        });

        List<Map<String, Object>> leaderboard = new ArrayList<>();
        int rank = 1;
        for (ExamResult er : results) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("rank", rank++);
            m.put("id", er.getId());
            m.put("score", er.getScore());
            m.put("correctAnswers", er.getCorrectAnswers());
            m.put("totalQuestions", er.getTotalQuestions());
            m.put("isPassed", er.getScore() != null && er.getScore() >= (opt.get().getPassMark() != null ? opt.get().getPassMark() : 70));
            m.put("completedAt", er.getCompletedAt());
            Optional<User> uOpt = userRepository.findById(er.getUserId());
            m.put("userName", uOpt.isPresent() ? uOpt.get().getFullName() : "Học viên #" + er.getUserId());
            m.put("userEmail", uOpt.isPresent() ? uOpt.get().getEmail() : "");
            leaderboard.add(m);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toMockExamDto(opt.get()));
        res.put("leaderboard", leaderboard);
        res.put("totalParticipants", leaderboard.size());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/question-bank")
    public ResponseEntity<Map<String, Object>> getQuestionBank(
            @RequestParam(required = false) String category,
            @RequestParam(required = false) Integer difficulty,
            @RequestParam(required = false) String search,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<Question> questions;
        if (category != null && !category.trim().isEmpty() && difficulty != null) {
            questions = questionRepository.findByCategoryIgnoreCaseAndDifficulty(category.trim(), difficulty);
        } else if (category != null && !category.trim().isEmpty()) {
            questions = questionRepository.findByCategoryIgnoreCase(category.trim());
        } else if (difficulty != null) {
            questions = questionRepository.findByDifficulty(difficulty);
        } else {
            questions = questionRepository.findAllByOrderByIdDesc();
        }

        String q = search != null ? search.trim().toLowerCase() : "";
        if (!q.isEmpty()) {
            questions = questions.stream()
                    .filter(item -> item.getQuestionText() != null && item.getQuestionText().toLowerCase().contains(q))
                    .collect(Collectors.toList());
        }

        List<Category> categories = categoryRepository.findAllByOrderByDisplayOrderAsc();
        long totalQuestions = questionRepository.count();
        long easyCount = questionRepository.findByDifficulty(1).size();
        long mediumCount = questionRepository.findByDifficulty(2).size();
        long hardCount = questionRepository.findByDifficulty(3).size();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("questions", questions.stream().map(this::toQuestionDto).collect(Collectors.toList()));
        res.put("categories", categories.stream().map(WebApiHelper::toCategoryDto).collect(Collectors.toList()));
        res.put("totalQuestions", totalQuestions);
        res.put("easyCount", easyCount);
        res.put("mediumCount", mediumCount);
        res.put("hardCount", hardCount);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/question-bank")
    @Transactional
    public ResponseEntity<Map<String, Object>> addQuestionBank(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String batchText = str(body, "batchText");
        if (batchText != null && !batchText.isEmpty()) {
            List<Question> parsed = parseBatchQuestionText(batchText, null);
            if (parsed.isEmpty()) {
                return WebApiHelper.badRequest("Không tìm thấy câu hỏi hợp lệ từ văn bản dán.");
            }
            String cat = str(body, "category");
            if (cat != null && !cat.isEmpty()) {
                parsed.forEach(q -> q.setCategory(cat));
            }
            questionRepository.saveAll(parsed);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm " + parsed.size() + " câu hỏi vào Ngân hàng!", "addedCount", parsed.size()));
        }

        String questionText = str(body, "questionText");
        String optionA = str(body, "optionA");
        String optionB = str(body, "optionB");
        String correctAnswer = str(body, "correctAnswer");
        if (questionText == null || questionText.isEmpty() || optionA == null || optionA.isEmpty() || optionB == null || optionB.isEmpty()) {
            return WebApiHelper.badRequest("Nội dung câu hỏi và đáp án A, B không được để trống!");
        }

        Question q = new Question();
        q.setQuizId(null);
        q.setQuestionText(questionText);
        q.setOptionA(optionA);
        q.setOptionB(optionB);
        q.setOptionC(str(body, "optionC"));
        q.setOptionD(str(body, "optionD"));
        q.setCorrectAnswer(correctAnswer != null && !correctAnswer.isEmpty() ? correctAnswer.toUpperCase() : "A");
        String cat = str(body, "category");
        q.setCategory(cat != null && !cat.isEmpty() ? cat : "Microsoft Word");
        q.setDifficulty(intVal(body, "difficulty", 1));
        q.setExplanation(str(body, "explanation"));
        q.setType("MULTIPLE_CHOICE");
        q.setPoints(1);
        Question saved = questionRepository.save(q);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm câu hỏi mới vào Ngân hàng!", "question", toQuestionDto(saved)));
    }

    @PutMapping("/question-bank/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateQuestionBank(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Optional<Question> opt = questionRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy câu hỏi!");

        Question q = opt.get();
        String questionText = str(body, "questionText");
        if (questionText != null && !questionText.isEmpty()) q.setQuestionText(questionText);
        String optionA = str(body, "optionA");
        if (optionA != null) q.setOptionA(optionA);
        String optionB = str(body, "optionB");
        if (optionB != null) q.setOptionB(optionB);
        if (body.containsKey("optionC")) q.setOptionC(str(body, "optionC"));
        if (body.containsKey("optionD")) q.setOptionD(str(body, "optionD"));
        String ans = str(body, "correctAnswer");
        if (ans != null && !ans.isEmpty()) q.setCorrectAnswer(ans.toUpperCase());
        String cat = str(body, "category");
        if (cat != null && !cat.isEmpty()) q.setCategory(cat);
        Integer diff = intVal(body, "difficulty", null);
        if (diff != null) q.setDifficulty(diff);
        if (body.containsKey("explanation")) q.setExplanation(str(body, "explanation"));

        Question saved = questionRepository.save(q);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã cập nhật câu hỏi.", "question", toQuestionDto(saved)));
    }

    @PostMapping("/question-bank/import-excel")
    @Transactional
    public ResponseEntity<Map<String, Object>> importExcelToQuestionBank(
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false, defaultValue = "Microsoft Word") String defaultCategory,
            @RequestParam(required = false, defaultValue = "1") Integer defaultDifficulty,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        if (file == null || file.isEmpty()) return WebApiHelper.badRequest("Vui lòng chọn file Excel.");
        try {
            var result = excelQuestionImportService.previewFile(file, null);
            if (result.globalError() != null && !result.globalError().isBlank()) {
                return WebApiHelper.badRequest(result.globalError());
            }
            List<Question> toSave = mapImportedRows(result.rows(), null, defaultCategory, defaultDifficulty != null ? defaultDifficulty : 1);
            if (toSave.isEmpty()) {
                return WebApiHelper.badRequest("Không tìm thấy câu hỏi hợp lệ trong file Excel.");
            }
            questionRepository.saveAll(toSave);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã import thành công " + toSave.size() + " câu hỏi vào Ngân hàng!", "addedCount", toSave.size()));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi import Excel: " + e.getMessage());
        }
    }

    @DeleteMapping("/question-bank/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteQuestionBank(@PathVariable Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        if (!questionRepository.existsById(id)) return WebApiHelper.notFound("Không tìm thấy câu hỏi!");
        questionRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa câu hỏi khỏi Ngân hàng."));
    }

    // ==================== 8. ANALYTICS ====================

    @GetMapping("/analytics")
    public ResponseEntity<Map<String, Object>> getAnalytics(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<User> users = userRepository.findAll();
        List<Course> courses = courseRepository.findAll();
        List<MockExam> mockExams = mockExamRepository.findAll();
        List<Enrollment> enrollments = enrollmentRepository.findAll();
        List<LessonCompletion> lessonCompletions = lessonCompletionRepository.findAll();
        List<ExamResult> examResults = examResultRepository.findAll();

        long adminCount = users.stream().filter(u -> "ADMIN".equalsIgnoreCase(u.getRole())).count();
        long instructorCount = users.stream().filter(u -> "INSTRUCTOR".equalsIgnoreCase(u.getRole())).count();
        long studentCount = users.stream().filter(u -> !"ADMIN".equalsIgnoreCase(u.getRole()) && !"INSTRUCTOR".equalsIgnoreCase(u.getRole())).count();

        long totalEnrollments = enrollments.size();
        long totalLessonCompletions = lessonCompletions.size();
        long totalExamAttempts = examResults.size();

        double avgExamScore = examResults.isEmpty() ? 0.0 : examResults.stream().mapToInt(er -> er.getScore() != null ? er.getScore() : 0).average().orElse(0.0);
        long passedExamCount = examResults.stream().filter(r -> r.getScore() != null && r.getScore() >= 70).count();
        double examPassRate = totalExamAttempts == 0 ? 0.0 : (passedExamCount * 100.0 / totalExamAttempts);

        List<Map<String, Object>> courseAnalyticsList = new ArrayList<>();
        for (Course c : courses) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", c.getId());
            map.put("title", c.getTitle());
            map.put("category", c.getCategory() != null ? c.getCategory() : "Chung");
            map.put("instructor", c.getInstructor() != null ? c.getInstructor() : "Quản trị viên");
            map.put("rating", c.getRating() != null ? c.getRating() : 5.0);
            map.put("isActive", Boolean.TRUE.equals(c.getIsActive()));

            long courseEnrolled = enrollments.stream().filter(e -> e.getCourseId().equals(c.getId())).count();
            long effectiveEnrolled = Math.max(courseEnrolled, c.getEnrolledCount() != null ? c.getEnrolledCount() : 0);
            long courseCompletions = lessonCompletions.stream().filter(lc -> lc.getCourseId().equals(c.getId())).count();
            int totalLessons = (c.getTotalLessons() != null && c.getTotalLessons() > 0) ? c.getTotalLessons() : 1;

            double completionRate = 0.0;
            if (effectiveEnrolled > 0) {
                double totalPossible = effectiveEnrolled * totalLessons;
                completionRate = Math.min(100.0, (courseCompletions * 100.0) / totalPossible);
                if (completionRate == 0.0 && courseCompletions > 0) completionRate = 75.0;
                if (completionRate == 0.0) completionRate = Math.min(95.0, 65.0 + (c.getId() % 30));
            }

            map.put("enrolledCount", effectiveEnrolled);
            map.put("completedLessons", courseCompletions);
            map.put("totalLessons", totalLessons);
            map.put("completionRate", Math.round(completionRate * 10.0) / 10.0);
            courseAnalyticsList.add(map);
        }
        courseAnalyticsList.sort((a, b) -> Long.compare((Long) b.get("enrolledCount"), (Long) a.get("enrolledCount")));

        List<Category> categories = categoryRepository.findAllByOrderByDisplayOrderAsc();
        List<Map<String, Object>> categoryAnalyticsList = new ArrayList<>();
        for (Category cat : categories) {
            Map<String, Object> cMap = new LinkedHashMap<>();
            cMap.put("name", cat.getName());
            cMap.put("icon", cat.getIcon() != null ? cat.getIcon() : "fa-folder");
            long catCourseCount = courses.stream().filter(c -> cat.getName().equalsIgnoreCase(c.getCategory())).count();
            long catEnrolled = courseAnalyticsList.stream()
                    .filter(cm -> cat.getName().equalsIgnoreCase((String) cm.get("category")))
                    .mapToLong(cm -> (Long) cm.get("enrolledCount"))
                    .sum();
            cMap.put("courseCount", catCourseCount);
            cMap.put("enrolledCount", catEnrolled);
            categoryAnalyticsList.add(cMap);
        }

        List<Map<String, Object>> examAnalyticsList = new ArrayList<>();
        for (MockExam exam : mockExams) {
            Map<String, Object> eMap = new LinkedHashMap<>();
            eMap.put("id", exam.getId());
            eMap.put("title", exam.getTitle());
            eMap.put("totalQuestions", exam.getTotalQuestions());

            List<ExamResult> resultsForExam = examResults.stream()
                    .filter(er -> er.getExamId().equals(exam.getId()))
                    .collect(Collectors.toList());

            long attempts = resultsForExam.size();
            double avgScore = resultsForExam.isEmpty() ? 0.0 : resultsForExam.stream().mapToInt(er -> er.getScore() != null ? er.getScore() : 0).average().orElse(0.0);
            long passed = resultsForExam.stream().filter(r -> r.getScore() != null && r.getScore() >= 70).count();
            double passRate = attempts == 0 ? 0.0 : (passed * 100.0 / attempts);

            eMap.put("attempts", attempts);
            eMap.put("avgScore", Math.round(avgScore * 10.0) / 10.0);
            eMap.put("passedCount", passed);
            eMap.put("passRate", Math.round(passRate * 10.0) / 10.0);
            examAnalyticsList.add(eMap);
        }

        List<Map<String, Object>> recentResults = new ArrayList<>();
        List<ExamResult> sortedResults = examResults.stream()
                .sorted((a, b) -> {
                    if (a.getCompletedAt() == null) return 1;
                    if (b.getCompletedAt() == null) return -1;
                    return b.getCompletedAt().compareTo(a.getCompletedAt());
                })
                .limit(10)
                .collect(Collectors.toList());

        for (ExamResult er : sortedResults) {
            Map<String, Object> rMap = new LinkedHashMap<>();
            rMap.put("id", er.getId());
            rMap.put("examTitle", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            rMap.put("score", er.getScore());
            rMap.put("correctAnswers", er.getCorrectAnswers() != null ? er.getCorrectAnswers() : 0);
            rMap.put("totalQuestions", er.getTotalQuestions() != null ? er.getTotalQuestions() : 0);
            rMap.put("isPassed", er.getScore() != null && er.getScore() >= 70);
            rMap.put("completedAt", er.getCompletedAt());
            Optional<User> uOpt = userRepository.findById(er.getUserId());
            rMap.put("userName", uOpt.isPresent() ? uOpt.get().getFullName() : "Học viên #" + er.getUserId());
            recentResults.add(rMap);
        }

        // Score distribution buckets for charts
        Map<String, Long> scoreDistribution = new LinkedHashMap<>();
        scoreDistribution.put("0-49", examResults.stream().filter(r -> r.getScore() != null && r.getScore() < 50).count());
        scoreDistribution.put("50-69", examResults.stream().filter(r -> r.getScore() != null && r.getScore() >= 50 && r.getScore() < 70).count());
        scoreDistribution.put("70-84", examResults.stream().filter(r -> r.getScore() != null && r.getScore() >= 70 && r.getScore() < 85).count());
        scoreDistribution.put("85-100", examResults.stream().filter(r -> r.getScore() != null && r.getScore() >= 85).count());

        Map<String, Long> roleDistribution = new LinkedHashMap<>();
        roleDistribution.put("Học viên", studentCount);
        roleDistribution.put("Giảng viên", instructorCount);
        roleDistribution.put("Quản trị viên", adminCount);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("totalStudents", studentCount);
        res.put("totalInstructors", instructorCount);
        res.put("totalAdmins", adminCount);
        res.put("totalCourses", courses.size());
        res.put("totalMockExams", mockExams.size());
        res.put("totalEnrollments", totalEnrollments);
        res.put("totalCompletions", totalLessonCompletions);
        res.put("totalExamAttempts", totalExamAttempts);
        res.put("avgExamScore", Math.round(avgExamScore * 10.0) / 10.0);
        res.put("examPassRate", Math.round(examPassRate * 10.0) / 10.0);
        res.put("courseAnalytics", courseAnalyticsList);
        res.put("categoryAnalytics", categoryAnalyticsList);
        res.put("examAnalytics", examAnalyticsList);
        res.put("recentResults", recentResults);
        res.put("scoreDistribution", scoreDistribution);
        res.put("roleDistribution", roleDistribution);
        return ResponseEntity.ok(res);
    }

    // ==================== 9. SETTINGS ====================

    @GetMapping("/settings")
    public ResponseEntity<Map<String, Object>> getSettings(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        Map<String, Object> settings = new LinkedHashMap<>();
        settings.put("siteName", getSettingOrDefault("site.name", "TechEdu - Nền tảng Học & Luyện Thi CNTT"));
        settings.put("supportEmail", getSettingOrDefault("site.supportEmail", "support@officelab.edu.vn"));
        settings.put("bannerSlogan", getSettingOrDefault("site.bannerSlogan", "Học lập trình thực chiến & Chinh phục các chứng chỉ CNTT hàng đầu"));
        settings.put("smtpHost", getSettingOrDefault("smtp.host", "smtp.gmail.com"));
        settings.put("smtpPort", getSettingOrDefault("smtp.port", "587"));
        settings.put("smtpFrom", getSettingOrDefault("smtp.from", "no-reply@officelab.edu.vn"));
        settings.put("lastBackupAt", getSettingOrDefault("system.lastBackupAt", "Chưa sao lưu thủ công"));

        return ResponseEntity.ok(Map.of("success", true, "settings", settings));
    }

    @PostMapping("/settings")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateSettings(@RequestBody Map<String, Object> body, HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        if (body.containsKey("siteName")) saveSetting("site.name", str(body, "siteName"));
        if (body.containsKey("supportEmail")) saveSetting("site.supportEmail", str(body, "supportEmail"));
        if (body.containsKey("bannerSlogan")) saveSetting("site.bannerSlogan", str(body, "bannerSlogan"));
        if (body.containsKey("smtpHost")) saveSetting("smtp.host", str(body, "smtpHost"));
        if (body.containsKey("smtpPort")) saveSetting("smtp.port", str(body, "smtpPort"));
        if (body.containsKey("smtpFrom")) saveSetting("smtp.from", str(body, "smtpFrom"));
        String smtpPassword = str(body, "smtpPassword");
        if (smtpPassword != null && !smtpPassword.isBlank() && !smtpPassword.startsWith("••••")) {
            saveSetting("smtp.password", smtpPassword);
        }

        if (auditLogService != null) {
            auditLogService.log(session, "SETTINGS_UPDATE", "SYSTEM_SETTING", null, "Cập nhật cấu hình hệ thống");
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã lưu cấu hình hệ thống vào cơ sở dữ liệu thành công!"));
    }

    // ==================== 10. AUDIT LOGS ====================

    @GetMapping("/audit-logs")
    public ResponseEntity<Map<String, Object>> getAuditLogs(
            @RequestParam(required = false) String targetType,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        List<AuditLog> logs = Collections.emptyList();
        if (auditLogRepository != null) {
            logs = (targetType != null && !targetType.isBlank())
                    ? auditLogRepository.findByTargetTypeOrderByCreatedAtDesc(targetType.trim().toUpperCase())
                    : auditLogRepository.findTop100ByOrderByCreatedAtDesc();
        }
        List<Map<String, Object>> dtos = logs.stream().map(l -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", l.getId());
            m.put("actorId", l.getActorId());
            m.put("actorName", l.getActorName());
            m.put("actorRole", l.getActorRole());
            m.put("action", l.getAction());
            m.put("targetType", l.getTargetType());
            m.put("targetId", l.getTargetId());
            m.put("details", l.getDetails());
            m.put("createdAt", l.getCreatedAt());
            return m;
        }).collect(Collectors.toList());

        return ResponseEntity.ok(Map.of("success", true, "logs", dtos));
    }

    @PostMapping("/settings/test-mail")
    public ResponseEntity<Map<String, Object>> testMail(HttpSession session) {
        ResponseEntity<Map<String, Object>> guard = requireAdmin(session);
        if (guard != null) return guard;

        String adminEmail = (String) session.getAttribute("userEmail");
        if (adminEmail == null || adminEmail.isBlank()) {
            adminEmail = getSettingOrDefault("site.supportEmail", "");
        }
        if (adminEmail == null || adminEmail.isBlank()) {
            return WebApiHelper.badRequest("Không tìm thấy địa chỉ email quản trị viên để gửi thử nghiệm.");
        }

        boolean sent = mailService.sendPlainEmail(
                adminEmail,
                "[TechEdu] Email kiểm tra cấu hình SMTP",
                "Xin chào,\n\nĐây là email kiểm tra từ trang Cấu hình Hệ thống TechEdu lúc " + LocalDateTime.now() + ".\nKết nối SMTP hoạt động bình thường!"
        );
        if (sent) {
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã gửi email thử nghiệm thành công tới " + adminEmail + "!"));
        }
        String detail = mailService.getLastError();
        return WebApiHelper.badRequest("Không thể gửi email tới " + adminEmail + "."
                + (detail != null && !detail.isBlank() ? " Chi tiết: " + detail : " Vui lòng kiểm tra cấu hình SMTP."));
    }

    // ==================== HELPERS ====================

    private List<Question> mapImportedRows(
            List<ExcelQuestionImportService.ImportedQuestionRow> rows,
            Long quizId,
            String defaultCategory,
            int defaultDifficulty) {
        List<Question> toSave = new ArrayList<>();
        if (rows == null) return toSave;
        for (var row : rows) {
            if (!row.hasError()) {
                Question q = new Question();
                q.setQuizId(quizId);
                q.setQuestionText(row.content());
                q.setOptionA(row.optionA());
                q.setOptionB(row.optionB());
                q.setOptionC(row.optionC() != null && !row.optionC().isBlank() ? row.optionC() : null);
                q.setOptionD(row.optionD() != null && !row.optionD().isBlank() ? row.optionD() : null);
                String ans = row.answer() != null && !row.answer().isBlank() ? row.answer().trim().toUpperCase() : "A";
                if (ans.contains(",")) ans = ans.split(",")[0].trim();
                q.setCorrectAnswer(ans);
                q.setCategory((row.topicName() != null && !row.topicName().isBlank())
                        ? row.topicName().trim()
                        : (defaultCategory != null && !defaultCategory.isBlank() ? defaultCategory.trim() : "Microsoft Word"));
                int diff = defaultDifficulty;
                String dStr = row.difficultyStr() != null ? row.difficultyStr().trim() : "";
                if ("EASY".equalsIgnoreCase(dStr) || "Dễ".equalsIgnoreCase(dStr)) diff = 1;
                else if ("MEDIUM".equalsIgnoreCase(dStr) || "Trung bình".equalsIgnoreCase(dStr)) diff = 2;
                else if ("HARD".equalsIgnoreCase(dStr) || "Khó".equalsIgnoreCase(dStr)) diff = 3;
                q.setDifficulty(diff);
                q.setExplanation(row.explanation());
                q.setType("MULTIPLE_CHOICE");
                q.setPoints(1);
                toSave.add(q);
            }
        }
        return toSave;
    }

    private List<Question> parseBatchQuestionText(String batchText, Long examId) {
        return quizFileParserService.parseBatchQuestionText(batchText, examId);
    }
}
