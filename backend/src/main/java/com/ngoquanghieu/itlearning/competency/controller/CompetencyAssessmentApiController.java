package com.ngoquanghieu.itlearning.competency.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAiAnalysis;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAiAnalysisRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.certbank.service.AssessmentExcelExportService;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import com.ngoquanghieu.itlearning.certbank.service.CompetencyAiAnalysisService;
import com.ngoquanghieu.itlearning.certbank.service.ExamRoomExecutionService;
import com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;

/**
 * REST API thống nhất cho module Đánh giá năng lực (Competency Assessment).
 * Hỗ trợ đồng thời Web (HttpSession) và Mobile React Native (Bearer Token).
 */
@RestController
@RequestMapping("/api/assessments")
public class CompetencyAssessmentApiController {

    @Autowired private CertExamRepository examRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private QuestionTopicRepository topicRepository;
    @Autowired private BankQuestionRepository questionRepository;
    @Autowired private ExamQuestionRepository examQuestionRepository;
    @Autowired private ExamAttemptRepository attemptRepository;
    @Autowired private StudentAnswerRepository studentAnswerRepository;
    @Autowired private ExamAiAnalysisRepository aiAnalysisRepository;
    @Autowired private PracticalTaskRepository practicalTaskRepository;
    @Autowired private TaskSubmissionRepository taskSubmissionRepository;
    @Autowired private ExamPracticalTaskRepository examPracticalTaskRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private UserRepository userRepository;
    @Autowired private MobileTokenService mobileTokenService;
    @Autowired private ExamRoomExecutionService examRoomService;
    @Autowired private CompetencyAiAnalysisService aiAnalysisService;
    @Autowired private AssessmentExcelExportService excelExportService;
    @Autowired private ExcelQuestionImportService excelImportService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private CertUser auth(HttpSession session, HttpServletRequest request) {
        return CertUser.resolve(session, request, mobileTokenService, userRepository);
    }

    // =========================================================================
    // 0. META & REFERENCE DATA
    // =========================================================================

    private Subject ensureAssessmentSubject(String code, String name, String icon, String description) {
        return subjectRepository.findByCodeIgnoreCase(code)
                .or(() -> subjectRepository.findByNameIgnoreCase(name))
                .orElseGet(() -> subjectRepository.save(new Subject(code, name, icon, description)));
    }

    @GetMapping("/meta")
    @Transactional
    public ResponseEntity<Map<String, Object>> getMeta(HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        Subject basicSub = ensureAssessmentSubject(
                "TIN_HOC_CO_BAN",
                "Tin học cơ bản",
                "fa-laptop",
                "Đánh giá năng lực Tin học cơ bản chuẩn TDMU (Word, Excel, PowerPoint)"
        );
        Subject advancedSub = ensureAssessmentSubject(
                "TIN_HOC_NANG_CAO",
                "Tin học nâng cao",
                "fa-award",
                "Đánh giá năng lực Tin học nâng cao chuẩn TDMU (Word, Excel, PowerPoint)"
        );
        List<Map<String, Object>> subjects = List.of(basicSub, advancedSub).stream().map(s -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", s.getId());
            m.put("code", s.getCode());
            m.put("name", s.getName());
            m.put("icon", s.getIcon());
            return m;
        }).toList();

