package com.ngoquanghieu.itlearning.practice.controller;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.grading.OfficeGradingDispatcherService;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.practice.entity.GradingResult;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.practice.entity.PracticeWrongQuestion;
import com.ngoquanghieu.itlearning.practice.repository.GradingResultRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeWrongQuestionRepository;
import com.ngoquanghieu.itlearning.typing.repository.TypingTestResultRepository;
import com.ngoquanghieu.itlearning.practice.service.OfficePracticeEvaluationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.math.BigDecimal;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.nio.charset.StandardCharsets;
import java.time.Duration;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import java.util.*;

/**
 * REST API cho "Trung tâm luyện tập" (Thực hành Word, Excel, PowerPoint, Gõ phím 10 ngón, AI Practice).
 * Tái sử dụng hoàn toàn PracticalTaskRepository, OfficeGradingDispatcherService,
 * OfficePracticeEvaluationService, TypingTestResultRepository và Python RAG Service.
 * Chuẩn hóa toàn bộ điểm hiển thị sang thang điểm 10.
 */
@RestController
@RequestMapping("/api/web/practice")
public class WebPracticeHubApiController {

    @Autowired private PracticalTaskRepository practicalTaskRepository;
    @Autowired private GradingResultRepository gradingResultRepository;
    @Autowired private PracticeSubmissionRepository practiceSubmissionRepository;
    @Autowired private TypingTestResultRepository typingTestResultRepository;
    @Autowired private StudentAnswerRepository studentAnswerRepository;
    @Autowired private BankQuestionRepository bankQuestionRepository;
    @Autowired private PracticeWrongQuestionRepository practiceWrongQuestionRepository;
    @Autowired(required = false) private OfficeGradingDispatcherService officeGradingDispatcherService;
    @Autowired(required = false) private OfficePracticeEvaluationService officePracticeEvaluationService;

    @Value("${ai.python.base-url:http://localhost:8000}")
    private String pythonBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private double toScale10(Double score, Double maxScore) {
        if (score == null) return 0.0;
        double max = (maxScore != null && maxScore > 0) ? maxScore : (score > 10.0 ? 100.0 : 10.0);
        double normalized = max > 10.0 ? (score * 10.0 / max) : score;
        return Math.round(Math.max(0.0, Math.min(10.0, normalized)) * 10.0) / 10.0;
    }

    private String normalizeSkillKey(PracticalTask task) {
        String code = task.getSubject() != null && task.getSubject().getCode() != null
                ? task.getSubject().getCode().toUpperCase() : "";
        String name = task.getSubject() != null && task.getSubject().getName() != null
                ? task.getSubject().getName().toLowerCase() : "";
        String title = task.getTitle() != null ? task.getTitle().toLowerCase() : "";
        if (code.contains("WORD") || name.contains("word") || title.contains("word")) return "WORD";
        if (code.contains("EXCEL") || name.contains("excel") || title.contains("excel")) return "EXCEL";
        if (code.contains("PPT") || code.contains("POWERPOINT") || name.contains("powerpoint") || title.contains("powerpoint") || title.contains("slide")) return "POWERPOINT";
        return "WORD";
    }

    private String inferDifficulty(PracticalTask task) {
        int dur = task.getDuration() != null ? task.getDuration() : 30;
        int criteriaCount = task.getCriteria() != null ? task.getCriteria().size() : 0;
        if (dur >= 45 || criteriaCount >= 8) return "HARD";
        if (dur >= 25 || criteriaCount >= 5) return "MEDIUM";
        return "EASY";
    }

    private Map<String, Object> toTaskSummaryDto(PracticalTask task, Double bestScore10, int attempts) {
        String skill = normalizeSkillKey(task);
        String difficulty = inferDifficulty(task);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", task.getId());
        m.put("title", task.getTitle());
        m.put("skill", skill);
        m.put("subjectName", task.getSubject() != null ? task.getSubject().getName() : skill);
        m.put("difficulty", difficulty);
        m.put("difficultyLabel", "EASY".equals(difficulty) ? "Cơ bản" : "MEDIUM".equals(difficulty) ? "Trung bình" : "Nâng cao");
        m.put("description", task.getDescription() != null ? task.getDescription() : "");
        m.put("estimatedMinutes", task.getDuration() != null ? task.getDuration() : 30);
        m.put("criteriaCount", task.getCriteria() != null ? task.getCriteria().size() : 0);
        m.put("hasTemplate", task.getTemplateFile() != null && !task.getTemplateFile().isBlank());
        m.put("hasInstructionPdf", task.getInstructionFile() != null && !task.getInstructionFile().isBlank());
        m.put("completed", bestScore10 != null && bestScore10 >= 5.0);
        m.put("attempted", attempts > 0);
        m.put("attemptCount", attempts);
        m.put("bestScore10", bestScore10);
        return m;
    }

