package com.ngoquanghieu.itlearning.certbank.controller;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;

@Controller
@RequestMapping("/certbank/exams")
public class CertExamManageController {

    @Autowired
    private CertExamRepository examRepository;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private BankQuestionRepository questionRepository;

    @Autowired
    private PracticalTaskRepository practicalTaskRepository;

    @Autowired
    private ExamQuestionRepository examQuestionRepository;

    @Autowired
    private ExamPracticalTaskRepository examPracticalTaskRepository;

    @Autowired
    private ExamAttemptRepository attemptRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService excelQuestionImportService;

    @Autowired
    private com.ngoquanghieu.itlearning.certbank.service.CertFileStorageService fileStorageService;

    @GetMapping
    public String listExams(Model model, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        List<CertExam> exams = user.isAdmin()
                ? examRepository.findAllByOrderByIdDesc()
                : examRepository.findByCreatedByOrderByIdDesc(user.id());

        // Lấy số lượt thi cho từng đề
        Map<Long, Long> attemptCountMap = new HashMap<>();
        for (CertExam e : exams) {
            attemptCountMap.put(e.getId(), attemptRepository.countByExamId(e.getId()));
        }

        model.addAttribute("exams", exams);
        model.addAttribute("attemptCountMap", attemptCountMap);
        model.addAttribute("subjects", subjectRepository.findAllByOrderByIdAsc());
        model.addAttribute("criterionDefs", com.ngoquanghieu.itlearning.certbank.grading.CriterionType.all());
        model.addAttribute("user", user);
        model.addAttribute("activeNav", "cert-exams");
        model.addAttribute("pageTitle", "Quản lý Đề thi thử | TechEdu");
        return "certbank/exams/index";
    }

