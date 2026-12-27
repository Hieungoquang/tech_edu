package com.ngoquanghieu.itlearning.certbank.controller;

import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.grading.CriterionType;
import com.ngoquanghieu.itlearning.certbank.grading.OfficeGradingDispatcherService;
import com.ngoquanghieu.itlearning.certbank.service.CertFileStorageService;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import com.ngoquanghieu.itlearning.certbank.service.ExamRoomExecutionService;
import com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.ContentDisposition;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.interceptor.TransactionAspectSupport;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import com.fasterxml.jackson.databind.ObjectMapper;
import java.io.IOException;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.util.concurrent.TimeUnit;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionTopic;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.GradingCriteriaRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;

@RestController
@RequestMapping("/api/web/certbank")
public class WebCertBankApiController {

    @Autowired
    private CertExamRepository examRepository;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private QuestionTopicRepository topicRepository;

    @Autowired
    private BankQuestionRepository questionRepository;

    @Autowired
    private PracticalTaskRepository practicalTaskRepository;

    @Autowired
    private GradingCriteriaRepository criteriaRepository;

    @Autowired
    private ExamQuestionRepository examQuestionRepository;

    @Autowired
    private ExamPracticalTaskRepository examPracticalTaskRepository;

    @Autowired
    private ExamAttemptRepository attemptRepository;

    @Autowired
    private StudentAnswerRepository studentAnswerRepository;

    @Autowired
    private TaskSubmissionRepository taskSubmissionRepository;

    @Autowired
    private ExcelQuestionImportService excelImportService;

    @Autowired
    private CertFileStorageService fileStorageService;

    @Autowired
    private ExamRoomExecutionService examRoomService;

    @Autowired
    private OfficeGradingDispatcherService officeGradingDispatcherService;

    @Autowired(required = false)
    private PythonRagClientService pythonRagClientService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // =========================================================================
    // 1. EXAMS MANAGEMENT (INSTRUCTOR / ADMIN)
    // =========================================================================

