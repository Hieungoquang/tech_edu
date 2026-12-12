package com.ngoquanghieu.itlearning.certbank.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAiAnalysisRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAiAnalysis;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import java.util.*;

/**
 * Dịch vụ tích hợp AI phân tích năng lực (LLM + RAG/Qdrant) sau khi học viên hoàn thành bài đánh giá.
 * Đảm bảo:
 * - Chỉ chạy sau khi học viên đã nộp bài (GRADED).
 * - Bài giảng đề xuất luôn là bài giảng thật trong hệ thống (từ PostgreSQL).
 * - Nếu AI Service gặp lỗi hoặc chưa chạy, vẫn trả về phân tích dự phòng và không ảnh hưởng việc xem điểm.
 */
@Service
@Slf4j
public class CompetencyAiAnalysisService {

    @Autowired
    private ExamAiAnalysisRepository aiAnalysisRepository;

    @Autowired
    private StudentAnswerRepository studentAnswerRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Value("${ai.python.base-url:http://localhost:8000}")
    private String pythonBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .version(HttpClient.Version.HTTP_1_1)
            .connectTimeout(Duration.ofSeconds(6))
            .build();

    public Optional<ExamAiAnalysis> findByAttemptId(Long attemptId) {
        return aiAnalysisRepository.findByAttemptId(attemptId);
    }

    @Transactional
    public ExamAiAnalysis analyzeOrGet(ExamAttempt attempt, boolean forceRefresh) {
        if (attempt == null || attempt.isInProgress()) {
            throw new IllegalStateException("Chỉ có thể phân tích năng lực sau khi bài đánh giá đã hoàn thành.");
        }
        CertExam exam = attempt.getExam();
        if (Boolean.FALSE.equals(exam.getAllowAiExplanation())) {
            throw new IllegalStateException("Giảng viên đã tắt tính năng AI phân tích năng lực cho bài đánh giá này.");
        }

        if (!forceRefresh) {
            Optional<ExamAiAnalysis> existing = aiAnalysisRepository.findByAttemptId(attempt.getId());
            if (existing.isPresent()) {
                return existing.get();
            }
        }

        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attempt.getId());
        List<Map<String, Object>> topicBreakdown = computeTopicBreakdown(answers);
        List<Map<String, Object>> wrongQuestions = extractWrongQuestions(answers);
        List<Map<String, Object>> availableLessons = loadRealSystemLessons(exam, topicBreakdown);

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("examTitle", exam.getTitle());
        payload.put("score", attempt.getTotalScore() != null ? attempt.getTotalScore().doubleValue() : 0.0);
        payload.put("maxScore", attempt.getMaxScore() != null ? attempt.getMaxScore().doubleValue() : 10.0);
        payload.put("passScore", attempt.getPassScore() != null ? attempt.getPassScore().doubleValue() : 5.0);
        payload.put("passed", Boolean.TRUE.equals(attempt.getPassed()));
        payload.put("correctCount", attempt.getCorrectCount() != null ? attempt.getCorrectCount() : 0);
        payload.put("totalQuestions", attempt.getQuestionCount() != null ? attempt.getQuestionCount() : answers.size());
        payload.put("wrongQuestions", wrongQuestions);
        payload.put("topicBreakdown", topicBreakdown);
        payload.put("availableLessons", availableLessons);

        ExamAiAnalysis entity = aiAnalysisRepository.findByAttemptId(attempt.getId()).orElseGet(ExamAiAnalysis::new);
        entity.setAttemptId(attempt.getId());
        entity.setExamId(exam.getId());
        entity.setStudentId(attempt.getStudentId());
        entity.setUpdatedAt(LocalDateTime.now());