    @GetMapping("/template/download")
    public ResponseEntity<byte[]> downloadSampleTemplate(HttpSession session) {
        try {
            byte[] bytes = excelQuestionImportService.generateSampleExcelTemplate();
            return ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"mau_cau_hoi_trac_nghiem.xlsx\"")
                    .contentType(org.springframework.http.MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/api/preview-mcq-file")
    @ResponseBody
    public ResponseEntity<?> previewMcqFile(
            @RequestParam("file") org.springframework.web.multipart.MultipartFile file,
            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) {
            return ResponseEntity.status(org.springframework.http.HttpStatus.FORBIDDEN)
                    .body(Map.of("success", false, "message", "Không có quyền truy cập"));
        }
        if (file == null || file.isEmpty()) {
            return ResponseEntity.badRequest()
                    .body(Map.of("success", false, "message", "Tệp tải lên rỗng"));
        }
        try {
            var res = excelQuestionImportService.previewFile(file, null);
            Map<String, Object> map = new HashMap<>();
            map.put("success", res.valid());
            map.put("total", res.totalRows());
            map.put("validCount", res.validRows());
            map.put("errorCount", res.errorRows());
            map.put("globalError", res.globalError());
            return ResponseEntity.ok(map);
        } catch (Exception e) {
            return ResponseEntity.ok(Map.of(
                    "success", false,
                    "message", "Lỗi phân tích tệp: " + (e.getMessage() != null ? e.getMessage() : "Không xác định")
            ));
        }
    }

    @PostMapping("/create-wizard")
    @Transactional
    public String createExamWizard(
            @RequestParam String title,
            @RequestParam(defaultValue = "Tin học cơ bản") String certificate,
            @RequestParam(required = false) Long subjectId,
            @RequestParam(defaultValue = "COMBINED") String examFormat,
            @RequestParam(required = false) String description,
            @RequestParam(defaultValue = "45") Integer durationMinutes,
            @RequestParam(defaultValue = "700.0") Double passScore,
            @RequestParam(required = false, defaultValue = "400.0") Double mcqTotalScore,
            // Trắc nghiệm
            @RequestParam(value = "mcqFile", required = false) org.springframework.web.multipart.MultipartFile mcqFile,
            @RequestParam(value = "randomMcqCount", required = false) Integer randomMcqCount,
            // Thực hành
            @RequestParam(value = "taskTitle", required = false) String taskTitle,
            @RequestParam(value = "taskDescription", required = false) String taskDescription,
            @RequestParam(value = "instructionFile", required = false) org.springframework.web.multipart.MultipartFile instructionFile,
            @RequestParam(value = "templateFile", required = false) org.springframework.web.multipart.MultipartFile templateFile,
            @RequestParam(value = "taskDuration", required = false, defaultValue = "30") Integer taskDuration,
            @RequestParam(value = "taskMaxScore", required = false, defaultValue = "600.0") Double taskMaxScore,
            @RequestParam(value = "criteriaNames", required = false) List<String> criteriaNames,
            @RequestParam(value = "criteriaTypes", required = false) List<String> criteriaTypes,
            @RequestParam(value = "criteriaExpected", required = false) List<String> criteriaExpected,
            @RequestParam(value = "criteriaScores", required = false) List<Double> criteriaScores,
            HttpSession session,
            RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        try {
            Subject sub = (subjectId != null) 
                    ? subjectRepository.findById(subjectId).orElse(null)
                    : null;
            if (sub == null) {
                List<Subject> allSubs = subjectRepository.findAllByOrderByIdAsc();
                sub = allSubs.isEmpty() ? null : allSubs.get(0);
            }
            if (sub == null) {
                ra.addFlashAttribute("error", "Hệ thống chưa có danh mục môn học!");
                return "redirect:/certbank/exams";
            }

            CertExam exam = new CertExam();
            exam.setTitle(title.trim());
            exam.setCertificate(certificate.trim());
            exam.setSubject(sub);
            exam.setExamFormat(examFormat);
            exam.setDescription(description != null ? description.trim() : "");
            exam.setDurationMinutes(durationMinutes != null && durationMinutes > 0 ? durationMinutes : 45);
            exam.setPassScore(passScore != null && passScore >= 0 ? java.math.BigDecimal.valueOf(passScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_PASS_SCORE);
            exam.setMcqTotalScore(CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) ? java.math.BigDecimal.ZERO.setScale(2, java.math.RoundingMode.HALF_UP) : (mcqTotalScore != null ? java.math.BigDecimal.valueOf(mcqTotalScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_COMBINED_THEORY));
            exam.setQuestionMode(CertConstants.MODE_MANUAL);
            exam.setStatus(CertConstants.EXAM_PUBLISHED);
            exam.setCreatedBy(user.id());
            exam.setCreatedByName(user.name());
            exam.setPublishedAt(LocalDateTime.now());
            examRepository.save(exam);

            int savedQuestions = 0;
            // 1. Lưu câu hỏi trắc nghiệm nếu có
            if (!CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) && mcqFile != null && !mcqFile.isEmpty()) {
                var preview = excelQuestionImportService.previewFile(mcqFile, sub.getId());
                if (preview != null && preview.rows() != null && !preview.rows().isEmpty()) {
                    List<com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService.ImportedQuestionRow> validRows = preview.rows().stream()
                            .filter(r -> !r.hasError())
                            .collect(java.util.stream.Collectors.toList());

                    if (randomMcqCount != null && randomMcqCount > 0 && randomMcqCount < validRows.size()) {
                        java.util.Collections.shuffle(validRows);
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
                                QuestionOption opt = new QuestionOption(text.trim(), isCorrect, i);
                                q.addOption(opt);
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
            // 2. Lưu bài thực hành nếu có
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
                        String stored = fileStorageService.store(instructionFile, "instructions", java.util.Set.of(".pdf", ".docx", ".doc", ".txt"));
                        task.setInstructionFile(stored);
                        task.setInstructionFileName(instructionFile.getOriginalFilename());
                    }
                    if (templateFile != null && !templateFile.isEmpty()) {
                        String storedTpl = fileStorageService.store(templateFile, "templates", java.util.Set.of(".docx", ".xlsx", ".pptx", ".zip"));
                        task.setTemplateFile(storedTpl);
                        task.setTemplateFileName(templateFile.getOriginalFilename());
                    }

                    // Tiêu chí barem chấm điểm
                    if (criteriaNames != null && !criteriaNames.isEmpty()) {
                        for (int i = 0; i < criteriaNames.size(); i++) {
                            String cName = criteriaNames.get(i);
                            if (cName == null || cName.isBlank()) continue;
                            String cType = (criteriaTypes != null && i < criteriaTypes.size()) ? criteriaTypes.get(i) : "CONTAINS_TEXT";
                            String cExp = (criteriaExpected != null && i < criteriaExpected.size()) ? criteriaExpected.get(i) : "";
                            Double cScore = (criteriaScores != null && i < criteriaScores.size() && criteriaScores.get(i) != null) ? criteriaScores.get(i) : 10.0;

                            GradingCriteria gc = new GradingCriteria(cName.trim(), cType, cExp, cScore, i + 1);
                            task.addCriteria(gc);
                        }
                    }

                    practicalTaskRepository.save(task);

                    ExamPracticalTask ept = new ExamPracticalTask();
                    ept.setExam(exam);
                    ept.setTask(task);
                    ept.setExamScore(task.getMaxScore() != null ? java.math.BigDecimal.valueOf(task.getMaxScore()).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_COMBINED_PRACTICAL);
                    ept.setOrderIndex(1);
                    examPracticalTaskRepository.save(ept);
                    savedTasks++;
                }
            }

            ra.addFlashAttribute("success", "🎉 Đã khởi tạo và xuất bản thành công đề thi thử '" + exam.getTitle() + "' (" 
                    + (savedQuestions > 0 ? savedQuestions + " câu trắc nghiệm" : "") 
                    + (savedQuestions > 0 && savedTasks > 0 ? " + " : "")
                    + (savedTasks > 0 ? savedTasks + " bài thực hành Office" : "") + ")!");
        } catch (Exception e) {
            org.springframework.transaction.interceptor.TransactionAspectSupport.currentTransactionStatus().setRollbackOnly();
            ra.addFlashAttribute("error", "Lỗi tạo đề thi thử: " + e.getMessage());
        }
        return "redirect:/certbank/exams";
    }

    @PostMapping("/create")
    public String createExam(@RequestParam String title,
                             @RequestParam String certificate,
                             @RequestParam Long subjectId,
                             @RequestParam(defaultValue = "COMBINED") String examFormat,
                             @RequestParam(required = false) String description,
                             @RequestParam(defaultValue = "50") Integer durationMinutes,
                             @RequestParam(defaultValue = "700.0") Double passScore,
                             @RequestParam(defaultValue = "400.0") Double mcqTotalScore,
                             @RequestParam(defaultValue = "MANUAL") String questionMode,
                             @RequestParam(required = false, defaultValue = "20") Integer randomCount,
                             @RequestParam(required = false, defaultValue = "30") Integer easyPercent,
                             @RequestParam(required = false, defaultValue = "50") Integer mediumPercent,
                             @RequestParam(required = false, defaultValue = "20") Integer hardPercent,
                             HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        try {
            Subject sub = subjectRepository.findById(subjectId).orElseThrow();
            CertExam exam = new CertExam();
            exam.setTitle(title.trim());
            exam.setCertificate(certificate.trim());
            exam.setSubject(sub);
            exam.setExamFormat(examFormat);
            exam.setDescription(description);
            exam.setDurationMinutes(durationMinutes);
            exam.setPassScore(passScore != null ? java.math.BigDecimal.valueOf(passScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_PASS_SCORE);
            exam.setMcqTotalScore(CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) ? java.math.BigDecimal.ZERO.setScale(2, java.math.RoundingMode.HALF_UP) : (mcqTotalScore != null ? java.math.BigDecimal.valueOf(mcqTotalScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_COMBINED_THEORY));
            exam.setQuestionMode(questionMode);

            if (CertConstants.MODE_RANDOM.equals(questionMode)) {
                exam.setRandomCount(randomCount);
                exam.setEasyPercent(easyPercent);
                exam.setMediumPercent(mediumPercent);
                exam.setHardPercent(hardPercent);
            }

            exam.setStatus(CertConstants.EXAM_DRAFT);
            exam.setCreatedBy(user.id());
            exam.setCreatedByName(user.name());
            examRepository.save(exam);

            ra.addFlashAttribute("success", "Đã tạo đề luyện tập thành công. Hãy cấu hình câu hỏi và bài thực hành!");
            return "redirect:/certbank/exams/" + exam.getId() + "/builder";
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi tạo đề: " + e.getMessage());
            return "redirect:/certbank/exams";
        }
    }

    @GetMapping("/api/{id}")
    @ResponseBody
    public ResponseEntity<?> getExamJson(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return ResponseEntity.status(403).build();

        return examRepository.findById(id)
                .map(e -> {
                    Map<String, Object> map = new HashMap<>();
                    map.put("id", e.getId());
                    map.put("title", e.getTitle());
                    map.put("certificate", e.getCertificate());
                    map.put("subjectId", e.getSubject().getId());
                    map.put("examFormat", e.getExamFormat());
                    map.put("description", e.getDescription());
                    map.put("durationMinutes", e.getDurationMinutes());
                    map.put("passScore", e.getPassScore());
                    map.put("mcqTotalScore", e.getMcqTotalScore());
                    map.put("questionMode", e.getQuestionMode());
                    map.put("randomCount", e.getRandomCount());
                    map.put("easyPercent", e.getEasyPercent());
                    map.put("mediumPercent", e.getMediumPercent());
                    map.put("hardPercent", e.getHardPercent());
                    map.put("status", e.getStatus());
                    return ResponseEntity.ok(map);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/update/{id}")
    public String updateExam(@PathVariable Long id,
                             @RequestParam String title,
                             @RequestParam String certificate,
                             @RequestParam Long subjectId,
                             @RequestParam(defaultValue = "COMBINED") String examFormat,
                             @RequestParam(required = false) String description,
                             @RequestParam(defaultValue = "50") Integer durationMinutes,
                             @RequestParam(defaultValue = "700.0") Double passScore,
                             @RequestParam(defaultValue = "400.0") Double mcqTotalScore,
                             @RequestParam(defaultValue = "MANUAL") String questionMode,
                             @RequestParam(required = false, defaultValue = "20") Integer randomCount,
                             @RequestParam(required = false, defaultValue = "30") Integer easyPercent,
                             @RequestParam(required = false, defaultValue = "50") Integer mediumPercent,
                             @RequestParam(required = false, defaultValue = "20") Integer hardPercent,
                             HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        try {
            CertExam exam = examRepository.findById(id).orElseThrow();
            if (!user.canModify(exam.getCreatedBy())) {
                ra.addFlashAttribute("error", "Bạn không có quyền sửa đề thi này.");
                return "redirect:/certbank/exams";
            }

            Subject sub = subjectRepository.findById(subjectId).orElseThrow();
            exam.setTitle(title.trim());
            exam.setCertificate(certificate.trim());
            exam.setSubject(sub);
            exam.setExamFormat(examFormat);
            exam.setDescription(description);
            exam.setDurationMinutes(durationMinutes);
            exam.setPassScore(passScore != null ? java.math.BigDecimal.valueOf(passScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_PASS_SCORE);
            exam.setMcqTotalScore(CertConstants.FORMAT_PRACTICE_ONLY.equals(examFormat) ? java.math.BigDecimal.ZERO.setScale(2, java.math.RoundingMode.HALF_UP) : (mcqTotalScore != null ? java.math.BigDecimal.valueOf(mcqTotalScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_COMBINED_THEORY));
            exam.setQuestionMode(questionMode);

            if (CertConstants.MODE_RANDOM.equals(questionMode)) {
                exam.setRandomCount(randomCount);
                exam.setEasyPercent(easyPercent);
                exam.setMediumPercent(mediumPercent);
                exam.setHardPercent(hardPercent);
            }

            exam.setUpdatedAt(LocalDateTime.now());
            examRepository.save(exam);

            ra.addFlashAttribute("success", "Đã cập nhật thông tin đề luyện tập thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi cập nhật đề thi: " + e.getMessage());
        }
        return "redirect:/certbank/exams";
    }

    @PostMapping("/delete/{id}")
    @Transactional
    public String deleteExam(@PathVariable Long id, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        try {
            CertExam exam = examRepository.findById(id).orElseThrow();
            if (!user.canModify(exam.getCreatedBy())) {
                ra.addFlashAttribute("error", "Bạn không có quyền xóa đề thi này.");
                return "redirect:/certbank/exams";
            }

            // Xóa các lượt thi của học viên liên quan trước để đảm bảo toàn vẹn dữ liệu
            List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);
            attemptRepository.deleteAll(attempts);

            // Xóa đề thi (cascade sẽ xóa cả ExamQuestion và ExamPracticalTask)
            examRepository.delete(exam);

            ra.addFlashAttribute("success", "Đã xóa đề luyện tập thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi khi xóa đề thi: " + e.getMessage());
        }
        return "redirect:/certbank/exams";
    }

    @GetMapping("/{id}/builder")
    public String examBuilder(@PathVariable Long id, Model model, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        CertExam exam = examRepository.findById(id).orElseThrow();
        if (!user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa cấu trúc đề thi này.");
            return "redirect:/certbank/exams";
        }
        Long subId = exam.getSubject().getId();

        List<BankQuestion> allQuestions = questionRepository.findAll().stream()
                .filter(q -> q.getSubject().getId().equals(subId)).toList();
        List<PracticalTask> allTasks = practicalTaskRepository.findBySubjectIdAndStatusOrderByIdDesc(subId, CertConstants.CONTENT_ACTIVE);

        model.addAttribute("exam", exam);
        model.addAttribute("availableQuestions", allQuestions);
        model.addAttribute("availableTasks", allTasks);
        model.addAttribute("user", user);
        model.addAttribute("pageTitle", "Cấu trúc đề: " + exam.getTitle() + " | TechEdu");
        return "certbank/exams/builder";
    }

    @PostMapping("/{id}/questions/add")
    public String addQuestionsToExam(@PathVariable Long id,
                                     @RequestParam(required = false) List<Long> questionIds,
                                     HttpSession session,
                                     RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";
        CertExam exam = examRepository.findById(id).orElseThrow();
        if (!user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa đề thi này.");
            return "redirect:/certbank/exams";
        }
        if (questionIds == null || questionIds.isEmpty()) {
            ra.addFlashAttribute("error", "Vui lòng chọn ít nhất một câu hỏi.");
            return "redirect:/certbank/exams/" + id + "/builder";
        }

        int nextOrder = exam.getExamQuestions().size() + 1;
        for (Long qId : questionIds) {
            if (!examQuestionRepository.existsByExamIdAndQuestionId(id, qId)) {
                int order = nextOrder++;
                questionRepository.findById(qId).ifPresent(q -> {
                    ExamQuestion eq = new ExamQuestion();
                    eq.setExam(exam);
                    eq.setQuestion(q);
                    eq.setOrderIndex(order);
                    examQuestionRepository.save(eq);
                });
            }
        }
        ra.addFlashAttribute("success", "Đã thêm câu hỏi vào đề!");
        return "redirect:/certbank/exams/" + id + "/builder";
    }

    @PostMapping("/{id}/questions/remove/{qId}")
    @Transactional
    public String removeQuestionFromExam(@PathVariable Long id, @PathVariable Long qId, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null || !user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa đề thi này.");
            return "redirect:/certbank/exams";
        }
        try {
            examQuestionRepository.deleteByExamIdAndQuestionId(id, qId);
            ra.addFlashAttribute("success", "Đã xóa câu hỏi khỏi đề!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi xóa câu hỏi khỏi đề: " + e.getMessage());
        }
        return "redirect:/certbank/exams/" + id + "/builder";
    }

    @PostMapping("/{id}/tasks/add")
    public String addTaskToExam(@PathVariable Long id,
                                @RequestParam Long taskId,
                                @RequestParam(defaultValue = "600.0") Double examScore,
                                HttpSession session,
                                RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";
        CertExam exam = examRepository.findById(id).orElseThrow();
        if (!user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa đề thi này.");
            return "redirect:/certbank/exams";
        }
        if (!examPracticalTaskRepository.existsByExamIdAndTaskId(id, taskId)) {
            practicalTaskRepository.findById(taskId).ifPresent(task -> {
                ExamPracticalTask et = new ExamPracticalTask();
                et.setExam(exam);
                et.setTask(task);
                et.setExamScore(examScore != null ? java.math.BigDecimal.valueOf(examScore).setScale(2, java.math.RoundingMode.HALF_UP) : CertConstants.DEFAULT_COMBINED_PRACTICAL);
                et.setOrderIndex(exam.getExamTasks().size() + 1);
                examPracticalTaskRepository.save(et);
            });
        }
        ra.addFlashAttribute("success", "Đã thêm bài thực hành vào đề!");
        return "redirect:/certbank/exams/" + id + "/builder";
    }

    @PostMapping("/{id}/tasks/remove/{tId}")
    @Transactional
    public String removeTaskFromExam(@PathVariable Long id, @PathVariable Long tId, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";
        CertExam exam = examRepository.findById(id).orElse(null);
        if (exam == null || !user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa đề thi này.");
            return "redirect:/certbank/exams";
        }
        try {
            examPracticalTaskRepository.deleteByExamIdAndTaskId(id, tId);
            ra.addFlashAttribute("success", "Đã xóa bài thực hành khỏi đề!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi xóa bài thực hành khỏi đề: " + e.getMessage());
        }
        return "redirect:/certbank/exams/" + id + "/builder";
    }

    @PostMapping("/{id}/status")
    public String updateStatus(@PathVariable Long id, @RequestParam String status, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        CertExam exam = examRepository.findById(id).orElseThrow();
        if (!user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền thay đổi trạng thái đề thi này.");
            return "redirect:/certbank/exams";
        }
        if (user.isAdmin()) {
            exam.setStatus(status);
            if (CertConstants.EXAM_PUBLISHED.equals(status)) {
                exam.setPublishedAt(LocalDateTime.now());
            }
            examRepository.save(exam);
            ra.addFlashAttribute("success", "Đã cập nhật trạng thái đề thi thành: " + exam.getStatusLabel());
        } else if (user.isInstructor()) {
            // Giảng viên gửi duyệt
            exam.setStatus(CertConstants.EXAM_REVIEW);
            examRepository.save(exam);
            ra.addFlashAttribute("success", "Đã gửi đề thi lên Quản trị viên kiểm duyệt!");
        }
        return "redirect:/certbank/exams";
    }

    @GetMapping("/{id}/results")
    public String examResults(@PathVariable Long id, Model model, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        CertExam exam = examRepository.findById(id).orElseThrow();
        if (!user.canModify(exam.getCreatedBy())) {
            ra.addFlashAttribute("error", "Bạn không có quyền xem kết quả đề thi này.");
            return "redirect:/certbank/exams";
        }
        List<ExamAttempt> attempts = attemptRepository.findByExamIdOrderByStartedAtDesc(id);

        long totalAttempts = attempts.size();
        long passedCount = attempts.stream().filter(a -> Boolean.TRUE.equals(a.getPassed())).count();
        double passRate = totalAttempts > 0 ? (passedCount * 100.0 / totalAttempts) : 0.0;
        double avgScore = attempts.stream()
                .filter(a -> a.getTotalScore() != null)
                .mapToDouble(a -> a.getTotalScore().doubleValue())
                .average()
                .orElse(0.0);
        double maxScoreAchieved = attempts.stream()
                .filter(a -> a.getTotalScore() != null)
                .mapToDouble(a -> a.getTotalScore().doubleValue())
                .max()
                .orElse(0.0);

        model.addAttribute("exam", exam);
        model.addAttribute("attempts", attempts);
        model.addAttribute("totalAttempts", totalAttempts);
        model.addAttribute("passedCount", passedCount);
        model.addAttribute("passRate", Math.round(passRate * 10.0) / 10.0);
        model.addAttribute("avgScore", Math.round(avgScore * 100.0) / 100.0);
        model.addAttribute("maxScoreAchieved", Math.round(maxScoreAchieved * 100.0) / 100.0);
        model.addAttribute("user", user);
        model.addAttribute("activeNav", "cert-exams");
        model.addAttribute("pageTitle", "Kết quả làm bài: " + exam.getTitle() + " | TechEdu");

        return "certbank/exams/results";
    }
}