    // ==================== 1. PRACTICE CENTER HUB ====================

    @GetMapping("/hub")
    public ResponseEntity<Map<String, Object>> getPracticeCenterHub(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<PracticalTask> allTasks = practicalTaskRepository.findAll().stream()
                .filter(t -> CertConstants.CONTENT_ACTIVE.equalsIgnoreCase(t.getStatus()) || t.getStatus() == null)
                .filter(t -> !"ASSESSMENT".equalsIgnoreCase(t.getUsageScope()))
                .sorted((a, b) -> Long.compare(b.getId(), a.getId()))
                .toList();

        List<GradingResult> userResults = gradingResultRepository.findByUserIdOrderByGradedAtDesc(userId);
        Map<Long, Double> bestScoreByTask = new HashMap<>();
        Map<Long, Integer> attemptsByTask = new HashMap<>();
        for (GradingResult gr : userResults) {
            if (gr.getLessonId() == null) continue;
            long key = Math.abs(gr.getLessonId());
            double s10 = toScale10(gr.getScore(), gr.getMaxPossibleScore());
            bestScoreByTask.merge(key, s10, Math::max);
            attemptsByTask.merge(key, 1, Integer::sum);
        }

        List<Map<String, Object>> taskDtos = new ArrayList<>();
        Map<String, Integer> skillTotals = new LinkedHashMap<>();
        Map<String, Integer> skillCompleted = new LinkedHashMap<>();
        skillTotals.put("WORD", 0);
        skillTotals.put("EXCEL", 0);
        skillTotals.put("POWERPOINT", 0);
        skillCompleted.put("WORD", 0);
        skillCompleted.put("EXCEL", 0);
        skillCompleted.put("POWERPOINT", 0);

        for (PracticalTask task : allTasks) {
            String skill = normalizeSkillKey(task);
            Double best = bestScoreByTask.get(task.getId());
            int attempts = attemptsByTask.getOrDefault(task.getId(), 0);
            taskDtos.add(toTaskSummaryDto(task, best, attempts));
            skillTotals.merge(skill, 1, Integer::sum);
            if (best != null && best >= 5.0) {
                skillCompleted.merge(skill, 1, Integer::sum);
            }
        }

        long typingCount = typingTestResultRepository.countByUserId(userId);
        Integer maxWpm = typingTestResultRepository.findMaxWpmByUserId(userId);
        int bestWpm = maxWpm != null ? maxWpm : 0;

        int totalPracticed = userResults.size() + (int) typingCount;
        long completedPractical = userResults.stream()
                .filter(r -> Boolean.TRUE.equals(r.getIsPassed()) || toScale10(r.getScore(), r.getMaxPossibleScore()) >= 5.0)
                .count();
        double avgScore10 = userResults.isEmpty() ? 0.0
                : Math.round(userResults.stream()
                        .mapToDouble(r -> toScale10(r.getScore(), r.getMaxPossibleScore()))
                        .average().orElse(0.0) * 10.0) / 10.0;

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalPracticed", totalPracticed);
        stats.put("completedCount", completedPractical);
        stats.put("averageScore10", avgScore10);
        stats.put("bestTypingWpm", bestWpm);
        stats.put("typingSessionsCount", typingCount);
        stats.put("wrongQuestionCount", countUnmasteredWrongQuestions(userId));

        List<Map<String, Object>> skills = List.of(
                Map.of("key", "WORD", "title", "Thực hành Microsoft Word", "description", "Soạn thảo văn bản, định dạng, bảng biểu, mục lục và trình bày tài liệu.", "totalTasks", skillTotals.get("WORD"), "completedTasks", skillCompleted.get("WORD")),
                Map.of("key", "EXCEL", "title", "Thực hành Microsoft Excel", "description", "Công thức, hàm tra cứu, thống kê dữ liệu, biểu đồ và tổng hợp bảng tính.", "totalTasks", skillTotals.get("EXCEL"), "completedTasks", skillCompleted.get("EXCEL")),
                Map.of("key", "POWERPOINT", "title", "Thực hành Microsoft PowerPoint", "description", "Thiết kế slide thuyết trình, bố cục, hiệu ứng và trình chiếu chuyên nghiệp.", "totalTasks", skillTotals.get("POWERPOINT"), "completedTasks", skillCompleted.get("POWERPOINT")),
                Map.of("key", "TYPING", "title", "Luyện gõ phím 10 ngón", "description", "Rèn luyện tốc độ gõ phím (WPM) và độ chính xác theo thời gian thực.", "totalTasks", (int) typingCount, "completedTasks", bestWpm)
        );

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("stats", stats);
        res.put("skills", skills);
        res.put("tasks", taskDtos);
        return ResponseEntity.ok(res);
    }

    // ==================== 2. PRACTICAL TASK DETAIL ====================

