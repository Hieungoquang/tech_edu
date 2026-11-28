package com.ngoquanghieu.itlearning.controller.api;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.*;
import com.ngoquanghieu.itlearning.certbank.grading.CriterionType;
import com.ngoquanghieu.itlearning.certbank.repository.*;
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

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;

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
            String title = str(body.get("title"));
            if (title.isBlank()) return WebApiHelper.badRequest("Vui lòng nhập tên đề thi.");
            String certificate = str(body.get("certificate"), "Tin học cơ bản");
            Long subjectId = toLong(body.get("subjectId"));
            Subject sub = subjectId != null ? subjectRepository.findById(subjectId).orElse(null) : null;
            if (sub == null) {
                List<Subject> allSubs = subjectRepository.findAllByOrderByIdAsc();
                sub = allSubs.isEmpty() ? null : allSubs.get(0);
            }
            if (sub == null) return WebApiHelper.badRequest("Hệ thống chưa có môn học nào.");

            String examFormat = str(body.get("examFormat"), CertConstants.FORMAT_COMBINED);
            String description = str(body.get("description"), "");
            Integer durationMinutes = toInt(body.get("durationMinutes"), 50);
            Double passScore = toDouble(body.get("passScore"), 700.0);
            Double mcqTotalScore = toDouble(body.get("mcqTotalScore"), 400.0);
            String questionMode = str(body.get("questionMode"), CertConstants.MODE_MANUAL);

            CertExam exam = new CertExam();
            exam.setTitle(title);
            exam.setCertificate(certificate);
            exam.setSubject(sub);
            exam.setExamFormat(examFormat);
            exam.setDescription(description);
            exam.setDurationMinutes(durationMinutes > 0 ? durationMinutes : 50);
            exam.setPassScore(passScore);
            exam.setMcqTotalScore(CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) ? 0.0 : mcqTotalScore);
            exam.setQuestionMode(questionMode);
            if (CertConstants.MODE_RANDOM.equals(questionMode)) {
                exam.setRandomCount(toInt(body.get("randomCount"), 20));
                exam.setEasyPercent(toInt(body.get("easyPercent"), 30));
                exam.setMediumPercent(toInt(body.get("mediumPercent"), 50));
                exam.setHardPercent(toInt(body.get("hardPercent"), 20));
            }
            exam.setStatus(CertConstants.EXAM_DRAFT);
            exam.setCreatedBy(user.id());
            exam.setCreatedByName(user.name());
            examRepository.save(exam);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã tạo đề luyện tập thành công. Hãy cấu hình câu hỏi và bài thực hành!",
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
            @RequestParam(defaultValue = "700.0") Double passScore,
            @RequestParam(required = false, defaultValue = "400.0") Double mcqTotalScore,
            @RequestParam(value = "mcqFile", required = false) MultipartFile mcqFile,
            @RequestParam(value = "randomMcqCount", required = false) Integer randomMcqCount,
            @RequestParam(value = "taskTitle", required = false) String taskTitle,
            @RequestParam(value = "taskDescription", required = false) String taskDescription,
            @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
            @RequestParam(value = "taskDuration", required = false, defaultValue = "30") Integer taskDuration,
            @RequestParam(value = "taskMaxScore", required = false, defaultValue = "600.0") Double taskMaxScore,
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
            exam.setPassScore(passScore != null && passScore > 0 ? passScore : 700.0);
            exam.setMcqTotalScore(CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) ? 0.0 : (mcqTotalScore != null ? mcqTotalScore : 400.0));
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
                    ept.setExamScore(task.getMaxScore());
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
            Long subjectId = toLong(body.get("subjectId"));
            if (subjectId != null) {
                Subject sub = subjectRepository.findById(subjectId).orElseThrow();
                exam.setSubject(sub);
            }
            String title = str(body.get("title"));
            if (!title.isBlank()) exam.setTitle(title);
            if (body.containsKey("certificate")) exam.setCertificate(str(body.get("certificate")));
            String examFormat = str(body.get("examFormat"), exam.getExamFormat());
            exam.setExamFormat(examFormat);
            if (body.containsKey("description")) exam.setDescription(str(body.get("description")));
            exam.setDurationMinutes(toInt(body.get("durationMinutes"), exam.getDurationMinutes()));
            exam.setPassScore(toDouble(body.get("passScore"), exam.getPassScore()));
            Double mcqTotalScore = toDouble(body.get("mcqTotalScore"), exam.getMcqTotalScore());
            exam.setMcqTotalScore(CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) ? 0.0 : mcqTotalScore);
            String questionMode = str(body.get("questionMode"), exam.getQuestionMode());
            exam.setQuestionMode(questionMode);
            if (CertConstants.MODE_RANDOM.equals(questionMode)) {
                exam.setRandomCount(toInt(body.get("randomCount"), 20));
                exam.setEasyPercent(toInt(body.get("easyPercent"), 30));
                exam.setMediumPercent(toInt(body.get("mediumPercent"), 50));
                exam.setHardPercent(toInt(body.get("hardPercent"), 20));
            }
            exam.setUpdatedAt(LocalDateTime.now());
            examRepository.save(exam);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã cập nhật thông tin đề luyện tập thành công!",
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
            exam.setStatus(CertConstants.EXAM_REVIEW);
            examRepository.save(exam);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã gửi đề thi lên Quản trị viên kiểm duyệt!",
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

        Long subId = exam.getSubject().getId();
        List<BankQuestion> allQuestions = questionRepository.findAll().stream()
                .filter(q -> q.getSubject() != null && q.getSubject().getId().equals(subId))
                .sorted(Comparator.comparing(BankQuestion::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();
        List<PracticalTask> allTasks = practicalTaskRepository.findBySubjectIdAndStatusOrderByIdDesc(subId, CertConstants.CONTENT_ACTIVE);

        List<Map<String, Object>> examQuestions = exam.getExamQuestions().stream().map(eq -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", eq.getId());
            m.put("orderIndex", eq.getOrderIndex());
            m.put("question", toQuestionDto(eq.getQuestion(), user));
            return m;
        }).toList();

        List<Map<String, Object>> examTasks = exam.getExamTasks().stream().map(et -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", et.getId());
            m.put("orderIndex", et.getOrderIndex());
            m.put("examScore", et.getExamScore());
            m.put("task", toTaskDto(et.getTask(), user));
            return m;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toExamDto(exam, attemptRepository.countByExamId(id), user));
        res.put("examQuestions", examQuestions);
        res.put("examTasks", examTasks);
        res.put("availableQuestions", allQuestions.stream().map(q -> toQuestionDto(q, user)).toList());
        res.put("availableTasks", allTasks.stream().map(t -> toTaskDto(t, user)).toList());
        res.put("isAdmin", user.isAdmin());
        return ResponseEntity.ok(res);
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
        Double examScore = toDouble(body.get("examScore"), 600.0);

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
                .mapToDouble(ExamAttempt::getTotalScore).average().orElse(0.0);
        double maxScoreAchieved = attempts.stream().filter(a -> a.getTotalScore() != null)
                .mapToDouble(ExamAttempt::getTotalScore).max().orElse(0.0);

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalAttempts", totalAttempts);
        stats.put("passedCount", passedCount);
        stats.put("passRate", Math.round(passRate * 10.0) / 10.0);
        stats.put("avgScore", Math.round(avgScore * 10.0) / 10.0);
        stats.put("maxScoreAchieved", Math.round(maxScoreAchieved * 10.0) / 10.0);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("exam", toExamDto(exam, totalAttempts, user));
        res.put("attempts", attempts.stream().map(this::toAttemptSummaryDto).toList());
        res.put("stats", stats);
        return ResponseEntity.ok(res);
    }

    // =========================================================================
    // 2. QUESTION BANK (INSTRUCTOR / ADMIN)
    // =========================================================================

    @GetMapping("/questions")
    @Transactional(readOnly = true)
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

        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
        Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);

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
            @RequestParam Long subjectId,
            @RequestParam(required = false, defaultValue = "false") boolean directCommit,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền import câu hỏi.");

        var result = excelImportService.previewFile(file, subjectId);

        if (directCommit && result.valid() && result.validRows() > 0) {
            int count = excelImportService.commitImport(result.rows(), subjectId, user);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "directCommitted", true,
                    "committedCount", count,
                    "message", "Đã import trực tiếp thành công " + count + " câu hỏi trắc nghiệm!"
            ));
        }

        session.setAttribute("EXCEL_IMPORT_PREVIEW", result);
        session.setAttribute("EXCEL_IMPORT_SUBJ", subjectId);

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
        res.put("subjectId", subjectId);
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
    public ResponseEntity<Map<String, Object>> listTasks(@RequestParam(required = false) Long subjectId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền truy cập ngân hàng bài thực hành.");

        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
        Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);

        List<PracticalTask> tasks = practicalTaskRepository.findByStatusNotOrderByIdDesc(CertConstants.CONTENT_ARCHIVED);
        if (activeSubId != null) {
            tasks = tasks.stream().filter(t -> t.getSubject() != null && t.getSubject().getId().equals(activeSubId)).toList();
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
            @RequestParam(defaultValue = "100.0") Double maxScore,
            @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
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
            task.setCreatedBy(user.id());
            task.setCreatedByName(user.name());
            task.setStatus(CertConstants.CONTENT_ACTIVE);

            if (instructionFile != null && !instructionFile.isEmpty()) {
                String path = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".txt"));
                task.setInstructionFile(path);
                task.setInstructionFileName(instructionFile.getOriginalFilename());
            }
            if (templateFile != null && !templateFile.isEmpty()) {
                String allowed = CertConstants.allowedSubmissionExtension(subject.getCode());
                Set<String> exts = allowed != null ? Set.of(allowed) : Set.of(".docx", ".xlsx", ".pptx");
                String path = fileStorageService.store(templateFile, "templates", exts);
                task.setTemplateFile(path);
                task.setTemplateFileName(templateFile.getOriginalFilename());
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
            @RequestParam(defaultValue = "100.0") Double maxScore,
            @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền sửa bài thực hành.");

        PracticalTask task = practicalTaskRepository.findById(id).orElse(null);
        if (task == null) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        if (!user.canModify(task.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền sửa bài thực hành này.");

        try {
            task.setTitle(title.trim());
            task.setDescription(description);
            task.setInstructionText(instructionText);
            task.setDuration(duration);
            task.setMaxScore(maxScore);
            task.setUpdatedAt(LocalDateTime.now());

            if (instructionFile != null && !instructionFile.isEmpty()) {
                String oldInstruction = task.getInstructionFile();
                String path = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".txt"));
                task.setInstructionFile(path);
                task.setInstructionFileName(instructionFile.getOriginalFilename());
                if (oldInstruction != null) fileStorageService.deleteQuietly(oldInstruction);
            }
            if (templateFile != null && !templateFile.isEmpty()) {
                String oldTemplate = task.getTemplateFile();
                String allowed = CertConstants.allowedSubmissionExtension(task.getSubject().getCode());
                Set<String> exts = allowed != null ? Set.of(allowed) : Set.of(".docx", ".xlsx", ".pptx");
                String path = fileStorageService.store(templateFile, "templates", exts);
                task.setTemplateFile(path);
                task.setTemplateFileName(templateFile.getOriginalFilename());
                if (oldTemplate != null) fileStorageService.deleteQuietly(oldTemplate);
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

        String subCode = task.getSubject() != null ? task.getSubject().getCode() : "WORD";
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
        Double score = toDouble(body.get("score"), 10.0);
        int nextOrder = task.getCriteria().size() + 1;

        GradingCriteria c = new GradingCriteria(name, criterionType, expectedValue, score, nextOrder);
        c.setPracticalTask(task);
        criteriaRepository.save(c);

        String subCode = task.getSubject() != null ? task.getSubject().getCode() : "WORD";
        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã thêm tiêu chí chấm!",
                "criterion", toCriteriaDto(c, subCode)
        ));
    }

    @DeleteMapping("/tasks/criteria/{critId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteTaskCriterion(@PathVariable Long critId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền xóa tiêu chí.");

        GradingCriteria c = criteriaRepository.findById(critId).orElse(null);
        if (c == null) return WebApiHelper.notFound("Không tìm thấy tiêu chí.");
        if (!user.canModify(c.getPracticalTask().getCreatedBy())) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa tiêu chí này.");
        }
        criteriaRepository.delete(c);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa tiêu chí."));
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
                    .mapToDouble(ExamAttempt::getTotalScore).max().orElse(-1.0);
            dto.put("myBestScore", bestScore >= 0 ? bestScore : null);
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
        boolean revealAnswers = user.isManager() || Boolean.TRUE.equals(exam.getShowAnswers());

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
        m.put("expectedValue", c.getExpectedValue());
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
        m.put("title", t.getTitle());
        m.put("description", t.getDescription());
        m.put("instructionText", t.getInstructionText());
        m.put("instructionFile", t.getInstructionFile());
        m.put("instructionFileName", t.getInstructionFileName());
        m.put("templateFile", t.getTemplateFile());
        m.put("templateFileName", t.getTemplateFileName());
        m.put("duration", t.getDuration());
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
        m.put("certificate", e.getCertificate());
        m.put("subjectId", e.getSubject() != null ? e.getSubject().getId() : null);
        m.put("subjectName", e.getSubject() != null ? e.getSubject().getName() : null);
        m.put("subjectCode", e.getSubject() != null ? e.getSubject().getCode() : null);
        m.put("description", e.getDescription());
        m.put("durationMinutes", e.getDurationMinutes());
        m.put("passScore", e.getPassScore());
        m.put("mcqTotalScore", e.getMcqTotalScore());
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
        m.put("showAnswers", e.getShowAnswers());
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