        List<Map<String, Object>> topics = topicRepository.findAll().stream().map(t -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", t.getId());
            m.put("name", t.getName());
            m.put("subjectId", t.getSubject() != null ? t.getSubject().getId() : null);
            return m;
        }).toList();

        List<Map<String, Object>> courses = courseRepository.findAll().stream().map(c -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", c.getId());
            m.put("title", c.getTitle());
            return m;
        }).toList();

        List<Map<String, Object>> lessons = lessonRepository.findByIsPublishedTrue().stream().limit(100).map(l -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", l.getId());
            m.put("courseId", l.getCourseId());
            m.put("title", l.getTitle());
            return m;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("subjects", subjects);
        res.put("topics", topics);
        res.put("courses", courses);
        res.put("lessons", lessons);
        res.put("questionTypes", CertConstants.QUESTION_TYPES);
        res.put("difficulties", CertConstants.DIFFICULTIES);
        res.put("statuses", CertConstants.EXAM_STATUSES);
        res.put("assessmentLevels", CertConstants.ASSESSMENT_LEVELS);
        res.put("basicModules", CertConstants.BASIC_MODULES);
        res.put("advancedModules", CertConstants.ADVANCED_MODULES);
        res.put("resultVisibilities", CertConstants.RESULT_VISIBILITIES);
        res.put("role", user != null ? user.role() : "GUEST");
        return ResponseEntity.ok(res);
    }

    // =========================================================================
    // 1. ADMIN ENDPOINTS (Quản trị toàn hệ thống — KHÔNG sửa nội dung bài của GV)
    // =========================================================================

    @GetMapping("/admin/overview")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> adminOverview(
            @RequestParam(required = false) Long instructorId,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String keyword,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isAdmin()) return WebApiHelper.forbidden("Chỉ Quản trị viên mới có quyền truy cập trang này.");

        List<CertExam> allExams = examRepository.findAllByOrderByIdDesc();
        List<ExamAttempt> allAttempts = attemptRepository.findAllByOrderByStartedAtDesc();
        List<ExamAttempt> gradedAttempts = allAttempts.stream().filter(a -> !a.isInProgress()).toList();

        Map<Long, List<ExamAttempt>> attemptsByExam = gradedAttempts.stream()
                .filter(a -> a.getExam() != null)
                .collect(Collectors.groupingBy(a -> a.getExam().getId()));

        Map<Long, String> courseTitleMap = courseRepository.findAll().stream()
                .collect(Collectors.toMap(Course::getId, Course::getTitle, (a, b) -> a));

        // KPIs toàn hệ thống
        long totalAssessments = allExams.size();
        long totalAttempts = gradedAttempts.size();
        long totalStudents = gradedAttempts.stream().map(ExamAttempt::getStudentId).filter(Objects::nonNull).distinct().count();
        double avgScore = gradedAttempts.isEmpty() ? 0.0
                : round2(gradedAttempts.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).average().orElse(0.0));
        long passedCount = gradedAttempts.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        double passRate = totalAttempts > 0 ? round1(passedCount * 100.0 / totalAttempts) : 0.0;
        double failRate = totalAttempts > 0 ? round1(100.0 - passRate) : 0.0;

        // Danh sách giảng viên có bài đánh giá
        Map<Long, String> instructorMap = new LinkedHashMap<>();
        for (CertExam e : allExams) {
            if (e.getCreatedBy() != null) {
                instructorMap.putIfAbsent(e.getCreatedBy(), e.getCreatedByName() != null ? e.getCreatedByName() : ("Giảng viên #" + e.getCreatedBy()));
            }
        }
        List<Map<String, Object>> instructors = instructorMap.entrySet().stream()
                .map(en -> Map.<String, Object>of("id", en.getKey(), "name", en.getValue()))
                .toList();

        // Lọc danh sách bài đánh giá
        String kw = keyword != null ? keyword.trim().toLowerCase(Locale.ROOT) : "";
        List<Map<String, Object>> filtered = new ArrayList<>();
        for (CertExam e : allExams) {
            if (instructorId != null && !instructorId.equals(e.getCreatedBy())) continue;
            if (subjectId != null && (e.getSubject() == null || !subjectId.equals(e.getSubject().getId()))) continue;
            if (difficulty != null && !difficulty.isBlank() && !difficulty.equalsIgnoreCase(e.getDifficultyLevel())) continue;
            if (status != null && !status.isBlank()) {
                String effStatus = Boolean.TRUE.equals(e.getHiddenByAdmin()) ? CertConstants.EXAM_HIDDEN : e.getStatus();
                if (!status.equalsIgnoreCase(effStatus)) continue;
            }
            if (!kw.isEmpty()) {
                String hay = (safe(e.getTitle()) + " " + safe(e.getCreatedByName()) + " " + safe(e.getTopicNames())).toLowerCase(Locale.ROOT);
                if (!hay.contains(kw)) continue;
            }
            filtered.add(toAssessmentSummaryDto(e, attemptsByExam.getOrDefault(e.getId(), List.of()), courseTitleMap));
        }

        // Thống kê theo chủ đề (Subject), khóa học (Course), giảng viên (Instructor)
        List<Map<String, Object>> statsBySubject = buildGroupedStats(gradedAttempts,
                a -> a.getExam() != null && a.getExam().getSubject() != null ? a.getExam().getSubject().getName() : "Khác");
        List<Map<String, Object>> statsByCourse = buildGroupedStats(gradedAttempts,
                a -> a.getExam() != null && a.getExam().getCourseId() != null
                        ? courseTitleMap.getOrDefault(a.getExam().getCourseId(), "Khóa học #" + a.getExam().getCourseId())
                        : "Đánh giá độc lập");
        List<Map<String, Object>> statsByInstructor = buildGroupedStats(gradedAttempts,
                a -> a.getExam() != null && a.getExam().getCreatedByName() != null ? a.getExam().getCreatedByName() : "Hệ thống");

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("totalAssessments", totalAssessments);
        kpis.put("totalAttempts", totalAttempts);
        kpis.put("totalStudents", totalStudents);
        kpis.put("averageScore", avgScore);
        kpis.put("passRate", passRate);
        kpis.put("failRate", failRate);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("kpis", kpis);
        res.put("assessments", filtered);
        res.put("instructors", instructors);
        res.put("statsBySubject", statsBySubject);
        res.put("statsByCourse", statsByCourse);
        res.put("statsByInstructor", statsByInstructor);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/admin/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> adminGetDetail(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isAdmin()) return WebApiHelper.forbidden("Chỉ Quản trị viên mới có quyền truy cập.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");

        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        Map<Long, String> courseMap = courseRepository.findAll().stream()
                .collect(Collectors.toMap(Course::getId, Course::getTitle, (a, b) -> a));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("assessment", toAssessmentDetailDto(exam, attempts, courseMap));
        res.put("canEditContent", false); // Admin không chỉnh sửa trực tiếp nội dung bài của giảng viên
        return ResponseEntity.ok(res);
    }

    @PostMapping("/admin/{id}/visibility")
    @Transactional
    public ResponseEntity<Map<String, Object>> adminToggleVisibility(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isAdmin()) return WebApiHelper.forbidden("Chỉ Quản trị viên mới có quyền ẩn hoặc khôi phục bài đánh giá.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");

        String action = String.valueOf(body.getOrDefault("action", "")).toUpperCase(Locale.ROOT);
        String reason = body.get("reason") != null ? String.valueOf(body.get("reason")).trim() : "";

        switch (action) {
            case "HIDE" -> {
                exam.setHiddenByAdmin(true);
                exam.setAdminHiddenReason(reason.isEmpty() ? "Ẩn bởi Quản trị viên do vi phạm quy định." : reason);
                exam.setStatus(CertConstants.EXAM_HIDDEN);
            }
            case "RESTORE" -> {
                exam.setHiddenByAdmin(false);
                exam.setAdminHiddenReason(null);
                exam.setStatus(CertConstants.EXAM_PUBLISHED);
                if (exam.getPublishedAt() == null) exam.setPublishedAt(LocalDateTime.now());
            }
            case "CLOSE" -> {
                exam.setStatus(CertConstants.EXAM_CLOSED);
            }
            case "PUBLISH" -> {
                exam.setHiddenByAdmin(false);
                exam.setStatus(CertConstants.EXAM_PUBLISHED);
                if (exam.getPublishedAt() == null) exam.setPublishedAt(LocalDateTime.now());
            }
            default -> {
                return WebApiHelper.badRequest("Thao tác không hợp lệ (HIDE / RESTORE / CLOSE / PUBLISH).");
            }
        }
        exam.setUpdatedAt(LocalDateTime.now());
        examRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã cập nhật trạng thái hiển thị bài đánh giá.",
                "status", exam.getStatus(),
                "hiddenByAdmin", Boolean.TRUE.equals(exam.getHiddenByAdmin())
        ));
    }

    @GetMapping("/admin/export")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> adminExportExcel(HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null || !user.isAdmin()) {
            return ResponseEntity.status(403).build();
        }
        try {
            List<CertExam> allExams = examRepository.findAllByOrderByIdDesc();
            List<ExamAttempt> allAttempts = attemptRepository.findAllByOrderByStartedAtDesc();
            Map<Long, List<ExamAttempt>> byExam = allAttempts.stream()
                    .filter(a -> !a.isInProgress() && a.getExam() != null)
                    .collect(Collectors.groupingBy(a -> a.getExam().getId()));
            Map<Long, String> courseMap = courseRepository.findAll().stream()
                    .collect(Collectors.toMap(Course::getId, Course::getTitle, (a, b) -> a));

            List<Map<String, Object>> rows = allExams.stream()
                    .map(e -> toAssessmentSummaryDto(e, byExam.getOrDefault(e.getId(), List.of()), courseMap))
                    .toList();

            byte[] xlsx = excelExportService.exportAdminOverview(rows, allAttempts);
            String filename = "BaoCao_DanhGiaNangLuc_HeThong_" + LocalDateTime.now().format(DateTimeFormatter.ofPattern("yyyyMMdd_HHmm")) + ".xlsx";
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString())
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(xlsx);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    // =========================================================================
    // 2. INSTRUCTOR ENDPOINTS (Chỉ quản lý bài đánh giá do chính mình tạo)
    // =========================================================================

    @GetMapping("/instructor/list")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> instructorList(HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isInstructor()) return WebApiHelper.forbidden("Chỉ Giảng viên mới có quyền quản lý bài đánh giá của mình.");

        List<CertExam> exams = examRepository.findByCreatedByOrderByIdDesc(user.id());
        List<ExamAttempt> attempts = attemptRepository.findByExamCreatedByOrderByStartedAtDesc(user.id());
        List<ExamAttempt> graded = attempts.stream().filter(a -> !a.isInProgress()).toList();

        Map<Long, List<ExamAttempt>> byExam = graded.stream()
                .filter(a -> a.getExam() != null)
                .collect(Collectors.groupingBy(a -> a.getExam().getId()));
        Map<Long, String> courseMap = courseRepository.findAll().stream()
                .collect(Collectors.toMap(Course::getId, Course::getTitle, (a, b) -> a));

        long publishedCount = exams.stream().filter(e -> CertConstants.EXAM_PUBLISHED.equals(e.getStatus()) && !Boolean.TRUE.equals(e.getHiddenByAdmin())).count();
        long draftCount = exams.stream().filter(e -> CertConstants.EXAM_DRAFT.equals(e.getStatus())).count();
        double avgScore = graded.isEmpty() ? 0.0
                : round2(graded.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).average().orElse(0.0));
        long passed = graded.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        double passRate = !graded.isEmpty() ? round1(passed * 100.0 / graded.size()) : 0.0;

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalAssessments", exams.size());
        stats.put("publishedCount", publishedCount);
        stats.put("draftCount", draftCount);
        stats.put("totalAttempts", graded.size());
        stats.put("averageScore", avgScore);
        stats.put("passRate", passRate);

        List<Map<String, Object>> items = exams.stream()
                .map(e -> toAssessmentSummaryDto(e, byExam.getOrDefault(e.getId(), List.of()), courseMap))
                .toList();

        return ResponseEntity.ok(Map.of("success", true, "stats", stats, "assessments", items));
    }

    @GetMapping("/instructor/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> instructorGetOne(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isInstructor()) return WebApiHelper.forbidden("Chỉ Giảng viên mới có quyền truy cập.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.isOwner(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn chỉ được xem và chỉnh sửa bài đánh giá do chính mình tạo.");

        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        Map<Long, String> courseMap = courseRepository.findAll().stream()
                .collect(Collectors.toMap(Course::getId, Course::getTitle, (a, b) -> a));

        List<Map<String, Object>> bankQuestions = questionRepository.findBySubjectIdAndStatusOrderByIdDesc(
                        exam.getSubject().getId(), CertConstants.CONTENT_ACTIVE)
                .stream().limit(200).map(this::toBankQuestionDto).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("assessment", toAssessmentDetailDto(exam, attempts, courseMap));
        res.put("bankQuestions", bankQuestions);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/instructor")
    @Transactional
    public ResponseEntity<Map<String, Object>> instructorCreate(@RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isInstructor()) return WebApiHelper.forbidden("Chỉ Giảng viên mới được tạo bài đánh giá mới.");

        CertExam exam = new CertExam();
        String err = applyPayload(exam, body);
        if (err != null) return WebApiHelper.badRequest(err);

        exam.setExamType(CertConstants.EXAM_TYPE_MOCK);
        if (exam.getExamFormat() == null || exam.getExamFormat().isBlank()) {
            exam.setExamFormat(CertConstants.FORMAT_COMBINED);
        }
        exam.setMcqTotalScore(CertConstants.MAX_SCORE_SCALE_10);
        exam.setPracticalTotalScoreConfig(
                CertConstants.FORMAT_THEORY_ONLY.equals(exam.getExamFormat())
                        ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                        : CertConstants.MAX_SCORE_SCALE_10
        );
        exam.setTotalScoreConfig(CertConstants.MAX_SCORE_SCALE_10);
        exam.setStatus(CertConstants.EXAM_DRAFT);
        exam.setHiddenByAdmin(false);
        exam.setCreatedBy(user.id());
        exam.setCreatedByName(user.name());
        exam.setCreatedAt(LocalDateTime.now());
        exam.setUpdatedAt(LocalDateTime.now());
        exam = examRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã tạo bản nháp bài đánh giá thành công!",
                "id", exam.getId(),
                "assessment", toAssessmentSummaryDto(exam, List.of(), Map.of())
        ));
    }

    @PutMapping("/instructor/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> instructorUpdate(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");

        // Chặn tuyệt đối Admin hoặc Giảng viên khác chỉnh sửa nội dung bài đánh giá của tác giả
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa nội dung bài đánh giá này.");
        }

        String err = applyPayload(exam, body);
        if (err != null) return WebApiHelper.badRequest(err);

        if (!attemptRepository.findByExamIdOrderByStartedAtDesc(id).isEmpty()) {
            exam.setExamVersion((exam.getExamVersion() != null ? exam.getExamVersion() : 1) + 1);
        }
        exam.setUpdatedAt(LocalDateTime.now());
        examRepository.save(exam);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã lưu thay đổi bài đánh giá!",
                "assessment", toAssessmentSummaryDto(exam, List.of(), Map.of())
        ));
    }

    @PostMapping("/instructor/{id}/practical-tasks")
    @Transactional
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, Object>> instructorSetPracticalTasks(
            @PathVariable Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa bài đánh giá này.");
        }

        Object rawTasks = body.get("tasks");
        if (!(rawTasks instanceof List<?> list)) {
            return WebApiHelper.badRequest("Danh sách bài thực hành không hợp lệ.");
        }

        List<ExamPracticalTask> nextTasks = new ArrayList<>();
        BigDecimal total = BigDecimal.ZERO;
        Set<Long> seenTaskIds = new HashSet<>();
        int order = 1;
        for (Object obj : list) {
            if (!(obj instanceof Map<?, ?> m)) continue;
            Long taskId = toLong(m.get("taskId"));
            if (taskId == null || !seenTaskIds.add(taskId)) continue;
            PracticalTask pt = practicalTaskRepository.findById(taskId).orElse(null);
            if (pt == null) return WebApiHelper.badRequest("Không tìm thấy bài thực hành #" + taskId);

            BigDecimal sc = m.get("examScore") != null
                    ? new BigDecimal(String.valueOf(m.get("examScore"))).setScale(2, RoundingMode.HALF_UP)
                    : new BigDecimal("10.00");
            if (sc.compareTo(BigDecimal.ZERO) <= 0) return WebApiHelper.badRequest("Điểm bài thực hành phải lớn hơn 0.");
            total = total.add(sc);

            ExamPracticalTask ept = new ExamPracticalTask();
            ept.setExam(exam);
            ept.setTask(pt);
            ept.setExamScore(sc);
            ept.setOrderIndex(order++);
            nextTasks.add(ept);
        }

        if (!nextTasks.isEmpty() && total.subtract(CertConstants.MAX_SCORE_SCALE_10).abs().compareTo(new BigDecimal("0.05")) > 0) {
            return WebApiHelper.badRequest("Tổng điểm phần thực hành phải đúng bằng 10.00 (hiện tại: " + total + ").");
        }

        // Flush DELETE trước khi INSERT để tránh lỗi UniqueConstraint (exam_id, practical_task_id) của Hibernate
        exam.getExamTasks().clear();
        examRepository.saveAndFlush(exam);
        exam.getExamTasks().addAll(nextTasks);

        // Tự động đồng bộ examFormat theo danh sách bài thực hành đã gắn
        if (!exam.getExamTasks().isEmpty()) {
            if (exam.getExamFormat() == null || exam.isTheoryOnly()) {
                exam.setExamFormat(CertConstants.FORMAT_COMBINED);
            }
            exam.setPracticalTotalScoreConfig(total.setScale(2, RoundingMode.HALF_UP));
        } else {
            exam.setPracticalTotalScoreConfig(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            if (CertConstants.FORMAT_COMBINED.equals(exam.getExamFormat())) {
                exam.setExamFormat(CertConstants.FORMAT_THEORY_ONLY);
            }
        }

        exam.setUpdatedAt(LocalDateTime.now());
        examRepository.save(exam);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã lưu cấu hình phần thực hành (" + exam.getExamTasks().size() + " bài)!",
                "taskCount", exam.getExamTasks().size(),
                "examFormat", exam.getExamFormat(),
                "practicalTotalScore", total
        ));
    }

    @PostMapping("/instructor/{id}/clone")
    @Transactional
    public ResponseEntity<Map<String, Object>> instructorClone(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isInstructor()) return WebApiHelper.forbidden("Chỉ Giảng viên mới có quyền sao chép bài đánh giá.");

        CertExam src = examRepository.findById(id).orElse(null);
        if (src == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.isOwner(src.getCreatedBy())) return WebApiHelper.forbidden("Bạn chỉ có thể sao chép bài đánh giá của chính mình.");

        CertExam copy = new CertExam();
        copy.setTitle(src.getTitle() + " (Bản sao)");
        copy.setExamCode("DGNL-" + LocalDateTime.now().getYear() + "-" + (1000 + new Random().nextInt(9000)));
        copy.setExamType(CertConstants.EXAM_TYPE_MOCK);
        copy.setSubject(src.getSubject());
        copy.setCourseId(src.getCourseId());
        copy.setThumbnailUrl(src.getThumbnailUrl());
        copy.setTopicNames(src.getTopicNames());
        copy.setDifficultyLevel(src.getDifficultyLevel());
        copy.setDescription(src.getDescription());
        copy.setInstructions(src.getInstructions());
        copy.setDurationMinutes(src.getDurationMinutes());
        copy.setPassScore(src.getPassScore());
        copy.setMcqTotalScore(CertConstants.MAX_SCORE_SCALE_10);
        copy.setPracticalTotalScoreConfig(src.getPracticalTotalScoreConfig() != null
                ? src.getPracticalTotalScoreConfig()
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        copy.setTotalScoreConfig(CertConstants.MAX_SCORE_SCALE_10);
        copy.setExamFormat(src.getExamFormat() != null ? src.getExamFormat() : CertConstants.FORMAT_COMBINED);
        copy.setQuestionMode(src.getQuestionMode());
        copy.setRandomCount(src.getRandomCount());
        copy.setEasyPercent(src.getEasyPercent());
        copy.setMediumPercent(src.getMediumPercent());
        copy.setHardPercent(src.getHardPercent());
        copy.setShuffleQuestions(src.getShuffleQuestions());
        copy.setShuffleOptions(src.getShuffleOptions());
        copy.setShowAnswers(src.getShowAnswers());
        copy.setShowDetailedExplanation(src.getShowDetailedExplanation());
        copy.setAllowRetake(src.getAllowRetake());
        copy.setAllowAiExplanation(src.getAllowAiExplanation());
        copy.setAllowBackNavigation(src.getAllowBackNavigation());
        copy.setAllowFlagQuestions(src.getAllowFlagQuestions());
        copy.setAutoSaveAnswers(src.getAutoSaveAnswers());
        copy.setEnableTimeLimit(src.getEnableTimeLimit());
        copy.setAutoSubmitOnTimeout(src.getAutoSubmitOnTimeout());
        copy.setAutoDistributeScores(src.getAutoDistributeScores());
        copy.setMaxAttempts(src.getMaxAttempts());
        copy.setStatus(CertConstants.EXAM_DRAFT);
        copy.setHiddenByAdmin(false);
        copy.setCreatedBy(user.id());
        copy.setCreatedByName(user.name());
        copy.setCreatedAt(LocalDateTime.now());
        copy.setUpdatedAt(LocalDateTime.now());
        copy = examRepository.save(copy);

        for (ExamQuestion eq : src.getExamQuestions()) {
            ExamQuestion neq = new ExamQuestion();
            neq.setExam(copy);
            neq.setQuestion(eq.getQuestion());
            neq.setOrderIndex(eq.getOrderIndex());
            neq.setQuestionScore(eq.getQuestionScore());
            neq.setSectionName(eq.getSectionName());
            examQuestionRepository.save(neq);
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã sao chép bài đánh giá!", "id", copy.getId()));
    }

    @PostMapping("/instructor/{id}/publish")
    @Transactional
    public ResponseEntity<Map<String, Object>> instructorPublish(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn chỉ có thể xuất bản bài đánh giá do chính mình tạo.");
        }
        if (Boolean.TRUE.equals(exam.getHiddenByAdmin())) {
            return WebApiHelper.badRequest("Bài đánh giá đang bị Quản trị viên ẩn, không thể tự xuất bản.");
        }

        // Kiểm tra tính hợp lệ trước khi xuất bản
        List<String> errors = validateExamForPublish(exam);
        if (!errors.isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("success", false, "error", String.join(" ", errors), "validationErrors", errors));
        }

        exam.setStatus(CertConstants.EXAM_PUBLISHED);
        exam.setPublishedAt(LocalDateTime.now());
        exam.setUpdatedAt(LocalDateTime.now());
        examRepository.save(exam);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xuất bản bài đánh giá thành công!"));
    }

    @PostMapping("/instructor/{id}/hide")
    @Transactional
    public ResponseEntity<Map<String, Object>> instructorHide(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền ẩn bài đánh giá này.");
        }

        exam.setStatus(CertConstants.EXAM_CLOSED);
        exam.setUpdatedAt(LocalDateTime.now());
        examRepository.save(exam);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã ẩn bài đánh giá."));
    }

    @DeleteMapping("/instructor/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> instructorDelete(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn chỉ có thể xóa bài đánh giá do chính mình tạo.");
        }

        aiAnalysisRepository.deleteByExamId(id);
        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        if (!attempts.isEmpty()) {
            attemptRepository.deleteAll(attempts);
        }
        examRepository.delete(exam);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài đánh giá."));
    }

    // ---- Step 2: Question Management for Instructor ----

    @PostMapping("/instructor/{id}/questions/manual")
    @Transactional
    public ResponseEntity<Map<String, Object>> addManualQuestion(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa câu hỏi của bài đánh giá này.");
        }

        BankQuestion q = new BankQuestion();
        q.setSubject(exam.getSubject());
        String err = applyQuestionPayload(q, body, exam.getSubject());
        if (err != null) return WebApiHelper.badRequest(err);

        q.setCreatedBy(user.id());
        q.setCreatedByName(user.name());
        q.setStatus(CertConstants.CONTENT_ACTIVE);
        q.setAiGenerated(Boolean.TRUE.equals(body.get("aiGenerated")));
        q.setAiVerified(body.containsKey("aiVerified") ? Boolean.TRUE.equals(body.get("aiVerified")) : !Boolean.TRUE.equals(q.getAiGenerated()));
        q = questionRepository.save(q);

        ExamQuestion eq = new ExamQuestion();
        eq.setExam(exam);
        eq.setQuestion(q);
        eq.setOrderIndex(exam.getExamQuestions().size() + 1);
        if (body.get("questionScore") != null && !String.valueOf(body.get("questionScore")).isBlank()) {
            eq.setQuestionScore(new BigDecimal(String.valueOf(body.get("questionScore"))).setScale(2, RoundingMode.HALF_UP));
        }
        examQuestionRepository.save(eq);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm câu hỏi vào bài đánh giá!", "question", toBankQuestionDto(q)));
    }

    @PutMapping("/instructor/{id}/questions/{questionId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateExamQuestion(@PathVariable Long id, @PathVariable Long questionId, @RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa câu hỏi của bài đánh giá này.");
        }

        BankQuestion q = questionRepository.findById(questionId).orElse(null);
        if (q == null) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");

        String err = applyQuestionPayload(q, body, exam.getSubject());
        if (err != null) return WebApiHelper.badRequest(err);
        if (body.containsKey("aiVerified")) {
            q.setAiVerified(Boolean.TRUE.equals(body.get("aiVerified")));
        }
        q.setUpdatedAt(LocalDateTime.now());
        questionRepository.save(q);

        for (ExamQuestion eq : exam.getExamQuestions()) {
            if (eq.getQuestion().getId().equals(questionId) && body.containsKey("questionScore")) {
                Object sc = body.get("questionScore");
                eq.setQuestionScore(sc != null && !String.valueOf(sc).isBlank()
                        ? new BigDecimal(String.valueOf(sc)).setScale(2, RoundingMode.HALF_UP) : null);
                examQuestionRepository.save(eq);
            }
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã cập nhật câu hỏi!", "question", toBankQuestionDto(q)));
    }

    @PostMapping("/instructor/{id}/questions/{questionId}/verify")
    @Transactional
    public ResponseEntity<Map<String, Object>> verifyAiQuestion(@PathVariable Long id, @PathVariable Long questionId, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền xác nhận câu hỏi này.");
        }
        BankQuestion q = questionRepository.findById(questionId).orElse(null);
        if (q == null) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");
        q.setAiVerified(true);
        q.setUpdatedAt(LocalDateTime.now());
        questionRepository.save(q);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xác nhận câu hỏi AI hợp lệ."));
    }

    @PostMapping("/instructor/{id}/questions/from-bank")
    @Transactional
    public ResponseEntity<Map<String, Object>> attachFromBank(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa bài đánh giá này.");
        }

        List<Long> qIds = toLongList(body.get("questionIds"));
        Set<Long> existing = exam.getExamQuestions().stream().map(eq -> eq.getQuestion().getId()).collect(Collectors.toSet());
        int order = exam.getExamQuestions().size() + 1;
        int added = 0;
        for (Long qId : qIds) {
            if (existing.contains(qId)) continue;
            BankQuestion q = questionRepository.findById(qId).orElse(null);
            if (q == null) continue;
            ExamQuestion eq = new ExamQuestion();
            eq.setExam(exam);
            eq.setQuestion(q);
            eq.setOrderIndex(order++);
            examQuestionRepository.save(eq);
            added++;
        }
        return ResponseEntity.ok(Map.of("success", true, "addedCount", added, "message", "Đã thêm " + added + " câu hỏi từ ngân hàng."));
    }

    @PostMapping("/instructor/{id}/questions/random")
    @Transactional
    public ResponseEntity<Map<String, Object>> attachRandomQuestions(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa bài đánh giá này.");
        }

        int count = toInt(body.get("count"), 10);
        Long topicId = toLong(body.get("topicId"));
        String difficulty = body.get("difficulty") != null ? String.valueOf(body.get("difficulty")) : "";

        Set<Long> existing = exam.getExamQuestions().stream().map(eq -> eq.getQuestion().getId()).collect(Collectors.toSet());
        List<BankQuestion> pool = questionRepository.findBySubjectIdAndStatusOrderByIdDesc(exam.getSubject().getId(), CertConstants.CONTENT_ACTIVE)
                .stream()
                .filter(q -> !existing.contains(q.getId()))
                .filter(q -> topicId == null || (q.getTopic() != null && topicId.equals(q.getTopic().getId())))
                .filter(q -> difficulty.isBlank() || difficulty.equalsIgnoreCase(q.getDifficulty()))
                .collect(Collectors.toCollection(ArrayList::new));

        Collections.shuffle(pool);
        int order = exam.getExamQuestions().size() + 1;
        int added = 0;
        for (BankQuestion q : pool.stream().limit(count).toList()) {
            ExamQuestion eq = new ExamQuestion();
            eq.setExam(exam);
            eq.setQuestion(q);
            eq.setOrderIndex(order++);
            examQuestionRepository.save(eq);
            added++;
        }
        return ResponseEntity.ok(Map.of("success", true, "addedCount", added, "message", "Đã chọn ngẫu nhiên " + added + " câu hỏi."));
    }

    @PostMapping("/instructor/{id}/questions/import")
    @Transactional
    public ResponseEntity<Map<String, Object>> importQuestionsToExam(@PathVariable Long id, @RequestParam("file") MultipartFile file, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền import câu hỏi vào bài đánh giá này.");
        }

        var preview = excelImportService.previewFile(file, exam.getSubject().getId());
        if (!preview.valid() || preview.validRows() == 0) {
            return WebApiHelper.badRequest(preview.globalError() != null ? preview.globalError() : "Tệp không có câu hỏi hợp lệ nào.");
        }

        int order = exam.getExamQuestions().size() + 1;
        int imported = 0;
        for (var r : preview.rows()) {
            if (r.hasError()) continue;
            BankQuestion q = new BankQuestion();
            q.setSubject(exam.getSubject());
            q.setContent(r.content().trim());
            boolean isMulti = r.answer() != null && r.answer().length() > 1;
            q.setType(isMulti ? CertConstants.MULTIPLE_CHOICE : CertConstants.SINGLE_CHOICE);
            q.setDifficulty(mapDifficultyStr(r.difficultyStr()));
            q.setScore(1.0);
            q.setExplanation(r.explanation());
            q.setStatus(CertConstants.CONTENT_ACTIVE);
            q.setAiGenerated(false);
            q.setAiVerified(true);
            q.setCreatedBy(user.id());
            q.setCreatedByName(user.name());
            String[] opts = {r.optionA(), r.optionB(), r.optionC(), r.optionD()};
            String ansRaw = r.answer() != null ? r.answer().trim() : "";
            for (int i = 0; i < 4; i++) {
                if (opts[i] != null && !opts[i].isBlank()) {
                    char letter = (char) ('A' + i);
                    String optText = opts[i].trim();
                    boolean isCorrect = ansRaw.toUpperCase().contains(String.valueOf(letter))
                            || ansRaw.equalsIgnoreCase(optText);
                    q.addOption(new QuestionOption(optText, isCorrect, i));
                }
            }
            q = questionRepository.save(q);

            ExamQuestion eq = new ExamQuestion();
            eq.setExam(exam);
            eq.setQuestion(q);
            eq.setOrderIndex(order++);
            examQuestionRepository.save(eq);
            imported++;
        }
        return ResponseEntity.ok(Map.of("success", true, "importedCount", imported, "message", "Đã import thành công " + imported + " câu hỏi từ tài liệu."));
    }

    @PostMapping("/instructor/{id}/questions/ai-generate")
    @Transactional
    public ResponseEntity<Map<String, Object>> aiGenerateQuestions(@PathVariable Long id, @RequestBody Map<String, Object> body, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền tạo câu hỏi cho bài đánh giá này.");
        }

        String topic = body.get("topic") != null ? String.valueOf(body.get("topic")) : exam.getTitle();
        Long lessonId = toLong(body.get("lessonId"));
        int numQuestions = toInt(body.get("numQuestions"), 5);
        String difficulty = body.get("difficulty") != null ? String.valueOf(body.get("difficulty")) : "MEDIUM";
        List<String> types = body.get("questionTypes") instanceof List<?> list
                ? list.stream().map(String::valueOf).toList()
                : List.of(CertConstants.SINGLE_CHOICE, CertConstants.MULTIPLE_CHOICE, CertConstants.TRUE_FALSE);

        List<Map<String, Object>> generated = aiAnalysisService.generateQuestionsViaAi(topic, lessonId, numQuestions, difficulty, types);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "questions", generated,
                "message", generated.isEmpty()
                        ? "Không thể kết nối AI Service để tạo câu hỏi. Vui lòng thử lại hoặc thêm câu hỏi thủ công."
                        : "AI đã tạo " + generated.size() + " câu hỏi nháp. Vui lòng kiểm tra và xác nhận trước khi xuất bản."
        ));
    }

    @DeleteMapping("/instructor/{id}/questions/{questionId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> removeQuestionFromExam(@PathVariable Long id, @PathVariable Long questionId, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.canEditAssessmentContent(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa câu hỏi khỏi bài đánh giá này.");
        }

        exam.getExamQuestions().removeIf(eq -> eq.getQuestion().getId().equals(questionId));
        examRepository.save(exam);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã gỡ câu hỏi khỏi bài đánh giá."));
    }

    // ---- Instructor Results & Analytics ----

    @GetMapping("/instructor/{id}/results")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> instructorExamResults(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (!user.isAdmin() && !user.isOwner(exam.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền xem kết quả bài đánh giá của giảng viên khác.");
        }

        List<ExamAttempt> allAttempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        List<ExamAttempt> graded = allAttempts.stream().filter(a -> !a.isInProgress()).toList();

        // Phân bố điểm
        int[] buckets = new int[6]; // [0-2, 2-4, 4-5, 5-6.5, 6.5-8, 8-10]
        double sumScore = 0;
        long passedCount = 0;
        Map<Long, int[]> questionStats = new LinkedHashMap<>(); // [wrongOrBlank, total]
        Map<Long, String> questionTexts = new LinkedHashMap<>();
        Map<String, int[]> topicStats = new LinkedHashMap<>(); // [correct, total]

        List<Map<String, Object>> attemptDtos = new ArrayList<>();
        for (ExamAttempt a : graded) {
            double sc = a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0;
            sumScore += sc;
            if (Boolean.TRUE.equals(a.getPassed())) passedCount++;
            if (sc < 2) buckets[0]++;
            else if (sc < 4) buckets[1]++;
            else if (sc < 5) buckets[2]++;
            else if (sc < 6.5) buckets[3]++;
            else if (sc < 8) buckets[4]++;
            else buckets[5]++;

            List<StudentAnswer> ansList = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(a.getId());
            int blank = 0;
            int correct = 0;
            for (StudentAnswer sa : ansList) {
                boolean ok = Boolean.TRUE.equals(sa.getIsCorrect());
                if (ok) correct++;
                else if (!sa.isAnswered()) blank++;

                if (sa.getQuestion() != null) {
                    Long qId = sa.getQuestion().getId();
                    questionTexts.putIfAbsent(qId, sa.getQuestion().getContent());
                    int[] qs = questionStats.computeIfAbsent(qId, k -> new int[2]);
                    qs[1]++;
                    if (!ok) qs[0]++;

                    String topic = sa.getQuestion().getTopic() != null ? sa.getQuestion().getTopic().getName()
                            : (sa.getQuestion().getSubject() != null ? sa.getQuestion().getSubject().getName() : "Chung");
                    int[] ts = topicStats.computeIfAbsent(topic, k -> new int[2]);
                    ts[1]++;
                    if (ok) ts[0]++;
                }
            }
            int totalQ = ansList.size();
            Map<String, Object> am = new LinkedHashMap<>();
            am.put("attemptId", a.getId());
            am.put("studentId", a.getStudentId());
            am.put("studentName", a.getStudentName());
            am.put("score", sc);
            am.put("passScore", a.getPassScore() != null ? a.getPassScore().doubleValue() : 5.0);
            am.put("passed", Boolean.TRUE.equals(a.getPassed()));
            am.put("evaluationResult", a.getEvaluationResult());
            am.put("status", a.getStatus());
            am.put("correctCount", correct);
            am.put("wrongCount", Math.max(0, totalQ - correct - blank));
            am.put("blankCount", blank);
            am.put("questionCount", totalQ);
            am.put("durationText", a.getDurationText());
            am.put("durationSeconds", a.getDurationSeconds());
            am.put("submittedAt", a.getSubmittedAt());
            am.put("autoSubmitted", Boolean.TRUE.equals(a.getAutoSubmitted()));
            attemptDtos.add(am);
        }

        List<Map<String, Object>> hardQuestions = questionStats.entrySet().stream()
                .map(en -> {
                    int wrong = en.getValue()[0];
                    int total = en.getValue()[1];
                    double wrongRate = total > 0 ? round1(wrong * 100.0 / total) : 0.0;
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("questionId", en.getKey());
                    m.put("content", questionTexts.get(en.getKey()));
                    m.put("wrongCount", wrong);
                    m.put("totalAttempts", total);
                    m.put("wrongRate", wrongRate);
                    return m;
                })
                .sorted((a, b) -> Double.compare(((Number) b.get("wrongRate")).doubleValue(), ((Number) a.get("wrongRate")).doubleValue()))
                .limit(10)
                .toList();

        List<Map<String, Object>> weakTopics = topicStats.entrySet().stream()
                .map(en -> {
                    int correct = en.getValue()[0];
                    int total = en.getValue()[1];
                    double acc = total > 0 ? round1(correct * 100.0 / total) : 0.0;
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("topic", en.getKey());
                    m.put("correct", correct);
                    m.put("total", total);
                    m.put("accuracy", acc);
                    return m;
                })
                .sorted(Comparator.comparingDouble(m -> ((Number) m.get("accuracy")).doubleValue()))
                .toList();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalAttempts", graded.size());
        summary.put("uniqueStudents", graded.stream().map(ExamAttempt::getStudentId).distinct().count());
        summary.put("averageScore", graded.isEmpty() ? 0.0 : round2(sumScore / graded.size()));
        summary.put("passRate", graded.isEmpty() ? 0.0 : round1(passedCount * 100.0 / graded.size()));
        summary.put("scoreDistribution", List.of(
                Map.of("label", "0 - 2", "count", buckets[0]),
                Map.of("label", "2 - 4", "count", buckets[1]),
                Map.of("label", "4 - 5", "count", buckets[2]),
                Map.of("label", "5 - 6.5", "count", buckets[3]),
                Map.of("label", "6.5 - 8", "count", buckets[4]),
                Map.of("label", "8 - 10", "count", buckets[5])
        ));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("examTitle", exam.getTitle());
        res.put("summary", summary);
        res.put("attempts", attemptDtos);
        res.put("highWrongQuestions", hardQuestions);
        res.put("weakTopics", weakTopics);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/instructor/{id}/export")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> instructorExportExcel(@PathVariable Long id, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return ResponseEntity.status(401).build();
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return ResponseEntity.notFound().build();
        if (!user.isAdmin() && !user.isOwner(exam.getCreatedBy())) return ResponseEntity.status(403).build();

        try {
            List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
            byte[] xlsx = excelExportService.exportExamResults(exam, attempts);
            String filename = "KetQua_DanhGia_" + id + ".xlsx";
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString())
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(xlsx);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    // =========================================================================
    // 3. STUDENT ENDPOINTS (Tổng quan, Thông tin, Làm bài, Kết quả, AI, Lịch sử)
    // =========================================================================

    @GetMapping("/student/overview")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> studentOverview(
            @RequestParam(required = false, defaultValue = "ALL") String tab,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String keyword,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);

        List<CertExam> published = examRepository.findByStatusOrderByPublishedAtDesc(CertConstants.EXAM_PUBLISHED)
                .stream()
                .filter(e -> !Boolean.TRUE.equals(e.getHiddenByAdmin()))
                .toList();

        List<ExamAttempt> myAttempts = user != null ? attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()) : List.of();
        List<ExamAttempt> myGraded = myAttempts.stream().filter(a -> !a.isInProgress()).toList();
        Map<Long, List<ExamAttempt>> myAttemptsByExam = myAttempts.stream()
                .filter(a -> a.getExam() != null)
                .collect(Collectors.groupingBy(a -> a.getExam().getId()));

        // Chỉ số KPI thực tế của học viên
        long completedExams = myGraded.stream().map(a -> a.getExam().getId()).distinct().count();
        double avgScore = myGraded.isEmpty() ? 0.0
                : round2(myGraded.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).average().orElse(0.0));
        double highestScore = myGraded.isEmpty() ? 0.0
                : round2(myGraded.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).max().orElse(0.0));
        long passedAttempts = myGraded.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        double passRate = !myGraded.isEmpty() ? round1(passedAttempts * 100.0 / myGraded.size()) : 0.0;

        // Tiến độ cải thiện năng lực (so sánh nửa sau vs nửa đầu các lượt gần nhất)
        double improvement = 0.0;
        if (myGraded.size() >= 2) {
            int mid = myGraded.size() / 2;
            double recentAvg = myGraded.subList(0, mid).stream().mapToDouble(a -> a.getTotalScore().doubleValue()).average().orElse(0.0);
            double earlierAvg = myGraded.subList(mid, myGraded.size()).stream().mapToDouble(a -> a.getTotalScore().doubleValue()).average().orElse(0.0);
            improvement = round2(recentAvg - earlierAvg);
        }

        String kw = keyword != null ? keyword.trim().toLowerCase(Locale.ROOT) : "";
        int countAll = 0;
        int countNotStarted = 0;
        int countInProgress = 0;
        int countCompleted = 0;
        List<Map<String, Object>> cards = new ArrayList<>();
        for (CertExam e : published) {
            if (subjectId != null && (e.getSubject() == null || !subjectId.equals(e.getSubject().getId()))) continue;
            if (difficulty != null && !difficulty.isBlank() && !difficulty.equalsIgnoreCase(e.getDifficultyLevel())) continue;
            if (!kw.isEmpty()) {
                String hay = (safe(e.getTitle()) + " " + safe(e.getDescription()) + " " + safe(e.getTopicNames())
                        + " " + (e.getSubject() != null ? safe(e.getSubject().getName()) : "")).toLowerCase(Locale.ROOT);
                if (!hay.contains(kw)) continue;
            }

            List<ExamAttempt> exAttempts = myAttemptsByExam.getOrDefault(e.getId(), List.of());
            ExamAttempt inProgress = exAttempts.stream()
                    .filter(a -> a.isInProgress() && a.getDeadlineAt() != null && LocalDateTime.now().isBefore(a.getDeadlineAt()))
                    .findFirst().orElse(null);
            ExamAttempt latestGraded = exAttempts.stream().filter(a -> !a.isInProgress()).findFirst().orElse(null);
            long gradedCount = exAttempts.stream().filter(a -> !a.isInProgress()).count();

            String studentStatus = inProgress != null ? "IN_PROGRESS" : (latestGraded != null ? "COMPLETED" : "NOT_STARTED");
            countAll++;
            if ("NOT_STARTED".equals(studentStatus)) countNotStarted++;
            else if ("IN_PROGRESS".equals(studentStatus)) countInProgress++;
            else if ("COMPLETED".equals(studentStatus)) countCompleted++;

            if ("NOT_STARTED".equalsIgnoreCase(tab) && !"NOT_STARTED".equals(studentStatus)) continue;
            if ("IN_PROGRESS".equalsIgnoreCase(tab) && !"IN_PROGRESS".equals(studentStatus)) continue;
            if ("COMPLETED".equalsIgnoreCase(tab) && !"COMPLETED".equals(studentStatus)) continue;

            Map<String, Object> card = new LinkedHashMap<>();
            card.put("id", e.getId());
            card.put("title", e.getTitle());
            card.put("description", e.getDescription());
            card.put("thumbnailUrl", e.getThumbnailUrl());
            card.put("subjectId", e.getSubject() != null ? e.getSubject().getId() : null);
            card.put("subjectCode", e.getSubject() != null ? e.getSubject().getCode() : "IT");
            card.put("subjectName", e.getSubject() != null ? e.getSubject().getName() : "CNTT");
            card.put("topicNames", e.getTopicNames());
            card.put("difficultyLevel", e.getDifficultyLevel());
            card.put("difficultyLabel", CertConstants.label(CertConstants.DIFFICULTIES, e.getDifficultyLevel()));
            card.put("assessmentLevel", e.getAssessmentLevel() != null ? e.getAssessmentLevel() : CertConstants.LEVEL_BASIC);
            card.put("moduleCode", e.getModuleCode());
            card.put("requireBasicPassed", Boolean.TRUE.equals(e.getRequireBasicPassed()));
            card.put("examFormat", e.getExamFormat());
            card.put("questionCount", e.getQuestionCount());
            card.put("practicalCount", e.getTaskCount());
            card.put("durationMinutes", e.getDurationMinutes());
            card.put("theoryDurationMinutes", e.getTheoryDurationMinutes() != null ? e.getTheoryDurationMinutes() : e.getDurationMinutes());
            card.put("practicalDurationMinutes", e.getPracticalDurationMinutes() != null ? e.getPracticalDurationMinutes() : e.getDurationMinutes());
            card.put("passScore", e.getPassScore() != null ? e.getPassScore().doubleValue() : 5.0);
            card.put("maxAttempts", e.getMaxAttempts() != null ? e.getMaxAttempts() : 0);
            card.put("attemptsUsed", gradedCount);
            card.put("studentStatus", studentStatus);
            card.put("inProgressAttemptId", inProgress != null ? inProgress.getId() : null);
            if (latestGraded != null) {
                card.put("latestResult", Map.of(
                        "attemptId", latestGraded.getId(),
                        "score", latestGraded.getTotalScore() != null ? latestGraded.getTotalScore().doubleValue() : 0.0,
                        "passed", Boolean.TRUE.equals(latestGraded.getPassed()),
                        "submittedAt", latestGraded.getSubmittedAt()
                ));
            }
            cards.add(card);
        }

        Map<String, Object> kpis = new LinkedHashMap<>();
        kpis.put("completedCount", completedExams);
        kpis.put("passedAttempts", passedAttempts);
        kpis.put("totalAttempts", myGraded.size());
        kpis.put("averageScore", avgScore);
        kpis.put("highestScore", highestScore);
        kpis.put("passRate", passRate);
        kpis.put("improvementDelta", improvement);

        Map<String, Object> statusCounts = new LinkedHashMap<>();
        statusCounts.put("all", countAll);
        statusCounts.put("notStarted", countNotStarted);
        statusCounts.put("inProgress", countInProgress);
        statusCounts.put("completed", countCompleted);

        boolean hasPassedBasic = myGraded.stream().anyMatch(a -> a.getExam() != null
                && CertConstants.LEVEL_BASIC.equalsIgnoreCase(a.getExam().getAssessmentLevel())
                && (CertConstants.EVAL_PASSED.equals(a.getEvaluationResult()) || Boolean.TRUE.equals(a.getPassed())));

        return ResponseEntity.ok(Map.of(
                "success", true,
                "hasPassedBasic", hasPassedBasic,
                "kpis", kpis,
                "statusCounts", statusCounts,
                "assessments", cards
        ));
    }

    @GetMapping("/student/{examId}/info")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> studentExamInfo(@PathVariable Long examId, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        CertExam exam = examRepository.findById(examId).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy bài đánh giá.");
        if (Boolean.TRUE.equals(exam.getHiddenByAdmin()) || (!CertConstants.EXAM_PUBLISHED.equals(exam.getStatus()) && (user == null || !user.isManager()))) {
            return WebApiHelper.forbidden("Bài đánh giá này hiện không khả dụng.");
        }

        List<ExamAttempt> myAttempts = user != null
                ? attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()).stream()
                    .filter(a -> a.getExam() != null && a.getExam().getId().equals(examId)).toList()
                : List.of();
        ExamAttempt inProgress = myAttempts.stream()
                .filter(a -> a.isInProgress() && a.getDeadlineAt() != null && LocalDateTime.now().isBefore(a.getDeadlineAt()))
                .findFirst().orElse(null);
        List<ExamAttempt> graded = myAttempts.stream().filter(a -> !a.isInProgress()).toList();
        int maxAtt = exam.getMaxAttempts() != null ? exam.getMaxAttempts() : 0;
        boolean canStart = inProgress != null || maxAtt == 0 || graded.size() < maxAtt || (user != null && user.isManager());

        Map<String, Object> info = new LinkedHashMap<>();
        info.put("id", exam.getId());
        info.put("title", exam.getTitle());
        info.put("description", exam.getDescription());
        info.put("instructions", exam.getInstructions());
        info.put("thumbnailUrl", exam.getThumbnailUrl());
        info.put("subjectName", exam.getSubject() != null ? exam.getSubject().getName() : "CNTT");
        info.put("topicNames", exam.getTopicNames());
        info.put("difficultyLevel", exam.getDifficultyLevel());
        info.put("difficultyLabel", CertConstants.label(CertConstants.DIFFICULTIES, exam.getDifficultyLevel()));
        info.put("questionCount", exam.getQuestionCount());
        info.put("durationMinutes", exam.getDurationMinutes());
        info.put("enableTimeLimit", !Boolean.FALSE.equals(exam.getEnableTimeLimit()));
        info.put("scaleMax", 10);
        info.put("passScore", exam.getPassScore() != null ? exam.getPassScore().doubleValue() : 5.0);
        info.put("maxAttempts", maxAtt);
        info.put("attemptsUsed", graded.size());
        info.put("remainingAttempts", maxAtt > 0 ? Math.max(0, maxAtt - graded.size()) : null);
        info.put("allowBackNavigation", !Boolean.FALSE.equals(exam.getAllowBackNavigation()));
        info.put("allowFlagQuestions", !Boolean.FALSE.equals(exam.getAllowFlagQuestions()));
        info.put("autoSubmitOnTimeout", !Boolean.FALSE.equals(exam.getAutoSubmitOnTimeout()));
        info.put("allowAiExplanation", !Boolean.FALSE.equals(exam.getAllowAiExplanation()));
        info.put("openAt", exam.getOpenAt());
        info.put("closeAt", exam.getCloseAt());
        info.put("inProgressAttemptId", inProgress != null ? inProgress.getId() : null);
        info.put("canStart", canStart);

        List<Map<String, Object>> recent = graded.stream().limit(5).map(a -> Map.<String, Object>of(
                "attemptId", a.getId(),
                "score", a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0,
                "passed", Boolean.TRUE.equals(a.getPassed()),
                "correctCount", a.getCorrectCount() != null ? a.getCorrectCount() : 0,
                "questionCount", a.getQuestionCount() != null ? a.getQuestionCount() : 0,
                "durationText", a.getDurationText(),
                "submittedAt", a.getSubmittedAt() != null ? a.getSubmittedAt().toString() : ""
        )).toList();

        return ResponseEntity.ok(Map.of("success", true, "assessment", info, "recentAttempts", recent));
    }

    @PostMapping("/student/{examId}/start")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentStart(@PathVariable Long examId, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        try {
            ExamAttempt attempt = examRoomService.startExam(examId, user);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", attempt.getId(),
                    "remainingSeconds", attempt.getRemainingSeconds()
            ));
        } catch (IllegalStateException | IllegalArgumentException e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @GetMapping("/student/attempts/{attemptId}/room")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentRoom(@PathVariable Long attemptId, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null) return WebApiHelper.notFound("Không tìm thấy lượt làm bài.");
        if (!user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            return WebApiHelper.forbidden("Bạn không có quyền truy cập bài làm của người khác.");
        }

        if (attempt.isFinished()) {
            return ResponseEntity.ok(Map.of("success", true, "alreadySubmitted", true, "attemptId", attempt.getId()));
        }

        // Hết giờ ở giai đoạn hiện tại -> tự động khóa & nộp tại backend
        LocalDateTime activeDl = attempt.isPracticalPhase() && attempt.getPracticalDeadlineAt() != null
                ? attempt.getPracticalDeadlineAt()
                : (attempt.getTheoryDeadlineAt() != null ? attempt.getTheoryDeadlineAt() : attempt.getDeadlineAt());
        if (activeDl != null && LocalDateTime.now().isAfter(activeDl)) {
            if (attempt.isPracticalPhase()) {
                examRoomService.submitPractical(attemptId, user, true);
                return ResponseEntity.ok(Map.of("success", true, "alreadySubmitted", true, "autoSubmitted", true, "attemptId", attempt.getId()));
            } else if (attempt.isTheoryPhase()) {
                ExamAttempt afterTheory = examRoomService.submitTheory(attemptId, user, true);
                if (afterTheory.isFinished()) {
                    return ResponseEntity.ok(Map.of("success", true, "alreadySubmitted", true, "autoSubmitted", true, "attemptId", attempt.getId()));
                }
                attempt = afterTheory;
            }
        }

        CertExam exam = attempt.getExam();
        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);

        // TUYỆT ĐỐI KHÔNG trả về đáp án đúng (isCorrect / correctTextAnswer / matching right-mapping) trong lúc làm bài!
        List<Map<String, Object>> questionItems = attempt.isTheoryPhase()
                ? answers.stream().map(this::toActiveRoomQuestionDto).toList()
                : List.of();

        List<TaskSubmission> subs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(attemptId);
        List<BigDecimal> normalizedRoomScores = normalizePracticalScoresToScale10(subs);
        List<Map<String, Object>> practicalItems = new ArrayList<>();
        for (int i = 0; i < subs.size(); i++) {
            TaskSubmission sub = subs.get(i);
            PracticalTask pt = sub.getTask();
            if (pt == null) continue;
            String subjCode = pt.getSubject() != null ? pt.getSubject().getCode() : null;
            String subjName = pt.getSubject() != null ? pt.getSubject().getName() : null;
            String resolvedOffice = CertConstants.resolveOfficeSubject(subjCode, subjName, pt.getTitle(), pt.getTemplateFileName());
            Map<String, Object> pm = new LinkedHashMap<>();
            pm.put("taskId", pt.getId());
            pm.put("submissionId", sub.getId());
            pm.put("title", pt.getTitle());
            pm.put("subjectCode", resolvedOffice != null ? resolvedOffice : (subjCode != null ? subjCode : "WORD"));
            pm.put("subjectName", subjName != null ? subjName : (resolvedOffice != null ? resolvedOffice : "WORD"));
            pm.put("description", pt.getDescription());
            pm.put("instructionText", pt.getInstructionText());
            pm.put("instructionFileName", pt.getInstructionFileName());
            pm.put("instructionFileUrl", pt.getInstructionFile() != null && !pt.getInstructionFile().isBlank()
                    ? "/api/web/certbank/files/task/" + pt.getId() + "/instruction" : null);
            pm.put("instructionPdfUrl", pt.getInstructionFile() != null && !pt.getInstructionFile().isBlank()
                    ? "/api/web/certbank/files/task/" + pt.getId() + "/instruction-pdf" : null);
            pm.put("templateFileName", pt.getTemplateFileName());
            pm.put("templateFileUrl", pt.getTemplateFile() != null && !pt.getTemplateFile().isBlank()
                    ? "/api/web/certbank/files/task/" + pt.getId() + "/template" : null);
            pm.put("examScore", normalizedRoomScores.get(i));
            pm.put("acceptedExtension", CertConstants.allowedSubmissionExtension(subjCode, subjName, pt.getTitle(), pt.getTemplateFileName()));
            pm.put("uploaded", sub.hasFile());
            pm.put("uploadedFileName", sub.getOriginalFileName());
            pm.put("uploadedAt", sub.getUploadedAt());
            practicalItems.add(pm);
        }

        Map<String, Object> examInfo = new LinkedHashMap<>();
        examInfo.put("id", exam.getId());
        examInfo.put("title", exam.getTitle());
        examInfo.put("assessmentLevel", exam.getAssessmentLevel());
        String effectiveFormat = !exam.getExamTasks().isEmpty() && exam.isTheoryOnly()
                ? CertConstants.FORMAT_COMBINED
                : exam.getExamFormat();
        examInfo.put("examFormat", effectiveFormat);
        examInfo.put("durationMinutes", exam.getDurationMinutes());
        examInfo.put("theoryDurationMinutes", exam.getTheoryDurationMinutes());
        examInfo.put("practicalDurationMinutes", exam.getPracticalDurationMinutes());
        examInfo.put("theoryPassScore", exam.getTheoryPassScore() != null ? exam.getTheoryPassScore().doubleValue() : 5.0);
        examInfo.put("practicalPassScore", exam.getPracticalPassScore() != null ? exam.getPracticalPassScore().doubleValue() : 5.0);
        examInfo.put("enableTimeLimit", !Boolean.FALSE.equals(exam.getEnableTimeLimit()));
        examInfo.put("allowBackNavigation", !Boolean.FALSE.equals(exam.getAllowBackNavigation()));
        examInfo.put("allowFlagQuestions", !Boolean.FALSE.equals(exam.getAllowFlagQuestions()));
        examInfo.put("autoSaveAnswers", !Boolean.FALSE.equals(exam.getAutoSaveAnswers()));
        examInfo.put("autoSubmitOnTimeout", !Boolean.FALSE.equals(exam.getAutoSubmitOnTimeout()));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("alreadySubmitted", false);
        res.put("attemptId", attempt.getId());
        res.put("status", attempt.getStatus());
        res.put("startedAt", attempt.getStartedAt());
        res.put("deadlineAt", attempt.getDeadlineAt());
        res.put("remainingSeconds", attempt.getRemainingSeconds());
        res.put("theoryScore10", attempt.getTheoryScore10());
        res.put("exam", examInfo);
        res.put("questions", questionItems);
        res.put("practicalTasks", practicalItems);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/student/attempts/{attemptId}/answer")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentSaveAnswer(
            @PathVariable Long attemptId,
            @RequestBody Map<String, Object> body,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        Long questionId = toLong(body.get("questionId"));
        if (questionId == null) return WebApiHelper.badRequest("Thiếu questionId.");

        List<Long> optionIds = body.containsKey("selectedOptionIds") ? toLongList(body.get("selectedOptionIds")) : null;
        String answerText = body.containsKey("answerText") ? (body.get("answerText") != null ? String.valueOf(body.get("answerText")) : "") : null;
        Boolean flagged = body.containsKey("flagged") ? Boolean.TRUE.equals(body.get("flagged")) : null;

        try {
            examRoomService.saveAnswerFull(attemptId, questionId, optionIds, answerText, flagged, user);
            return ResponseEntity.ok(Map.of("success", true, "savedAt", LocalDateTime.now().toString()));
        } catch (SecurityException se) {
            return WebApiHelper.forbidden(se.getMessage());
        } catch (IllegalStateException | IllegalArgumentException e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping("/student/attempts/{attemptId}/submit")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentSubmit(
            @PathVariable Long attemptId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        boolean autoSubmit = body != null && Boolean.TRUE.equals(body.get("autoSubmit"));
        try {
            ExamAttempt graded = examRoomService.submitExam(attemptId, user, autoSubmit);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", graded.getId(),
                    "totalScore", graded.getTotalScore() != null ? graded.getTotalScore().doubleValue() : 0.0,
                    "passed", Boolean.TRUE.equals(graded.getPassed()),
                    "message", autoSubmit ? "Hết thời gian! Hệ thống đã tự động nộp bài." : "Đã nộp bài và chấm điểm thành công!"
            ));
        } catch (SecurityException se) {
            return WebApiHelper.forbidden(se.getMessage());
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping("/student/attempts/{attemptId}/submit-theory")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentSubmitTheory(
            @PathVariable Long attemptId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        boolean autoSubmit = body != null && Boolean.TRUE.equals(body.get("autoSubmit"));
        try {
            ExamAttempt att = examRoomService.submitTheory(attemptId, user, autoSubmit);
            double tScore = att.getTheoryScore10() != null ? att.getTheoryScore10().doubleValue() : 0.0;
            String msg;
            if (att.isFinished()) {
                msg = "Đã hoàn thành bài đánh giá!";
            } else if (CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS.equals(att.getStatus())) {
                msg = String.format("Đạt phần Lý thuyết (%.2f/10)! Đang chuyển sang phần Thực hành...", tScore);
            } else {
                msg = String.format("Điểm Lý thuyết (%.2f/10) chưa đạt ngưỡng để vào phần Thực hành.", tScore);
            }
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", att.getId(),
                    "status", att.getStatus(),
                    "theoryScore10", tScore,
                    "finished", att.isFinished(),
                    "message", msg
            ));
        } catch (SecurityException se) {
            return WebApiHelper.forbidden(se.getMessage());
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping("/student/attempts/{attemptId}/retake-theory")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentRetakeTheory(
            @PathVariable Long attemptId,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        try {
            ExamAttempt newAttempt = examRoomService.retakeTheory(attemptId, user);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "newAttemptId", newAttempt.getId(),
                    "remainingSeconds", newAttempt.getRemainingSeconds()
            ));
        } catch (SecurityException se) {
            return WebApiHelper.forbidden(se.getMessage());
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping("/student/attempts/{attemptId}/skip-practical")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentSkipPractical(
            @PathVariable Long attemptId,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null) return WebApiHelper.notFound("Không tìm thấy lượt làm bài.");
        if (!user.id().equals(attempt.getStudentId())) return WebApiHelper.forbidden("Không có quyền thao tác.");

        BigDecimal zero = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        attempt.setTheoryScore10(zero);
        attempt.setPracticalScore10(zero);
        attempt.setMcqScore(zero);
        attempt.setPracticalScore(zero);
        attempt.setReferenceAverageScore(zero);
        attempt.setTotalScore(zero);
        attempt.setPassed(false);
        attempt.setEvaluationResult(CertConstants.EVAL_FAILED);
        attempt.setStatus(CertConstants.ATTEMPT_GRADED);
        attempt.setSubmittedAt(LocalDateTime.now());
        attemptRepository.save(attempt);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "attemptId", attempt.getId(),
                "theoryScore10", 0.0,
                "practicalScore10", 0.0,
                "passed", false,
                "message", "Bạn đã chọn không tiếp tục phần thực hành. Điểm lý thuyết và thực hành được ghi nhận là 0."
        ));
    }

    @PostMapping("/student/attempts/{attemptId}/start-practical")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentStartPractical(
            @PathVariable Long attemptId,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        try {
            ExamAttempt att = examRoomService.startPractical(attemptId, user);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", att.getId(),
                    "status", att.getStatus(),
                    "remainingSeconds", att.getRemainingSeconds()
            ));
        } catch (SecurityException se) {
            return WebApiHelper.forbidden(se.getMessage());
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping(value = "/student/attempts/{attemptId}/practical/{taskId}/upload", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    @Transactional
    public ResponseEntity<Map<String, Object>> studentUploadPractical(
            @PathVariable Long attemptId,
            @PathVariable Long taskId,
            @RequestParam("file") MultipartFile file,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt att = attemptRepository.findById(attemptId).orElse(null);
        if (att == null) return WebApiHelper.notFound("Không tìm thấy lượt làm bài.");
        if (!user.isAdmin() && !att.getStudentId().equals(user.id())) {
            return WebApiHelper.forbidden("Bạn không có quyền tải tệp lên lượt thi này.");
        }
        try {
            examRoomService.uploadPracticalFile(attemptId, taskId, file);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "fileName", file.getOriginalFilename() != null ? file.getOriginalFilename() : "file",
                    "message", "Đã tải lên tệp bài làm thành công!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping("/student/attempts/{attemptId}/submit-practical")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentSubmitPractical(
            @PathVariable Long attemptId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        boolean autoSubmit = body != null && Boolean.TRUE.equals(body.get("autoSubmit"));
        try {
            ExamAttempt att = examRoomService.submitPractical(attemptId, user, autoSubmit);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", att.getId(),
                    "status", att.getStatus(),
                    "evaluationResult", att.getEvaluationResult() != null ? att.getEvaluationResult() : "COMPLETED",
                    "theoryScore10", att.getTheoryScore10() != null ? att.getTheoryScore10().doubleValue() : 0.0,
                    "practicalScore10", att.getPracticalScore10() != null ? att.getPracticalScore10().doubleValue() : 0.0,
                    "referenceAverageScore", att.getReferenceAverageScore() != null ? att.getReferenceAverageScore().doubleValue() : 0.0,
                    "passed", Boolean.TRUE.equals(att.getPassed()),
                    "message", autoSubmit ? "Hết thời gian thực hành! Hệ thống đã tự động khóa và chấm bài." : "Đã nộp bài thực hành và hoàn thành chấm điểm!"
            ));
        } catch (SecurityException se) {
            return WebApiHelper.forbidden(se.getMessage());
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @GetMapping("/student/attempts/{attemptId}/result")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> studentResult(@PathVariable Long attemptId, HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null) return WebApiHelper.notFound("Không tìm thấy kết quả đánh giá.");

        boolean isExamOwner = attempt.getExam() != null && user.isOwner(attempt.getExam().getCreatedBy());
        if (!user.isAdmin() && !isExamOwner && !attempt.getStudentId().equals(user.id())) {
            return WebApiHelper.forbidden("Bạn không có quyền xem kết quả bài làm của người khác.");
        }
        if (attempt.isInProgress()) {
            return ResponseEntity.ok(Map.of("success", true, "inProgress", true, "attemptId", attempt.getId()));
        }

        CertExam exam = attempt.getExam();
        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);
        int totalQ = answers.size();
        int correct = (int) answers.stream().filter(a -> Boolean.TRUE.equals(a.getIsCorrect())).count();
        int blank = (int) answers.stream().filter(a -> !a.isAnswered()).count();
        int wrong = Math.max(0, totalQ - correct - blank);
        double accuracy = totalQ > 0 ? round1(correct * 100.0 / totalQ) : 0.0;

        List<Map<String, Object>> topicBreakdown = aiAnalysisService.computeTopicBreakdown(answers);

        // So sánh với các lần làm bài trước của cùng học viên trên cùng bài đánh giá
        List<ExamAttempt> sameExamAttempts = attemptRepository.findByStudentIdOrderByStartedAtDesc(attempt.getStudentId())
                .stream()
                .filter(a -> !a.isInProgress() && a.getExam() != null && a.getExam().getId().equals(exam.getId()))
                .toList();
        List<Map<String, Object>> previousAttempts = sameExamAttempts.stream().map(a -> Map.<String, Object>of(
                "attemptId", a.getId(),
                "score", a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0,
                "passed", Boolean.TRUE.equals(a.getPassed()),
                "durationText", a.getDurationText(),
                "submittedAt", a.getSubmittedAt() != null ? a.getSubmittedAt().toString() : "",
                "isCurrent", a.getId().equals(attemptId)
        )).toList();

        int maxAtt = exam.getMaxAttempts() != null ? exam.getMaxAttempts() : 0;
        boolean canRetake = (maxAtt == 0 || sameExamAttempts.size() < maxAtt)
                && !Boolean.FALSE.equals(exam.getAllowRetake())
                && CertConstants.EXAM_PUBLISHED.equals(exam.getStatus())
                && !Boolean.TRUE.equals(exam.getHiddenByAdmin());

        boolean showAnswers = Boolean.TRUE.equals(exam.getShowAnswers()) || user.isAdmin() || isExamOwner;
        boolean showExplanation = !Boolean.FALSE.equals(exam.getShowDetailedExplanation()) || user.isAdmin() || isExamOwner;
        if (CertConstants.RESULT_VISIBILITY_SCORE_ONLY.equalsIgnoreCase(exam.getResultVisibility()) && !user.isAdmin() && !isExamOwner) {
            showAnswers = false;
            showExplanation = false;
        } else if (CertConstants.RESULT_VISIBILITY_AFTER_CLOSE.equalsIgnoreCase(exam.getResultVisibility())
                && exam.getCloseAt() != null && LocalDateTime.now().isBefore(exam.getCloseAt())
                && !user.isAdmin() && !isExamOwner) {
            showAnswers = false;
            showExplanation = false;
        }

        final boolean finalShowExplanation = showExplanation;
        List<Map<String, Object>> reviewList = showAnswers
                ? answers.stream().map(sa -> toReviewAnswerDto(sa, finalShowExplanation)).toList()
                : List.of();

        List<TaskSubmission> practicalSubs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(attemptId);
        List<BigDecimal> normalizedResultMaxScores = normalizePracticalScoresToScale10(practicalSubs);
        List<Map<String, Object>> practicalDtos = new ArrayList<>();
        List<String> errorKeywords = new ArrayList<>();
        for (int i = 0; i < practicalSubs.size(); i++) {
            TaskSubmission sub = practicalSubs.get(i);
            PracticalTask pt = sub.getTask();
            BigDecimal displayExamScore = normalizedResultMaxScores.get(i);
            BigDecimal rawExamScore = sub.getExamScore() != null ? sub.getExamScore() : BigDecimal.ZERO;
            BigDecimal displayScaledScore = sub.getScaledScore() != null ? sub.getScaledScore() : BigDecimal.ZERO;
            if (rawExamScore.compareTo(BigDecimal.ZERO) > 0
                    && displayExamScore.subtract(rawExamScore).abs().compareTo(new BigDecimal("0.01")) > 0) {
                displayScaledScore = displayScaledScore.multiply(displayExamScore)
                        .divide(rawExamScore, 2, RoundingMode.HALF_UP)
                        .min(displayExamScore);
            }
            Map<String, Object> pm = new LinkedHashMap<>();
            pm.put("submissionId", sub.getId());
            pm.put("taskId", pt != null ? pt.getId() : null);
            pm.put("title", pt != null ? pt.getTitle() : "");
            pm.put("subjectCode", pt != null && pt.getSubject() != null ? pt.getSubject().getCode() : "WORD");
            pm.put("subjectName", pt != null && pt.getSubject() != null ? pt.getSubject().getName() : "");
            pm.put("originalFileName", sub.getOriginalFileName());
            pm.put("scaledScore", displayScaledScore);
            pm.put("examScore", displayExamScore);
            pm.put("gradingStatus", sub.getGradingStatus());
            pm.put("needsReviewCount", sub.getNeedsReviewCount());
            pm.put("gradingSummary", sub.getGradingSummary());
            if (showAnswers) {
                pm.put("results", sub.getResults().stream().map(r -> {
                    Map<String, Object> rm = new LinkedHashMap<>();
                    rm.put("id", r.getId());
                    rm.put("criteriaName", r.getCriteriaName());
                    rm.put("criterionType", r.getCriterionType());
                    rm.put("expectedValue", r.getExpectedValue());
                    rm.put("actualValue", r.getActualValue());
                    rm.put("status", r.getStatus());
                    rm.put("passed", Boolean.TRUE.equals(r.getPassed()));
                    rm.put("scoreEarned", r.getScoreEarned());
                    rm.put("maxScore", r.getMaxScore());
                    rm.put("feedback", r.getFeedback());
                    rm.put("remediationGuide", r.getRemediationGuide());
                    if (!Boolean.TRUE.equals(r.getPassed()) && r.getCriteriaName() != null) {
                        errorKeywords.add(r.getCriteriaName().toLowerCase(Locale.ROOT));
                    }
                    return rm;
                }).toList());
            } else {
                pm.put("results", List.of());
            }
            practicalDtos.add(pm);
        }

        // Đề xuất bài giảng có thật đang tồn tại trong hệ thống (không tạo liên kết giả)
        List<Map<String, Object>> recommendedLessons = new ArrayList<>();
        if (!errorKeywords.isEmpty() || wrong > 0) {
            for (var lesson : lessonRepository.findByIsPublishedTrue()) {
                String lTitle = lesson.getTitle() != null ? lesson.getTitle().toLowerCase(Locale.ROOT) : "";
                boolean match = errorKeywords.stream().anyMatch(kw -> {
                    for (String token : kw.split("\\s+")) {
                        if (token.length() >= 2 && lTitle.contains(token)) return true;
                    }
                    return false;
                });
                if (match) {
                    Map<String, Object> lm = new LinkedHashMap<>();
                    lm.put("id", lesson.getId());
                    lm.put("courseId", lesson.getCourseId());
                    lm.put("title", lesson.getTitle());
                    recommendedLessons.add(lm);
                    if (recommendedLessons.size() >= 5) break;
                }
            }
        }

        Map<String, Object> aiDto = aiAnalysisService.findByAttemptId(attemptId)
                .map(aiAnalysisService::toDto)
                .orElse(null);

        Map<String, Object> attemptInfo = new LinkedHashMap<>();
        attemptInfo.put("attemptId", attempt.getId());
        attemptInfo.put("examId", exam.getId());
        attemptInfo.put("examTitle", exam.getTitle());
        attemptInfo.put("assessmentLevel", exam.getAssessmentLevel() != null ? exam.getAssessmentLevel() : CertConstants.LEVEL_BASIC);
        attemptInfo.put("assessmentLevelLabel", CertConstants.label(CertConstants.ASSESSMENT_LEVELS,
                exam.getAssessmentLevel() != null ? exam.getAssessmentLevel() : CertConstants.LEVEL_BASIC));
        attemptInfo.put("examFormat", exam.getExamFormat());
        attemptInfo.put("studentName", attempt.getStudentName());
        attemptInfo.put("status", attempt.getStatus());
        boolean explicitlyZeroedFail = CertConstants.EVAL_FAILED.equalsIgnoreCase(attempt.getEvaluationResult())
                && attempt.getTheoryScore10() != null
                && attempt.getTheoryScore10().compareTo(BigDecimal.ZERO) == 0;
        double rawTheory10 = attempt.getTheoryScore10() != null ? attempt.getTheoryScore10().doubleValue()
                : (attempt.getTotalScore() != null ? attempt.getTotalScore().doubleValue() : 0.0);
        if (!explicitlyZeroedFail && rawTheory10 <= 0.0 && correct > 0 && totalQ > 0) {
            rawTheory10 = Math.round((correct * 10.0 / totalQ) * 100.0) / 100.0;
        }
        double rawPractical10 = attempt.getPracticalScore10() != null ? attempt.getPracticalScore10().doubleValue() : 0.0;
        double rawRefAvg = attempt.getReferenceAverageScore() != null && attempt.getReferenceAverageScore().doubleValue() > 0
                ? attempt.getReferenceAverageScore().doubleValue()
                : (practicalDtos.isEmpty() ? rawTheory10 : Math.round(((rawTheory10 + rawPractical10) / 2.0) * 100.0) / 100.0);
        double passThreshold = attempt.getPassScore() != null ? attempt.getPassScore().doubleValue() : 5.0;
        boolean passedNow = practicalDtos.isEmpty()
                ? rawTheory10 >= passThreshold
                : (rawTheory10 >= passThreshold && rawPractical10 >= passThreshold);

        attemptInfo.put("evaluationResult", attempt.getEvaluationResult() != null ? attempt.getEvaluationResult()
                : (passedNow ? CertConstants.EVAL_PASSED : CertConstants.EVAL_FAILED));
        attemptInfo.put("theoryScore10", rawTheory10);
        attemptInfo.put("practicalScore10", rawPractical10);
        attemptInfo.put("referenceAverageScore", rawRefAvg);
        attemptInfo.put("totalScore", rawRefAvg);
        attemptInfo.put("maxScore", 10.0);
        attemptInfo.put("passScore", passThreshold);
        attemptInfo.put("passed", passedNow);
        attemptInfo.put("theoryPassed", rawTheory10 >= passThreshold);
        attemptInfo.put("hasPracticalSection", !exam.getExamTasks().isEmpty());
        attemptInfo.put("correctCount", correct);
        attemptInfo.put("wrongCount", wrong);
        attemptInfo.put("blankCount", blank);
        attemptInfo.put("totalQuestions", totalQ);
        attemptInfo.put("accuracy", accuracy);
        attemptInfo.put("durationSeconds", attempt.getDurationSeconds());
        attemptInfo.put("durationText", attempt.getDurationText());
        attemptInfo.put("autoSubmitted", Boolean.TRUE.equals(attempt.getAutoSubmitted()));
        attemptInfo.put("submittedAt", attempt.getSubmittedAt());
        attemptInfo.put("allowAiAnalysis", !Boolean.FALSE.equals(exam.getAllowAiExplanation()));
        attemptInfo.put("canRetake", canRetake);
        attemptInfo.put("attemptsUsed", sameExamAttempts.size());
        attemptInfo.put("maxAttempts", maxAtt);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("inProgress", false);
        res.put("attempt", attemptInfo);
        res.put("topicBreakdown", topicBreakdown);
        res.put("previousAttempts", previousAttempts);
        res.put("showAnswers", showAnswers);
        res.put("showDetailedExplanation", showExplanation);
        res.put("answers", reviewList);
        res.put("practicalSubmissions", practicalDtos);
        res.put("recommendedLessons", recommendedLessons);
        res.put("aiAnalysis", aiDto);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/student/attempts/{attemptId}/ai-analysis")
    @Transactional
    public ResponseEntity<Map<String, Object>> studentTriggerAiAnalysis(
            @PathVariable Long attemptId,
            @RequestParam(defaultValue = "false") boolean refresh,
            HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null) return WebApiHelper.notFound("Không tìm thấy bài làm.");
        if (!user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            return WebApiHelper.forbidden("Bạn không có quyền phân tích bài làm của người khác.");
        }
        if (attempt.isInProgress()) {
            return WebApiHelper.badRequest("AI phân tích năng lực chỉ hoạt động sau khi bạn đã nộp bài.");
        }

        try {
            ExamAiAnalysis analysis = aiAnalysisService.analyzeOrGet(attempt, refresh);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "aiAnalysis", aiAnalysisService.toDto(analysis)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @GetMapping("/student/history")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> studentHistoryAndAnalytics(HttpSession session, HttpServletRequest request) {
        CertUser user = auth(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        List<ExamAttempt> all = attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id());
        List<ExamAttempt> graded = all.stream().filter(a -> !a.isInProgress()).toList();
        long totalPublished = examRepository.findByStatusOrderByPublishedAtDesc(CertConstants.EXAM_PUBLISHED)
                .stream().filter(e -> !Boolean.TRUE.equals(e.getHiddenByAdmin())).count();

        double highest = graded.isEmpty() ? 0.0
                : round2(graded.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).max().orElse(0.0));
        double latest = graded.isEmpty() ? 0.0
                : round2(graded.get(0).getTotalScore() != null ? graded.get(0).getTotalScore().doubleValue() : 0.0);
        double average = graded.isEmpty() ? 0.0
                : round2(graded.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).average().orElse(0.0));
        long distinctCompleted = graded.stream().filter(a -> a.getExam() != null).map(a -> a.getExam().getId()).distinct().count();
        double completionRate = totalPublished > 0 ? round1(Math.min(100.0, distinctCompleted * 100.0 / totalPublished)) : 0.0;

        // Lịch sử làm bài & Biểu đồ điểm theo thời gian (cũ -> mới)
        List<Map<String, Object>> history = new ArrayList<>();
        List<Map<String, Object>> scoreTrend = new ArrayList<>();
        Map<String, List<Double>> scoresByTopic = new LinkedHashMap<>();

        List<ExamAttempt> chronological = new ArrayList<>(graded);
        Collections.reverse(chronological);

        for (ExamAttempt a : graded) {
            Map<String, Object> h = new LinkedHashMap<>();
            h.put("attemptId", a.getId());
            h.put("examId", a.getExam() != null ? a.getExam().getId() : null);
            h.put("examTitle", a.getExam() != null ? a.getExam().getTitle() : "Bài đánh giá");
            h.put("subjectName", a.getExam() != null && a.getExam().getSubject() != null ? a.getExam().getSubject().getName() : "CNTT");
            h.put("score", a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0);
            h.put("passScore", a.getPassScore() != null ? a.getPassScore().doubleValue() : 5.0);
            h.put("passed", Boolean.TRUE.equals(a.getPassed()));
            h.put("correctCount", a.getCorrectCount() != null ? a.getCorrectCount() : 0);
            h.put("questionCount", a.getQuestionCount() != null ? a.getQuestionCount() : 0);
            h.put("durationText", a.getDurationText());
            h.put("submittedAt", a.getSubmittedAt());
            history.add(h);

            String subj = a.getExam() != null && a.getExam().getSubject() != null ? a.getExam().getSubject().getName() : "Chung";
            scoresByTopic.computeIfAbsent(subj, k -> new ArrayList<>())
                    .add(a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0);
        }

        for (ExamAttempt a : chronological) {
            scoreTrend.add(Map.of(
                    "attemptId", a.getId(),
                    "label", a.getSubmittedAt() != null ? a.getSubmittedAt().format(DateTimeFormatter.ofPattern("dd/MM")) : "",
                    "examTitle", a.getExam() != null ? a.getExam().getTitle() : "",
                    "score", a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0
            ));
        }

        List<Map<String, Object>> topicAverages = new ArrayList<>();
        List<String> masteredTopics = new ArrayList<>();
        List<String> weakTopics = new ArrayList<>();
        for (Map.Entry<String, List<Double>> en : scoresByTopic.entrySet()) {
            double avg = round2(en.getValue().stream().mapToDouble(Double::doubleValue).average().orElse(0.0));
            topicAverages.add(Map.of("topic", en.getKey(), "avgScore", avg, "attempts", en.getValue().size()));
            if (avg >= 7.0) masteredTopics.add(en.getKey());
            else weakTopics.add(en.getKey());
        }

        List<Map<String, Object>> recentAi = aiAnalysisRepository.findByStudentIdOrderByCreatedAtDesc(user.id())
                .stream().limit(3).map(aiAnalysisService::toDto).toList();

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("totalAttempts", graded.size());
        summary.put("completedAssessments", distinctCompleted);
        summary.put("averageScore", average);
        summary.put("highestScore", highest);
        summary.put("latestScore", latest);
        summary.put("completionRate", completionRate);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("summary", summary);
        res.put("history", history);
        res.put("scoreTrend", scoreTrend);
        res.put("topicAverages", topicAverages);
        res.put("masteredTopics", masteredTopics);
        res.put("weakTopics", weakTopics);
        res.put("aiRecommendations", recentAi);
        return ResponseEntity.ok(res);
    }

    // =========================================================================
    // HELPER METHODS & DTO MAPPERS
    // =========================================================================

    private String applyPayload(CertExam exam, Map<String, Object> body) {
        String title = body.get("title") != null ? String.valueOf(body.get("title")).trim() : "";
        if (title.isEmpty()) return "Tên bài đánh giá không được để trống.";
        exam.setTitle(title);

        Long subjectId = toLong(body.get("subjectId"));
        Subject subject = subjectId != null ? subjectRepository.findById(subjectId).orElse(null)
                : subjectRepository.findAllByOrderByIdAsc().stream().findFirst().orElse(null);
        if (subject == null) return "Vui lòng chọn chủ đề / môn học hợp lệ.";
        exam.setSubject(subject);

        if (body.containsKey("description")) exam.setDescription(strOrNull(body.get("description")));
        if (body.containsKey("thumbnailUrl")) exam.setThumbnailUrl(strOrNull(body.get("thumbnailUrl")));
        if (body.containsKey("topicNames")) exam.setTopicNames(strOrNull(body.get("topicNames")));
        if (body.containsKey("courseId")) exam.setCourseId(toLong(body.get("courseId")));
        if (body.containsKey("difficultyLevel")) exam.setDifficultyLevel(String.valueOf(body.get("difficultyLevel")).toUpperCase(Locale.ROOT));
        if (body.containsKey("instructions")) exam.setInstructions(strOrNull(body.get("instructions")));
        if (body.containsKey("assessmentLevel") && body.get("assessmentLevel") != null) {
            String lvl = String.valueOf(body.get("assessmentLevel")).trim().toUpperCase(Locale.ROOT);
            if (CertConstants.ASSESSMENT_LEVELS.containsKey(lvl)) exam.setAssessmentLevel(lvl);
        }
        if (body.containsKey("moduleCode")) exam.setModuleCode(strOrNull(body.get("moduleCode")));
        if (body.containsKey("requireBasicPassed")) exam.setRequireBasicPassed(Boolean.TRUE.equals(body.get("requireBasicPassed")));
        if (body.containsKey("examFormat") && body.get("examFormat") != null) {
            exam.setExamFormat(String.valueOf(body.get("examFormat")).trim().toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("resultVisibility") && body.get("resultVisibility") != null) {
            exam.setResultVisibility(String.valueOf(body.get("resultVisibility")).trim().toUpperCase(Locale.ROOT));
        }
        if (body.containsKey("theoryDurationMinutes")) {
            exam.setTheoryDurationMinutes(Math.max(1, toInt(body.get("theoryDurationMinutes"), 45)));
        }
        if (body.containsKey("practicalDurationMinutes")) {
            exam.setPracticalDurationMinutes(Math.max(1, toInt(body.get("practicalDurationMinutes"), 45)));
        }
        if (body.containsKey("theoryPassScore") && body.get("theoryPassScore") != null) {
            exam.setTheoryPassScore(new BigDecimal(String.valueOf(body.get("theoryPassScore"))).setScale(2, RoundingMode.HALF_UP));
        }
        if (body.containsKey("practicalPassScore") && body.get("practicalPassScore") != null) {
            exam.setPracticalPassScore(new BigDecimal(String.valueOf(body.get("practicalPassScore"))).setScale(2, RoundingMode.HALF_UP));
        }

        int duration = toInt(body.get("durationMinutes"), exam.getDurationMinutes() != null ? exam.getDurationMinutes() : 30);
        if (duration < 1 || duration > 300) return "Thời gian làm bài phải từ 1 đến 300 phút.";
        exam.setDurationMinutes(duration);

        if (body.containsKey("passScore") && body.get("passScore") != null && !String.valueOf(body.get("passScore")).isBlank()) {
            BigDecimal ps = new BigDecimal(String.valueOf(body.get("passScore"))).setScale(2, RoundingMode.HALF_UP);
            if (ps.compareTo(BigDecimal.ZERO) < 0 || ps.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) {
                return "Điểm đạt phải nằm trong khoảng từ 0 đến 10.";
            }
            exam.setPassScore(ps);
        }

        if (body.containsKey("maxAttempts")) exam.setMaxAttempts(Math.max(0, toInt(body.get("maxAttempts"), 0)));
        if (body.containsKey("enableTimeLimit")) exam.setEnableTimeLimit(Boolean.TRUE.equals(body.get("enableTimeLimit")));
        if (body.containsKey("shuffleQuestions")) exam.setShuffleQuestions(Boolean.TRUE.equals(body.get("shuffleQuestions")));
        if (body.containsKey("shuffleOptions")) exam.setShuffleOptions(Boolean.TRUE.equals(body.get("shuffleOptions")));
        if (body.containsKey("allowBackNavigation")) exam.setAllowBackNavigation(Boolean.TRUE.equals(body.get("allowBackNavigation")));
        if (body.containsKey("allowFlagQuestions")) exam.setAllowFlagQuestions(Boolean.TRUE.equals(body.get("allowFlagQuestions")));
        if (body.containsKey("autoSaveAnswers")) exam.setAutoSaveAnswers(Boolean.TRUE.equals(body.get("autoSaveAnswers")));
        if (body.containsKey("autoSubmitOnTimeout")) exam.setAutoSubmitOnTimeout(Boolean.TRUE.equals(body.get("autoSubmitOnTimeout")));
        if (body.containsKey("showAnswers")) exam.setShowAnswers(Boolean.TRUE.equals(body.get("showAnswers")));
        if (body.containsKey("showDetailedExplanation")) exam.setShowDetailedExplanation(Boolean.TRUE.equals(body.get("showDetailedExplanation")));
        if (body.containsKey("allowAiExplanation")) exam.setAllowAiExplanation(Boolean.TRUE.equals(body.get("allowAiExplanation")));
        if (body.containsKey("allowRetake")) exam.setAllowRetake(Boolean.TRUE.equals(body.get("allowRetake")));
        if (body.containsKey("autoDistributeScores")) exam.setAutoDistributeScores(Boolean.TRUE.equals(body.get("autoDistributeScores")));
        if (body.containsKey("openAt")) exam.setOpenAt(parseDateTime(body.get("openAt")));
        if (body.containsKey("closeAt")) exam.setCloseAt(parseDateTime(body.get("closeAt")));
        if (exam.getOpenAt() != null && exam.getCloseAt() != null && exam.getCloseAt().isBefore(exam.getOpenAt())) {
            return "Thời gian đóng bài đánh giá phải sau thời gian mở.";
        }
        return null;
    }

    @SuppressWarnings("unchecked")
    private String applyQuestionPayload(BankQuestion q, Map<String, Object> body, Subject defaultSubject) {
        String content = body.get("content") != null ? String.valueOf(body.get("content")).trim() : "";
        if (content.isEmpty()) return "Nội dung câu hỏi không được để trống.";
        q.setContent(content);

        String type = body.get("type") != null ? String.valueOf(body.get("type")).toUpperCase(Locale.ROOT) : CertConstants.SINGLE_CHOICE;
        if (!CertConstants.QUESTION_TYPES.containsKey(type)) return "Loại câu hỏi không hợp lệ.";
        q.setType(type);

        String diff = body.get("difficulty") != null ? String.valueOf(body.get("difficulty")).toUpperCase(Locale.ROOT) : CertConstants.MEDIUM;
        q.setDifficulty(CertConstants.DIFFICULTIES.containsKey(diff) ? diff : CertConstants.MEDIUM);
        q.setExplanation(strOrNull(body.get("explanation")));

        if (body.get("score") != null) {
            try { q.setScore(Double.parseDouble(String.valueOf(body.get("score")))); } catch (Exception ignored) {}
        }
        Long topicId = toLong(body.get("topicId"));
        if (topicId != null) {
            q.setTopic(topicRepository.findById(topicId).orElse(null));
        }

        if (CertConstants.FILL_IN_BLANK.equals(type)) {
            String ans = body.get("correctTextAnswer") != null ? String.valueOf(body.get("correctTextAnswer")).trim() : "";
            if (ans.isEmpty()) return "Câu hỏi điền vào chỗ trống phải có đáp án đúng.";
            q.setCorrectTextAnswer(ans);
            q.getOptions().clear();
            q.setMatchingPairsJson(null);
        } else if (CertConstants.MATCHING.equals(type)) {
            Object pairsObj = body.get("matchingPairs");
            if (!(pairsObj instanceof List<?> pairs) || pairs.size() < 2) {
                return "Câu hỏi ghép cặp cần ít nhất 2 cặp ghép hợp lệ.";
            }
            try {
                q.setMatchingPairsJson(objectMapper.writeValueAsString(pairs));
            } catch (Exception e) {
                return "Dữ liệu cặp ghép không hợp lệ.";
            }
            q.getOptions().clear();
            q.setCorrectTextAnswer(null);
        } else {
            Object optsObj = body.get("options");
            if (!(optsObj instanceof List<?> optsList) || optsList.size() < 2) {
                return "Câu hỏi trắc nghiệm cần ít nhất 2 phương án trả lời.";
            }
            q.getOptions().clear();
            int correctCount = 0;
            int order = 0;
            for (Object o : optsList) {
                if (o instanceof Map<?, ?> om) {
                    String oc = om.get("content") != null ? String.valueOf(om.get("content")).trim() : "";
                    if (oc.isEmpty()) continue;
                    boolean isCor = Boolean.TRUE.equals(om.get("isCorrect"));
                    if (isCor) correctCount++;
                    q.addOption(new QuestionOption(oc, isCor, order++));
                }
            }
            if (q.getOptions().size() < 2) return "Cần ít nhất 2 phương án trả lời không rỗng.";
            if (correctCount == 0) return "Phải chọn ít nhất 1 đáp án đúng.";
            if ((CertConstants.SINGLE_CHOICE.equals(type) || CertConstants.TRUE_FALSE.equals(type)) && correctCount != 1) {
                return "Loại câu hỏi này chỉ được có đúng 1 đáp án đúng.";
            }
            q.setCorrectTextAnswer(null);
            q.setMatchingPairsJson(null);
        }
        return null;
    }

    private List<String> validateExamForPublish(CertExam exam) {
        List<String> errs = new ArrayList<>();
        if (exam.getTitle() == null || exam.getTitle().isBlank()) errs.add("Thiếu tên bài đánh giá.");
        if (exam.getExamQuestions() == null || exam.getExamQuestions().isEmpty()) {
            if (!exam.isRandomMode() || exam.getRandomCount() == null || exam.getRandomCount() <= 0) {
                errs.add("Bài đánh giá phải có ít nhất 1 câu hỏi trước khi xuất bản.");
            }
        } else {
            long unverifiedAi = exam.getExamQuestions().stream()
                    .map(ExamQuestion::getQuestion)
                    .filter(q -> Boolean.TRUE.equals(q.getAiGenerated()) && !Boolean.TRUE.equals(q.getAiVerified()))
                    .count();
            if (unverifiedAi > 0) {
                errs.add("Còn " + unverifiedAi + " câu hỏi do AI tạo chưa được giảng viên kiểm tra và xác nhận.");
            }
        }
        if (!Boolean.FALSE.equals(exam.getEnableTimeLimit()) && (exam.getDurationMinutes() == null || exam.getDurationMinutes() <= 0)) {
            errs.add("Thời gian làm bài không hợp lệ.");
        }
        return errs;
    }

    private Map<String, Object> toAssessmentSummaryDto(CertExam e, List<ExamAttempt> gradedAttempts, Map<Long, String> courseMap) {
        double avg = gradedAttempts.isEmpty() ? 0.0
                : round2(gradedAttempts.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).average().orElse(0.0));
        long passed = gradedAttempts.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        double passRate = !gradedAttempts.isEmpty() ? round1(passed * 100.0 / gradedAttempts.size()) : 0.0;
        String effStatus = Boolean.TRUE.equals(e.getHiddenByAdmin()) ? CertConstants.EXAM_HIDDEN : e.getStatus();

        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("title", e.getTitle());
        m.put("description", e.getDescription());
        m.put("thumbnailUrl", e.getThumbnailUrl());
        m.put("subjectId", e.getSubject() != null ? e.getSubject().getId() : null);
        m.put("subjectName", e.getSubject() != null ? e.getSubject().getName() : "CNTT");
        m.put("courseId", e.getCourseId());
        m.put("courseTitle", e.getCourseId() != null ? courseMap.getOrDefault(e.getCourseId(), "") : "");
        m.put("topicNames", e.getTopicNames());
        m.put("difficultyLevel", e.getDifficultyLevel());
        m.put("difficultyLabel", CertConstants.label(CertConstants.DIFFICULTIES, e.getDifficultyLevel()));
        m.put("questionCount", e.getQuestionCount());
        m.put("practicalCount", e.getTaskCount());
        m.put("assessmentLevel", e.getAssessmentLevel() != null ? e.getAssessmentLevel() : CertConstants.LEVEL_BASIC);
        m.put("moduleCode", e.getModuleCode());
        m.put("examFormat", e.getExamFormat());
        m.put("examVersion", e.getExamVersion());
        m.put("durationMinutes", e.getDurationMinutes());
        m.put("theoryDurationMinutes", e.getTheoryDurationMinutes());
        m.put("practicalDurationMinutes", e.getPracticalDurationMinutes());
        m.put("passScore", e.getPassScore() != null ? e.getPassScore().doubleValue() : 5.0);
        m.put("attemptCount", gradedAttempts.size());
        m.put("avgScore", avg);
        m.put("passRate", passRate);
        m.put("status", effStatus);
        m.put("statusLabel", CertConstants.label(CertConstants.EXAM_STATUSES, effStatus));
        m.put("hiddenByAdmin", Boolean.TRUE.equals(e.getHiddenByAdmin()));
        m.put("adminHiddenReason", e.getAdminHiddenReason());
        m.put("createdBy", e.getCreatedBy());
        m.put("createdByName", e.getCreatedByName());
        m.put("updatedAt", e.getUpdatedAt() != null ? e.getUpdatedAt() : e.getCreatedAt());
        return m;
    }

    private Map<String, Object> toAssessmentDetailDto(CertExam e, List<ExamAttempt> attempts, Map<Long, String> courseMap) {
        List<ExamAttempt> graded = attempts.stream().filter(a -> !a.isInProgress()).toList();
        Map<String, Object> m = toAssessmentSummaryDto(e, graded, courseMap);
        m.put("instructions", e.getInstructions());
        m.put("enableTimeLimit", !Boolean.FALSE.equals(e.getEnableTimeLimit()));
        m.put("maxAttempts", e.getMaxAttempts() != null ? e.getMaxAttempts() : 0);
        m.put("shuffleQuestions", Boolean.TRUE.equals(e.getShuffleQuestions()));
        m.put("shuffleOptions", Boolean.TRUE.equals(e.getShuffleOptions()));
        m.put("allowBackNavigation", !Boolean.FALSE.equals(e.getAllowBackNavigation()));
        m.put("allowFlagQuestions", !Boolean.FALSE.equals(e.getAllowFlagQuestions()));
        m.put("autoSaveAnswers", !Boolean.FALSE.equals(e.getAutoSaveAnswers()));
        m.put("autoSubmitOnTimeout", !Boolean.FALSE.equals(e.getAutoSubmitOnTimeout()));
        m.put("showAnswers", !Boolean.FALSE.equals(e.getShowAnswers()));
        m.put("showDetailedExplanation", !Boolean.FALSE.equals(e.getShowDetailedExplanation()));
        m.put("allowAiExplanation", !Boolean.FALSE.equals(e.getAllowAiExplanation()));
        m.put("allowRetake", !Boolean.FALSE.equals(e.getAllowRetake()));
        m.put("autoDistributeScores", !Boolean.FALSE.equals(e.getAutoDistributeScores()));
        m.put("openAt", e.getOpenAt());
        m.put("closeAt", e.getCloseAt());

        List<Map<String, Object>> qs = e.getExamQuestions().stream().map(eq -> {
            Map<String, Object> qm = toBankQuestionDto(eq.getQuestion());
            qm.put("orderIndex", eq.getOrderIndex());
            qm.put("questionScore", eq.getQuestionScore());
            return qm;
        }).toList();
        m.put("questions", qs);

        List<Map<String, Object>> pts = e.getExamTasks().stream()
                .filter(ept -> ept.getTask() != null)
                .map(ept -> {
                    PracticalTask pt = ept.getTask();
                    Map<String, Object> pm = new LinkedHashMap<>();
                    pm.put("id", pt.getId());
                    pm.put("taskId", pt.getId());
                    pm.put("title", pt.getTitle());
                    pm.put("subjectName", pt.getSubject() != null ? pt.getSubject().getName() : "");
                    pm.put("examScore", ept.getExamScore() != null ? ept.getExamScore().doubleValue() : 10.0);
                    pm.put("orderIndex", ept.getOrderIndex());
                    pm.put("criteriaConfirmed", Boolean.TRUE.equals(pt.getCriteriaConfirmed()));
                    pm.put("criteriaTotal", pt.getCriteriaTotal());
                    pm.put("criteriaCount", pt.getCriteria() != null ? pt.getCriteria().size() : 0);
                    pm.put("usageScope", pt.getUsageScope());
                    return pm;
                }).toList();
        m.put("practicalTasks", pts);
        return m;
    }

    private Map<String, Object> toBankQuestionDto(BankQuestion q) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", q.getId());
        m.put("content", q.getContent());
        m.put("type", q.getType());
        m.put("typeLabel", CertConstants.label(CertConstants.QUESTION_TYPES, q.getType()));
        m.put("difficulty", q.getDifficulty());
        m.put("difficultyLabel", CertConstants.label(CertConstants.DIFFICULTIES, q.getDifficulty()));
        m.put("score", q.getScore());
        m.put("explanation", q.getExplanation());
        m.put("topicId", q.getTopic() != null ? q.getTopic().getId() : null);
        m.put("topicName", q.getTopic() != null ? q.getTopic().getName() : (q.getSubject() != null ? q.getSubject().getName() : "Chung"));
        m.put("correctTextAnswer", q.getCorrectTextAnswer());
        m.put("matchingPairs", parseJsonListSafe(q.getMatchingPairsJson()));
        m.put("aiGenerated", Boolean.TRUE.equals(q.getAiGenerated()));
        m.put("aiVerified", !Boolean.FALSE.equals(q.getAiVerified()));
        m.put("options", q.getOptions().stream().map(o -> Map.<String, Object>of(
                "id", o.getId(),
                "content", o.getContent(),
                "isCorrect", Boolean.TRUE.equals(o.getIsCorrect()),
                "optionOrder", o.getOptionOrder()
        )).toList());
        return m;
    }

    /** DTO câu hỏi trong phòng làm bài — TUYỆT ĐỐI KHÔNG chứa đáp án đúng. */
    /**
     * Chuẩn hóa điểm tối đa của các bài thực hành về tổng đúng bằng 10.00 theo đúng tỉ lệ
     * (Lý thuyết thang 10 riêng, Thực hành thang 10 riêng).
     */
    private List<BigDecimal> normalizePracticalScoresToScale10(List<TaskSubmission> subs) {
        List<BigDecimal> out = new ArrayList<>(subs.size());
        if (subs.isEmpty()) return out;
        BigDecimal sum = BigDecimal.ZERO;
        for (TaskSubmission s : subs) {
            if (s.getExamScore() != null) sum = sum.add(s.getExamScore());
        }
        BigDecimal ten = CertConstants.MAX_SCORE_SCALE_10;
        if (sum.compareTo(BigDecimal.ZERO) > 0 && sum.subtract(ten).abs().compareTo(new BigDecimal("0.05")) <= 0) {
            for (TaskSubmission s : subs) {
                out.add(s.getExamScore() != null ? s.getExamScore().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
            }
            return out;
        }
        BigDecimal allocated = BigDecimal.ZERO;
        for (int i = 0; i < subs.size(); i++) {
            TaskSubmission s = subs.get(i);
            BigDecimal val;
            if (i == subs.size() - 1) {
                val = ten.subtract(allocated).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            } else if (sum.compareTo(BigDecimal.ZERO) > 0 && s.getExamScore() != null) {
                val = s.getExamScore().multiply(ten).divide(sum, 2, RoundingMode.HALF_UP);
            } else {
                val = ten.divide(BigDecimal.valueOf(subs.size()), 2, RoundingMode.HALF_UP);
            }
            allocated = allocated.add(val);
            out.add(val);
        }
        return out;
    }

    private Map<String, Object> toActiveRoomQuestionDto(StudentAnswer sa) {
        BankQuestion q = sa.getQuestion();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("answerId", sa.getId());
        m.put("questionId", q.getId());
        m.put("orderIndex", sa.getOrderIndex());
        m.put("content", q.getContent());
        m.put("type", q.getType());
        m.put("typeLabel", CertConstants.label(CertConstants.QUESTION_TYPES, q.getType()));
        m.put("topicName", q.getTopic() != null ? q.getTopic().getName() : (q.getSubject() != null ? q.getSubject().getName() : "Chung"));
        m.put("maxScore", sa.getMaxScore());
        m.put("selectedOptionIds", new ArrayList<>(sa.getSelectedIdSet()));
        m.put("answerText", sa.getAnswerText() != null ? sa.getAnswerText() : "");
        m.put("flagged", Boolean.TRUE.equals(sa.getFlagged()));
        m.put("answered", sa.isAnswered());

        if (CertConstants.MATCHING.equals(q.getType())) {
            List<Map<String, Object>> pairs = parseJsonListSafe(q.getMatchingPairsJson());
            List<String> leftItems = new ArrayList<>();
            List<String> rightItems = new ArrayList<>();
            for (Map<String, Object> p : pairs) {
                leftItems.add(String.valueOf(p.getOrDefault("left", "")));
                rightItems.add(String.valueOf(p.getOrDefault("right", "")));
            }
            // Xáo trộn cột phải theo seed cố định của attemptId + questionId (không đổi khi reload)
            Collections.shuffle(rightItems, new Random(sa.getAttempt().getId() * 31L + q.getId()));
            m.put("leftItems", leftItems);
            m.put("rightItems", rightItems);
            m.put("options", List.of());
        } else {
            m.put("options", sa.getDisplayOptions().stream().map(o -> Map.<String, Object>of(
                    "id", o.getId(),
                    "content", o.getContent()
            )).toList());
        }
        return m;
    }

    private Map<String, Object> toReviewAnswerDto(StudentAnswer sa, boolean showExplanation) {
        BankQuestion q = sa.getQuestion();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("orderIndex", sa.getOrderIndex());
        m.put("questionId", q.getId());
        m.put("content", q.getContent());
        m.put("type", q.getType());
        m.put("typeLabel", CertConstants.label(CertConstants.QUESTION_TYPES, q.getType()));
        m.put("topicName", q.getTopic() != null ? q.getTopic().getName() : (q.getSubject() != null ? q.getSubject().getName() : "Chung"));
        m.put("isCorrect", Boolean.TRUE.equals(sa.getIsCorrect()));
        m.put("answered", sa.isAnswered());
        m.put("flagged", Boolean.TRUE.equals(sa.getFlagged()));
        m.put("scoreEarned", sa.getScoreEarned());
        m.put("maxScore", sa.getMaxScore());
        m.put("selectedOptionIds", new ArrayList<>(sa.getSelectedIdSet()));
        m.put("answerText", sa.getAnswerText());
        m.put("correctTextAnswer", q.getCorrectTextAnswer());
        m.put("matchingPairs", parseJsonListSafe(q.getMatchingPairsJson()));
        if (showExplanation) {
            m.put("explanation", q.getExplanation());
        }
        m.put("options", sa.getDisplayOptions().stream().map(o -> Map.<String, Object>of(
                "id", o.getId(),
                "content", o.getContent(),
                "isCorrect", Boolean.TRUE.equals(o.getIsCorrect())
        )).toList());
        return m;
    }

    private List<Map<String, Object>> buildGroupedStats(List<ExamAttempt> attempts, java.util.function.Function<ExamAttempt, String> grouper) {
        Map<String, List<ExamAttempt>> grouped = attempts.stream().collect(Collectors.groupingBy(grouper));
        return grouped.entrySet().stream().map(en -> {
            List<ExamAttempt> list = en.getValue();
            double avg = round2(list.stream().mapToDouble(a -> a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0).average().orElse(0.0));
            long passed = list.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
            double pr = !list.isEmpty() ? round1(passed * 100.0 / list.size()) : 0.0;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("name", en.getKey());
            m.put("attempts", list.size());
            m.put("avgScore", avg);
            m.put("passRate", pr);
            return m;
        }).sorted((a, b) -> Integer.compare((Integer) b.get("attempts"), (Integer) a.get("attempts"))).toList();
    }

    private List<Map<String, Object>> parseJsonListSafe(String json) {
        if (json == null || json.isBlank()) return List.of();
        try { return objectMapper.readValue(json, new TypeReference<>() {}); } catch (Exception e) { return List.of(); }
    }

    private String mapDifficultyStr(String s) {
        if (s == null) return CertConstants.MEDIUM;
        String u = s.trim().toLowerCase(Locale.ROOT);
        if (u.contains("dễ") || u.contains("cơ bản") || u.equals("1") || u.equals("easy")) return CertConstants.EASY;
        if (u.contains("khó") || u.contains("nâng cao") || u.equals("3") || u.equals("hard")) return CertConstants.HARD;
        return CertConstants.MEDIUM;
    }

    private Long toLong(Object o) {
        if (o == null || String.valueOf(o).isBlank()) return null;
        try { return Long.valueOf(String.valueOf(o)); } catch (Exception e) { return null; }
    }

    private int toInt(Object o, int def) {
        if (o == null || String.valueOf(o).isBlank()) return def;
        try { return Integer.parseInt(String.valueOf(o)); } catch (Exception e) { return def; }
    }

    private List<Long> toLongList(Object o) {
        if (!(o instanceof List<?> list)) return List.of();
        List<Long> out = new ArrayList<>();
        for (Object item : list) {
            Long v = toLong(item);
            if (v != null) out.add(v);
        }
        return out;
    }

    private LocalDateTime parseDateTime(Object o) {
        if (o == null || String.valueOf(o).isBlank()) return null;
        try { return LocalDateTime.parse(String.valueOf(o).trim()); } catch (Exception e) { return null; }
    }

    private String strOrNull(Object o) {
        if (o == null) return null;
        String s = String.valueOf(o).trim();
        return s.isEmpty() ? null : s;
    }

    private String safe(String s) { return s != null ? s : ""; }
    private double round2(double v) { return BigDecimal.valueOf(v).setScale(2, RoundingMode.HALF_UP).doubleValue(); }
    private double round1(double v) { return BigDecimal.valueOf(v).setScale(1, RoundingMode.HALF_UP).doubleValue(); }
}