    @GetMapping("/tasks/{id}")
    public ResponseEntity<Map<String, Object>> getTaskDetail(@PathVariable Long id, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<PracticalTask> opt = practicalTaskRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");

        PracticalTask task = opt.get();
        List<Map<String, Object>> criteriaList = (task.getCriteria() != null ? task.getCriteria() : List.<GradingCriteria>of())
                .stream()
                .map(c -> {
                    Map<String, Object> cm = new LinkedHashMap<>();
                    cm.put("id", c.getId());
                    cm.put("name", c.getName());
                    cm.put("description", c.getDescription());
                    cm.put("score10", toScale10(c.getScore(), task.getMaxScore()));
                    cm.put("orderIndex", c.getOrderIndex());
                    return cm;
                }).toList();

        List<GradingResult> history = gradingResultRepository.findByUserIdOrderByGradedAtDesc(userId).stream()
                .filter(gr -> gr.getLessonId() != null && Math.abs(gr.getLessonId()) == id)
                .limit(10)
                .toList();

        List<Map<String, Object>> historyDtos = history.stream().map(gr -> {
            Map<String, Object> hm = new LinkedHashMap<>();
            hm.put("id", gr.getId());
            hm.put("score10", toScale10(gr.getScore(), gr.getMaxPossibleScore()));
            hm.put("passed", Boolean.TRUE.equals(gr.getIsPassed()) || toScale10(gr.getScore(), gr.getMaxPossibleScore()) >= 5.0);
            hm.put("summary", gr.getSummary());
            hm.put("gradedAt", gr.getGradedAt());
            return hm;
        }).toList();

        String skill = normalizeSkillKey(task);
        Map<String, Object> taskDto = new LinkedHashMap<>();
        taskDto.put("id", task.getId());
        taskDto.put("title", task.getTitle());
        taskDto.put("skill", skill);
        taskDto.put("subjectName", task.getSubject() != null ? task.getSubject().getName() : skill);
        taskDto.put("difficulty", inferDifficulty(task));
        taskDto.put("description", task.getDescription());
        taskDto.put("instructionText", task.getInstructionText());
        taskDto.put("instructionFileName", task.getInstructionFileName());
        taskDto.put("instructionFileUrl", task.getInstructionFile() != null && !task.getInstructionFile().isBlank()
                ? "/api/web/certbank/files/task/" + task.getId() + "/instruction" : null);
        taskDto.put("templateFileName", task.getTemplateFileName());
        taskDto.put("templateFileUrl", task.getTemplateFile() != null && !task.getTemplateFile().isBlank()
                ? "/api/web/certbank/files/task/" + task.getId() + "/template" : null);
        taskDto.put("estimatedMinutes", task.getDuration() != null ? task.getDuration() : 30);
        taskDto.put("maxAttempts", task.getMaxAttempts());
        taskDto.put("openAt", task.getOpenAt());
        taskDto.put("closeAt", task.getCloseAt());
        taskDto.put("gradingMethod", task.getGradingMethod());
        taskDto.put("attemptsUsed", historyDtos.size());
        taskDto.put("maxScore10", 10.0);
        taskDto.put("criteria", criteriaList);
        taskDto.put("acceptedExtensions", "WORD".equals(skill) ? ".docx" : "EXCEL".equals(skill) ? ".xlsx" : ".pptx");

        return ResponseEntity.ok(Map.of(
                "success", true,
                "task", taskDto,
                "history", historyDtos
        ));
    }

    // ==================== 3. SUBMIT & GRADE PRACTICAL TASK (SCALE 10) ====================