    @GetMapping("/exams")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> listExams(HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền quản lý đề thi.");

        List<CertExam> exams = user.isAdmin()
                ? examRepository.findAllByOrderByIdDesc()
                : examRepository.findByCreatedByOrderByIdDesc(user.id());

        List<Map<String, Object>> examDtos = exams.stream()
                .map(e -> toExamDto(e, attemptRepository.countByExamId(e.getId()), user))
                .toList();

        List<Map<String, Object>> subjects = subjectRepository.findAllByOrderByIdAsc().stream()
                .map(this::toSubjectDto).toList();

        List<Map<String, Object>> criterionDefs = CriterionType.all().stream()
                .map(this::toCriterionDefDto).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exams", examDtos);
        res.put("subjects", subjects);
        res.put("criterionDefs", criterionDefs);
        res.put("examFormats", CertConstants.EXAM_FORMATS);
        res.put("examStatuses", CertConstants.EXAM_STATUSES);
        res.put("isAdmin", user.isAdmin());
        res.put("userId", user.id());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/exams/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getExam(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền xem thông tin đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền xem chi tiết quản trị của đề thi này.");

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toExamDto(exam, attemptRepository.countByExamId(exam.getId()), user));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/exams")
    @Transactional
    public ResponseEntity<Map<String, Object>> createExam(@RequestBody Map<String, Object> body, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền tạo đề thi.");

        try {
            CertExam exam = new CertExam();
            String err = applyExamPayloadAndValidate(exam, body, true);
            if (err != null) return WebApiHelper.badRequest(err);

            exam.setStatus(CertConstants.EXAM_DRAFT);
            exam.setCreatedBy(user.id());
            exam.setCreatedByName(user.name());
            examRepository.save(exam);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã tạo bản nháp đề thành công!",
                    "exam", toExamDto(exam, 0L, user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo đề: " + e.getMessage());
        }
    }

    @PostMapping("/exams/preview-mcq-file")
    public ResponseEntity<Map<String, Object>> previewMcqFile(
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền truy cập.");
        if (file == null || file.isEmpty()) return WebApiHelper.badRequest("Tệp tải lên rỗng.");

        try {
            var res = excelImportService.previewFile(file, null);
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("success", res.valid());
            map.put("total", res.totalRows());
            map.put("validCount", res.validRows());
            map.put("errorCount", res.errorRows());
            map.put("globalError", res.globalError());
            return ResponseEntity.ok(map);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi phân tích tệp: " + e.getMessage());
        }
    }

    @PostMapping("/exams/wizard")
    @Transactional
    public ResponseEntity<Map<String, Object>> createExamWizard(
            @RequestParam String title,
            @RequestParam(defaultValue = "Tin học cơ bản") String certificate,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(defaultValue = "COMBINED") String examFormat,
            @RequestParam(required = false) String description,
            @RequestParam(defaultValue = "45") Integer durationMinutes,
            @RequestParam(defaultValue = "5.0") Double passScore,
            @RequestParam(required = false, defaultValue = "4.0") Double mcqTotalScore,
            @RequestParam(value = "mcqFile", required = false) MultipartFile mcqFile,
            @RequestParam(value = "randomMcqCount", required = false) Integer randomMcqCount,
            @RequestParam(value = "taskTitle", required = false) String taskTitle,
            @RequestParam(value = "taskDescription", required = false) String taskDescription,
            @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
            @RequestParam(value = "taskDuration", required = false, defaultValue = "30") Integer taskDuration,
            @RequestParam(value = "taskMaxScore", required = false, defaultValue = "6.0") Double taskMaxScore,
            @RequestParam(value = "criteriaNames", required = false) List<String> criteriaNames,
            @RequestParam(value = "criteriaTypes", required = false) List<String> criteriaTypes,
            @RequestParam(value = "criteriaExpected", required = false) List<String> criteriaExpected,
            @RequestParam(value = "criteriaScores", required = false) List<Double> criteriaScores,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền tạo đề thi.");

        try {
            Subject sub = (subjectId != null) ? subjectRepository.findById(subjectId).orElse(null) : null;
            if (sub == null) {
                List<Subject> allSubs = subjectRepository.findAllByOrderByIdAsc();
                sub = allSubs.isEmpty() ? null : allSubs.get(0);
            }
            if (sub == null) return WebApiHelper.badRequest("Hệ thống chưa có danh mục môn học!");

            CertExam exam = new CertExam();
            exam.setTitle(title.trim());
            exam.setCertificate(certificate.trim());
            exam.setSubject(sub);
            exam.setExamFormat(examFormat);
            exam.setDescription(description != null ? description.trim() : "");
            exam.setDurationMinutes(durationMinutes != null && durationMinutes > 0 ? durationMinutes : 45);
            BigDecimal passBd = passScore != null && passScore >= 0 && passScore <= 10 ? BigDecimal.valueOf(passScore).setScale(2, RoundingMode.HALF_UP) : CertConstants.DEFAULT_PASS_SCORE;
            BigDecimal mcqBd = CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat)
                    ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                    : (CertConstants.FORMAT_THEORY_ONLY.equals(examFormat)
                        ? CertConstants.MAX_SCORE_SCALE_10
                        : (mcqTotalScore != null && mcqTotalScore >= 0 && mcqTotalScore <= 10 ? BigDecimal.valueOf(mcqTotalScore).setScale(2, RoundingMode.HALF_UP) : CertConstants.DEFAULT_COMBINED_THEORY));
            BigDecimal pracBd = CertConstants.MAX_SCORE_SCALE_10.subtract(mcqBd).setScale(2, RoundingMode.HALF_UP);
            exam.setPassScore(passBd);
            exam.setMcqTotalScore(mcqBd);
            exam.setPracticalTotalScoreConfig(pracBd);
            exam.setTotalScoreConfig(CertConstants.MAX_SCORE_SCALE_10);
            exam.setExamCode(generateExamCode());
            exam.setQuestionMode(CertConstants.MODE_MANUAL);
            exam.setStatus(user.isAdmin() ? CertConstants.EXAM_PUBLISHED : CertConstants.EXAM_DRAFT);
            exam.setCreatedBy(user.id());
            exam.setCreatedByName(user.name());
            if (user.isAdmin()) exam.setPublishedAt(LocalDateTime.now());
            examRepository.save(exam);

            int savedQuestions = 0;
            if (!CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) && mcqFile != null && !mcqFile.isEmpty()) {
                var preview = excelImportService.previewFile(mcqFile, sub.getId());
                if (preview != null && preview.rows() != null && !preview.rows().isEmpty()) {
                    List<ExcelQuestionImportService.ImportedQuestionRow> validRows = preview.rows().stream()
                            .filter(r -> !r.hasError())
                            .collect(Collectors.toList());

                    if (randomMcqCount != null && randomMcqCount > 0 && randomMcqCount < validRows.size()) {
                        Collections.shuffle(validRows);
                        validRows = validRows.subList(0, randomMcqCount);
                    }

                    int orderIdx = 1;
                    for (var r : validRows) {
                        BankQuestion q = new BankQuestion();
                        q.setSubject(sub);
                        q.setContent(r.content().trim());
                        q.setType(r.answer() != null && r.answer().length() > 1 ? CertConstants.MULTIPLE_CHOICE : CertConstants.SINGLE_CHOICE);
                        String diff = CertConstants.EASY;
                        String dl = r.difficultyStr() != null ? r.difficultyStr().toLowerCase() : "";
                        if (dl.contains("trung") || dl.contains("medium")) diff = CertConstants.MEDIUM;
                        else if (dl.contains("khó") || dl.contains("hard")) diff = CertConstants.HARD;
                        q.setDifficulty(diff);
                        q.setScore(10.0);
                        q.setExplanation(r.explanation());
                        q.setStatus(CertConstants.CONTENT_ACTIVE);
                        q.setCreatedBy(user.id());
                        q.setCreatedByName(user.name());
                        q.setCreatedAt(LocalDateTime.now());

                        String[] arr = {r.optionA(), r.optionB(), r.optionC(), r.optionD()};
                        for (int i = 0; i < 4; i++) {
                            String text = arr[i];
                            if (text != null && !text.isBlank()) {
                                char letter = (char) ('A' + i);
                                boolean isCorrect = r.answer() != null && r.answer().toUpperCase().contains(String.valueOf(letter));
                                q.addOption(new QuestionOption(text.trim(), isCorrect, i));
                            }
                        }
                        questionRepository.save(q);

                        ExamQuestion eq = new ExamQuestion();
                        eq.setExam(exam);
                        eq.setQuestion(q);
                        eq.setOrderIndex(orderIdx++);
                        examQuestionRepository.save(eq);
                        savedQuestions++;
                    }
                }
            }

            int savedTasks = 0;
            if (!CertConstants.FORMAT_THEORY_ONLY.equals(examFormat)) {
                String effectiveTaskTitle = (taskTitle != null && !taskTitle.isBlank())
                        ? taskTitle.trim()
                        : ("Bài thực hành - " + exam.getTitle());

                if ((instructionFile != null && !instructionFile.isEmpty()) || (taskTitle != null && !taskTitle.isBlank())) {
                    PracticalTask task = new PracticalTask();
                    task.setSubject(sub);
                    task.setTitle(effectiveTaskTitle);
                    task.setDescription(taskDescription != null ? taskDescription.trim() : "");
                    task.setDuration(taskDuration != null && taskDuration > 0 ? taskDuration : 30);
                    task.setMaxScore(taskMaxScore != null && taskMaxScore > 0 ? taskMaxScore : 600.0);
                    task.setCreatedBy(user.id());
                    task.setCreatedByName(user.name());
                    task.setCreatedAt(LocalDateTime.now());
                    task.setStatus(CertConstants.CONTENT_ACTIVE);

                    if (instructionFile != null && !instructionFile.isEmpty()) {
                        String stored = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".doc", ".txt"));
                        task.setInstructionFile(stored);
                        task.setInstructionFileName(instructionFile.getOriginalFilename());
                    }
                    if (templateFile != null && !templateFile.isEmpty()) {
                        String storedTpl = fileStorageService.store(templateFile, "templates", Set.of(".docx", ".xlsx", ".pptx", ".zip"));
                        task.setTemplateFile(storedTpl);
                        task.setTemplateFileName(templateFile.getOriginalFilename());
                    }

                    if (criteriaNames != null && !criteriaNames.isEmpty()) {
                        for (int i = 0; i < criteriaNames.size(); i++) {
                            String cName = criteriaNames.get(i);
                            if (cName == null || cName.isBlank()) continue;
                            String cType = (criteriaTypes != null && i < criteriaTypes.size()) ? criteriaTypes.get(i) : "CONTAINS_TEXT";
                            String cExp = (criteriaExpected != null && i < criteriaExpected.size()) ? criteriaExpected.get(i) : "";
                            Double cScore = (criteriaScores != null && i < criteriaScores.size() && criteriaScores.get(i) != null) ? criteriaScores.get(i) : 10.0;
                            task.addCriteria(new GradingCriteria(cName.trim(), cType, cExp, cScore, i + 1));
                        }
                    }

                    practicalTaskRepository.save(task);

                    ExamPracticalTask ept = new ExamPracticalTask();
                    ept.setExam(exam);
                    ept.setTask(task);
                    ept.setExamScore(exam.getPracticalTotalScoreConfig() != null ? exam.getPracticalTotalScoreConfig() : CertConstants.DEFAULT_COMBINED_PRACTICAL);
                    ept.setOrderIndex(1);
                    examPracticalTaskRepository.save(ept);
                    savedTasks++;
                }
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã tạo đề thi thử '" + exam.getTitle() + "' thành công (" + savedQuestions + " câu hỏi, " + savedTasks + " bài thực hành)!",
                    "examId", exam.getId()
            ));
        } catch (Exception e) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            return WebApiHelper.badRequest("Lỗi tạo đề thi thử: " + e.getMessage());
        }
    }

    @PutMapping("/exams/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateExam(@PathVariable Long id,
                                                          @RequestBody Map<String, Object> body,
                                                          HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền sửa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa đề thi này.");

        try {
            String err = applyExamPayloadAndValidate(exam, body, false);
            if (err != null) return WebApiHelper.badRequest(err);

            exam.setUpdatedAt(LocalDateTime.now());
            examRepository.save(exam);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã cập nhật thông tin đề thành công!",
                    "exam", toExamDto(exam, attemptRepository.countByExamId(exam.getId()), user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật đề thi: " + e.getMessage());
        }
    }

    @DeleteMapping("/exams/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteExam(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền xóa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền xóa đề thi này.");

        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        attemptRepository.deleteAll(attempts);
        examRepository.delete(exam);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa đề luyện tập thành công!"));
    }

    @PatchMapping("/exams/{id}/status")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateExamStatus(@PathVariable Long id,
                                                                @RequestBody Map<String, Object> body,
                                                                HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền thay đổi trạng thái đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền thay đổi trạng thái đề thi này.");

        String status = str(body.get("status"));
        if (CertConstants.EXAM_PUBLISHED.equals(status) || CertConstants.EXAM_REVIEW.equals(status)) {
            String publishErr = validateExamForPublish(exam);
            if (publishErr != null) {
                return WebApiHelper.badRequest(publishErr);
            }
        }
        if (user.isAdmin()) {
            if (!CertConstants.EXAM_STATUSES.containsKey(status)) {
                return WebApiHelper.badRequest("Trạng thái không hợp lệ.");
            }
            exam.setStatus(status);
            if (CertConstants.EXAM_PUBLISHED.equals(status)) {
                exam.setPublishedAt(LocalDateTime.now());
            }
            examRepository.save(exam);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã cập nhật trạng thái đề thi thành: " + exam.getStatusLabel(),
                    "status", exam.getStatus(),
                    "statusLabel", exam.getStatusLabel()
            ));
        } else {
            String nextStatus = CertConstants.EXAM_DRAFT.equals(status) ? CertConstants.EXAM_DRAFT : CertConstants.EXAM_PUBLISHED;
            exam.setStatus(nextStatus);
            if (CertConstants.EXAM_PUBLISHED.equals(nextStatus)) {
                exam.setPublishedAt(LocalDateTime.now());
            }
            examRepository.save(exam);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", CertConstants.EXAM_PUBLISHED.equals(nextStatus)
                            ? "Đã xuất bản đề thành công!"
                            : "Đã chuyển đề về trạng thái Bản nháp!",
                    "status", exam.getStatus(),
                    "statusLabel", exam.getStatusLabel()
            ));
        }
    }

    @GetMapping("/exams/{id}/builder")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getExamBuilder(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền cấu hình đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa cấu trúc đề thi này.");

        Set<Long> selectedSubIds = new LinkedHashSet<>(parseSubjectIds(exam));
        if (exam.getSubject() != null) selectedSubIds.add(exam.getSubject().getId());

        List<BankQuestion> allQuestions = questionRepository.findAll().stream()
                .filter(q -> q.getSubject() != null && (selectedSubIds.isEmpty() || selectedSubIds.contains(q.getSubject().getId())))
                .sorted(Comparator.comparing(BankQuestion::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        List<PracticalTask> allTasks = practicalTaskRepository.findAll().stream()
                .filter(t -> CertConstants.CONTENT_ACTIVE.equals(t.getStatus()))
                .filter(t -> t.getSubject() != null && (selectedSubIds.isEmpty() || selectedSubIds.contains(t.getSubject().getId())))
                .sorted(Comparator.comparing(PracticalTask::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        List<Map<String, Object>> examQuestions = exam.getExamQuestions().stream().map(eq -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", eq.getId());
            m.put("orderIndex", eq.getOrderIndex());
            m.put("questionScore", eq.getQuestionScore());
            m.put("sectionName", eq.getSectionName());
            m.put("question", toQuestionDto(eq.getQuestion(), user));
            return m;
        }).toList();

        List<Map<String, Object>> examTasks = exam.getExamTasks().stream().map(et -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", et.getId());
            m.put("orderIndex", et.getOrderIndex());
            m.put("examScore", et.getExamScore());
            m.put("sectionName", et.getSectionName());
            m.put("task", toTaskDto(et.getTask(), user));
            return m;
        }).toList();

        List<Map<String, Object>> subjects = subjectRepository.findAllByOrderByIdAsc().stream()
                .map(this::toSubjectDto).toList();
        List<Map<String, Object>> topics = topicRepository.findAll().stream()
                .map(this::toTopicDto).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toExamDto(exam, attemptRepository.countByExamId(id), user));
        res.put("examQuestions", examQuestions);
        res.put("examTasks", examTasks);
        res.put("availableQuestions", allQuestions.stream().map(q -> toQuestionDto(q, user)).toList());
        res.put("availableTasks", allTasks.stream().map(t -> toTaskDto(t, user)).toList());
        res.put("subjects", subjects);
        res.put("topics", topics);
        res.put("isAdmin", user.isAdmin());
        return ResponseEntity.ok(res);
    }

    @PutMapping("/exams/{id}/structure")
    @Transactional
    public ResponseEntity<Map<String, Object>> saveExamStructure(@PathVariable Long id,
                                                                 @RequestBody Map<String, Object> body,
                                                                 HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa cấu trúc đề.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");

        try {
            if (body.containsKey("questionMode")) {
                exam.setQuestionMode(str(body.get("questionMode"), exam.getQuestionMode()));
            }
            if (body.containsKey("autoDistributeScores")) {
                exam.setAutoDistributeScores(Boolean.TRUE.equals(body.get("autoDistributeScores")));
            }
            if (body.containsKey("sectionsJson")) {
                exam.setSectionsJson(str(body.get("sectionsJson")));
            } else if (body.get("sections") != null) {
                exam.setSectionsJson(objectMapper.writeValueAsString(body.get("sections")));
            }

            if (CertConstants.MODE_RANDOM.equals(exam.getQuestionMode())) {
                int rCount = toInt(body.get("randomCount"), exam.getRandomCount() != null ? exam.getRandomCount() : 20);
                int ePct = toInt(body.get("easyPercent"), exam.getEasyPercent() != null ? exam.getEasyPercent() : 30);
                int mPct = toInt(body.get("mediumPercent"), exam.getMediumPercent() != null ? exam.getMediumPercent() : 50);
                int hPct = toInt(body.get("hardPercent"), exam.getHardPercent() != null ? exam.getHardPercent() : 20);
                if (rCount <= 0) return WebApiHelper.badRequest("Số lượng câu hỏi ngẫu nhiên phải lớn hơn 0.");
                if (ePct < 0 || mPct < 0 || hPct < 0 || (ePct + mPct + hPct) != 100) {
                    return WebApiHelper.badRequest("Tổng tỷ lệ độ khó (Dễ + Trung bình + Khó) phải đúng bằng 100%.");
                }
                exam.setRandomCount(rCount);
                exam.setEasyPercent(ePct);
                exam.setMediumPercent(mPct);
                exam.setHardPercent(hPct);
                if (body.containsKey("randomTopicId")) {
                    exam.setRandomTopicId(toLong(body.get("randomTopicId")));
                }
            }

            // Cập nhật danh sách câu hỏi lý thuyết (nếu có truyền lên)
            if (body.containsKey("questions") && !exam.isPracticeOnly()) {
                List<Map<String, Object>> qItems = toMapList(body.get("questions"));
                Set<Long> seenQIds = new LinkedHashSet<>();
                List<ExamQuestion> newQuestions = new ArrayList<>();
                BigDecimal manualSum = BigDecimal.ZERO;
                boolean manualScoring = Boolean.FALSE.equals(exam.getAutoDistributeScores());

                int idx = 1;
                for (Map<String, Object> item : qItems) {
                    Long qId = toLong(item.get("questionId"));
                    if (qId == null) continue;
                    if (!seenQIds.add(qId)) {
                        return WebApiHelper.badRequest("Phát hiện câu hỏi bị trùng lặp trong đề (ID #" + qId + ").");
                    }
                    BankQuestion bq = questionRepository.findById(qId).orElse(null);
                    if (bq == null) return WebApiHelper.badRequest("Không tìm thấy câu hỏi ID #" + qId + ".");
                    if (bq.getCorrectOptionIds().isEmpty()) {
                        return WebApiHelper.badRequest("Câu hỏi #" + qId + " chưa có đáp án đúng.");
                    }

                    ExamQuestion eq = new ExamQuestion();
                    eq.setExam(exam);
                    eq.setQuestion(bq);
                    eq.setOrderIndex(idx++);
                    eq.setSectionName(str(item.get("sectionName"), null));
                    if (manualScoring) {
                        BigDecimal qs = toBigDecimal(item.get("questionScore"), null);
                        if (qs == null || qs.compareTo(BigDecimal.ZERO) < 0) {
                            return WebApiHelper.badRequest("Điểm của câu hỏi #" + qId + " không hợp lệ.");
                        }
                        eq.setQuestionScore(qs);
                        manualSum = manualSum.add(qs);
                    } else {
                        eq.setQuestionScore(null);
                    }
                    newQuestions.add(eq);
                }

                if (manualScoring && !newQuestions.isEmpty()) {
                    BigDecimal targetMcq = exam.getEffectiveMcqTotal();
                    if (manualSum.setScale(2, RoundingMode.HALF_UP).compareTo(targetMcq) != 0) {
                        return WebApiHelper.badRequest("Tổng điểm các câu lý thuyết (" + manualSum.setScale(2, RoundingMode.HALF_UP)
                                + ") phải bằng tổng điểm phần lý thuyết (" + targetMcq + ").");
                    }
                }

                exam.getExamQuestions().clear();
                examRepository.saveAndFlush(exam);
                exam.getExamQuestions().addAll(newQuestions);
            }

            // Cập nhật danh sách bài thực hành (nếu có truyền lên)
            if (body.containsKey("tasks") && !exam.isTheoryOnly()) {
                List<Map<String, Object>> tItems = toMapList(body.get("tasks"));
                Set<Long> seenTIds = new LinkedHashSet<>();
                List<ExamPracticalTask> newTasks = new ArrayList<>();
                BigDecimal taskSum = BigDecimal.ZERO;

                int idx = 1;
                for (Map<String, Object> item : tItems) {
                    Long tId = toLong(item.get("taskId"));
                    if (tId == null) continue;
                    if (!seenTIds.add(tId)) {
                        return WebApiHelper.badRequest("Phát hiện bài thực hành bị trùng lặp trong đề (ID #" + tId + ").");
                    }
                    PracticalTask pt = practicalTaskRepository.findById(tId).orElse(null);
                    if (pt == null) return WebApiHelper.badRequest("Không tìm thấy bài thực hành ID #" + tId + ".");

                    BigDecimal ts = toBigDecimal(item.get("examScore"), BigDecimal.ZERO);
                    if (ts.compareTo(BigDecimal.ZERO) < 0 || ts.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) {
                        return WebApiHelper.badRequest("Điểm bài thực hành phải nằm trong khoảng 0 - 10.");
                    }

                    ExamPracticalTask et = new ExamPracticalTask();
                    et.setExam(exam);
                    et.setTask(pt);
                    et.setOrderIndex(idx++);
                    et.setExamScore(ts);
                    et.setSectionName(str(item.get("sectionName"), null));
                    taskSum = taskSum.add(ts);
                    newTasks.add(et);
                }

                if (!newTasks.isEmpty()) {
                    BigDecimal targetPrac = exam.getPracticalTotalScoreConfig() != null
                            ? exam.getPracticalTotalScoreConfig().setScale(2, RoundingMode.HALF_UP)
                            : CertConstants.MAX_SCORE_SCALE_10.subtract(exam.getEffectiveMcqTotal()).setScale(2, RoundingMode.HALF_UP);
                    if (taskSum.setScale(2, RoundingMode.HALF_UP).compareTo(targetPrac) != 0) {
                        return WebApiHelper.badRequest("Tổng điểm các bài thực hành (" + taskSum.setScale(2, RoundingMode.HALF_UP)
                                + ") phải bằng điểm phần thực hành (" + targetPrac + ").");
                    }
                }

                exam.getExamTasks().clear();
                examRepository.saveAndFlush(exam);
                exam.getExamTasks().addAll(newTasks);
            }

            exam.setUpdatedAt(LocalDateTime.now());
            examRepository.save(exam);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã lưu cấu trúc đề thành công!",
                    "exam", toExamDto(exam, attemptRepository.countByExamId(id), user)
            ));
        } catch (Exception e) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            return WebApiHelper.badRequest("Lỗi lưu cấu trúc đề: " + e.getMessage());
        }
    }

    @PostMapping("/exams/{id}/import-mcq")
    @Transactional
    public ResponseEntity<Map<String, Object>> importMcqIntoExam(@PathVariable Long id,
                                                                 @RequestParam("file") MultipartFile file,
                                                                 HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền nhập câu hỏi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");
        if (file == null || file.isEmpty()) return WebApiHelper.badRequest("Tệp tải lên rỗng.");

        try {
            var preview = excelImportService.previewFile(file, exam.getSubject().getId());
            if (preview == null || preview.rows() == null || preview.rows().isEmpty()) {
                return WebApiHelper.badRequest(preview != null && preview.globalError() != null
                        ? preview.globalError() : "Không tìm thấy câu hỏi hợp lệ trong tệp.");
            }
            List<Map<String, Object>> importedQuestions = new ArrayList<>();
            int nextOrder = exam.getExamQuestions().size() + 1;

            for (var r : preview.rows()) {
                if (r.hasError()) continue;
                BankQuestion q = new BankQuestion();
                q.setSubject(exam.getSubject());
                q.setContent(r.content().trim());
                q.setType(r.answer() != null && r.answer().length() > 1 ? CertConstants.MULTIPLE_CHOICE : CertConstants.SINGLE_CHOICE);
                String diff = CertConstants.EASY;
                String dl = r.difficultyStr() != null ? r.difficultyStr().toLowerCase() : "";
                if (dl.contains("trung") || dl.contains("medium")) diff = CertConstants.MEDIUM;
                else if (dl.contains("khó") || dl.contains("hard")) diff = CertConstants.HARD;
                q.setDifficulty(diff);
                q.setScore(1.0);
                q.setExplanation(r.explanation());
                q.setStatus(CertConstants.CONTENT_ACTIVE);
                q.setCreatedBy(user.id());
                q.setCreatedByName(user.name());
                q.setCreatedAt(LocalDateTime.now());

                String[] arr = {r.optionA(), r.optionB(), r.optionC(), r.optionD()};
                for (int i = 0; i < 4; i++) {
                    String text = arr[i];
                    if (text != null && !text.isBlank()) {
                        char letter = (char) ('A' + i);
                        boolean isCorrect = r.answer() != null && r.answer().toUpperCase().contains(String.valueOf(letter));
                        q.addOption(new QuestionOption(text.trim(), isCorrect, i));
                    }
                }
                if (q.getCorrectOptionIds().isEmpty() && !q.getOptions().isEmpty()) {
                    q.getOptions().get(0).setIsCorrect(true);
                }
                questionRepository.save(q);

                ExamQuestion eq = new ExamQuestion();
                eq.setExam(exam);
                eq.setQuestion(q);
                eq.setOrderIndex(nextOrder++);
                examQuestionRepository.save(eq);
                importedQuestions.add(toQuestionDto(q, user));
            }

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã nhập thành công " + importedQuestions.size() + " câu hỏi từ tệp!",
                    "importedCount", importedQuestions.size(),
                    "questions", importedQuestions
            ));
        } catch (Exception e) {
            TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            return WebApiHelper.badRequest("Lỗi nhập câu hỏi từ tệp: " + e.getMessage());
        }
    }

    @PostMapping("/exams/{id}/questions")
    @Transactional
    public ResponseEntity<Map<String, Object>> addQuestionsToExam(@PathVariable Long id,
                                                                  @RequestBody Map<String, Object> body,
                                                                  HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền chỉnh sửa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");

        List<Long> questionIds = toLongList(body.get("questionIds"));
        if (questionIds.isEmpty()) return WebApiHelper.badRequest("Vui lòng chọn ít nhất một câu hỏi.");

        int nextOrder = exam.getExamQuestions().size() + 1;
        int added = 0;
        for (Long qId : questionIds) {
            if (!examQuestionRepository.existsByExamIdAndQuestionId(id, qId)) {
                Optional<BankQuestion> qOpt = questionRepository.findById(qId);
                if (qOpt.isPresent()) {
                    ExamQuestion eq = new ExamQuestion();
                    eq.setExam(exam);
                    eq.setQuestion(qOpt.get());
                    eq.setOrderIndex(nextOrder++);
                    examQuestionRepository.save(eq);
                    added++;
                }
            }
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm " + added + " câu hỏi vào đề!"));
    }

    @PostMapping("/exams/{id}/questions/auto-pick")
    @Transactional
    public ResponseEntity<Map<String, Object>> autoPickQuestions(@PathVariable Long id,
                                                                 @RequestBody Map<String, Object> body,
                                                                 HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền chỉnh sửa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");

        int count = toInt(body.get("count"), 10);
        String difficulty = str(body.get("difficulty"), "");
        Long subId = exam.getSubject().getId();

        Set<Long> existingIds = exam.getExamQuestions().stream()
                .map(eq -> eq.getQuestion().getId())
                .collect(Collectors.toSet());

        List<BankQuestion> candidates = questionRepository.findAll().stream()
                .filter(q -> q.getSubject() != null && q.getSubject().getId().equals(subId))
                .filter(q -> !existingIds.contains(q.getId()))
                .filter(q -> difficulty.isBlank() || difficulty.equalsIgnoreCase(q.getDifficulty()))
                .collect(Collectors.toList());

        Collections.shuffle(candidates);
        List<BankQuestion> picked = candidates.subList(0, Math.min(count, candidates.size()));
        int nextOrder = exam.getExamQuestions().size() + 1;
        for (BankQuestion q : picked) {
            ExamQuestion eq = new ExamQuestion();
            eq.setExam(exam);
            eq.setQuestion(q);
            eq.setOrderIndex(nextOrder++);
            examQuestionRepository.save(eq);
        }
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã bốc ngẫu nhiên " + picked.size() + " câu hỏi vào đề!",
                "added", picked.size()
        ));
    }

    @DeleteMapping("/exams/{id}/questions/{questionId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> removeQuestionFromExam(@PathVariable Long id,
                                                                      @PathVariable Long questionId,
                                                                      HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền chỉnh sửa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");

        examQuestionRepository.deleteByExamIdAndQuestionId(id, questionId);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa câu hỏi khỏi đề!"));
    }

    @PostMapping("/exams/{id}/tasks")
    @Transactional
    public ResponseEntity<Map<String, Object>> addTaskToExam(@PathVariable Long id,
                                                             @RequestBody Map<String, Object> body,
                                                             HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền chỉnh sửa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");

        Long taskId = toLong(body.get("taskId"));
        if (taskId == null) return WebApiHelper.badRequest("Vui lòng chọn bài thực hành.");
        BigDecimal examScore = toBigDecimal(body.get("examScore"), CertConstants.DEFAULT_COMBINED_PRACTICAL);
        if (examScore.compareTo(BigDecimal.ZERO) < 0 || examScore.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) {
            return WebApiHelper.badRequest("Điểm bài thực hành phải nằm trong khoảng 0 - 10.");
        }

        if (examPracticalTaskRepository.existsByExamIdAndTaskId(id, taskId)) {
            return WebApiHelper.badRequest("Bài thực hành này đã có trong đề thi.");
        }
        PracticalTask task = practicalTaskRepository.findById(taskId).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");

        ExamPracticalTask et = new ExamPracticalTask();
        et.setExam(exam);
        et.setTask(task);
        et.setExamScore(examScore);
        et.setOrderIndex(exam.getExamTasks().size() + 1);
        examPracticalTaskRepository.save(et);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã thêm bài thực hành vào đề!"));
    }

    @DeleteMapping("/exams/{id}/tasks/{taskId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> removeTaskFromExam(@PathVariable Long id,
                                                                  @PathVariable Long taskId,
                                                                  HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền chỉnh sửa đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa đề thi này.");

        examPracticalTaskRepository.deleteByExamIdAndTaskId(id, taskId);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài thực hành khỏi đề!"));
    }

    @GetMapping("/exams/{id}/results")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getExamResults(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xem kết quả đề thi.");

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");
        if (!user.canModify(exam.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền xem kết quả đề thi này.");

        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        long totalAttempts = attempts.size();
        long passedCount = attempts.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        double passRate = totalAttempts > 0 ? (passedCount * 100.0 / totalAttempts) : 0.0;
        double avgScore = attempts.stream().filter(a -> a.getTotalScore() != null)
                .mapToDouble(a -> a.getTotalScore().doubleValue()).average().orElse(0.0);
        double maxScoreAchieved = attempts.stream().filter(a -> a.getTotalScore() != null)
                .mapToDouble(a -> a.getTotalScore().doubleValue()).max().orElse(0.0);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalAttempts", totalAttempts);
        stats.put("passedCount", passedCount);
        stats.put("passRate", Math.round(passRate * 10.0) / 10.0);
        stats.put("avgScore", Math.round(avgScore * 100.0) / 100.0);
        stats.put("maxScoreAchieved", Math.round(maxScoreAchieved * 100.0) / 100.0);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toExamDto(exam, totalAttempts, user));
        res.put("attempts", attempts.stream().map(this::toAttemptSummaryDto).toList());
        res.put("stats", stats);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/exams/{id}/results/export")
    @Transactional(readOnly = true)
    public ResponseEntity<Resource> exportExamResultsCsv(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return ResponseEntity.status(401).build();
        if (!user.isManager()) return ResponseEntity.status(403).build();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return ResponseEntity.notFound().build();
        if (!user.canModify(exam.getCreatedBy())) return ResponseEntity.status(403).build();

        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
        StringBuilder sb = new StringBuilder();
        sb.append('\uFEFF'); // UTF-8 BOM cho Excel
        sb.append("Học viên,Trạng thái,Điểm lý thuyết,Điểm thực hành,Tổng điểm (/10),Điểm đạt,Kết quả,Số câu đúng,Thời gian làm bài,Thời điểm nộp\n");
        for (ExamAttempt a : attempts) {
            String student = a.getStudentName() != null ? a.getStudentName().replace("\"", "\"\"") : "";
            String result = a.isInProgress() ? "Đang làm" : (Boolean.TRUE.equals(a.getPassed()) ? "Đạt" : "Chưa đạt");
            sb.append('"').append(student).append('"').append(',')
              .append('"').append(a.getStatusLabel()).append('"').append(',')
              .append(a.getMcqScore() != null ? a.getMcqScore().toPlainString() : "0").append(',')
              .append(a.getPracticalScore() != null ? a.getPracticalScore().toPlainString() : "0").append(',')
              .append(a.getTotalScore() != null ? a.getTotalScore().toPlainString() : "0").append(',')
              .append(a.getPassScore() != null ? a.getPassScore().toPlainString() : "").append(',')
              .append('"').append(result).append('"').append(',')
              .append(a.getCorrectCount() != null ? a.getCorrectCount() : 0).append('/').append(a.getQuestionCount() != null ? a.getQuestionCount() : 0).append(',')
              .append('"').append(a.getDurationText()).append('"').append(',')
              .append(a.getSubmittedAt() != null ? a.getSubmittedAt().toString() : "")
              .append('\n');
        }
        byte[] bytes = sb.toString().getBytes(StandardCharsets.UTF_8);
        String filename = "ket-qua-de-" + (exam.getExamCode() != null ? exam.getExamCode() : exam.getId()) + ".csv";
        String disposition = ContentDisposition.attachment().filename(filename, StandardCharsets.UTF_8).build().toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(new ByteArrayResource(bytes));
    }

    // =========================================================================
    // 2. QUESTION BANK (INSTRUCTOR / ADMIN)
    // =========================================================================

    private Subject ensureQuestionBankSubject(String code, String name, String icon, String description) {
        return subjectRepository.findByCodeIgnoreCase(code)
                .or(() -> subjectRepository.findByNameIgnoreCase(name))
                .orElseGet(() -> subjectRepository.save(new Subject(code, name, icon, description)));
    }

    @GetMapping("/questions")
    @Transactional
    public ResponseEntity<Map<String, Object>> listQuestions(
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) Long topicId,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String type,
            @RequestParam(required = false) String keyword,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền truy cập ngân hàng câu hỏi.");

        Subject basicSub = ensureQuestionBankSubject(
                "TIN_HOC_CO_BAN",
                "Tin học cơ bản",
                "fa-laptop",
                "Ngân hàng câu hỏi trắc nghiệm Tin học cơ bản"
        );
        Subject advancedSub = ensureQuestionBankSubject(
                "TIN_HOC_NANG_CAO",
                "Tin học nâng cao",
                "fa-award",
                "Ngân hàng câu hỏi trắc nghiệm Tin học nâng cao"
        );
        List<Subject> subjects = List.of(basicSub, advancedSub);
        boolean validRequested = subjectId != null && subjects.stream().anyMatch(s -> s.getId().equals(subjectId));
        Long activeSubId = validRequested ? subjectId : basicSub.getId();

        List<BankQuestion> allSubjectQuestions = questionRepository.findAll().stream()
                .filter(q -> activeSubId == null || (q.getSubject() != null && q.getSubject().getId().equals(activeSubId)))
                .sorted(Comparator.comparing(BankQuestion::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        long totalSubjectCount = allSubjectQuestions.size();
        long easyCount = allSubjectQuestions.stream().filter(q -> CertConstants.EASY.equalsIgnoreCase(q.getDifficulty())).count();
        long mediumCount = allSubjectQuestions.stream().filter(q -> CertConstants.MEDIUM.equalsIgnoreCase(q.getDifficulty())).count();
        long hardCount = allSubjectQuestions.stream().filter(q -> CertConstants.HARD.equalsIgnoreCase(q.getDifficulty())).count();

        List<BankQuestion> filtered = allSubjectQuestions;
        if (topicId != null) {
            filtered = filtered.stream().filter(q -> q.getTopic() != null && q.getTopic().getId().equals(topicId)).toList();
        }
        if (difficulty != null && !difficulty.isBlank()) {
            filtered = filtered.stream().filter(q -> difficulty.equalsIgnoreCase(q.getDifficulty())).toList();
        }
        if (type != null && !type.isBlank()) {
            filtered = filtered.stream().filter(q -> type.equalsIgnoreCase(q.getType())).toList();
        }
        if (keyword != null && !keyword.isBlank()) {
            String kw = keyword.trim().toLowerCase();
            filtered = filtered.stream().filter(q -> {
                boolean matchContent = q.getContent() != null && q.getContent().toLowerCase().contains(kw);
                boolean matchTopic = q.getTopic() != null && q.getTopic().getName() != null && q.getTopic().getName().toLowerCase().contains(kw);
                boolean matchOption = q.getOptions() != null && q.getOptions().stream()
                        .anyMatch(o -> o.getContent() != null && o.getContent().toLowerCase().contains(kw));
                return matchContent || matchTopic || matchOption;
            }).toList();
        }

        List<QuestionTopic> topics = activeSubId != null
                ? topicRepository.findBySubjectIdOrderByNameAsc(activeSubId)
                : List.of();

        Map<String, Object> stats = Map.of(
                "totalSubjectCount", totalSubjectCount,
                "easyCount", easyCount,
                "mediumCount", mediumCount,
                "hardCount", hardCount
        );

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("subjects", subjects.stream().map(this::toSubjectDto).toList());
        res.put("activeSubjectId", activeSubId);
        res.put("topics", topics.stream().map(this::toTopicDto).toList());
        res.put("questions", filtered.stream().map(q -> toQuestionDto(q, user)).toList());
        res.put("stats", stats);
        res.put("questionTypes", CertConstants.QUESTION_TYPES);
        res.put("difficulties", CertConstants.DIFFICULTIES);
        res.put("isAdmin", user.isAdmin());
        res.put("userId", user.id());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/questions/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getQuestion(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền truy cập.");

        BankQuestion q = questionRepository.findById(id).orElse(null);
        if (q == null) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");
        return ResponseEntity.ok(Map.of("success", true, "question", toQuestionDto(q, user)));
    }

    @PostMapping("/questions")
    @Transactional
    public ResponseEntity<Map<String, Object>> createQuestion(@RequestBody Map<String, Object> body, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền thêm câu hỏi.");

        try {
            Long subjectId = toLong(body.get("subjectId"));
            if (subjectId == null) return WebApiHelper.badRequest("Vui lòng chọn môn học.");
            Subject subject = subjectRepository.findById(subjectId).orElseThrow();

            String content = str(body.get("content"));
            if (content.isBlank()) return WebApiHelper.badRequest("Vui lòng nhập nội dung câu hỏi.");

            BankQuestion q = new BankQuestion();
            q.setSubject(subject);

            String newTopicName = str(body.get("newTopicName"));
            Long topicId = toLong(body.get("topicId"));
            if (!newTopicName.isBlank()) {
                QuestionTopic topic = topicRepository.findBySubjectIdAndNameIgnoreCase(subjectId, newTopicName)
                        .orElseGet(() -> topicRepository.save(new QuestionTopic(subject, newTopicName)));
                q.setTopic(topic);
            } else if (topicId != null) {
                topicRepository.findById(topicId).ifPresent(q::setTopic);
            }

            q.setContent(content);
            q.setType(str(body.get("type"), CertConstants.SINGLE_CHOICE));
            q.setDifficulty(str(body.get("difficulty"), CertConstants.EASY));
            q.setScore(toDouble(body.get("score"), 10.0));
            String explanation = str(body.get("explanation"));
            q.setExplanation(explanation.isBlank() ? null : explanation);
            q.setCreatedBy(user.id());
            q.setCreatedByName(user.name());
            q.setStatus(CertConstants.CONTENT_ACTIVE);

            List<Map<String, Object>> options = toMapList(body.get("options"));
            if (options.isEmpty()) return WebApiHelper.badRequest("Vui lòng nhập ít nhất 2 phương án trả lời.");
            boolean anyCorrect = options.stream().anyMatch(o -> Boolean.TRUE.equals(o.get("isCorrect")));
            int idx = 0;
            for (Map<String, Object> opt : options) {
                String text = str(opt.get("content"));
                if (text.isBlank()) text = str(opt.get("text"));
                if (!text.isBlank()) {
                    boolean isCorrect = anyCorrect ? Boolean.TRUE.equals(opt.get("isCorrect")) : (idx == 0);
                    q.addOption(new QuestionOption(text, isCorrect, idx++));
                }
            }
            if (q.getOptions().size() < 2) return WebApiHelper.badRequest("Cần ít nhất 2 phương án hợp lệ.");

            questionRepository.save(q);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã thêm câu hỏi trắc nghiệm vào ngân hàng thành công!",
                    "question", toQuestionDto(q, user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi thêm câu hỏi: " + e.getMessage());
        }
    }

    @PutMapping("/questions/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateQuestion(@PathVariable Long id,
                                                              @RequestBody Map<String, Object> body,
                                                              HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền sửa câu hỏi.");

        BankQuestion q = questionRepository.findById(id).orElse(null);
        if (q == null) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");
        if (!user.canModify(q.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa câu hỏi này.");

        try {
            Long subjectId = q.getSubject().getId();
            String newTopicName = str(body.get("newTopicName"));
            Long topicId = toLong(body.get("topicId"));
            if (!newTopicName.isBlank()) {
                QuestionTopic topic = topicRepository.findBySubjectIdAndNameIgnoreCase(subjectId, newTopicName)
                        .orElseGet(() -> topicRepository.save(new QuestionTopic(q.getSubject(), newTopicName)));
                q.setTopic(topic);
            } else if (topicId != null) {
                topicRepository.findById(topicId).ifPresent(q::setTopic);
            } else if (body.containsKey("topicId")) {
                q.setTopic(null);
            }

            String content = str(body.get("content"));
            if (!content.isBlank()) q.setContent(content);
            q.setType(str(body.get("type"), q.getType()));
            q.setDifficulty(str(body.get("difficulty"), q.getDifficulty()));
            q.setScore(toDouble(body.get("score"), q.getScore()));
            if (body.containsKey("explanation")) {
                String explanation = str(body.get("explanation"));
                q.setExplanation(explanation.isBlank() ? null : explanation);
            }
            q.setUpdatedAt(LocalDateTime.now());

            List<Map<String, Object>> options = toMapList(body.get("options"));
            if (!options.isEmpty()) {
                boolean anyCorrect = options.stream().anyMatch(o -> Boolean.TRUE.equals(o.get("isCorrect")));
                List<QuestionOption> existingOpts = q.getOptions();
                int validIdx = 0;
                for (Map<String, Object> opt : options) {
                    String text = str(opt.get("content"));
                    if (text.isBlank()) text = str(opt.get("text"));
                    if (!text.isBlank()) {
                        boolean isCorrect = anyCorrect ? Boolean.TRUE.equals(opt.get("isCorrect")) : (validIdx == 0);
                        if (validIdx < existingOpts.size()) {
                            QuestionOption existing = existingOpts.get(validIdx);
                            existing.setContent(text);
                            existing.setIsCorrect(isCorrect);
                            existing.setOptionOrder(validIdx);
                        } else {
                            QuestionOption added = new QuestionOption(text, isCorrect, validIdx);
                            added.setQuestion(q);
                            existingOpts.add(added);
                        }
                        validIdx++;
                    }
                }
                while (existingOpts.size() > validIdx) {
                    existingOpts.remove(existingOpts.size() - 1);
                }
            }

            questionRepository.save(q);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã cập nhật câu hỏi thành công!",
                    "question", toQuestionDto(q, user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật câu hỏi: " + e.getMessage());
        }
    }

    @DeleteMapping("/questions/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteQuestion(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xóa câu hỏi.");

        BankQuestion q = questionRepository.findById(id).orElse(null);
        if (q == null) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");
        if (!user.canModify(q.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền xóa câu hỏi này.");

        studentAnswerRepository.deleteByQuestionId(id);
        examQuestionRepository.deleteByQuestionId(id);
        questionRepository.delete(q);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa câu hỏi khỏi ngân hàng và các đề thi liên quan!"));
    }

    @PostMapping("/questions/bulk-delete")
    @Transactional
    public ResponseEntity<Map<String, Object>> bulkDeleteQuestions(@RequestBody Map<String, Object> body, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xóa câu hỏi.");

        List<Long> questionIds = toLongList(body.get("questionIds"));
        if (questionIds.isEmpty()) return WebApiHelper.badRequest("Vui lòng chọn ít nhất 1 câu hỏi để xóa.");

        int deleted = 0;
        for (Long qId : questionIds) {
            Optional<BankQuestion> qOpt = questionRepository.findById(qId);
            if (qOpt.isPresent() && user.canModify(qOpt.get().getCreatedBy())) {
                studentAnswerRepository.deleteByQuestionId(qId);
                examQuestionRepository.deleteByQuestionId(qId);
                questionRepository.delete(qOpt.get());
                deleted++;
            }
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa thành công " + deleted + " câu hỏi!", "deleted", deleted));
    }

    @PostMapping("/questions/import/preview")
    @Transactional
    public ResponseEntity<Map<String, Object>> previewImportQuestions(
            @RequestParam("file") MultipartFile file,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) String newSubjectName,
            @RequestParam(required = false, defaultValue = "false") boolean directCommit,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền import câu hỏi.");

        Long resolvedSubjectId = subjectId;
        if (resolvedSubjectId == null && newSubjectName != null && !newSubjectName.isBlank()) {
            String trimmedName = newSubjectName.trim();
            Subject subject = subjectRepository.findByNameIgnoreCase(trimmedName).orElseGet(() -> {
                String normalized = java.text.Normalizer.normalize(trimmedName, java.text.Normalizer.Form.NFD)
                        .replaceAll("\\p{InCombiningDiacriticalMarks}+", "")
                        .replace('đ', 'd').replace('Đ', 'D')
                        .replaceAll("[^A-Za-z0-9]+", "_")
                        .replaceAll("^_+|_+$", "")
                        .toUpperCase();
                if (normalized.isBlank()) normalized = "SUBJECT";
                if (normalized.length() > 40) normalized = normalized.substring(0, 40);
                String code = normalized;
                int suffix = 1;
                while (subjectRepository.findByCodeIgnoreCase(code).isPresent()) {
                    code = normalized + "_" + (++suffix);
                }
                return subjectRepository.save(new Subject(code, trimmedName, "fa-book", "Môn học được tạo khi import câu hỏi"));
            });
            resolvedSubjectId = subject.getId();
        }
        if (resolvedSubjectId == null) {
            return WebApiHelper.badRequest("Vui lòng chọn hoặc nhập tên môn học đích.");
        }

        var result = excelImportService.previewFile(file, resolvedSubjectId);

        if (directCommit && result.valid() && result.validRows() > 0) {
            int count = excelImportService.commitImport(result.rows(), resolvedSubjectId, user);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "directCommitted", true,
                    "committedCount", count,
                    "subjectId", resolvedSubjectId,
                    "message", "Đã import trực tiếp thành công " + count + " câu hỏi trắc nghiệm!"
            ));
        }

        session.setAttribute("EXCEL_IMPORT_PREVIEW", result);
        session.setAttribute("EXCEL_IMPORT_SUBJ", resolvedSubjectId);

        List<Map<String, Object>> rowDtos = result.rows() == null ? List.of() : result.rows().stream().map(r -> {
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
            return m;
        }).toList();

        Map<String, Object> previewDto = new LinkedHashMap<>();
        previewDto.put("valid", result.valid());
        previewDto.put("totalRows", result.totalRows());
        previewDto.put("validRows", result.validRows());
        previewDto.put("errorRows", result.errorRows());
        previewDto.put("globalError", result.globalError());
        previewDto.put("rows", rowDtos);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("directCommitted", false);
        res.put("fileName", file != null ? file.getOriginalFilename() : "");
        res.put("subjectId", resolvedSubjectId);
        res.put("preview", previewDto);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/questions/import/commit")
    @Transactional
    public ResponseEntity<Map<String, Object>> commitImportQuestions(
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền import câu hỏi.");

        var preview = (ExcelQuestionImportService.ImportPreviewResult) session.getAttribute("EXCEL_IMPORT_PREVIEW");
        Long targetSubjectId = body != null ? toLong(body.get("targetSubjectId")) : null;
        Long subjectId = targetSubjectId != null ? targetSubjectId : (Long) session.getAttribute("EXCEL_IMPORT_SUBJ");

        if (preview == null || subjectId == null) {
            return WebApiHelper.badRequest("Phiên import đã hết hạn, vui lòng tải lại file.");
        }

        int count = excelImportService.commitImport(preview.rows(), subjectId, user);
        session.removeAttribute("EXCEL_IMPORT_PREVIEW");
        session.removeAttribute("EXCEL_IMPORT_SUBJ");

        return ResponseEntity.ok(Map.of(
                "success", true,
                "committedCount", count,
                "subjectId", subjectId,
                "message", "Nhập thành công " + count + " câu hỏi trắc nghiệm vào Ngân hàng câu hỏi!"
        ));
    }

    @GetMapping("/questions/import/template")
    public ResponseEntity<byte[]> downloadExcelTemplate() {
        try {
            byte[] bytes = excelImportService.generateSampleExcelTemplate();
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Mau_Import_Cau_Hoi_Trac_Nghiem_TechEdu.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/questions/export-excel")
    @Transactional(readOnly = true)
    public ResponseEntity<byte[]> exportQuestionsExcel(@RequestParam(required = false) Long subjectId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return ResponseEntity.status(403).build();
        try {
            List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
            Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);
            Subject subject = activeSubId != null ? subjectRepository.findById(activeSubId).orElse(null) : null;

            List<BankQuestion> questions = questionRepository.findAll().stream()
                    .filter(q -> activeSubId == null || (q.getSubject() != null && q.getSubject().getId().equals(activeSubId)))
                    .sorted(Comparator.comparing(BankQuestion::getId))
                    .toList();

            String subName = subject != null ? subject.getName() : "Ngan_Hang_Cau_Hoi";
            byte[] bytes = excelImportService.exportQuestionsToExcel(questions, subName);
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Ngan_Hang_Cau_Hoi_TechEdu.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    // =========================================================================
    // 3. PRACTICAL TASKS BANK & GRADING CRITERIA (INSTRUCTOR / ADMIN)
    // =========================================================================

    @GetMapping("/tasks")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> listTasks(
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) String scope,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền truy cập ngân hàng bài thực hành.");

        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
        Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);

        List<PracticalTask> tasks = practicalTaskRepository.findByStatusNotOrderByIdDesc(CertConstants.CONTENT_ARCHIVED);
        if (scope != null && !scope.isBlank()) {
            String targetScope = scope.trim().toUpperCase();
            tasks = tasks.stream().filter(t -> {
                String s = t.getUsageScope() != null && !t.getUsageScope().isBlank()
                        ? t.getUsageScope().trim().toUpperCase() : "PRACTICE";
                return targetScope.equals(s);
            }).toList();
        }
        if (activeSubId != null && !"ASSESSMENT".equalsIgnoreCase(scope)) {
            tasks = tasks.stream().filter(t -> t.getSubject() != null && t.getSubject().getId().equals(activeSubId)).toList();
        } else if (subjectId != null) {
            tasks = tasks.stream().filter(t -> t.getSubject() != null && t.getSubject().getId().equals(subjectId)).toList();
        }

        Subject currentSub = activeSubId != null ? subjectRepository.findById(activeSubId).orElse(null) : null;
        String subCode = currentSub != null ? currentSub.getCode() : "WORD";

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("subjects", subjects.stream().map(this::toSubjectDto).toList());
        res.put("activeSubjectId", activeSubId);
        res.put("currentSubject", currentSub != null ? toSubjectDto(currentSub) : null);
        res.put("tasks", tasks.stream().map(t -> toTaskDto(t, user)).toList());
        res.put("criterionTypes", CriterionType.forSubject(subCode).stream().map(this::toCriterionDefDto).toList());
        res.put("isAdmin", user.isAdmin());
        res.put("userId", user.id());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/tasks/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getTask(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền truy cập.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        return ResponseEntity.ok(Map.of("success", true, "task", toTaskDto(task, user)));
    }

    @PostMapping("/tasks")
    @Transactional
    public ResponseEntity<Map<String, Object>> createTask(
            @RequestParam Long subjectId,
            @RequestParam String title,
            @RequestParam(required = false) String description,
            @RequestParam(required = false) String instructionText,
            @RequestParam(defaultValue = "30") Integer duration,
            @RequestParam(defaultValue = "10.0") Double maxScore,
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) Integer maxAttempts,
            @RequestParam(required = false) String openAt,
            @RequestParam(required = false) String closeAt,
            @RequestParam(defaultValue = "HYBRID") String gradingMethod,
            @RequestParam(defaultValue = "DRAFT") String status,
            @RequestParam(defaultValue = "PRACTICE") String usageScope,
            @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
            @RequestParam(value = "referenceFile", required = false) MultipartFile referenceFile,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền tạo bài thực hành.");

        try {
            Subject subject = subjectRepository.findById(subjectId).orElseThrow();
            PracticalTask task = new PracticalTask();
            task.setSubject(subject);
            task.setTitle(title.trim());
            task.setDescription(description);
            task.setInstructionText(instructionText);
            task.setDuration(duration);
            task.setMaxScore(maxScore);
            task.setCourseId(courseId);
            task.setMaxAttempts(maxAttempts);
            task.setOpenAt(parseDateTime(openAt));
            task.setCloseAt(parseDateTime(closeAt));
            task.setGradingMethod(gradingMethod != null ? gradingMethod.trim().toUpperCase() : CertConstants.GRADING_METHOD_HYBRID);
            task.setCreatedBy(user.id());
            task.setCreatedByName(user.name());
            String nextSt = status != null ? status.trim().toUpperCase() : CertConstants.TASK_DRAFT;
            task.setStatus(Set.of(CertConstants.TASK_DRAFT, CertConstants.TASK_PUBLISHED, CertConstants.CONTENT_ACTIVE).contains(nextSt)
                    ? nextSt : CertConstants.TASK_DRAFT);
            String normScope = "ASSESSMENT".equalsIgnoreCase(usageScope) ? "ASSESSMENT" : "PRACTICE";
            task.setUsageScope(normScope);

            if (instructionFile != null && !instructionFile.isEmpty()) {
                String path = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".txt"));
                task.setInstructionFile(path);
                task.setInstructionFileName(instructionFile.getOriginalFilename());
            }
            String allowed = CertConstants.allowedSubmissionExtension(subject.getCode());
            Set<String> exts = allowed != null ? Set.of(allowed, ".pdf") : Set.of(".docx", ".xlsx", ".pptx", ".pdf");
            if (templateFile != null && !templateFile.isEmpty()) {
                String path = fileStorageService.store(templateFile, "templates", exts);
                task.setTemplateFile(path);
                task.setTemplateFileName(templateFile.getOriginalFilename());
            }
            if (referenceFile != null && !referenceFile.isEmpty()) {
                String path = fileStorageService.store(referenceFile, "references", exts);
                task.setReferenceFile(path);
                task.setReferenceFileName(referenceFile.getOriginalFilename());
            }

            practicalTaskRepository.save(task);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã tạo bài thực hành thành công!",
                    "task", toTaskDto(task, user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tạo bài thực hành: " + e.getMessage());
        }
    }

    @PostMapping("/tasks/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateTask(
            @PathVariable Long id,
            @RequestParam String title,
            @RequestParam(required = false) String description,
            @RequestParam(required = false) String instructionText,
            @RequestParam(defaultValue = "30") Integer duration,
            @RequestParam(defaultValue = "10.0") Double maxScore,
            @RequestParam(required = false) Long courseId,
            @RequestParam(required = false) Integer maxAttempts,
            @RequestParam(required = false) String openAt,
            @RequestParam(required = false) String closeAt,
            @RequestParam(required = false) String gradingMethod,
            @RequestParam(required = false) String status,
            @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
            @RequestParam(value = "referenceFile", required = false) MultipartFile referenceFile,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền sửa bài thực hành.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa bài thực hành này.");

        try {
            if (status != null && (CertConstants.TASK_PUBLISHED.equalsIgnoreCase(status) || CertConstants.CONTENT_ACTIVE.equalsIgnoreCase(status))) {
                double total = task.getCriteriaTotal();
                if (task.getCriteria() == null || task.getCriteria().isEmpty() || Math.abs(total - 10.0) > 0.05) {
                    return WebApiHelper.badRequest("Tổng điểm các tiêu chí phải đúng bằng 10.0 trước khi công khai bài thực hành (hiện tại: " + total + ").");
                }
                if (!Boolean.TRUE.equals(task.getCriteriaConfirmed())) {
                    return WebApiHelper.badRequest("Vui lòng xác nhận bộ tiêu chí chấm điểm trước khi công khai.");
                }
            }

            task.setTitle(title.trim());
            task.setDescription(description);
            task.setInstructionText(instructionText);
            task.setDuration(duration);
            task.setMaxScore(maxScore);
            task.setCourseId(courseId);
            task.setMaxAttempts(maxAttempts);
            if (openAt != null) task.setOpenAt(parseDateTime(openAt));
            if (closeAt != null) task.setCloseAt(parseDateTime(closeAt));
            if (gradingMethod != null && !gradingMethod.isBlank()) task.setGradingMethod(gradingMethod.trim().toUpperCase());
            if (status != null && !status.isBlank()) task.setStatus(status.trim().toUpperCase());
            task.setUpdatedAt(LocalDateTime.now());

            if (instructionFile != null && !instructionFile.isEmpty()) {
                String oldInstruction = task.getInstructionFile();
                String path = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".txt"));
                task.setInstructionFile(path);
                task.setInstructionFileName(instructionFile.getOriginalFilename());
                if (oldInstruction != null) fileStorageService.deleteQuietly(oldInstruction);
            }
            String allowed = CertConstants.allowedSubmissionExtension(task.getSubject().getCode());
            Set<String> exts = allowed != null ? Set.of(allowed, ".pdf") : Set.of(".docx", ".xlsx", ".pptx", ".pdf");
            if (templateFile != null && !templateFile.isEmpty()) {
                String oldTemplate = task.getTemplateFile();
                String path = fileStorageService.store(templateFile, "templates", exts);
                task.setTemplateFile(path);
                task.setTemplateFileName(templateFile.getOriginalFilename());
                if (oldTemplate != null) fileStorageService.deleteQuietly(oldTemplate);
            }
            if (referenceFile != null && !referenceFile.isEmpty()) {
                String oldRef = task.getReferenceFile();
                String path = fileStorageService.store(referenceFile, "references", exts);
                task.setReferenceFile(path);
                task.setReferenceFileName(referenceFile.getOriginalFilename());
                if (oldRef != null) fileStorageService.deleteQuietly(oldRef);
            }

            practicalTaskRepository.save(task);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã cập nhật bài thực hành thành công!",
                    "task", toTaskDto(task, user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật bài thực hành: " + e.getMessage());
        }
    }

    @DeleteMapping("/tasks/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteTask(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xóa bài thực hành.");

        PracticalTask t = practicalTaskRepository.findById(id).orElse(null);
        if (t == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(t.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền xóa bài thực hành này.");

        if (t.getInstructionFile() != null) fileStorageService.deleteQuietly(t.getInstructionFile());
        if (t.getTemplateFile() != null) fileStorageService.deleteQuietly(t.getTemplateFile());

        List<TaskSubmission> submissions = taskSubmissionRepository.findByTaskId(id);
        for (TaskSubmission sub : submissions) {
            if (sub.getStoredPath() != null) fileStorageService.deleteQuietly(sub.getStoredPath());
        }
        taskSubmissionRepository.deleteAll(submissions);
        examPracticalTaskRepository.deleteByTaskId(id);
        criteriaRepository.deleteAll(criteriaRepository.findByPracticalTaskIdOrderByOrderIndexAsc(id));
        practicalTaskRepository.delete(t);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài thực hành khỏi ngân hàng và các đề thi liên quan!"));
    }

    @GetMapping("/tasks/{id}/criteria")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> listTaskCriteria(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xem tiêu chí chấm.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");

        String rawSubCode = task.getSubject() != null ? task.getSubject().getCode() : null;
        String rawSubName = task.getSubject() != null ? task.getSubject().getName() : null;
        String resolvedSub = CertConstants.resolveOfficeSubject(rawSubCode, rawSubName, task.getTitle(), task.getTemplateFileName());
        String subCode = resolvedSub != null ? resolvedSub : (rawSubCode != null ? rawSubCode : "WORD");
        List<GradingCriteria> criteriaList = criteriaRepository.findByPracticalTaskIdOrderByOrderIndexAsc(id);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("task", toTaskDto(task, user));
        res.put("criteriaList", criteriaList.stream().map(c -> toCriteriaDto(c, subCode)).toList());
        res.put("criterionTypes", CriterionType.forSubject(subCode).stream().map(this::toCriterionDefDto).toList());
        return ResponseEntity.ok(res);
    }

    @PostMapping("/tasks/{id}/criteria")
    @Transactional
    public ResponseEntity<Map<String, Object>> addTaskCriterion(@PathVariable Long id,
                                                                @RequestBody Map<String, Object> body,
                                                                HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền thêm tiêu chí.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa tiêu chí của bài thực hành này.");

        String name = str(body.get("name"));
        String criterionType = str(body.get("criterionType"));
        if (name.isBlank() || criterionType.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng nhập tên và loại tiêu chí chấm.");
        }
        String expectedValue = str(body.get("expectedValue"), "");
        Double score = toDouble(body.get("score"), 1.0);
        int nextOrder = task.getCriteria().size() + 1;

        GradingCriteria c = new GradingCriteria(name, criterionType, expectedValue, score, nextOrder);
        applyCriterionFields(c, body, task.getCriteriaVersion());
        c.setPracticalTask(task);
        criteriaRepository.save(c);
        task.setCriteriaConfirmed(false);
        practicalTaskRepository.save(task);

        String subCode = task.getSubject() != null ? task.getSubject().getCode() : "WORD";
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã thêm tiêu chí chấm!",
                "criterion", toCriteriaDto(c, subCode)
        ));
    }

    @PutMapping("/tasks/criteria/{critId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateTaskCriterion(@PathVariable Long critId,
                                                                   @RequestBody Map<String, Object> body,
                                                                   HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền sửa tiêu chí.");

        GradingCriteria c = criteriaRepository.findById(critId).orElse(null);
        if (c == null) return WebApiHelper.notFound("Không tìm thấy tiêu chí.");
        PracticalTask task = c.getPracticalTask();
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa tiêu chí này.");

        String name = str(body.get("name"));
        if (!name.isBlank()) c.setName(name);
        String criterionType = str(body.get("criterionType"));
        if (!criterionType.isBlank()) c.setCriterionType(criterionType);
        if (body.containsKey("expectedValue")) c.setExpectedValue(str(body.get("expectedValue"), ""));
        if (body.containsKey("score")) c.setScore(toDouble(body.get("score"), c.getScore()));
        applyCriterionFields(c, body, task.getCriteriaVersion());
        criteriaRepository.save(c);

        task.setCriteriaConfirmed(false);
        practicalTaskRepository.save(task);

        String subCode = task.getSubject() != null ? task.getSubject().getCode() : "WORD";
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã cập nhật tiêu chí!",
                "criterion", toCriteriaDto(c, subCode)
        ));
    }

    @PutMapping("/tasks/{id}/criteria/bulk")
    @Transactional
    @SuppressWarnings("unchecked")
    public ResponseEntity<Map<String, Object>> bulkSaveCriteria(@PathVariable Long id,
                                                                @RequestBody Map<String, Object> body,
                                                                HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền lưu bộ tiêu chí.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa bài thực hành này.");

        Object rawList = body.get("criteria");
        if (!(rawList instanceof List<?> items)) {
            return WebApiHelper.badRequest("Danh sách tiêu chí không hợp lệ.");
        }

        // Tăng version nếu bài thực hành đã có bài nộp trước đó để không ảnh hưởng kết quả cũ
        boolean hasSubmissions = !taskSubmissionRepository.findByTaskId(id).isEmpty();
        int nextVer = hasSubmissions ? (task.getCriteriaVersion() != null ? task.getCriteriaVersion() + 1 : 2)
                : (task.getCriteriaVersion() != null ? task.getCriteriaVersion() : 1);
        task.setCriteriaVersion(nextVer);
        task.setCriteriaConfirmed(false);

        task.getCriteria().clear();
        int order = 1;
        for (Object obj : items) {
            if (!(obj instanceof Map<?, ?> rawMap)) continue;
            Map<String, Object> item = (Map<String, Object>) rawMap;
            String name = str(item.get("name"));
            String cType = str(item.get("criterionType"), "CONTAINS_TEXT");
            if (name.isBlank()) continue;
            GradingCriteria c = new GradingCriteria(
                    name,
                    cType,
                    str(item.get("expectedValue"), ""),
                    toDouble(item.get("score"), 0.5),
                    order++
            );
            applyCriterionFields(c, item, nextVer);
            c.setPracticalTask(task);
            task.getCriteria().add(c);
        }
        practicalTaskRepository.save(task);

        String subCode = task.getSubject() != null ? task.getSubject().getCode() : "WORD";
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã lưu bộ tiêu chí (Phiên bản v" + nextVer + ")!",
                "criteriaVersion", nextVer,
                "criteriaList", task.getCriteria().stream().map(c -> toCriteriaDto(c, subCode)).toList()
        ));
    }

    @PostMapping("/tasks/{id}/criteria/confirm")
    @Transactional
    public ResponseEntity<Map<String, Object>> confirmCriteria(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xác nhận tiêu chí.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền xác nhận bài này.");

        List<GradingCriteria> list = task.getCriteria() != null ? task.getCriteria() : List.of();
        if (list.isEmpty()) {
            return WebApiHelper.badRequest("Bài thực hành chưa có tiêu chí nào.");
        }
        double total = task.getCriteriaTotal();
        if (Math.abs(total - 10.0) > 0.05) {
            return WebApiHelper.badRequest("Tổng điểm của tất cả tiêu chí phải đúng bằng 10.0 (hiện tại: " + String.format("%.2f", total) + ").");
        }
        for (GradingCriteria c : list) {
            c.setVerificationStatus("VERIFIED");
        }
        task.setCriteriaConfirmed(true);
        task.setUpdatedAt(LocalDateTime.now());
        practicalTaskRepository.save(task);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã xác nhận bộ tiêu chí (Tổng 10.0/10 điểm)!",
                "task", toTaskDto(task, user)
        ));
    }

    @PostMapping("/tasks/{id}/analyze-ai")
    @Transactional
    public ResponseEntity<Map<String, Object>> analyzeTaskWithAi(
            @PathVariable Long id,
            @RequestParam(value = "file", required = false) MultipartFile file,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền phân tích đề bằng AI.");
        if (pythonRagClientService == null) {
            return WebApiHelper.badRequest("Python AI Service chưa được cấu hình.");
        }

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền thao tác bài này.");

        try {
            byte[] bytes;
            String fname;
            if (file != null && !file.isEmpty()) {
                String path = fileStorageService.store(file, "instructions", Set.of(".pdf", ".docx", ".txt"));
                if (task.getInstructionFile() != null) fileStorageService.deleteQuietly(task.getInstructionFile());
                task.setInstructionFile(path);
                task.setInstructionFileName(file.getOriginalFilename());
                bytes = file.getBytes();
                fname = file.getOriginalFilename();
            } else if (task.getInstructionFile() != null && !task.getInstructionFile().isBlank()) {
                bytes = fileStorageService.read(task.getInstructionFile());
                fname = task.getInstructionFileName() != null ? task.getInstructionFileName() : "exam.pdf";
            } else {
                return WebApiHelper.badRequest("Vui lòng tải lên file đề bài (PDF hoặc DOCX) trước khi phân tích.");
            }

            String subCode = task.getSubject() != null ? task.getSubject().getCode() : "WORD";
            Map<String, Object> aiRes = pythonRagClientService.analyzePracticalExam(bytes, fname, subCode);
            if (!Boolean.TRUE.equals(aiRes.get("success"))) {
                return WebApiHelper.badRequest(str(aiRes.get("error"), "Không thể phân tích đề bài bằng AI."));
            }

            task.setAiAnalyzedAt(LocalDateTime.now());
            if ((task.getInstructionText() == null || task.getInstructionText().isBlank()) && aiRes.get("extractedText") != null) {
                task.setInstructionText(String.valueOf(aiRes.get("extractedText")));
            }
            practicalTaskRepository.save(task);
            return ResponseEntity.ok(aiRes);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi phân tích đề bằng AI: " + e.getMessage());
        }
    }

    @PostMapping("/tasks/analyze-ai-preview")
    public ResponseEntity<Map<String, Object>> analyzeUploadedFilePreview(
            @RequestParam("file") MultipartFile file,
            @RequestParam(value = "subjectCode", defaultValue = "WORD") String subjectCode,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền phân tích đề bằng AI.");
        if (pythonRagClientService == null) {
            return WebApiHelper.badRequest("Python AI Service chưa được cấu hình.");
        }
        if (file == null || file.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn file đề bài (PDF hoặc DOCX).");
        }
        try {
            Map<String, Object> aiRes = pythonRagClientService.analyzePracticalExam(
                    file.getBytes(), file.getOriginalFilename(), subjectCode);
            if (!Boolean.TRUE.equals(aiRes.get("success"))) {
                return WebApiHelper.badRequest(str(aiRes.get("error"), "Không thể phân tích đề bài bằng AI."));
            }
            return ResponseEntity.ok(aiRes);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi phân tích đề: " + e.getMessage());
        }
    }

    @DeleteMapping("/tasks/criteria/{critId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteTaskCriterion(@PathVariable Long critId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xóa tiêu chí.");

        GradingCriteria c = criteriaRepository.findById(critId).orElse(null);
        if (c == null) return WebApiHelper.notFound("Không tìm thấy tiêu chí.");
        PracticalTask task = c.getPracticalTask();
        if (!user.canModify(task.getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa tiêu chí này.");
        }
        task.getCriteria().removeIf(item -> Objects.equals(item.getId(), critId));
        task.setCriteriaConfirmed(false);
        practicalTaskRepository.save(task);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa tiêu chí."));
    }

    // =========================================================================
    // 3B. PRACTICAL SUBMISSIONS REVIEW, MANUAL ADJUSTMENT, REGRADE & PUBLISH
    // =========================================================================

    @GetMapping("/practical-submissions")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> listPracticalSubmissions(
            @RequestParam(required = false) String gradingStatus,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xem bài nộp thực hành.");

        List<TaskSubmission> all = taskSubmissionRepository.findAll();
        List<Map<String, Object>> items = new ArrayList<>();
        for (TaskSubmission sub : all) {
            if (!sub.hasFile()) continue;
            PracticalTask t = sub.getTask();
            if (!user.canModify(t != null ? t.getCreatedBy() : null)) continue;
            if (gradingStatus != null && !gradingStatus.isBlank()
                    && !gradingStatus.equalsIgnoreCase(sub.getGradingStatus())) {
                continue;
            }
            items.add(toPracticalSubmissionSummaryDto(sub));
        }
        items.sort((a, b) -> {
            Object ta = a.get("uploadedAt");
            Object tb = b.get("uploadedAt");
            return String.valueOf(tb).compareTo(String.valueOf(ta));
        });
        return ResponseEntity.ok(Map.of("success", true, "submissions", items));
    }

    @GetMapping("/practical-submissions/{submissionId}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getPracticalSubmissionDetail(@PathVariable Long submissionId,
                                                                            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xem chi tiết bài nộp.");

        TaskSubmission sub = taskSubmissionRepository.findById(submissionId).orElse(null);
        if (sub == null) return WebApiHelper.notFound("Không tìm thấy bài nộp.");
        if (!user.canModify(sub.getTask() != null ? sub.getTask().getCreatedBy() : null)) {
            return WebApiHelper.forbidden("Bạn không có quyền xem bài nộp này.");
        }

        Map<String, Object> dto = toPracticalSubmissionSummaryDto(sub);
        dto.put("results", sub.getResults().stream().map(this::toGradingResultDto).toList());
        return ResponseEntity.ok(Map.of("success", true, "submission", dto));
    }

    @PostMapping("/practical-submissions/{submissionId}/adjust")
    @Transactional
    public ResponseEntity<Map<String, Object>> adjustPracticalSubmission(
            @PathVariable Long submissionId,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền điều chỉnh điểm.");

        TaskSubmission sub = taskSubmissionRepository.findById(submissionId).orElse(null);
        if (sub == null) return WebApiHelper.notFound("Không tìm thấy bài nộp.");
        if (!user.canModify(sub.getTask() != null ? sub.getTask().getCreatedBy() : null)) {
            return WebApiHelper.forbidden("Bạn không có quyền điều chỉnh bài nộp này.");
        }

        Long resultId = body.get("resultId") instanceof Number n ? n.longValue() : null;
        String reason = str(body.get("reason"));
        if (resultId == null || reason.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng chọn tiêu chí và nhập rõ lý do điều chỉnh điểm.");
        }

        SubmissionGradingResult target = sub.getResults().stream()
                .filter(r -> r.getId().equals(resultId))
                .findFirst().orElse(null);
        if (target == null) return WebApiHelper.notFound("Không tìm thấy kết quả tiêu chí.");

        BigDecimal newEarned = toBigDecimal(body.get("scoreEarned"), target.getScoreEarned());
        if (target.getMaxScore() != null && newEarned.compareTo(target.getMaxScore()) > 0) {
            newEarned = target.getMaxScore();
        }
        if (newEarned.compareTo(BigDecimal.ZERO) < 0) newEarned = BigDecimal.ZERO;

        String newStatus = str(body.get("status"),
                newEarned.compareTo(target.getMaxScore()) >= 0 ? CertConstants.CRITERIA_STATUS_PASSED
                        : (newEarned.compareTo(BigDecimal.ZERO) > 0 ? CertConstants.CRITERIA_STATUS_PARTIAL : CertConstants.CRITERIA_STATUS_FAILED));
        target.setScoreEarned(newEarned);
        target.setStatus(newStatus);
        target.setPassed(CertConstants.CRITERIA_STATUS_PASSED.equals(newStatus));
        if (body.containsKey("feedback")) target.setFeedback(str(body.get("feedback")));
        target.setManualAdjusted(true);
        target.setAdjustmentReason(reason);
        target.setAdjustedBy(user.id());
        target.setAdjustedByName(user.name());
        target.setAdjustedAt(LocalDateTime.now());

        recalculateSubmissionTotals(sub);
        taskSubmissionRepository.save(sub);

        // Đồng bộ lại điểm tổng & trạng thái của ExamAttempt cha khi giảng viên chấm tiêu chí NEEDS_REVIEW
        ExamAttempt parentAttempt = sub.getAttempt();
        if (parentAttempt != null) {
            List<TaskSubmission> allSubs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(parentAttempt.getId());
            BigDecimal sumScaled = BigDecimal.ZERO;
            BigDecimal sumMax = BigDecimal.ZERO;
            int totalNeedsReview = 0;
            for (TaskSubmission ts : allSubs) {
                if (ts.getScaledScore() != null) sumScaled = sumScaled.add(ts.getScaledScore());
                if (ts.getExamScore() != null) sumMax = sumMax.add(ts.getExamScore());
                if (ts.getNeedsReviewCount() != null) totalNeedsReview += ts.getNeedsReviewCount();
            }
            BigDecimal maxRounded = sumMax.setScale(2, RoundingMode.HALF_UP);
            BigDecimal scaledRounded = sumScaled.setScale(2, RoundingMode.HALF_UP);
            if (scaledRounded.compareTo(maxRounded) > 0) scaledRounded = maxRounded;
            BigDecimal practical10 = maxRounded.compareTo(BigDecimal.ZERO) > 0
                    ? sumScaled.multiply(CertConstants.MAX_SCORE_SCALE_10).divide(maxRounded, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            if (practical10.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) practical10 = CertConstants.MAX_SCORE_SCALE_10;

            parentAttempt.setPracticalScore(scaledRounded);
            parentAttempt.setPracticalMaxScore(maxRounded);
            parentAttempt.setPracticalScore10(practical10);

            CertExam exam = parentAttempt.getExam();
            BigDecimal theory10 = parentAttempt.getTheoryScore10() != null ? parentAttempt.getTheoryScore10() : BigDecimal.ZERO;
            BigDecimal refAvg = (exam != null && exam.isPracticeOnly())
                    ? practical10
                    : theory10.add(practical10).divide(new BigDecimal("2"), 2, RoundingMode.HALF_UP);
            parentAttempt.setReferenceAverageScore(refAvg);
            parentAttempt.setTotalScore(refAvg);

            BigDecimal tPass = (exam != null && exam.getTheoryPassScore() != null) ? exam.getTheoryPassScore() : CertConstants.DEFAULT_PASS_SCORE;
            BigDecimal pPass = (exam != null && exam.getPracticalPassScore() != null) ? exam.getPracticalPassScore() : CertConstants.DEFAULT_PASS_SCORE;
            if (totalNeedsReview > 0) {
                parentAttempt.setStatus(CertConstants.ATTEMPT_NEEDS_REVIEW);
                parentAttempt.setEvaluationResult(CertConstants.EVAL_PENDING_REVIEW);
                parentAttempt.setPassed(false);
            } else {
                boolean ok = (exam != null && exam.isPracticeOnly())
                        ? practical10.compareTo(pPass) >= 0
                        : (theory10.compareTo(tPass) >= 0 && practical10.compareTo(pPass) >= 0);
                parentAttempt.setStatus(CertConstants.ATTEMPT_COMPLETED);
                parentAttempt.setEvaluationResult(ok ? CertConstants.EVAL_PASSED : CertConstants.EVAL_FAILED);
                parentAttempt.setPassed(ok);
            }
            attemptRepository.save(parentAttempt);
        }

        Map<String, Object> dto = toPracticalSubmissionSummaryDto(sub);
        dto.put("results", sub.getResults().stream().map(this::toGradingResultDto).toList());
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã cập nhật điểm tiêu chí!", "submission", dto));
    }

    @PostMapping("/practical-submissions/{submissionId}/regrade")
    @Transactional
    public ResponseEntity<Map<String, Object>> regradePracticalSubmission(@PathVariable Long submissionId,
                                                                          HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền chấm lại bài.");

        TaskSubmission sub = taskSubmissionRepository.findById(submissionId).orElse(null);
        if (sub == null) return WebApiHelper.notFound("Không tìm thấy bài nộp.");
        if (!user.canModify(sub.getTask() != null ? sub.getTask().getCreatedBy() : null)) {
            return WebApiHelper.forbidden("Bạn không có quyền chấm lại bài nộp này.");
        }
        if (!sub.hasFile()) return WebApiHelper.badRequest("Bài nộp không có tệp đính kèm.");

        try {
            byte[] fileBytes = readSubmissionBytes(sub);
            if (fileBytes == null || fileBytes.length == 0) {
                return WebApiHelper.badRequest("Không tìm thấy tệp bài làm trên máy chủ.");
            }
            var summary = officeGradingDispatcherService.gradeSubmission(sub, fileBytes);
            sub.getResults().clear();
            sub.getResults().addAll(summary.results);
            sub.setRawScore(summary.rawScore);
            sub.setRawMaxScore(summary.rawMaxScore);
            sub.setScaledScore(summary.scaledScore);
            sub.setGraded(true);
            sub.setGradingStatus(summary.gradingStatus);
            sub.setNeedsReviewCount(summary.needsReviewCount);
            sub.setGradingSummary(summary.summaryText);
            sub.setRegradeCount((sub.getRegradeCount() != null ? sub.getRegradeCount() : 0) + 1);
            sub.setLastRegradedAt(LocalDateTime.now());
            taskSubmissionRepository.save(sub);

            Map<String, Object> dto = toPracticalSubmissionSummaryDto(sub);
            dto.put("results", sub.getResults().stream().map(this::toGradingResultDto).toList());
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã chấm lại bài làm thành công!", "submission", dto));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi chấm lại bài: " + e.getMessage());
        }
    }

    @PostMapping("/practical-submissions/{submissionId}/publish")
    @Transactional
    public ResponseEntity<Map<String, Object>> publishPracticalSubmission(@PathVariable Long submissionId,
                                                                          HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền công bố kết quả.");

        TaskSubmission sub = taskSubmissionRepository.findById(submissionId).orElse(null);
        if (sub == null) return WebApiHelper.notFound("Không tìm thấy bài nộp.");
        if (!user.canModify(sub.getTask() != null ? sub.getTask().getCreatedBy() : null)) {
            return WebApiHelper.forbidden("Bạn không có quyền công bố bài nộp này.");
        }
        if (sub.getNeedsReviewCount() != null && sub.getNeedsReviewCount() > 0) {
            return WebApiHelper.badRequest("Còn " + sub.getNeedsReviewCount() + " tiêu chí chưa được đánh giá xong (NEEDS_REVIEW/ERROR). Vui lòng chấm trước khi công bố.");
        }
        sub.setGradingStatus(CertConstants.SUBMISSION_PUBLISHED);
        sub.setPublishedAt(LocalDateTime.now());
        taskSubmissionRepository.save(sub);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã công bố kết quả chính thức!"));
    }

    @GetMapping("/admin/grader-config")
    public ResponseEntity<Map<String, Object>> getAdminGraderConfig(HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isAdmin()) return WebApiHelper.forbidden("Chỉ quản trị viên mới có quyền xem cấu hình bộ máy chấm.");

        Map<String, Object> pyStatus = pythonRagClientService != null
                ? pythonRagClientService.getStatus()
                : Map.of("active", false, "message", "Chưa cấu hình Python AI Service");

        Map<String, Object> cfg = new LinkedHashMap<>();
        cfg.put("success", true);
        cfg.put("pythonAiService", pyStatus);
        cfg.put("supportedFormats", List.of(".docx (Word)", ".xlsx (Excel)", ".pptx (PowerPoint)"));
        cfg.put("engines", List.of(
                Map.of("name", "Word Hybrid Engine", "tech", "python-docx + XML Styles/Defaults + Apache POI fallback", "status", "ACTIVE"),
                Map.of("name", "Excel Hybrid Engine", "tech", "openpyxl + LibreOffice/xlcalculator + Apache POI fallback", "status", "ACTIVE"),
                Map.of("name", "PowerPoint Hybrid Engine", "tech", "python-pptx + Slide XML Transitions/Animations + Apache POI fallback", "status", "ACTIVE"),
                Map.of("name", "Exam Analyzer & RAG", "tech", "PyMuPDF + Tesseract OCR + Gemini JSON Schema + pgvector RAG", "status", Boolean.TRUE.equals(pyStatus.get("active")) ? "ONLINE" : "OFFLINE")
        ));
        return ResponseEntity.ok(cfg);
    }

    // =========================================================================
    // 4. STUDENT SIDE (LIST PUBLISHED EXAMS, DETAIL, ROOM, SUBMIT, RESULT)
    // =========================================================================

    @GetMapping("/student/exams")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> listPublishedExams(
            @RequestParam(required = false) Long subjectId,
            @RequestParam(required = false) String keyword,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();

        List<CertExam> published = examRepository.findByStatusOrderByPublishedAtDesc(CertConstants.EXAM_PUBLISHED);
        if (subjectId != null) {
            published = published.stream()
                    .filter(e -> e.getSubject() != null && e.getSubject().getId().equals(subjectId))
                    .toList();
        }
        if (keyword != null && !keyword.isBlank()) {
            String kw = keyword.trim().toLowerCase();
            published = published.stream().filter(e ->
                    (e.getTitle() != null && e.getTitle().toLowerCase().contains(kw)) ||
                    (e.getCertificate() != null && e.getCertificate().toLowerCase().contains(kw)) ||
                    (e.getDescription() != null && e.getDescription().toLowerCase().contains(kw))
            ).toList();
        }

        Map<Long, List<ExamAttempt>> myAttemptsByExam = new HashMap<>();
        if (user != null) {
            for (ExamAttempt a : attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id())) {
                myAttemptsByExam.computeIfAbsent(a.getExam().getId(), k -> new ArrayList<>()).add(a);
            }
        }

        List<Map<String, Object>> examDtos = published.stream().map(e -> {
            Map<String, Object> dto = toExamDto(e, attemptRepository.countByExamId(e.getId()), user);
            List<ExamAttempt> mine = myAttemptsByExam.getOrDefault(e.getId(), List.of());
            dto.put("myAttemptCount", mine.size());
            Optional<ExamAttempt> inProg = mine.stream().filter(ExamAttempt::isInProgress).findFirst();
            dto.put("inProgressAttemptId", inProg.map(ExamAttempt::getId).orElse(null));
            Double bestScore = mine.stream()
                    .filter(a -> !a.isInProgress() && a.getTotalScore() != null)
                    .mapToDouble(a -> a.getTotalScore().doubleValue()).max().orElse(-1.0);
            dto.put("myBestScore", bestScore >= 0 ? Math.round(bestScore * 100.0) / 100.0 : null);
            dto.put("myPassed", mine.stream().anyMatch(a -> Boolean.TRUE.equals(a.getPassed())));
            return dto;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("subjects", subjects.stream().map(this::toSubjectDto).toList());
        res.put("exams", examDtos);
        res.put("authenticated", user != null);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/student/exams/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getStudentExamDetail(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null) return WebApiHelper.notFound("Không tìm thấy đề thi.");

        List<ExamAttempt> myHistory = attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()).stream()
                .filter(a -> a.getExam().getId().equals(id))
                .toList();

        Long inProgressAttemptId = myHistory.stream()
                .filter(ExamAttempt::isInProgress)
                .map(ExamAttempt::getId)
                .findFirst().orElse(null);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toExamDto(exam, attemptRepository.countByExamId(id), user));
        res.put("history", myHistory.stream().map(this::toAttemptSummaryDto).toList());
        res.put("inProgressAttemptId", inProgressAttemptId);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/student/exams/{id}/start")
    public ResponseEntity<Map<String, Object>> startExam(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        try {
            ExamAttempt attempt = examRoomService.startExam(id, user);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", attempt.getId()
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @GetMapping("/student/room/{attemptId}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getExamRoom(@PathVariable Long attemptId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null) return WebApiHelper.notFound("Không tìm thấy phiên làm bài.");
        if (!user.isManager() && !user.id().equals(attempt.getStudentId())) {
            return WebApiHelper.forbidden("Bạn không có quyền truy cập phòng thi này.");
        }
        if (!attempt.isInProgress()) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "alreadySubmitted", true,
                    "attemptId", attempt.getId()
            ));
        }

        CertExam exam = attempt.getExam();
        String subjectCode = exam.getSubject() != null ? exam.getSubject().getCode() : null;

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("alreadySubmitted", false);
        res.put("attempt", toAttemptSummaryDto(attempt));
        res.put("remainingSeconds", attempt.getRemainingSeconds());
        res.put("exam", toExamDto(exam, 0L, user));
        res.put("allowedExtension", CertConstants.allowedSubmissionExtension(subjectCode));
        res.put("answers", attempt.getAnswers().stream().map(this::toRoomAnswerDto).toList());
        res.put("submissions", attempt.getSubmissions().stream().map(s -> toSubmissionDto(s, false)).toList());
        return ResponseEntity.ok(res);
    }

    @PostMapping("/student/room/{attemptId}/answer")
    public ResponseEntity<Map<String, Object>> recordAnswer(@PathVariable Long attemptId,
                                                            @RequestBody Map<String, Object> payload,
                                                            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || !user.id().equals(attempt.getStudentId())) {
            return WebApiHelper.forbidden("Bạn không có quyền ghi đáp án cho phiên thi này.");
        }
        try {
            Long qId = toLong(payload.get("questionId"));
            List<Long> optIds = toLongList(payload.get("optionIds"));
            examRoomService.saveAnswer(attemptId, qId, optIds);
            return ResponseEntity.ok(Map.of("success", true));
        } catch (Exception e) {
            return WebApiHelper.badRequest(e.getMessage());
        }
    }

    @PostMapping("/student/room/{attemptId}/upload-task")
    @Transactional
    public ResponseEntity<Map<String, Object>> uploadTaskFile(@PathVariable Long attemptId,
                                                              @RequestParam Long taskId,
                                                              @RequestParam("file") MultipartFile file,
                                                              HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || !user.id().equals(attempt.getStudentId())) {
            return WebApiHelper.forbidden("Bạn không có quyền nộp tệp cho phiên thi này.");
        }
        try {
            examRoomService.uploadPracticalFile(attemptId, taskId, file);
            TaskSubmission sub = taskSubmissionRepository.findByAttemptIdAndTaskId(attemptId, taskId).orElse(null);
            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("message", "Đã tải lên bài tập thực hành!");
            res.put("submission", sub != null ? toSubmissionDto(sub, false) : null);
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tải tệp: " + e.getMessage());
        }
    }

    @PostMapping("/student/room/{attemptId}/submit")
    public ResponseEntity<Map<String, Object>> submitExam(@PathVariable Long attemptId,
                                                          @RequestBody(required = false) Map<String, Object> body,
                                                          HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || (!user.isManager() && !user.id().equals(attempt.getStudentId()))) {
            return WebApiHelper.forbidden("Bạn không có quyền nộp bài cho phiên thi này.");
        }
        boolean autoSubmit = body != null && Boolean.TRUE.equals(body.get("autoSubmit"));
        try {
            examRoomService.submitExam(attemptId, user, autoSubmit);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "attemptId", attemptId,
                    "message", "Đã nộp bài và chấm điểm thành công!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi nộp bài: " + e.getMessage());
        }
    }

    @GetMapping("/student/result/{attemptId}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getExamResult(@PathVariable Long attemptId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null) return WebApiHelper.notFound("Không tìm thấy kết quả thi.");
        if (!user.isManager() && !user.id().equals(attempt.getStudentId())) {
            return WebApiHelper.forbidden("Bạn không có quyền xem kết quả thi của học viên khác.");
        }
        if (attempt.isInProgress() && !user.isManager()) {
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "inProgress", true,
                    "attemptId", attemptId
            ));
        }

        CertExam exam = attempt.getExam();
        String vis = exam.getResultVisibility() != null ? exam.getResultVisibility() : CertConstants.RESULT_VISIBILITY_IMMEDIATE;
        boolean hideDetailForStudent = !user.isManager()
                && (CertConstants.RESULT_VISIBILITY_SCORE_ONLY.equals(vis)
                    || (CertConstants.RESULT_VISIBILITY_AFTER_CLOSE.equals(vis) && !CertConstants.EXAM_CLOSED.equals(exam.getStatus())));
        boolean revealAnswers = user.isManager() || (!hideDetailForStudent && Boolean.TRUE.equals(exam.getShowAnswers()));

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("inProgress", false);
        res.put("attempt", toAttemptSummaryDto(attempt));
        res.put("exam", toExamDto(exam, 0L, user));
        res.put("showAnswers", revealAnswers);
        res.put("answers", attempt.getAnswers().stream().map(a -> toResultAnswerDto(a, revealAnswers)).toList());
        res.put("submissions", attempt.getSubmissions().stream().map(s -> toSubmissionDto(s, true)).toList());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/download/file")
    public ResponseEntity<Resource> downloadStoredFile(@RequestParam String path,
                                                       @RequestParam(required = false) String name,
                                                       HttpSession session) throws IOException {
        CertUser user = CertUser.from(session);
        if (user == null) return ResponseEntity.status(401).build();

        String normalizedPath = path != null ? path.replace("\\", "/").replaceAll("^/+", "") : "";
        if (normalizedPath.startsWith("submissions/") && !user.isManager()) {
            String[] parts = normalizedPath.split("/");
            if (parts.length < 2) return ResponseEntity.status(403).build();
            try {
                Long ownerAttemptId = Long.valueOf(parts[1]);
                ExamAttempt ownerAttempt = attemptRepository.findById(ownerAttemptId).orElse(null);
                if (ownerAttempt == null || !user.id().equals(ownerAttempt.getStudentId())) {
                    return ResponseEntity.status(403).build();
                }
            } catch (NumberFormatException ex) {
                return ResponseEntity.status(403).build();
            }
        }
        byte[] bytes = fileStorageService.read(path);
        ByteArrayResource bar = new ByteArrayResource(bytes);
        String disposition = ContentDisposition.attachment()
                .filename(name != null && !name.isBlank() ? name : "file", StandardCharsets.UTF_8)
                .build().toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bar);
    }

    @GetMapping("/files/task/{taskId}/{kind}")
    public ResponseEntity<Resource> downloadTaskFile(@PathVariable Long taskId,
                                                     @PathVariable String kind,
                                                     HttpSession session) throws IOException {
        CertUser user = CertUser.from(session);
        if (user == null) return ResponseEntity.status(401).build();

        PracticalTask task = practicalTaskRepository.findById(taskId).orElse(null);
        if (task == null) return ResponseEntity.notFound().build();

        String storedPath;
        String fileName;
        if ("instruction".equalsIgnoreCase(kind)) {
            storedPath = task.getInstructionFile();
            fileName = task.getInstructionFileName();
        } else if ("template".equalsIgnoreCase(kind)) {
            storedPath = task.getTemplateFile();
            fileName = task.getTemplateFileName();
        } else {
            return ResponseEntity.badRequest().build();
        }

        if (storedPath == null || storedPath.isBlank()) {
            return ResponseEntity.notFound().build();
        }

        byte[] bytes = fileStorageService.read(storedPath);
        ByteArrayResource bar = new ByteArrayResource(bytes);
        String safeName = (fileName != null && !fileName.isBlank()) ? fileName : (kind + ".bin");
        String disposition = ContentDisposition.attachment()
                .filename(safeName, StandardCharsets.UTF_8)
                .build().toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bar);
    }

    private static final Object PDF_CONVERT_LOCK = new Object();

    /**
     * Trả về tệp đề bài dưới dạng PDF (inline) để nhúng xem trực tiếp trong iframe.
     * Nếu file gốc là .pdf -> trả trực tiếp. Nếu là .docx/.doc -> chuyển đổi sang PDF (Microsoft Word COM / LibreOffice) và cache.
     */
    @GetMapping("/files/task/{taskId}/instruction-pdf")
    public ResponseEntity<Resource> previewTaskInstructionPdf(@PathVariable Long taskId,
                                                              HttpSession session) throws IOException {
        CertUser user = CertUser.from(session);
        if (user == null) return ResponseEntity.status(401).build();

        PracticalTask task = practicalTaskRepository.findById(taskId).orElse(null);
        if (task == null) return ResponseEntity.notFound().build();

        String storedPath = task.getInstructionFile();
        String fileName = task.getInstructionFileName();
        if (storedPath == null || storedPath.isBlank()) {
            return ResponseEntity.notFound().build();
        }

        byte[] rawBytes = fileStorageService.read(storedPath);
        String lowerName = ((fileName != null ? fileName : storedPath)).toLowerCase(Locale.ROOT);
        String pdfDisplayName = (fileName != null && !fileName.isBlank())
                ? fileName.replaceAll("(?i)\\.(docx?|pdf)$", "") + ".pdf"
                : ("de_bai_" + taskId + ".pdf");

        byte[] pdfBytes;
        if (lowerName.endsWith(".pdf")) {
            pdfBytes = rawBytes;
        } else if (lowerName.endsWith(".docx") || lowerName.endsWith(".doc")) {
            pdfBytes = convertWordBytesToPdfCached(taskId, storedPath, rawBytes, lowerName.endsWith(".doc") ? ".doc" : ".docx");
            if (pdfBytes == null || pdfBytes.length == 0) {
                return ResponseEntity.status(422).build();
            }
        } else {
            return ResponseEntity.status(415).build();
        }

        String disposition = ContentDisposition.inline()
                .filename(pdfDisplayName, StandardCharsets.UTF_8)
                .build().toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.APPLICATION_PDF)
                .body(new ByteArrayResource(pdfBytes));
    }

    private byte[] convertWordBytesToPdfCached(Long taskId, String storedPath, byte[] wordBytes, String ext) {
        try {
            Path cacheDir = Paths.get(System.getProperty("java.io.tmpdir"), "techedu-pdf-cache");
            Files.createDirectories(cacheDir);
            String key = "task_" + taskId + "_" + Integer.toHexString((storedPath + "_" + wordBytes.length).hashCode());
            Path cachedPdf = cacheDir.resolve(key + ".pdf");
            if (Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                return Files.readAllBytes(cachedPdf);
            }

            synchronized (PDF_CONVERT_LOCK) {
                if (Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                    return Files.readAllBytes(cachedPdf);
                }
                Path tempInput = cacheDir.resolve(key + ext);
                Files.write(tempInput, wordBytes);

                boolean isWindows = System.getProperty("os.name", "").toLowerCase(Locale.ROOT).contains("win");
                boolean ok = false;
                if (isWindows) {
                    String inPath = tempInput.toAbsolutePath().toString().replace("'", "''");
                    String outPath = cachedPdf.toAbsolutePath().toString().replace("'", "''");
                    String psScript = "$ErrorActionPreference='Stop'; $word = $null; $doc = $null; try { "
                            + "$word = New-Object -ComObject Word.Application; $word.Visible = $false; $word.DisplayAlerts = 0; "
                            + "$doc = $word.Documents.Open('" + inPath + "', $false, $true); "
                            + "$doc.ExportAsFixedFormat('" + outPath + "', 17); "
                            + "} finally { if ($doc -ne $null) { $doc.Close($false) }; if ($word -ne $null) { $word.Quit() } }";
                    ProcessBuilder pb = new ProcessBuilder("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", psScript);
                    pb.redirectErrorStream(true);
                    Process p = pb.start();
                    boolean finished = p.waitFor(45, TimeUnit.SECONDS);
                    if (!finished) {
                        p.destroyForcibly();
                    } else if (p.exitValue() == 0 && Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                        ok = true;
                    }
                }

                if (!ok) {
                    // Fallback: LibreOffice headless (Linux / server)
                    ProcessBuilder pb = new ProcessBuilder(
                            "soffice", "--headless", "--convert-to", "pdf",
                            "--outdir", cacheDir.toAbsolutePath().toString(),
                            tempInput.toAbsolutePath().toString()
                    );
                    pb.redirectErrorStream(true);
                    Process p = pb.start();
                    boolean finished = p.waitFor(45, TimeUnit.SECONDS);
                    if (!finished) {
                        p.destroyForcibly();
                    } else if (Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                        ok = true;
                    }
                }

                Files.deleteIfExists(tempInput);
                return ok ? Files.readAllBytes(cachedPdf) : null;
            }
        } catch (Exception e) {
            return null;
        }
    }

    private byte[] readSubmissionBytes(TaskSubmission sub) {
        if (sub == null) return null;
        if (sub.getStoredPath() != null && !sub.getStoredPath().isBlank()) {
            try {
                byte[] diskBytes = fileStorageService.read(sub.getStoredPath());
                if (diskBytes != null && diskBytes.length > 0) return diskBytes;
            } catch (Exception ignored) {
                // Fallback sang DB (trường hợp Render ephemeral disk bị xóa sau khi redeploy)
            }
        }
        return sub.getFileContent();
    }

    /**
     * Tải tệp bài làm thực hành Office (.docx / .xlsx / .pptx) của học viên để giảng viên mở kiểm tra.
     */
    @GetMapping("/files/submission/{submissionId}")
    public ResponseEntity<Resource> downloadSubmissionFile(@PathVariable Long submissionId,
                                                           HttpSession session) throws IOException {
        CertUser user = CertUser.from(session);
        if (user == null) return ResponseEntity.status(401).build();

        TaskSubmission sub = taskSubmissionRepository.findById(submissionId).orElse(null);
        if (sub == null || !sub.hasFile()) return ResponseEntity.notFound().build();

        boolean isOwner = sub.getAttempt() != null && user.id().equals(sub.getAttempt().getStudentId());
        if (!user.isManager() && !isOwner) {
            return ResponseEntity.status(403).build();
        }

        byte[] bytes = readSubmissionBytes(sub);
        if (bytes == null || bytes.length == 0) {
            return ResponseEntity.notFound().build();
        }
        String fileName = (sub.getOriginalFileName() != null && !sub.getOriginalFileName().isBlank())
                ? sub.getOriginalFileName() : ("bai_lam_" + submissionId + ".docx");
        ContentDisposition disp = ContentDisposition.attachment()
                .filename(fileName, StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disp.toString())
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(new ByteArrayResource(bytes));
    }

    /**
     * Xem trực tiếp bài làm thực hành Office (.docx / .xlsx / .pptx) dưới dạng PDF inline ngay trong modal chấm bài.
     */
    @GetMapping("/files/submission/{submissionId}/preview-pdf")
    public ResponseEntity<Resource> previewSubmissionPdf(@PathVariable Long submissionId,
                                                         HttpSession session) throws IOException {
        CertUser user = CertUser.from(session);
        if (user == null) return ResponseEntity.status(401).build();

        TaskSubmission sub = taskSubmissionRepository.findById(submissionId).orElse(null);
        if (sub == null || !sub.hasFile()) return ResponseEntity.notFound().build();

        boolean isOwner = sub.getAttempt() != null && user.id().equals(sub.getAttempt().getStudentId());
        if (!user.isManager() && !isOwner) {
            return ResponseEntity.status(403).build();
        }

        byte[] rawBytes = readSubmissionBytes(sub);
        if (rawBytes == null || rawBytes.length == 0) {
            return ResponseEntity.notFound().build();
        }
        String origName = sub.getOriginalFileName() != null ? sub.getOriginalFileName() : "";
        String lower = origName.toLowerCase(Locale.ROOT);
        String ext = lower.endsWith(".xlsx") ? ".xlsx"
                : lower.endsWith(".xls") ? ".xls"
                : lower.endsWith(".pptx") ? ".pptx"
                : lower.endsWith(".ppt") ? ".ppt"
                : lower.endsWith(".doc") ? ".doc"
                : lower.endsWith(".pdf") ? ".pdf"
                : ".docx";

        byte[] pdfBytes = ".pdf".equals(ext)
                ? rawBytes
                : convertOfficeBytesToPdfCached("sub_" + submissionId, sub.getStoredPath(), rawBytes, ext);
        if (pdfBytes == null || pdfBytes.length == 0) {
            return ResponseEntity.status(503).build();
        }

        String pdfDisplayName = (!origName.isBlank()
                ? origName.replaceAll("(?i)\\.(docx?|xlsx?|pptx?|pdf)$", "")
                : ("bai_lam_" + submissionId)) + ".pdf";
        ContentDisposition disp = ContentDisposition.inline()
                .filename(pdfDisplayName, StandardCharsets.UTF_8)
                .build();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disp.toString())
                .header("X-Frame-Options", "SAMEORIGIN")
                .contentType(MediaType.APPLICATION_PDF)
                .body(new ByteArrayResource(pdfBytes));
    }

    private byte[] convertOfficeBytesToPdfCached(String prefix, String storedPath, byte[] rawBytes, String ext) {
        try {
            Path cacheDir = Paths.get(System.getProperty("java.io.tmpdir"), "techedu-pdf-cache");
            Files.createDirectories(cacheDir);
            String key = prefix + "_" + Integer.toHexString((storedPath + "_" + rawBytes.length).hashCode());
            Path cachedPdf = cacheDir.resolve(key + ".pdf");
            if (Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                return Files.readAllBytes(cachedPdf);
            }

            synchronized (PDF_CONVERT_LOCK) {
                if (Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                    return Files.readAllBytes(cachedPdf);
                }
                Path tempInput = cacheDir.resolve(key + ext);
                Files.write(tempInput, rawBytes);

                boolean isWindows = System.getProperty("os.name", "").toLowerCase(Locale.ROOT).contains("win");
                boolean ok = false;
                if (isWindows) {
                    String inPath = tempInput.toAbsolutePath().toString().replace("'", "''");
                    String outPath = cachedPdf.toAbsolutePath().toString().replace("'", "''");
                    String psScript;
                    if (".xlsx".equals(ext) || ".xls".equals(ext)) {
                        psScript = "$ErrorActionPreference='Stop'; $xl = $null; $wb = $null; try { "
                                + "$xl = New-Object -ComObject Excel.Application; $xl.Visible = $false; $xl.DisplayAlerts = $false; "
                                + "$wb = $xl.Workbooks.Open('" + inPath + "', 0, $true); "
                                + "$wb.ExportAsFixedFormat(0, '" + outPath + "'); "
                                + "} finally { if ($wb -ne $null) { $wb.Close($false) }; if ($xl -ne $null) { $xl.Quit() } }";
                    } else if (".pptx".equals(ext) || ".ppt".equals(ext)) {
                        psScript = "$ErrorActionPreference='Stop'; $ppt = $null; $pres = $null; try { "
                                + "$ppt = New-Object -ComObject PowerPoint.Application; "
                                + "$pres = $ppt.Presentations.Open('" + inPath + "', -1, 0, 0); "
                                + "$pres.SaveAs('" + outPath + "', 32); "
                                + "} finally { if ($pres -ne $null) { $pres.Close() }; if ($ppt -ne $null) { $ppt.Quit() } }";
                    } else {
                        psScript = "$ErrorActionPreference='Stop'; $word = $null; $doc = $null; try { "
                                + "$word = New-Object -ComObject Word.Application; $word.Visible = $false; $word.DisplayAlerts = 0; "
                                + "$doc = $word.Documents.Open('" + inPath + "', $false, $true); "
                                + "$doc.ExportAsFixedFormat('" + outPath + "', 17); "
                                + "} finally { if ($doc -ne $null) { $doc.Close($false) }; if ($word -ne $null) { $word.Quit() } }";
                    }
                    ProcessBuilder pb = new ProcessBuilder("powershell.exe", "-NoProfile", "-NonInteractive", "-Command", psScript);
                    pb.redirectErrorStream(true);
                    Process p = pb.start();
                    boolean finished = p.waitFor(45, TimeUnit.SECONDS);
                    if (!finished) {
                        p.destroyForcibly();
                    } else if (p.exitValue() == 0 && Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                        ok = true;
                    }
                }

                if (!ok) {
                    ProcessBuilder pb = new ProcessBuilder(
                            "soffice", "--headless", "--convert-to", "pdf",
                            "--outdir", cacheDir.toAbsolutePath().toString(),
                            tempInput.toAbsolutePath().toString()
                    );
                    pb.redirectErrorStream(true);
                    Process p = pb.start();
                    boolean finished = p.waitFor(45, TimeUnit.SECONDS);
                    if (!finished) {
                        p.destroyForcibly();
                    } else if (Files.exists(cachedPdf) && Files.size(cachedPdf) > 100) {
                        ok = true;
                    }
                }

                Files.deleteIfExists(tempInput);
                return ok ? Files.readAllBytes(cachedPdf) : null;
            }
        } catch (Exception e) {
            return null;
        }
    }

    // =========================================================================
    // DTO MAPPERS & PARSING HELPERS
    // =========================================================================

    private Map<String, Object> toSubjectDto(Subject s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("code", s.getCode());
        m.put("name", s.getName());
        m.put("icon", s.getIcon());
        m.put("description", s.getDescription());
        return m;
    }

    private Map<String, Object> toTopicDto(QuestionTopic t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("name", t.getName());
        m.put("subjectId", t.getSubject() != null ? t.getSubject().getId() : null);
        return m;
    }

    private Map<String, Object> toCriterionDefDto(CriterionType.Def d) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("code", d.code());
        m.put("subject", d.subject());
        m.put("label", d.label());
        m.put("hint", d.hint());
        m.put("example", d.example());
        return m;
    }

    private Map<String, Object> toCriteriaDto(GradingCriteria c, String subjectCode) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("name", c.getName());
        m.put("description", c.getDescription());
        m.put("criterionType", c.getCriterionType());
        m.put("criterionTypeLabel", CriterionType.label(subjectCode, c.getCriterionType()));
        m.put("targetObject", c.getTargetObject());
        m.put("propertyName", c.getPropertyName());
        m.put("expectedValue", c.getExpectedValue());
        m.put("unit", c.getUnit());
        m.put("conditionType", c.getConditionType());
        m.put("gradingMode", c.getGradingMode());
        m.put("automationSupport", c.getAutomationSupport());
        m.put("verificationStatus", c.getVerificationStatus());
        m.put("criteriaVersion", c.getCriteriaVersion());
        m.put("score", c.getScore());
        m.put("orderIndex", c.getOrderIndex());
        return m;
    }

    private Map<String, Object> toTaskDto(PracticalTask t, CertUser user) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("subjectId", t.getSubject() != null ? t.getSubject().getId() : null);
        m.put("subjectName", t.getSubject() != null ? t.getSubject().getName() : null);
        m.put("subjectCode", t.getSubject() != null ? t.getSubject().getCode() : null);
        m.put("courseId", t.getCourseId());
        m.put("title", t.getTitle());
        m.put("description", t.getDescription());
        m.put("instructionText", t.getInstructionText());
        m.put("instructionFile", t.getInstructionFile());
        m.put("instructionFileName", t.getInstructionFileName());
        m.put("templateFile", t.getTemplateFile());
        m.put("templateFileName", t.getTemplateFileName());
        if (user != null && user.isManager()) {
            m.put("referenceFile", t.getReferenceFile());
            m.put("referenceFileName", t.getReferenceFileName());
        }
        m.put("duration", t.getDuration());
        m.put("maxAttempts", t.getMaxAttempts());
        m.put("openAt", t.getOpenAt());
        m.put("closeAt", t.getCloseAt());
        m.put("gradingMethod", t.getGradingMethod());
        m.put("criteriaConfirmed", Boolean.TRUE.equals(t.getCriteriaConfirmed()));
        m.put("criteriaVersion", t.getCriteriaVersion());
        m.put("aiAnalyzedAt", t.getAiAnalyzedAt());
        m.put("maxScore", t.getMaxScore());
        m.put("criteriaCount", t.getCriteria() != null ? t.getCriteria().size() : 0);
        m.put("criteriaTotal", t.getCriteriaTotal());
        m.put("status", t.getStatus());
        m.put("statusLabel", t.getStatusLabel());
        m.put("createdBy", t.getCreatedBy());
        m.put("createdByName", t.getCreatedByName());
        m.put("createdAt", t.getCreatedAt());
        m.put("canModify", user != null && user.canModify(t.getCreatedBy()));
        return m;
    }

    private Map<String, Object> toQuestionDto(BankQuestion q, CertUser user) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", q.getId());
        m.put("subjectId", q.getSubject() != null ? q.getSubject().getId() : null);
        m.put("subjectName", q.getSubject() != null ? q.getSubject().getName() : null);
        m.put("topicId", q.getTopic() != null ? q.getTopic().getId() : null);
        m.put("topicName", q.getTopic() != null ? q.getTopic().getName() : null);
        m.put("content", q.getContent());
        m.put("type", q.getType());
        m.put("typeLabel", q.getTypeLabel());
        m.put("difficulty", q.getDifficulty());
        m.put("difficultyLabel", q.getDifficultyLabel());
        m.put("score", q.getScore());
        m.put("explanation", q.getExplanation());
        m.put("correctLetters", q.getCorrectLetters());
        m.put("status", q.getStatus());
        m.put("createdBy", q.getCreatedBy());
        m.put("createdByName", q.getCreatedByName());
        m.put("createdAt", q.getCreatedAt());
        m.put("canModify", user != null && user.canModify(q.getCreatedBy()));

        List<Map<String, Object>> opts = new ArrayList<>();
        if (q.getOptions() != null) {
            for (int i = 0; i < q.getOptions().size(); i++) {
                QuestionOption o = q.getOptions().get(i);
                Map<String, Object> om = new LinkedHashMap<>();
                om.put("id", o.getId());
                om.put("content", o.getContent());
                om.put("isCorrect", o.getIsCorrect());
                om.put("letter", o.getLetter());
                om.put("optionOrder", i);
                opts.add(om);
            }
        }
        m.put("options", opts);
        return m;
    }

    private Map<String, Object> toExamDto(CertExam e, long attemptCount, CertUser user) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("title", e.getTitle());
        m.put("examCode", e.getExamCode());
        m.put("examType", e.isPracticeExam() ? CertConstants.EXAM_TYPE_PRACTICE : CertConstants.EXAM_TYPE_MOCK);
        m.put("examTypeLabel", e.getExamTypeLabel());
        m.put("practiceExam", e.isPracticeExam());
        m.put("certificate", e.getCertificate());
        m.put("knowledgeScope", e.getKnowledgeScope());
        m.put("subjectIds", parseSubjectIds(e));
        m.put("topicNames", e.getTopicNames());
        m.put("difficultyLevel", e.getDifficultyLevel());
        m.put("targetAudience", e.getTargetAudience());
        m.put("subjectId", e.getSubject() != null ? e.getSubject().getId() : null);
        m.put("subjectName", e.getSubject() != null ? e.getSubject().getName() : null);
        m.put("subjectCode", e.getSubject() != null ? e.getSubject().getCode() : null);
        m.put("description", e.getDescription());
        m.put("instructions", e.getInstructions());
        m.put("sectionsJson", e.getSectionsJson());
        m.put("durationMinutes", e.getDurationMinutes());
        m.put("passScore", e.getPassScore());
        m.put("mcqTotalScore", e.getMcqTotalScore());
        m.put("practicalTotalScoreConfig", e.getPracticalTotalScoreConfig());
        m.put("totalScoreConfig", e.getTotalScoreConfig() != null ? e.getTotalScoreConfig() : CertConstants.MAX_SCORE_SCALE_10);
        m.put("effectiveMcqTotal", e.getEffectiveMcqTotal());
        m.put("practicalTotalScore", e.getPracticalTotalScore());
        m.put("totalScore", e.getTotalScore());
        m.put("examFormat", e.getExamFormat());
        m.put("formatLabel", e.getFormatLabel());
        m.put("theoryOnly", e.isTheoryOnly());
        m.put("practiceOnly", e.isPracticeOnly());
        m.put("combined", e.isCombined());
        m.put("questionMode", e.getQuestionMode());
        m.put("randomMode", e.isRandomMode());
        m.put("randomCount", e.getRandomCount());
        m.put("easyPercent", e.getEasyPercent());
        m.put("mediumPercent", e.getMediumPercent());
        m.put("hardPercent", e.getHardPercent());
        m.put("questionCount", e.getQuestionCount());
        m.put("taskCount", e.getTaskCount());
        m.put("shuffleQuestions", e.getShuffleQuestions());
        m.put("shuffleOptions", e.getShuffleOptions());
        m.put("showAnswers", e.getShowAnswers());
        m.put("allowRetake", e.getAllowRetake());
        m.put("allowAiExplanation", e.getAllowAiExplanation());
        m.put("enableTimeLimit", e.getEnableTimeLimit());
        m.put("autoSubmitOnTimeout", e.getAutoSubmitOnTimeout());
        m.put("resultVisibility", e.getResultVisibility());
        m.put("autoDistributeScores", e.getAutoDistributeScores());
        m.put("maxAttempts", e.getMaxAttempts());
        m.put("status", e.getStatus());
        m.put("statusLabel", e.getStatusLabel());
        m.put("createdBy", e.getCreatedBy());
        m.put("createdByName", e.getCreatedByName());
        m.put("createdAt", e.getCreatedAt());
        m.put("publishedAt", e.getPublishedAt());
        m.put("attemptCount", attemptCount);
        m.put("canModify", user != null && user.canModify(e.getCreatedBy()));
        return m;
    }

    private Map<String, Object> toAttemptSummaryDto(ExamAttempt a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("examId", a.getExam() != null ? a.getExam().getId() : null);
        m.put("examTitle", a.getExam() != null ? a.getExam().getTitle() : null);
        m.put("studentId", a.getStudentId());
        m.put("studentName", a.getStudentName());
        m.put("startedAt", a.getStartedAt());
        m.put("deadlineAt", a.getDeadlineAt());
        m.put("submittedAt", a.getSubmittedAt());
        m.put("status", a.getStatus());
        m.put("statusLabel", a.getStatusLabel());
        m.put("inProgress", a.isInProgress());
        m.put("autoSubmitted", a.getAutoSubmitted());
        m.put("mcqScore", a.getMcqScore());
        m.put("mcqMaxScore", a.getMcqMaxScore());
        m.put("practicalScore", a.getPracticalScore());
        m.put("practicalMaxScore", a.getPracticalMaxScore());
        m.put("totalScore", a.getTotalScore());
        m.put("maxScore", a.getMaxScore());
        m.put("passScore", a.getPassScore());
        m.put("passed", a.getPassed());
        m.put("correctCount", a.getCorrectCount());
        m.put("questionCount", a.getQuestionCount());
        m.put("durationSeconds", a.getDurationSeconds());
        m.put("durationText", a.getDurationText());
        m.put("remainingSeconds", a.getRemainingSeconds());
        return m;
    }

    private Map<String, Object> toRoomAnswerDto(StudentAnswer ans) {
        BankQuestion q = ans.getQuestion();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ans.getId());
        m.put("orderIndex", ans.getOrderIndex());
        m.put("questionId", q.getId());
        m.put("content", q.getContent());
        m.put("type", q.getType());
        m.put("typeLabel", q.getTypeLabel());
        m.put("difficulty", q.getDifficulty());
        m.put("difficultyLabel", q.getDifficultyLabel());
        m.put("selectedOptionIds", new ArrayList<>(ans.getSelectedIdSet()));
        m.put("answered", ans.isAnswered());

        List<Map<String, Object>> opts = new ArrayList<>();
        List<QuestionOption> display = ans.getDisplayOptions();
        for (int i = 0; i < display.size(); i++) {
            QuestionOption o = display.get(i);
            Map<String, Object> om = new LinkedHashMap<>();
            om.put("id", o.getId());
            om.put("content", o.getContent());
            om.put("letter", String.valueOf((char) ('A' + i)));
            opts.add(om);
        }
        m.put("options", opts);
        return m;
    }

    private Map<String, Object> toResultAnswerDto(StudentAnswer ans, boolean revealAnswers) {
        BankQuestion q = ans.getQuestion();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ans.getId());
        m.put("orderIndex", ans.getOrderIndex());
        m.put("questionId", q.getId());
        m.put("content", q.getContent());
        m.put("type", q.getType());
        m.put("isCorrect", ans.getIsCorrect());
        m.put("scoreEarned", ans.getScoreEarned());
        m.put("maxScore", ans.getMaxScore());
        m.put("selectedOptionIds", new ArrayList<>(ans.getSelectedIdSet()));
        m.put("explanation", revealAnswers ? q.getExplanation() : null);

        List<Map<String, Object>> opts = new ArrayList<>();
        List<QuestionOption> display = ans.getDisplayOptions();
        for (int i = 0; i < display.size(); i++) {
            QuestionOption o = display.get(i);
            Map<String, Object> om = new LinkedHashMap<>();
            om.put("id", o.getId());
            om.put("content", o.getContent());
            om.put("letter", String.valueOf((char) ('A' + i)));
            om.put("selected", ans.isSelected(o.getId()));
            om.put("isCorrect", revealAnswers ? o.getIsCorrect() : null);
            opts.add(om);
        }
        m.put("options", opts);
        return m;
    }

    private Map<String, Object> toSubmissionDto(TaskSubmission sub, boolean includeResults) {
        PracticalTask task = sub.getTask();
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", sub.getId());
        m.put("taskId", task != null ? task.getId() : null);
        m.put("taskTitle", task != null ? task.getTitle() : null);
        m.put("taskDescription", task != null ? task.getDescription() : null);
        m.put("instructionText", task != null ? task.getInstructionText() : null);
        m.put("instructionFile", task != null ? task.getInstructionFile() : null);
        m.put("instructionFileName", task != null ? task.getInstructionFileName() : null);
        m.put("templateFile", task != null ? task.getTemplateFile() : null);
        m.put("templateFileName", task != null ? task.getTemplateFileName() : null);
        m.put("subjectCode", (task != null && task.getSubject() != null) ? task.getSubject().getCode() : null);
        m.put("examScore", sub.getExamScore());
        m.put("originalFileName", sub.getOriginalFileName());
        m.put("storedPath", sub.getStoredPath());
        m.put("fileSize", sub.getFileSize());
        m.put("uploadedAt", sub.getUploadedAt());
        m.put("hasFile", sub.hasFile());
        m.put("rawScore", sub.getRawScore());
        m.put("rawMaxScore", sub.getRawMaxScore());
        m.put("scaledScore", sub.getScaledScore());
        m.put("graded", sub.getGraded());
        m.put("gradingSummary", sub.getGradingSummary());
        if (includeResults && sub.getResults() != null) {
            m.put("results", sub.getResults().stream().map(r -> {
                Map<String, Object> rm = new LinkedHashMap<>();
                rm.put("id", r.getId());
                rm.put("criteriaName", r.getCriteriaName());
                rm.put("criterionType", r.getCriterionType());
                rm.put("expectedValue", r.getExpectedValue());
                rm.put("actualValue", r.getActualValue());
                rm.put("passed", r.getPassed());
                rm.put("scoreEarned", r.getScoreEarned());
                rm.put("maxScore", r.getMaxScore());
                rm.put("feedback", r.getFeedback());
                return rm;
            }).toList());
        }
        return m;
    }

    private String str(Object o) {
        return o == null ? "" : o.toString().trim();
    }

    private String str(Object o, String def) {
        String s = str(o);
        return s.isEmpty() ? def : s;
    }

    private Long toLong(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        String s = o.toString().trim();
        if (s.isEmpty()) return null;
        try { return Long.parseLong(s); } catch (Exception e) { return null; }
    }

    private Integer toInt(Object o, int def) {
        if (o == null) return def;
        if (o instanceof Number n) return n.intValue();
        try { return Integer.parseInt(o.toString().trim()); } catch (Exception e) { return def; }
    }

    private Double toDouble(Object o, double def) {
        if (o == null) return def;
        if (o instanceof Number n) return n.doubleValue();
        try { return Double.parseDouble(o.toString().trim()); } catch (Exception e) { return def; }
    }

    private LocalDateTime parseDateTime(String raw) {
        if (raw == null || raw.isBlank()) return null;
        try {
            return LocalDateTime.parse(raw.trim());
        } catch (Exception e) {
            return null;
        }
    }

    private void applyCriterionFields(GradingCriteria c, Map<String, Object> body, Integer version) {
        if (body.containsKey("description")) c.setDescription(str(body.get("description")));
        if (body.containsKey("targetObject")) c.setTargetObject(str(body.get("targetObject")));
        if (body.containsKey("propertyName")) c.setPropertyName(str(body.get("propertyName")));
        if (body.containsKey("unit")) c.setUnit(str(body.get("unit")));
        if (body.containsKey("conditionType")) c.setConditionType(str(body.get("conditionType")));
        if (body.containsKey("gradingMode") && !str(body.get("gradingMode")).isBlank()) {
            c.setGradingMode(str(body.get("gradingMode")).toUpperCase());
        }
        if (body.containsKey("automationSupport") && !str(body.get("automationSupport")).isBlank()) {
            c.setAutomationSupport(str(body.get("automationSupport")).toUpperCase());
        }
        if (body.containsKey("verificationStatus") && !str(body.get("verificationStatus")).isBlank()) {
            c.setVerificationStatus(str(body.get("verificationStatus")).toUpperCase());
        }
        if (version != null) c.setCriteriaVersion(version);
    }

    private void recalculateSubmissionTotals(TaskSubmission sub) {
        BigDecimal earned = BigDecimal.ZERO;
        BigDecimal max = BigDecimal.ZERO;
        int needsReview = 0;
        long passed = 0;
        for (SubmissionGradingResult r : sub.getResults()) {
            earned = earned.add(r.getScoreEarned() != null ? r.getScoreEarned() : BigDecimal.ZERO);
            max = max.add(r.getMaxScore() != null ? r.getMaxScore() : BigDecimal.ZERO);
            String st = r.getStatus() != null ? r.getStatus() : "";
            if (CertConstants.CRITERIA_STATUS_NEEDS_REVIEW.equals(st)
                    || CertConstants.CRITERIA_STATUS_UNSUPPORTED.equals(st)
                    || CertConstants.CRITERIA_STATUS_ERROR.equals(st)) {
                needsReview++;
            }
            if (Boolean.TRUE.equals(r.getPassed())) passed++;
        }
        if (max.compareTo(BigDecimal.ZERO) <= 0) max = new BigDecimal("10.00");
        sub.setRawScore(earned.setScale(2, RoundingMode.HALF_UP));
        sub.setRawMaxScore(max.setScale(2, RoundingMode.HALF_UP));
        BigDecimal examScore = (sub.getExamScore() != null && sub.getExamScore().compareTo(BigDecimal.ZERO) > 0)
                ? sub.getExamScore() : new BigDecimal("10.00");
        BigDecimal scaled = earned.multiply(examScore).divide(max, 2, RoundingMode.HALF_UP);
        if (scaled.compareTo(examScore) > 0) scaled = examScore.setScale(2, RoundingMode.HALF_UP);
        sub.setScaledScore(scaled);
        sub.setNeedsReviewCount(needsReview);
        if (needsReview == 0 && CertConstants.SUBMISSION_PENDING_REVIEW.equals(sub.getGradingStatus())) {
            sub.setGradingStatus(CertConstants.SUBMISSION_AUTO_GRADED);
        }
        sub.setGradingSummary(String.format("Đạt %d/%d tiêu chí (%s/%s điểm tiêu chí)%s → Quy đổi: %s/%s điểm",
                passed, sub.getResults().size(),
                sub.getRawScore().stripTrailingZeros().toPlainString(),
                sub.getRawMaxScore().stripTrailingZeros().toPlainString(),
                needsReview > 0 ? (" · " + needsReview + " tiêu chí chờ GV") : "",
                sub.getScaledScore().stripTrailingZeros().toPlainString(),
                examScore.stripTrailingZeros().toPlainString()));
    }

    private Map<String, Object> toPracticalSubmissionSummaryDto(TaskSubmission sub) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", sub.getId());
        m.put("taskId", sub.getTask() != null ? sub.getTask().getId() : null);
        m.put("taskTitle", sub.getTask() != null ? sub.getTask().getTitle() : "");
        m.put("subjectCode", sub.getTask() != null && sub.getTask().getSubject() != null ? sub.getTask().getSubject().getCode() : "");
        m.put("attemptId", sub.getAttempt() != null ? sub.getAttempt().getId() : null);
        m.put("studentName", sub.getAttempt() != null ? sub.getAttempt().getStudentName() : "");
        m.put("originalFileName", sub.getOriginalFileName());
        m.put("uploadedAt", sub.getUploadedAt());
        m.put("rawScore", sub.getRawScore());
        m.put("rawMaxScore", sub.getRawMaxScore());
        m.put("scaledScore", sub.getScaledScore());
        m.put("gradingStatus", sub.getGradingStatus());
        m.put("needsReviewCount", sub.getNeedsReviewCount());
        m.put("regradeCount", sub.getRegradeCount());
        m.put("publishedAt", sub.getPublishedAt());
        m.put("gradingSummary", sub.getGradingSummary());
        return m;
    }

    private Map<String, Object> toGradingResultDto(SubmissionGradingResult r) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("criteriaId", r.getCriteriaId());
        m.put("criteriaName", r.getCriteriaName());
        m.put("criterionType", r.getCriterionType());
        m.put("expectedValue", r.getExpectedValue());
        m.put("actualValue", r.getActualValue());
        m.put("passed", Boolean.TRUE.equals(r.getPassed()));
        m.put("status", r.getStatus());
        m.put("scoreEarned", r.getScoreEarned());
        m.put("maxScore", r.getMaxScore());
        m.put("feedback", r.getFeedback());
        m.put("remediationGuide", r.getRemediationGuide());
        m.put("manualAdjusted", Boolean.TRUE.equals(r.getManualAdjusted()));
        m.put("adjustmentReason", r.getAdjustmentReason());
        m.put("adjustedByName", r.getAdjustedByName());
        m.put("adjustedAt", r.getAdjustedAt());
        return m;
    }

    private BigDecimal toBigDecimal(Object o, BigDecimal def) {
        if (o == null) return def;
        if (o instanceof BigDecimal bd) return bd.setScale(2, RoundingMode.HALF_UP);
        if (o instanceof Number n) return BigDecimal.valueOf(n.doubleValue()).setScale(2, RoundingMode.HALF_UP);
        String s = o.toString().trim();
        if (s.isEmpty()) return def;
        try {
            return new BigDecimal(s).setScale(2, RoundingMode.HALF_UP);
        } catch (Exception e) {
            return def;
        }
    }

    private Boolean toBool(Object o, boolean def) {
        if (o == null) return def;
        if (o instanceof Boolean b) return b;
        String s = o.toString().trim().toLowerCase();
        if ("true".equals(s) || "1".equals(s)) return true;
        if ("false".equals(s) || "0".equals(s)) return false;
        return def;
    }

    private String generateExamCode() {
        int year = LocalDateTime.now().getYear();
        String rand = String.format("%04d", new Random().nextInt(10000));
        return "THCB-" + year + "-" + rand;
    }

    private List<Long> parseSubjectIds(CertExam exam) {
        List<Long> ids = new ArrayList<>();
        if (exam.getSubjectIdsJson() != null && !exam.getSubjectIdsJson().isBlank()) {
            try {
                List<?> raw = objectMapper.readValue(exam.getSubjectIdsJson(), List.class);
                for (Object item : raw) {
                    Long v = toLong(item);
                    if (v != null && !ids.contains(v)) ids.add(v);
                }
            } catch (Exception ignored) {}
        }
        if (ids.isEmpty() && exam.getSubject() != null) {
            ids.add(exam.getSubject().getId());
        }
        return ids;
    }

    /**
     * Áp dụng payload Wizard (Bước 1 & Bước 2) vào entity CertExam và kiểm tra nghiêm ngặt thang điểm 10.
     * Trả về chuỗi lỗi nếu không hợp lệ, ngược lại trả về null.
     */
    private String applyExamPayloadAndValidate(CertExam exam, Map<String, Object> body, boolean isCreate) {
        String title = str(body.get("title"));
        if (isCreate && title.isBlank()) {
            return "Vui lòng nhập tên đề.";
        }
        if (!title.isBlank()) {
            exam.setTitle(title);
        }

        // Loại đề: PRACTICE / MOCK
        String examType = str(body.get("examType"), exam.getExamType() != null ? exam.getExamType() : CertConstants.EXAM_TYPE_MOCK).toUpperCase();
        if (!CertConstants.EXAM_TYPE_PRACTICE.equals(examType) && !CertConstants.EXAM_TYPE_MOCK.equals(examType)) {
            examType = CertConstants.EXAM_TYPE_MOCK;
        }
        exam.setExamType(examType);

        // Mã đề tự sinh nếu trống
        String code = str(body.get("examCode"));
        if (!code.isBlank()) {
            exam.setExamCode(code);
        } else if (exam.getExamCode() == null || exam.getExamCode().isBlank()) {
            exam.setExamCode(generateExamCode());
        }

        // Chương trình học (mặc định Tin học cơ bản)
        if (body.containsKey("certificate") || isCreate) {
            exam.setCertificate(str(body.get("certificate"), CertConstants.PROGRAM_BASIC));
        }
        if (body.containsKey("knowledgeScope")) exam.setKnowledgeScope(str(body.get("knowledgeScope")));
        if (body.containsKey("topicNames")) exam.setTopicNames(str(body.get("topicNames")));
        if (body.containsKey("difficultyLevel")) exam.setDifficultyLevel(str(body.get("difficultyLevel"), "MEDIUM"));
        if (body.containsKey("targetAudience")) exam.setTargetAudience(str(body.get("targetAudience")));
        if (body.containsKey("description")) exam.setDescription(str(body.get("description")));
        if (body.containsKey("instructions")) exam.setInstructions(str(body.get("instructions")));
        if (body.containsKey("sectionsJson")) exam.setSectionsJson(str(body.get("sectionsJson")));

        // Môn học (hỗ trợ chọn nhiều môn)
        List<Long> subjectIds = toLongList(body.get("subjectIds"));
        Long primarySubId = toLong(body.get("subjectId"));
        if (primarySubId == null && !subjectIds.isEmpty()) {
            primarySubId = subjectIds.get(0);
        }
        if (primarySubId != null) {
            Subject sub = subjectRepository.findById(primarySubId).orElse(null);
            if (sub == null) return "Không tìm thấy môn học đã chọn.";
            exam.setSubject(sub);
            if (!subjectIds.contains(primarySubId)) {
                List<Long> merged = new ArrayList<>();
                merged.add(primarySubId);
                merged.addAll(subjectIds);
                subjectIds = merged;
            }
        } else if (isCreate && exam.getSubject() == null) {
            List<Subject> allSubs = subjectRepository.findAllByOrderByIdAsc();
            if (allSubs.isEmpty()) return "Hệ thống chưa có môn học nào.";
            exam.setSubject(allSubs.get(0));
            subjectIds = List.of(allSubs.get(0).getId());
        }
        if (!subjectIds.isEmpty()) {
            try {
                exam.setSubjectIdsJson(objectMapper.writeValueAsString(subjectIds));
            } catch (Exception ignored) {}
        }

        // Hình thức đề: THEORY_ONLY / PRACTICE_ONLY / COMBINED
        String examFormat = str(body.get("examFormat"), exam.getExamFormat() != null ? exam.getExamFormat() : CertConstants.FORMAT_COMBINED);
        if (!CertConstants.EXAM_FORMATS.containsKey(examFormat)) {
            return "Hình thức đề không hợp lệ.";
        }
        exam.setExamFormat(examFormat);

        // ===== KIỂM TRA THANG ĐIỂM 10 =====
        BigDecimal zero = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        BigDecimal ten = CertConstants.MAX_SCORE_SCALE_10;
        BigDecimal mcqScore;
        BigDecimal pracScore;

        if (CertConstants.FORMAT_THEORY_ONLY.equals(examFormat)) {
            mcqScore = ten;
            pracScore = zero;
        } else if (CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat)) {
            mcqScore = zero;
            pracScore = ten;
        } else {
            BigDecimal defaultMcq = exam.getMcqTotalScore() != null && exam.getMcqTotalScore().compareTo(ten) <= 0
                    ? exam.getMcqTotalScore().setScale(2, RoundingMode.HALF_UP)
                    : CertConstants.DEFAULT_COMBINED_THEORY;
            mcqScore = body.containsKey("mcqTotalScore")
                    ? toBigDecimal(body.get("mcqTotalScore"), null)
                    : defaultMcq;
            if (mcqScore == null || mcqScore.compareTo(zero) < 0 || mcqScore.compareTo(ten) > 0) {
                return "Điểm lý thuyết phải nằm trong khoảng từ 0 đến 10.";
            }
            if (body.containsKey("practicalTotalScoreConfig")) {
                pracScore = toBigDecimal(body.get("practicalTotalScoreConfig"), null);
                if (pracScore == null || pracScore.compareTo(zero) < 0 || pracScore.compareTo(ten) > 0) {
                    return "Điểm thực hành phải nằm trong khoảng từ 0 đến 10.";
                }
            } else {
                pracScore = ten.subtract(mcqScore).setScale(2, RoundingMode.HALF_UP);
            }
            if (mcqScore.add(pracScore).setScale(2, RoundingMode.HALF_UP).compareTo(ten) != 0) {
                return "Tổng điểm lý thuyết (" + mcqScore + ") và thực hành (" + pracScore + ") phải đúng bằng 10.00 điểm.";
            }
        }
        exam.setMcqTotalScore(mcqScore);
        exam.setPracticalTotalScoreConfig(pracScore);
        exam.setTotalScoreConfig(ten);

        // Điểm đạt (bắt buộc cho Thi thử, tùy chọn cho Luyện tập)
        if (body.containsKey("passScore")) {
            Object rawPass = body.get("passScore");
            if (rawPass == null || rawPass.toString().trim().isEmpty()) {
                if (CertConstants.EXAM_TYPE_MOCK.equals(examType)) {
                    return "Đề Thi thử bắt buộc phải thiết lập Điểm đạt (từ 0 đến 10).";
                }
                exam.setPassScore(null);
            } else {
                BigDecimal passBd = toBigDecimal(rawPass, null);
                if (passBd == null || passBd.compareTo(zero) < 0 || passBd.compareTo(ten) > 0) {
                    return "Điểm đạt phải nằm trong khoảng từ 0 đến 10.";
                }
                exam.setPassScore(passBd);
            }
        } else if (isCreate) {
            exam.setPassScore(CertConstants.EXAM_TYPE_MOCK.equals(examType) ? CertConstants.DEFAULT_PASS_SCORE : null);
        } else if (CertConstants.EXAM_TYPE_MOCK.equals(examType) && exam.getPassScore() == null) {
            return "Đề Thi thử bắt buộc phải thiết lập Điểm đạt (từ 0 đến 10).";
        }

        // Cấu hình làm bài
        boolean enableTimeLimit = toBool(body.get("enableTimeLimit"), exam.getEnableTimeLimit() != null ? exam.getEnableTimeLimit() : true);
        if (CertConstants.EXAM_TYPE_MOCK.equals(examType)) {
            enableTimeLimit = true;
        }
        exam.setEnableTimeLimit(enableTimeLimit);

        int duration = toInt(body.get("durationMinutes"), exam.getDurationMinutes() != null ? exam.getDurationMinutes() : 45);
        if (enableTimeLimit && duration <= 0) {
            return "Thời lượng làm bài phải lớn hơn 0 phút.";
        }
        exam.setDurationMinutes(Math.max(1, duration));

        if (body.containsKey("maxAttempts")) {
            int maxAtt = toInt(body.get("maxAttempts"), 0);
            if (maxAtt < 0) return "Số lần làm bài tối đa không được âm.";
            exam.setMaxAttempts(maxAtt);
        } else if (isCreate) {
            exam.setMaxAttempts(CertConstants.EXAM_TYPE_PRACTICE.equals(examType) ? 0 : 1);
        }

        exam.setAllowRetake(toBool(body.get("allowRetake"), CertConstants.EXAM_TYPE_PRACTICE.equals(examType)));
        exam.setShowAnswers(toBool(body.get("showAnswers"), exam.getShowAnswers() != null ? exam.getShowAnswers() : true));
        exam.setAllowAiExplanation(toBool(body.get("allowAiExplanation"), CertConstants.EXAM_TYPE_PRACTICE.equals(examType)));
        exam.setAutoSubmitOnTimeout(toBool(body.get("autoSubmitOnTimeout"), true));
        exam.setShuffleQuestions(toBool(body.get("shuffleQuestions"), exam.getShuffleQuestions() != null ? exam.getShuffleQuestions() : false));
        exam.setShuffleOptions(toBool(body.get("shuffleOptions"), exam.getShuffleOptions() != null ? exam.getShuffleOptions() : false));
        exam.setAutoDistributeScores(toBool(body.get("autoDistributeScores"), exam.getAutoDistributeScores() != null ? exam.getAutoDistributeScores() : true));

        String resultVis = str(body.get("resultVisibility"), exam.getResultVisibility() != null ? exam.getResultVisibility() : CertConstants.RESULT_VISIBILITY_IMMEDIATE);
        if (!CertConstants.RESULT_VISIBILITIES.containsKey(resultVis)) {
            resultVis = CertConstants.RESULT_VISIBILITY_IMMEDIATE;
        }
        exam.setResultVisibility(resultVis);

        String questionMode = str(body.get("questionMode"), exam.getQuestionMode() != null ? exam.getQuestionMode() : CertConstants.MODE_MANUAL);
        exam.setQuestionMode(questionMode);
        if (CertConstants.MODE_RANDOM.equals(questionMode)) {
            exam.setRandomCount(toInt(body.get("randomCount"), exam.getRandomCount() != null ? exam.getRandomCount() : 20));
            exam.setEasyPercent(toInt(body.get("easyPercent"), exam.getEasyPercent() != null ? exam.getEasyPercent() : 30));
            exam.setMediumPercent(toInt(body.get("mediumPercent"), exam.getMediumPercent() != null ? exam.getMediumPercent() : 50));
            exam.setHardPercent(toInt(body.get("hardPercent"), exam.getHardPercent() != null ? exam.getHardPercent() : 20));
        }

        return null;
    }

    private String validateExamForPublish(CertExam exam) {
        if (exam.getTitle() == null || exam.getTitle().isBlank()) {
            return "Không thể xuất bản: Đề chưa có tên.";
        }
        if (exam.isMockExam() && exam.getPassScore() == null) {
            return "Không thể xuất bản: Đề Thi thử bắt buộc phải có Điểm đạt (0 - 10).";
        }
        if (!exam.isPracticeOnly()) {
            if (exam.isRandomMode()) {
                int rCount = exam.getRandomCount() != null ? exam.getRandomCount() : 0;
                int sumPct = (exam.getEasyPercent() != null ? exam.getEasyPercent() : 0)
                        + (exam.getMediumPercent() != null ? exam.getMediumPercent() : 0)
                        + (exam.getHardPercent() != null ? exam.getHardPercent() : 0);
                if (rCount <= 0) return "Không thể xuất bản: Số câu hỏi ngẫu nhiên phải lớn hơn 0.";
                if (sumPct != 100) return "Không thể xuất bản: Ma trận tỷ lệ độ khó phải có tổng bằng 100%.";
            } else {
                if (exam.getExamQuestions() == null || exam.getExamQuestions().isEmpty()) {
                    return "Không thể xuất bản: Đề có phần lý thuyết nhưng chưa chọn câu hỏi nào.";
                }
                for (ExamQuestion eq : exam.getExamQuestions()) {
                    if (eq.getQuestion() == null || eq.getQuestion().getCorrectOptionIds().isEmpty()) {
                        return "Không thể xuất bản: Có câu hỏi bị thiếu đáp án đúng.";
                    }
                }
            }
        }
        if (!exam.isTheoryOnly()) {
            if (exam.getExamTasks() == null || exam.getExamTasks().isEmpty()) {
                return "Không thể xuất bản: Đề có phần thực hành nhưng chưa gắn bài thực hành nào.";
            }
            BigDecimal targetPrac = exam.getPracticalTotalScoreConfig() != null
                    ? exam.getPracticalTotalScoreConfig().setScale(2, RoundingMode.HALF_UP)
                    : CertConstants.MAX_SCORE_SCALE_10.subtract(exam.getEffectiveMcqTotal()).setScale(2, RoundingMode.HALF_UP);
            if (exam.getPracticalTotalScore().compareTo(targetPrac) != 0) {
                return "Không thể xuất bản: Tổng điểm các bài thực hành (" + exam.getPracticalTotalScore()
                        + ") chưa khớp điểm phần thực hành (" + targetPrac + ").";
            }
        }
        return null;
    }

    private List<Long> toLongList(Object o) {
        if (!(o instanceof Collection<?> col)) return List.of();
        List<Long> res = new ArrayList<>();
        for (Object item : col) {
            Long val = toLong(item);
            if (val != null) res.add(val);
        }
        return res;
    }

    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> toMapList(Object o) {
        if (!(o instanceof Collection<?> col)) return List.of();
        List<Map<String, Object>> res = new ArrayList<>();
        for (Object item : col) {
            if (item instanceof Map<?, ?> m) {
                res.add((Map<String, Object>) m);
            }
        }
        return res;
    }
}