        try {
            String url = (pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000")
                    + "/api/rag/analyze-competency";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(40))
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(payload)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200 && resp.body() != null) {
                JsonNode root = objectMapper.readTree(resp.body());
                entity.setStatus(root.path("status").asText("COMPLETED"));
                entity.setModelUsed(root.path("modelUsed").asText("python-rag"));
                entity.setOverallFeedback(root.path("overallFeedback").asText(""));
                entity.setStrengthsJson(objectMapper.writeValueAsString(root.path("strengths")));
                entity.setWeaknessesJson(objectMapper.writeValueAsString(root.path("weaknesses")));
                entity.setMistakeExplanationsJson(objectMapper.writeValueAsString(root.path("mistakeExplanations")));
                entity.setRecommendedLessonsJson(objectMapper.writeValueAsString(root.path("recommendedLessons")));
                entity.setRecommendedPracticesJson(objectMapper.writeValueAsString(root.path("recommendedPractices")));
                entity.setStudyPlanJson(objectMapper.writeValueAsString(root.path("studyPlan")));
                entity.setRagSourcesJson(objectMapper.writeValueAsString(root.path("ragSources")));
                entity.setErrorMessage(root.hasNonNull("errorMessage") ? root.path("errorMessage").asText() : null);
                return aiAnalysisRepository.save(entity);
            }
            applyLocalFallback(entity, attempt, topicBreakdown, wrongQuestions, availableLessons,
                    "AI Service phản hồi mã lỗi HTTP " + resp.statusCode());
        } catch (Exception e) {
            log.warn("AI RAG analyze-competency unreachable/error for attempt {}: {}", attempt.getId(), e.getMessage());
            applyLocalFallback(entity, attempt, topicBreakdown, wrongQuestions, availableLessons,
                    "Dịch vụ AI RAG hiện tạm thời không khả dụng: " + e.getMessage());
        }
        return aiAnalysisRepository.save(entity);
    }

    public List<Map<String, Object>> generateQuestionsViaAi(String topic, Long lessonId, int numQuestions, String difficulty, List<String> questionTypes) {
        try {
            Map<String, Object> body = new LinkedHashMap<>();
            body.put("topic", topic);
            body.put("lessonId", lessonId);
            body.put("numQuestions", numQuestions);
            body.put("difficulty", difficulty != null ? difficulty : "MEDIUM");
            body.put("questionTypes", questionTypes != null && !questionTypes.isEmpty()
                    ? questionTypes
                    : List.of(CertConstants.SINGLE_CHOICE, CertConstants.MULTIPLE_CHOICE, CertConstants.TRUE_FALSE));

            String url = (pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000")
                    + "/api/rag/generate-assessment-questions";
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(url))
                    .header("Content-Type", "application/json")
                    .timeout(Duration.ofSeconds(45))
                    .POST(HttpRequest.BodyPublishers.ofString(objectMapper.writeValueAsString(body)))
                    .build();

            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200 && resp.body() != null) {
                JsonNode root = objectMapper.readTree(resp.body());
                JsonNode arr = root.path("questions");
                if (arr.isArray()) {
                    return objectMapper.convertValue(arr, new TypeReference<>() {});
                }
            }
        } catch (Exception e) {
            log.warn("AI generate-assessment-questions failed: {}", e.getMessage());
        }
        return List.of();
    }

    public List<Map<String, Object>> computeTopicBreakdown(List<StudentAnswer> answers) {
        Map<String, int[]> stats = new LinkedHashMap<>(); // [correct, total, blank]
        for (StudentAnswer sa : answers) {
            String topic = resolveTopicName(sa);
            int[] arr = stats.computeIfAbsent(topic, k -> new int[3]);
            arr[1]++;
            if (Boolean.TRUE.equals(sa.getIsCorrect())) arr[0]++;
            else if (!sa.isAnswered()) arr[2]++;
        }
        List<Map<String, Object>> out = new ArrayList<>();
        for (Map.Entry<String, int[]> entry : stats.entrySet()) {
            int correct = entry.getValue()[0];
            int total = entry.getValue()[1];
            int blank = entry.getValue()[2];
            double acc = total > 0 ? BigDecimal.valueOf(correct * 100.0 / total).setScale(1, RoundingMode.HALF_UP).doubleValue() : 0.0;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("topic", entry.getKey());
            m.put("correct", correct);
            m.put("wrong", total - correct - blank);
            m.put("blank", blank);
            m.put("total", total);
            m.put("accuracy", acc);
            m.put("level", acc >= 80 ? "Nắm vững" : (acc >= 50 ? "Trung bình" : "Cần cải thiện"));
            out.add(m);
        }
        return out;
    }

    private String resolveTopicName(StudentAnswer sa) {
        if (sa.getQuestion() != null) {
            if (sa.getQuestion().getTopic() != null && sa.getQuestion().getTopic().getName() != null) {
                return sa.getQuestion().getTopic().getName();
            }
            if (sa.getQuestion().getSubject() != null && sa.getQuestion().getSubject().getName() != null) {
                return sa.getQuestion().getSubject().getName();
            }
        }
        return "Kiến thức chung";
    }

    private List<Map<String, Object>> extractWrongQuestions(List<StudentAnswer> answers) {
        List<Map<String, Object>> out = new ArrayList<>();
        for (StudentAnswer sa : answers) {
            if (Boolean.TRUE.equals(sa.getIsCorrect())) continue;
            BankQuestion q = sa.getQuestion();
            if (q == null) continue;
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("questionId", q.getId());
            m.put("content", q.getContent());
            m.put("type", q.getType());
            m.put("topic", resolveTopicName(sa));
            m.put("explanation", q.getExplanation() != null ? q.getExplanation() : "");
            m.put("correctAnswer", CertConstants.FILL_IN_BLANK.equals(q.getType())
                    ? (q.getCorrectTextAnswer() != null ? q.getCorrectTextAnswer() : "")
                    : q.getCorrectLetters());
            m.put("studentAnswered", sa.isAnswered());
            out.add(m);
        }
        return out;
    }

    private List<Map<String, Object>> loadRealSystemLessons(CertExam exam, List<Map<String, Object>> topicBreakdown) {
        Map<Long, Course> courseMap = new HashMap<>();
        for (Course c : courseRepository.findAll()) {
            courseMap.put(c.getId(), c);
        }

        List<Lesson> candidates = new ArrayList<>();
        if (exam.getCourseId() != null) {
            candidates.addAll(lessonRepository.findByCourseIdOrderByOrderIndex(exam.getCourseId()));
        }
        if (candidates.size() < 10) {
            Set<Long> seen = new HashSet<>();
            for (Lesson l : candidates) seen.add(l.getId());
            for (Lesson l : lessonRepository.findByIsPublishedTrue()) {
                if (seen.add(l.getId())) candidates.add(l);
            }
        }

        // Ưu tiên bài giảng khớp tên môn học / chủ đề yếu
        String subjectKeyword = exam.getSubject() != null ? exam.getSubject().getName().toLowerCase(Locale.ROOT) : "";
        Set<String> weakKeywords = new HashSet<>();
        for (Map<String, Object> t : topicBreakdown) {
            if (((Number) t.get("accuracy")).doubleValue() < 70) {
                weakKeywords.add(String.valueOf(t.get("topic")).toLowerCase(Locale.ROOT));
            }
        }

        candidates.sort((a, b) -> {
            int scoreA = matchLessonRelevance(a, courseMap.get(a.getCourseId()), subjectKeyword, weakKeywords, exam.getCourseId());
            int scoreB = matchLessonRelevance(b, courseMap.get(b.getCourseId()), subjectKeyword, weakKeywords, exam.getCourseId());
            return Integer.compare(scoreB, scoreA);
        });

        List<Map<String, Object>> out = new ArrayList<>();
        for (Lesson l : candidates.stream().limit(15).toList()) {
            Course c = courseMap.get(l.getCourseId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("lessonId", l.getId());
            m.put("courseId", l.getCourseId());
            m.put("title", l.getTitle());
            m.put("courseTitle", c != null ? c.getTitle() : "Khóa học hệ thống");
            m.put("url", "/courses/" + l.getCourseId() + "/lessons/" + l.getId());
            out.add(m);
        }
        return out;
    }

    private int matchLessonRelevance(Lesson l, Course c, String subjectKw, Set<String> weakKws, Long examCourseId) {
        int score = 0;
        if (examCourseId != null && examCourseId.equals(l.getCourseId())) score += 5;
        String hay = ((l.getTitle() != null ? l.getTitle() : "") + " " + (c != null && c.getTitle() != null ? c.getTitle() : "")).toLowerCase(Locale.ROOT);
        if (!subjectKw.isBlank() && hay.contains(subjectKw)) score += 3;
        for (String w : weakKws) {
            if (!w.isBlank() && hay.contains(w)) score += 4;
        }
        return score;
    }

    private void applyLocalFallback(
            ExamAiAnalysis entity,
            ExamAttempt attempt,
            List<Map<String, Object>> topicBreakdown,
            List<Map<String, Object>> wrongQuestions,
            List<Map<String, Object>> availableLessons,
            String errMsg) {
        try {
            double score = attempt.getTotalScore() != null ? attempt.getTotalScore().doubleValue() : 0.0;
            double passScore = attempt.getPassScore() != null ? attempt.getPassScore().doubleValue() : 5.0;
            boolean passed = Boolean.TRUE.equals(attempt.getPassed());

            entity.setStatus("FALLBACK");
            entity.setModelUsed("local-competency-analyzer");
            entity.setErrorMessage(errMsg);
            entity.setOverallFeedback(String.format(
                    "Bạn đạt %.2f/10 điểm (%d/%d câu đúng). %s",
                    score,
                    attempt.getCorrectCount() != null ? attempt.getCorrectCount() : 0,
                    attempt.getQuestionCount() != null ? attempt.getQuestionCount() : 0,
                    passed ? "Bạn đã đạt yêu cầu năng lực của bài đánh giá này." : String.format("Bạn cần đạt tối thiểu %.2f/10 điểm; hãy ưu tiên ôn tập các chủ đề còn yếu bên dưới.", passScore)
            ));

            List<String> strengths = new ArrayList<>();
            List<String> weaknesses = new ArrayList<>();
            List<Map<String, Object>> practices = new ArrayList<>();
            for (Map<String, Object> t : topicBreakdown) {
                double acc = ((Number) t.get("accuracy")).doubleValue();
                String label = t.get("topic") + " (" + t.get("correct") + "/" + t.get("total") + " câu đúng - " + acc + "%)";
                if (acc >= 70) {
                    strengths.add(label);
                } else {
                    weaknesses.add(label);
                    Map<String, Object> p = new LinkedHashMap<>();
                    p.put("title", "Luyện tập kiến thức: " + t.get("topic"));
                    p.put("topic", t.get("topic"));
                    p.put("url", "/practice");
                    p.put("reason", "Tỷ lệ chính xác hiện tại dưới 70%, cần luyện thêm câu hỏi thực hành.");
                    practices.add(p);
                }
            }
            if (strengths.isEmpty() && passed) strengths.add("Hoàn thành tốt mục tiêu chuẩn đầu ra của bài đánh giá.");
            if (weaknesses.isEmpty() && !passed) weaknesses.add("Cần củng cố lại kiến thức ở các câu trả lời sai hoặc bỏ trống.");

            List<Map<String, Object>> mistakes = new ArrayList<>();
            for (Map<String, Object> w : wrongQuestions.stream().limit(5).toList()) {
                Map<String, Object> item = new LinkedHashMap<>();
                item.put("question", w.get("content"));
                item.put("topic", w.get("topic"));
                String exp = String.valueOf(w.getOrDefault("explanation", ""));
                item.put("reason", !exp.isBlank() ? exp : "Xem lại đáp án đúng và lý thuyết nền tảng của chủ đề này.");
                mistakes.add(item);
            }

            List<Map<String, Object>> recLessons = new ArrayList<>();
            for (Map<String, Object> l : availableLessons.stream().limit(3).toList()) {
                Map<String, Object> copy = new LinkedHashMap<>(l);
                copy.put("reason", "Bài giảng thực tế trong hệ thống giúp củng cố kiến thức liên quan.");
                recLessons.add(copy);
            }

            List<Map<String, Object>> plan = List.of(
                    Map.of("step", 1, "title", "Rà soát câu trả lời sai", "description", "Xem lại chi tiết từng câu sai và lời giải thích.", "duration", "15 phút"),
                    Map.of("step", 2, "title", "Ôn tập bài giảng đề xuất", "description", "Học lại các bài giảng liên quan trong hệ thống.", "duration", "30 phút"),
                    Map.of("step", 3, "title", "Luyện tập & làm lại bài đánh giá", "description", "Luyện tập kiến thức rồi làm lại bài đánh giá để kiểm chứng tiến bộ.", "duration", "25 phút")
            );

            entity.setStrengthsJson(objectMapper.writeValueAsString(strengths));
            entity.setWeaknessesJson(objectMapper.writeValueAsString(weaknesses));
            entity.setMistakeExplanationsJson(objectMapper.writeValueAsString(mistakes));
            entity.setRecommendedLessonsJson(objectMapper.writeValueAsString(recLessons));
            entity.setRecommendedPracticesJson(objectMapper.writeValueAsString(practices));
            entity.setStudyPlanJson(objectMapper.writeValueAsString(plan));
            entity.setRagSourcesJson("[]");
        } catch (Exception ignored) {
        }
    }

    public Map<String, Object> toDto(ExamAiAnalysis a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("attemptId", a.getAttemptId());
        m.put("examId", a.getExamId());
        m.put("status", a.getStatus());
        m.put("modelUsed", a.getModelUsed());
        m.put("overallFeedback", a.getOverallFeedback());
        m.put("strengths", readJsonList(a.getStrengthsJson()));
        m.put("weaknesses", readJsonList(a.getWeaknessesJson()));
        m.put("mistakeExplanations", readJsonList(a.getMistakeExplanationsJson()));
        m.put("recommendedLessons", readJsonList(a.getRecommendedLessonsJson()));
        m.put("recommendedPractices", readJsonList(a.getRecommendedPracticesJson()));
        m.put("studyPlan", readJsonList(a.getStudyPlanJson()));
        m.put("ragSources", readJsonList(a.getRagSourcesJson()));
        m.put("errorMessage", a.getErrorMessage());
        m.put("createdAt", a.getCreatedAt());
        m.put("updatedAt", a.getUpdatedAt());
        return m;
    }

    private List<Object> readJsonList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }
}