    @PostMapping(value = "/tasks/{id}/submit", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> submitPracticalTask(
            @PathVariable Long id,
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        if (file == null || file.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp bài làm để nộp.");
        }
        if (file.getSize() > 15L * 1024 * 1024) {
            return WebApiHelper.badRequest("Tệp tải lên vượt quá giới hạn 15MB.");
        }

        Optional<PracticalTask> opt = practicalTaskRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài thực hành.");
        PracticalTask task = opt.get();

        LocalDateTime now = LocalDateTime.now();
        if (task.getOpenAt() != null && now.isBefore(task.getOpenAt())) {
            return WebApiHelper.badRequest("Bài thực hành chưa đến thời gian mở.");
        }
        if (task.getCloseAt() != null && now.isAfter(task.getCloseAt())) {
            return WebApiHelper.badRequest("Bài thực hành đã hết hạn nộp bài.");
        }
        if (task.getMaxAttempts() != null && task.getMaxAttempts() > 0) {
            long used = practiceSubmissionRepository.findByUserIdOrderBySubmittedAtDesc(userId).stream()
                    .filter(s -> s.getLessonId() != null && s.getLessonId() == -id)
                    .count();
            if (used >= task.getMaxAttempts()) {
                return WebApiHelper.badRequest("Bạn đã sử dụng hết " + task.getMaxAttempts() + " lượt làm bài.");
            }
        }

        String skillKey = normalizeSkillKey(task);
        String originalNameCheck = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
        String requiredExt = "WORD".equals(skillKey) ? ".docx" : "EXCEL".equals(skillKey) ? ".xlsx" : ".pptx";
        if (!originalNameCheck.endsWith(requiredExt)) {
            return WebApiHelper.badRequest("Bài thực hành " + skillKey + " chỉ nhận tệp định dạng " + requiredExt.toUpperCase() + ".");
        }

        try {
            String originalName = file.getOriginalFilename() != null ? file.getOriginalFilename() : ("submission" + requiredExt);
            byte[] fileBytes = file.getBytes();

            double score10 = 0.0;
            String summary = "";
            String gradingStatus = "AUTO_GRADED";
            int needsReviewCount = 0;
            int passedCount = 0;
            int partialCount = 0;
            int failedCount = 0;
            List<Map<String, Object>> criteriaFeedback = new ArrayList<>();
            List<String> suggestions = new ArrayList<>();

            if (officeGradingDispatcherService != null && task.getCriteria() != null && !task.getCriteria().isEmpty()) {
                TaskSubmission tempSub = new TaskSubmission();
                tempSub.setTask(task);
                tempSub.setExamScore(new BigDecimal("10.00"));
                OfficeGradingDispatcherService.EvaluationSummary eval =
                        officeGradingDispatcherService.gradeSubmission(tempSub, fileBytes);

                score10 = eval.scaledScore != null
                        ? Math.round(eval.scaledScore.doubleValue() * 10.0) / 10.0
                        : 0.0;
                summary = eval.summaryText;
                gradingStatus = eval.gradingStatus;
                needsReviewCount = eval.needsReviewCount;
                for (SubmissionGradingResult r : eval.results) {
                    String st = r.getStatus() != null ? r.getStatus() : (Boolean.TRUE.equals(r.getPassed()) ? "PASSED" : "FAILED");
                    if ("PASSED".equals(st)) passedCount++;
                    else if ("PARTIAL".equals(st)) partialCount++;
                    else if ("FAILED".equals(st)) failedCount++;

                    Map<String, Object> cm = new LinkedHashMap<>();
                    cm.put("name", r.getCriteriaName());
                    cm.put("criterionType", r.getCriterionType());
                    cm.put("status", st);
                    cm.put("passed", Boolean.TRUE.equals(r.getPassed()));
                    cm.put("expectedValue", r.getExpectedValue());
                    cm.put("actualValue", r.getActualValue());
                    cm.put("earnedScore10", toScale10(r.getScoreEarned() != null ? r.getScoreEarned().doubleValue() : 0.0,
                            eval.rawMaxScore != null ? eval.rawMaxScore.doubleValue() : 10.0));
                    cm.put("maxScore10", toScale10(r.getMaxScore() != null ? r.getMaxScore().doubleValue() : 0.0,
                            eval.rawMaxScore != null ? eval.rawMaxScore.doubleValue() : 10.0));
                    cm.put("message", r.getFeedback());
                    cm.put("remediationGuide", r.getRemediationGuide());
                    criteriaFeedback.add(cm);
                    if (!Boolean.TRUE.equals(r.getPassed())) {
                        String guide = r.getRemediationGuide() != null && !r.getRemediationGuide().isBlank()
                                ? r.getRemediationGuide() : r.getFeedback();
                        if (guide != null && !guide.isBlank()) {
                            suggestions.add("Mục \"" + r.getCriteriaName() + "\": " + guide);
                        }
                    }
                }
            } else if (officePracticeEvaluationService != null) {
                OfficePracticeEvaluationService.EvaluationResult eval =
                        officePracticeEvaluationService.evaluateFileBytes(fileBytes, originalName);
                double s = eval.getScore();
                score10 = toScale10(s, s > 10.0 ? 100.0 : 10.0);
                summary = eval.getSummary() != null ? eval.getSummary() : "Đã chấm bài thành công.";
                if (eval.getWarnings() != null) {
                    suggestions.addAll(eval.getWarnings());
                }
            }

            if (suggestions.isEmpty()) {
                suggestions.add(score10 >= 8.0
                        ? "Bài làm rất tốt! Bạn có thể thử sức với các bài thực hành nâng cao hơn."
                        : "Kiểm tra lại định dạng, công thức hoặc bố cục theo từng yêu cầu trong đề bài và nộp lại để cải thiện điểm.");
            }

            PracticeSubmission sub = new PracticeSubmission();
            sub.setUserId(userId);
            sub.setLessonId(-id);
            sub.setOriginalFileName(originalName);
            sub.setStoredFilePath(originalName);
            sub.setFileType(normalizeSkillKey(task));
            sub.setTotalScore(score10);
            sub.setIsPassed(score10 >= 5.0);
            sub.setSubmittedAt(LocalDateTime.now());
            PracticeSubmission savedSub = practiceSubmissionRepository.save(sub);

            GradingResult gr = new GradingResult();
            gr.setSubmissionId(savedSub.getId());
            gr.setUserId(userId);
            gr.setLessonId(-id);
            gr.setScore(score10);
            gr.setMaxPossibleScore(10.0);
            gr.setIsPassed(score10 >= 5.0);
            gr.setSummary(summary);
            gr.setGradedAt(LocalDateTime.now());
            gradingResultRepository.save(gr);

            Map<String, Object> result = new LinkedHashMap<>();
            result.put("success", true);
            result.put("score10", score10);
            result.put("maxScore10", 10.0);
            result.put("passed", score10 >= 5.0);
            result.put("gradingStatus", gradingStatus);
            result.put("needsReviewCount", needsReviewCount);
            result.put("passedCount", passedCount);
            result.put("partialCount", partialCount);
            result.put("failedCount", failedCount);
            result.put("aiFeedback", summary);
            result.put("criteriaResults", criteriaFeedback);
            result.put("suggestions", suggestions);
            result.put("gradedAt", gr.getGradedAt());
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Không thể chấm tệp bài làm: " + e.getMessage());
        }
    }

    // ==================== 4. AI SMART PRACTICE GENERATION & PDF PROXY ====================

    @PostMapping("/ai/generate")
    public ResponseEntity<Map<String, Object>> generateAiPractice(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        String topic = body.get("topic") != null ? body.get("topic").toString().trim() : "Microsoft Word";
        String knowledge = body.get("knowledge") != null ? body.get("knowledge").toString().trim() : "Kỹ năng cơ bản";
        String difficulty = body.get("difficulty") != null ? body.get("difficulty").toString().trim() : "Trung bình";
        String duration = body.get("duration") != null ? body.get("duration").toString().trim() : "30 phút";
        String extraNotes = body.get("extraNotes") != null ? body.get("extraNotes").toString().trim() : "";

        String prompt = "Hãy tạo bài tập thực hành " + topic
                + " về nội dung: " + knowledge
                + ". Mức độ khó: " + difficulty
                + ". Thời gian thực hành dự kiến: " + duration + "."
                + (!extraNotes.isEmpty() ? " Yêu cầu bổ sung: " + extraNotes : "");

        try {
            String base = pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000";
            String payload = objectMapper.writeValueAsString(Map.of("question", prompt));
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/rag/ask"))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "application/json")
                    .POST(HttpRequest.BodyPublishers.ofString(payload, StandardCharsets.UTF_8))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                return WebApiHelper.badRequest("Dịch vụ AI hiện không phản hồi (HTTP " + resp.statusCode() + ").");
            }
            Map<String, Object> raw = objectMapper.readValue(resp.body(), new TypeReference<>() {});
            Object exObj = raw.get("exercise");
            String exerciseId = null;
            String exerciseTitle = "Bài thực hành " + topic + " — " + knowledge;
            if (exObj instanceof Map<?, ?> em) {
                if (em.get("id") != null) exerciseId = String.valueOf(em.get("id"));
                if (em.get("title") != null) exerciseTitle = String.valueOf(em.get("title"));
            }

            Map<String, Object> out = new LinkedHashMap<>();
            out.put("success", true);
            out.put("answer", raw.getOrDefault("answer", ""));
            out.put("exercise", exObj);
            out.put("exerciseId", exerciseId);
            out.put("exerciseTitle", exerciseTitle);
            out.put("pdfUrl", exerciseId != null ? "/api/web/practice/ai/" + exerciseId + "/pdf" : null);
            out.put("sources", raw.getOrDefault("sources", List.of()));
            return ResponseEntity.ok(out);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Không thể kết nối tới dịch vụ AI RAG để tạo bài tập thực hành. Vui lòng kiểm tra ai-rag-service đang chạy.");
        }
    }

    @GetMapping("/ai/{exerciseId}/pdf")
    public ResponseEntity<byte[]> proxyAiExercisePdf(@PathVariable String exerciseId, HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).build();
        }
        try {
            String base = pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/rag/exercise/" + exerciseId + "/pdf"))
                    .timeout(Duration.ofSeconds(15))
                    .GET()
                    .build();
            HttpResponse<byte[]> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofByteArray());
            if (resp.statusCode() != 200) {
                return ResponseEntity.status(resp.statusCode()).build();
            }
            return ResponseEntity.ok()
                    .contentType(MediaType.APPLICATION_PDF)
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"BaiTapThucHanh_" + exerciseId + ".pdf\"")
                    .body(resp.body());
        } catch (Exception e) {
            return ResponseEntity.status(HttpStatus.BAD_GATEWAY).build();
        }
    }

    @PostMapping(value = "/ai/{exerciseId}/grade", consumes = MediaType.MULTIPART_FORM_DATA_VALUE)
    public ResponseEntity<Map<String, Object>> gradeAiExercise(
            @PathVariable String exerciseId,
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (file == null || file.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp bài làm để chấm.");
        }
        if (file.getSize() > 15L * 1024 * 1024) {
            return WebApiHelper.badRequest("Tệp vượt quá giới hạn 15MB.");
        }

        try {
            String base = pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000";
            String boundary = "----TechEduBoundary" + System.currentTimeMillis();
            String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "submission.docx";
            byte[] fileBytes = file.getBytes();

            byte[] headerBytes = ("--" + boundary + "\r\n"
                    + "Content-Disposition: form-data; name=\"file\"; filename=\"" + filename.replace("\"", "") + "\"\r\n"
                    + "Content-Type: application/octet-stream\r\n\r\n").getBytes(StandardCharsets.UTF_8);
            byte[] footerBytes = ("\r\n--" + boundary + "--\r\n").getBytes(StandardCharsets.UTF_8);

            byte[] multipartBody = new byte[headerBytes.length + fileBytes.length + footerBytes.length];
            System.arraycopy(headerBytes, 0, multipartBody, 0, headerBytes.length);
            System.arraycopy(fileBytes, 0, multipartBody, headerBytes.length, fileBytes.length);
            System.arraycopy(footerBytes, 0, multipartBody, headerBytes.length + fileBytes.length, footerBytes.length);

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(base + "/api/rag/exercise/" + exerciseId + "/grade"))
                    .timeout(Duration.ofSeconds(60))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .POST(HttpRequest.BodyPublishers.ofByteArray(multipartBody))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() != 200) {
                return WebApiHelper.badRequest("Không thể chấm bài AI (HTTP " + resp.statusCode() + ").");
            }
            Map<String, Object> raw = objectMapper.readValue(resp.body(), new TypeReference<>() {});
            Object rawScore = raw.get("score");
            double s = rawScore instanceof Number n ? n.doubleValue() : 0.0;
            double score10 = toScale10(s, s > 10.0 ? 100.0 : 10.0);
            raw.put("score10", score10);
            raw.put("maxScore10", 10.0);
            return ResponseEntity.ok(raw);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Không thể kết nối dịch vụ AI để chấm bài: " + e.getMessage());
        }
    }

    // ==================== 5. WRONG-QUESTION REVIEW (FROM ASSESSMENTS) ====================

    private String normalizeReviewText(String input) {
        if (input == null) return "";
        return input.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }

    private int countUnmasteredWrongQuestions(Long userId) {
        List<StudentAnswer> wrongAnswers = studentAnswerRepository.findWrongAnswersByStudentId(userId);
        if (wrongAnswers.isEmpty()) return 0;

        Map<Long, LocalDateTime> latestWrongByQuestion = new HashMap<>();
        for (StudentAnswer sa : wrongAnswers) {
            if (sa.getQuestion() == null || sa.getQuestion().getId() == null) continue;
            LocalDateTime submittedAt = sa.getAttempt() != null ? sa.getAttempt().getSubmittedAt() : null;
            if (submittedAt == null) continue;
            latestWrongByQuestion.merge(sa.getQuestion().getId(), submittedAt,
                    (a, b) -> a.isAfter(b) ? a : b);
        }

        Map<Long, PracticeWrongQuestion> reviewMap = new HashMap<>();
        for (PracticeWrongQuestion pwq : practiceWrongQuestionRepository.findByUserIdOrderByLastWrongAtDesc(userId)) {
            reviewMap.put(pwq.getQuestionId(), pwq);
        }

        int unmastered = 0;
        for (Map.Entry<Long, LocalDateTime> entry : latestWrongByQuestion.entrySet()) {
            PracticeWrongQuestion pwq = reviewMap.get(entry.getKey());
            boolean isMastered = pwq != null
                    && Boolean.TRUE.equals(pwq.getMastered())
                    && pwq.getMasteredAt() != null
                    && !entry.getValue().isAfter(pwq.getMasteredAt());
            if (!isMastered) unmastered++;
        }
        return unmastered;
    }

    @GetMapping("/wrong-questions")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getWrongQuestions(
            @RequestParam(required = false) Long subjectId,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        try {
            List<StudentAnswer> wrongAnswers = studentAnswerRepository.findWrongAnswersByStudentId(userId);
            Map<Long, PracticeWrongQuestion> reviewMap = new HashMap<>();
            for (PracticeWrongQuestion pwq : practiceWrongQuestionRepository.findByUserIdOrderByLastWrongAtDesc(userId)) {
                reviewMap.put(pwq.getQuestionId(), pwq);
            }

            Map<Long, BankQuestion> questionMap = new LinkedHashMap<>();
            Map<Long, Integer> wrongCountMap = new HashMap<>();
            Map<Long, LocalDateTime> lastWrongAtMap = new HashMap<>();
            Map<Long, String> lastExamTitleMap = new HashMap<>();

            for (StudentAnswer sa : wrongAnswers) {
                BankQuestion q = sa.getQuestion();
                if (q == null || q.getId() == null) continue;
                Long qId = q.getId();
                questionMap.putIfAbsent(qId, q);
                wrongCountMap.merge(qId, 1, Integer::sum);

                LocalDateTime submittedAt = sa.getAttempt() != null ? sa.getAttempt().getSubmittedAt() : null;
                if (submittedAt != null) {
                    LocalDateTime prev = lastWrongAtMap.get(qId);
                    if (prev == null || submittedAt.isAfter(prev)) {
                        lastWrongAtMap.put(qId, submittedAt);
                        if (sa.getAttempt() != null && sa.getAttempt().getExam() != null) {
                            lastExamTitleMap.put(qId, sa.getAttempt().getExam().getTitle());
                        }
                    }
                }
            }

            Map<Long, String> subjectOptionsMap = new LinkedHashMap<>();
            List<Map<String, Object>> items = new ArrayList<>();
            int masteredCount = 0;
            int unmasteredCount = 0;

            for (Map.Entry<Long, BankQuestion> entry : questionMap.entrySet()) {
                Long qId = entry.getKey();
                BankQuestion q = entry.getValue();
                Long qSubjectId = q.getSubject() != null ? q.getSubject().getId() : null;
                String qSubjectName = q.getSubject() != null ? q.getSubject().getName() : "Chung";
                if (qSubjectId != null) {
                    subjectOptionsMap.putIfAbsent(qSubjectId, qSubjectName);
                }

                if (subjectId != null && !subjectId.equals(qSubjectId)) {
                    continue;
                }

                LocalDateTime lastWrongAt = lastWrongAtMap.get(qId);
                PracticeWrongQuestion pwq = reviewMap.get(qId);
                boolean isMastered = pwq != null
                        && Boolean.TRUE.equals(pwq.getMastered())
                        && pwq.getMasteredAt() != null
                        && (lastWrongAt == null || !lastWrongAt.isAfter(pwq.getMasteredAt()));

                if (isMastered) masteredCount++;
                else unmasteredCount++;

                Map<String, Object> dto = new LinkedHashMap<>();
                dto.put("questionId", qId);
                dto.put("content", q.getContent());
                dto.put("type", q.getType());
                dto.put("typeLabel", q.getTypeLabel());
                dto.put("difficulty", q.getDifficulty());
                dto.put("difficultyLabel", q.getDifficultyLabel());
                dto.put("subjectId", qSubjectId);
                dto.put("subjectName", qSubjectName);
                dto.put("topicName", q.getTopic() != null ? q.getTopic().getName() : null);
                dto.put("wrongCount", wrongCountMap.getOrDefault(qId, 1));
                dto.put("lastWrongAt", lastWrongAt);
                dto.put("examTitle", lastExamTitleMap.getOrDefault(qId, "Đánh giá năng lực"));
                dto.put("mastered", isMastered);

                List<Map<String, Object>> opts = new ArrayList<>();
                if (q.getOptions() != null) {
                    for (QuestionOption o : q.getOptions()) {
                        Map<String, Object> om = new LinkedHashMap<>();
                        om.put("id", o.getId());
                        om.put("content", o.getContent());
                        om.put("optionOrder", o.getOptionOrder());
                        opts.add(om);
                    }
                }
                dto.put("options", opts);

                if (CertConstants.MATCHING.equalsIgnoreCase(q.getType()) && q.getMatchingPairsJson() != null && !q.getMatchingPairsJson().isBlank()) {
                    try {
                        List<Map<String, String>> pairs = objectMapper.readValue(q.getMatchingPairsJson(), new TypeReference<>() {});
                        List<String> lefts = new ArrayList<>();
                        List<String> rights = new ArrayList<>();
                        for (Map<String, String> p : pairs) {
                            lefts.add(p.getOrDefault("left", ""));
                            rights.add(p.getOrDefault("right", ""));
                        }
                        Collections.shuffle(rights);
                        dto.put("matchingLefts", lefts);
                        dto.put("matchingRights", rights);
                    } catch (Exception ignored) {
                    }
                }

                items.add(dto);
            }

            // Ưu tiên câu chưa nắm vững lên đầu, sau đó sắp xếp theo lần sai gần nhất
            items.sort((a, b) -> {
                boolean ma = Boolean.TRUE.equals(a.get("mastered"));
                boolean mb = Boolean.TRUE.equals(b.get("mastered"));
                if (ma != mb) return ma ? 1 : -1;
                LocalDateTime ta = (LocalDateTime) a.get("lastWrongAt");
                LocalDateTime tb = (LocalDateTime) b.get("lastWrongAt");
                if (ta == null && tb == null) return 0;
                if (ta == null) return 1;
                if (tb == null) return -1;
                return tb.compareTo(ta);
            });

            List<Map<String, Object>> subjects = new ArrayList<>();
            for (Map.Entry<Long, String> s : subjectOptionsMap.entrySet()) {
                subjects.add(Map.of("id", s.getKey(), "name", s.getValue()));
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("totalCount", items.size());
            res.put("unmasteredCount", unmasteredCount);
            res.put("masteredCount", masteredCount);
            res.put("subjects", subjects);
            res.put("questions", items);
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            e.printStackTrace();
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .body(Map.of("success", false, "error", "Lỗi tải danh sách câu hỏi sai: " + e.getMessage()));
        }
    }

    @PostMapping("/wrong-questions/check")
    @Transactional
    public ResponseEntity<Map<String, Object>> checkWrongQuestion(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Object qIdObj = body != null ? body.get("questionId") : null;
        if (qIdObj == null) return WebApiHelper.badRequest("Thiếu mã câu hỏi.");
        Long questionId = Long.valueOf(String.valueOf(qIdObj));

        Optional<BankQuestion> opt = bankQuestionRepository.findById(questionId);
        if (opt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy câu hỏi.");
        BankQuestion q = opt.get();

        boolean isCorrect = false;
        String qType = q.getType() != null ? q.getType() : CertConstants.SINGLE_CHOICE;
        String answerText = body.get("answerText") != null ? String.valueOf(body.get("answerText")) : "";

        if (CertConstants.FILL_IN_BLANK.equalsIgnoreCase(qType)) {
            String studentAns = normalizeReviewText(answerText);
            if (!studentAns.isEmpty() && q.getCorrectTextAnswer() != null) {
                for (String acceptable : q.getCorrectTextAnswer().split("\\|")) {
                    if (studentAns.equals(normalizeReviewText(acceptable))) {
                        isCorrect = true;
                        break;
                    }
                }
            }
        } else if (CertConstants.MATCHING.equalsIgnoreCase(qType)) {
            if (q.getMatchingPairsJson() != null && !q.getMatchingPairsJson().isBlank() && !answerText.isBlank()) {
                try {
                    List<Map<String, String>> expectedPairs = objectMapper.readValue(q.getMatchingPairsJson(), new TypeReference<>() {});
                    Map<String, String> studentMap = objectMapper.readValue(answerText, new TypeReference<>() {});
                    isCorrect = !expectedPairs.isEmpty() && studentMap.size() >= expectedPairs.size();
                    if (isCorrect) {
                        for (Map<String, String> pair : expectedPairs) {
                            String left = pair.getOrDefault("left", "").trim();
                            String expectedRight = normalizeReviewText(pair.getOrDefault("right", ""));
                            String actualRight = normalizeReviewText(studentMap.getOrDefault(left, ""));
                            if (expectedRight.isEmpty() || !expectedRight.equals(actualRight)) {
                                isCorrect = false;
                                break;
                            }
                        }
                    }
                } catch (Exception e) {
                    isCorrect = false;
                }
            }
        } else {
            Set<Long> selectedIds = new TreeSet<>();
            Object selObj = body.get("selectedOptionIds");
            if (selObj instanceof Collection<?> col) {
                for (Object item : col) {
                    if (item != null) selectedIds.add(Long.valueOf(String.valueOf(item)));
                }
            }
            Set<Long> correctIds = q.getCorrectOptionIds();
            isCorrect = !correctIds.isEmpty() && selectedIds.equals(correctIds);
        }

        PracticeWrongQuestion pwq = practiceWrongQuestionRepository.findByUserIdAndQuestionId(userId, questionId)
                .orElseGet(() -> {
                    PracticeWrongQuestion created = new PracticeWrongQuestion();
                    created.setUserId(userId);
                    created.setQuestionId(questionId);
                    created.setCategory(q.getSubject() != null ? q.getSubject().getName() : "Đánh giá năng lực");
                    created.setWrongCount(1);
                    created.setLastWrongAt(LocalDateTime.now());
                    return created;
                });

        if (isCorrect) {
            pwq.setMastered(true);
            pwq.setMasteredAt(LocalDateTime.now());
        } else {
            pwq.setMastered(false);
            pwq.setWrongCount((pwq.getWrongCount() != null ? pwq.getWrongCount() : 0) + 1);
            pwq.setLastWrongAt(LocalDateTime.now());
        }
        practiceWrongQuestionRepository.save(pwq);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("isCorrect", isCorrect);
        res.put("mastered", isCorrect);
        res.put("correctOptionIds", q.getCorrectOptionIds());
        res.put("correctTextAnswer", q.getCorrectTextAnswer());
        res.put("matchingPairsJson", q.getMatchingPairsJson());
        res.put("explanation", q.getExplanation());
        return ResponseEntity.ok(res);
    }
}
