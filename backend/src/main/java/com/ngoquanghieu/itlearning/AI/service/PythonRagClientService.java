package com.ngoquanghieu.itlearning.AI.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.AI.dto.*;
import com.ngoquanghieu.itlearning.entity.MockExam;
import com.ngoquanghieu.itlearning.entity.Question;
import com.ngoquanghieu.itlearning.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.repository.QuestionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.*;

/**
 * Thin HTTP client delegating all RAG, Embedding, and Gemini LLM tasks
 * to the standalone Python FastAPI RAG microservice (ai-rag-service).
 */
@Service
@RequiredArgsConstructor
@Slf4j
public class PythonRagClientService {

    private final MockExamRepository mockExamRepository;
    private final QuestionRepository questionRepository;

    @Value("${ai.python.base-url:http://localhost:8000}")
    private String pythonBaseUrl;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final HttpClient httpClient = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .build();

    private String endpoint(String path) {
        String base = pythonBaseUrl != null ? pythonBaseUrl.replaceAll("/+$", "") : "http://localhost:8000";
        return base + path;
    }

    public Map<String, Object> getStatus() {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint("/api/rag/status")))
                    .timeout(Duration.ofSeconds(5))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
            if (resp.statusCode() == 200) {
                return objectMapper.readValue(resp.body(), new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.debug("Python RAG status unreachable: {}", e.getMessage());
        }
        Map<String, Object> offline = new LinkedHashMap<>();
        offline.put("active", false);
        offline.put("engine", "Python FastAPI RAG");
        offline.put("message", "Python RAG Service chưa khởi động tại " + pythonBaseUrl + " (chạy ai-rag-service/run.bat)");
        return offline;
    }

    public AiChatResponse askWithRag(AiChatRequest request) {
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("question", request.getQuestion());
            body.put("courseId", request.getCourseId());
            body.put("lessonId", request.getLessonId());

            String json = postJson("/api/rag/ask", body, 50);
            if (json != null) {
                JsonNode root = objectMapper.readTree(json);
                List<SourceCitation> citations = new ArrayList<>();
                JsonNode sourcesNode = root.path("sources");
                if (sourcesNode.isArray()) {
                    for (JsonNode s : sourcesNode) {
                        citations.add(SourceCitation.builder()
                                .sourceTitle(s.path("title").asText("Tài liệu khóa học"))
                                .pageNumber(s.hasNonNull("pageNumber") ? s.path("pageNumber").asInt() : null)
                                .snippet(s.path("snippet").asText(""))
                                .similarityScore(s.path("similarity").asDouble(0.0))
                                .build());
                    }
                }
                return AiChatResponse.builder()
                        .success(true)
                        .answer(root.path("answer").asText(""))
                        .sources(citations)
                        .build();
            }
        } catch (Exception e) {
            log.warn("Failed calling Python RAG /api/rag/ask: {}", e.getMessage());
        }

        return AiChatResponse.builder()
                .success(true)
                .answer("⚠️ **Python RAG Service chưa chạy** tại `" + pythonBaseUrl + "`.\n\nVui lòng khởi động dịch vụ Python RAG (`ai-rag-service/run.bat` hoặc `uvicorn main:app --port 8000`) rồi thử hỏi lại nhé!")
                .sources(List.of())
                .build();
    }

    public String explainMistake(ExplainErrorRequest request) {
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("questionContent", request.getQuestionContent() != null ? request.getQuestionContent() : "");
            body.put("selectedAnswer", request.getSelectedAnswer() != null ? request.getSelectedAnswer() : "");
            body.put("correctAnswer", request.getCorrectAnswer() != null ? request.getCorrectAnswer() : "");
            body.put("topic", request.getSubjectOrTopic());

            String json = postJson("/api/rag/explain-error", body, 45);
            if (json != null) {
                JsonNode root = objectMapper.readTree(json);
                if (root.hasNonNull("explanation")) {
                    return root.path("explanation").asText();
                }
            }
        } catch (Exception e) {
            log.warn("Failed calling Python RAG /api/rag/explain-error: {}", e.getMessage());
        }
        return "⚠️ Không thể kết nối Python RAG Service tại " + pythonBaseUrl + " để giải thích câu hỏi.";
    }

    public ProactiveTipResponse generateProactiveTip(ProactiveTipRequest request) {
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("pageContext", request.getPageType() != null ? request.getPageType() : "");
            body.put("title", request.getContextTitle());
            body.put("courseId", request.getCourseId());
            body.put("lessonId", request.getLessonId());

            String json = postJson("/api/rag/proactive-tip", body, 20);
            if (json != null) {
                JsonNode root = objectMapper.readTree(json);
                String tip = root.path("tip").asText("Mình luôn sẵn sàng hỗ trợ bạn học tập!");
                String suggested = root.path("suggestedPrompt").asText("Tóm tắt kiến thức trọng tâm giúp mình!");
                return ProactiveTipResponse.builder()
                        .success(true)
                        .tip(tip)
                        .speechBubble(tip)
                        .emotion("idle")
                        .quickPrompts(List.of(suggested))
                        .build();
            }
        } catch (Exception e) {
            log.debug("Python RAG proactive-tip unreachable: {}", e.getMessage());
        }
        return ProactiveTipResponse.builder()
                .success(true)
                .tip("👋 Chào bạn! Bấm vào mình nếu cần giải đáp bài học hoặc sửa lỗi bài tập nhé.")
                .speechBubble("Cần mình giúp gì không?")
                .emotion("idle")
                .quickPrompts(List.of("Tóm tắt bài học này giúp mình"))
                .build();
    }

    public List<GeneratedQuestionDto> generateQuizQuestions(AiQuizRequest request) {
        try {
            Map<String, Object> body = new HashMap<>();
            String sourceType = request.getLessonId() != null ? "LESSON"
                    : (request.getDocumentId() != null ? "DOCUMENT" : "TOPIC");
            body.put("sourceType", sourceType);
            body.put("lessonId", request.getLessonId());
            body.put("documentId", request.getDocumentId());
            body.put("topic", request.getTopic());
            body.put("numQuestions", request.getNumQuestions() != null ? request.getNumQuestions() : 5);
            body.put("difficulty", request.getDifficulty() != null ? request.getDifficulty() : 2);
            body.put("category", request.getCategory() != null ? request.getCategory() : "Microsoft Word");

            String json = postJson("/api/rag/generate-quiz", body, 60);
            if (json != null) {
                JsonNode root = objectMapper.readTree(json);
                JsonNode qNode = root.path("questions");
                if (qNode.isArray()) {
                    return objectMapper.convertValue(qNode, new TypeReference<List<GeneratedQuestionDto>>() {});
                }
            }
        } catch (Exception e) {
            log.warn("Failed calling Python RAG /api/rag/generate-quiz: {}", e.getMessage());
        }
        throw new IllegalStateException("Không thể kết nối Python RAG Service tại " + pythonBaseUrl + ". Vui lòng khởi động ai-rag-service trước.");
    }

    @Transactional
    public Map<String, Object> saveGeneratedQuiz(SaveGeneratedQuizRequest req, String userFullName, String userRole) {
        if (req == null || req.getQuestions() == null || req.getQuestions().isEmpty()) {
            throw new IllegalArgumentException("Danh sách câu hỏi cần lưu đang trống!");
        }
        Long targetQuizId = null;
        MockExam createdExam = null;

        if (Boolean.TRUE.equals(req.getCreateNewExam())) {
            String title = (req.getExamTitle() != null && !req.getExamTitle().trim().isEmpty())
                    ? req.getExamTitle().trim() : "Đề thi thử tạo bởi AI - " + java.time.LocalDate.now();
            String cat = req.getExamCategory() != null ? req.getExamCategory() : "Microsoft Word";
            int duration = req.getDurationMinutes() != null ? req.getDurationMinutes() : 45;

            createdExam = new MockExam();
            createdExam.setTitle(title);
            createdExam.setDescription("Bộ đề thi được khởi tạo tự động bởi TechEdu Python AI Generator.");
            createdExam.setCategory(cat);
            createdExam.setType("Đề thi thử");
            createdExam.setTotalQuestions(req.getQuestions().size());
            createdExam.setDurationMinutes(duration);
            createdExam.setCreatedBy(userFullName != null ? userFullName : "Giảng viên");
            createdExam.setCreatedByRole(userRole != null ? userRole : "INSTRUCTOR");
            createdExam.setStatus("PUBLISHED");
            createdExam.setIsActive(true);
            createdExam = mockExamRepository.save(createdExam);
            targetQuizId = createdExam.getId();
        } else if (req.getExistingExamId() != null) {
            targetQuizId = req.getExistingExamId();
            mockExamRepository.findById(targetQuizId).ifPresent(exam -> {
                int currentTotal = exam.getTotalQuestions() != null ? exam.getTotalQuestions() : 0;
                exam.setTotalQuestions(currentTotal + req.getQuestions().size());
                mockExamRepository.save(exam);
            });
        }

        int savedCount = 0;
        for (GeneratedQuestionDto dto : req.getQuestions()) {
            if (dto.getQuestionText() == null || dto.getQuestionText().trim().isEmpty()) continue;
            Question q = new Question();
            q.setQuizId(targetQuizId);
            q.setQuestionText(dto.getQuestionText().trim());
            q.setOptionA(dto.getOptionA() != null ? dto.getOptionA().trim() : "");
            q.setOptionB(dto.getOptionB() != null ? dto.getOptionB().trim() : "");
            q.setOptionC(dto.getOptionC() != null ? dto.getOptionC().trim() : "");
            q.setOptionD(dto.getOptionD() != null ? dto.getOptionD().trim() : "");

            String corr = dto.getCorrectAnswer() != null ? dto.getCorrectAnswer().toUpperCase().trim() : "A";
            if (!List.of("A", "B", "C", "D").contains(corr)) corr = "A";
            q.setCorrectAnswer(corr);

            q.setExplanation(dto.getExplanation() != null ? dto.getExplanation().trim() : "");
            q.setCategory(dto.getCategory() != null ? dto.getCategory() : (req.getExamCategory() != null ? req.getExamCategory() : "Microsoft Word"));
            q.setDifficulty(dto.getDifficulty() != null ? dto.getDifficulty() : 2);
            q.setType("MULTIPLE_CHOICE");
            q.setPoints(1);
            questionRepository.save(q);
            savedCount++;
        }

        Map<String, Object> res = new HashMap<>();
        res.put("success", true);
        res.put("savedCount", savedCount);
        if (createdExam != null) {
            res.put("createdExamId", createdExam.getId());
            res.put("createdExamTitle", createdExam.getTitle());
        }
        res.put("targetQuizId", targetQuizId);
        return res;
    }

    public int indexLesson(Long lessonId) {
        try {
            String json = postJson("/api/rag/index-lesson/" + lessonId, Map.of(), 30);
            if (json != null) {
                return objectMapper.readTree(json).path("chunksCreated").asInt(0);
            }
        } catch (Exception e) {
            log.warn("Python RAG indexLesson({}) failed: {}", lessonId, e.getMessage());
        }
        return 0;
    }

    public int indexDocument(Long documentId) {
        try {
            String json = postJson("/api/rag/index-document/" + documentId, Map.of(), 30);
            if (json != null) {
                return objectMapper.readTree(json).path("chunksCreated").asInt(0);
            }
        } catch (Exception e) {
            log.warn("Python RAG indexDocument({}) failed: {}", documentId, e.getMessage());
        }
        return 0;
    }

    public void deleteLessonChunks(Long lessonId) {
        sendDelete("/api/rag/lesson/" + lessonId);
    }

    public void deleteDocumentChunks(Long documentId) {
        sendDelete("/api/rag/document/" + documentId);
    }

    public Map<String, Object> indexAll() {
        try {
            String json = postJson("/api/rag/index-all", Map.of(), 120);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.warn("Python RAG indexAll failed: {}", e.getMessage());
        }
        return Map.of("success", false, "message", "Không thể kết nối Python RAG Service tại " + pythonBaseUrl);
    }

    private String postJson(String path, Object payload, int timeoutSec) throws Exception {
        String jsonBody = objectMapper.writeValueAsString(payload);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(endpoint(path)))
                .header("Content-Type", "application/json")
                .timeout(Duration.ofSeconds(timeoutSec))
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
            return resp.body();
        }
        log.warn("Python RAG {} returned HTTP {}: {}", path, resp.statusCode(), resp.body());
        return null;
    }

    private void sendDelete(String path) {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint(path)))
                    .timeout(Duration.ofSeconds(10))
                    .DELETE()
                    .build();
            httpClient.send(req, HttpResponse.BodyHandlers.ofString());
        } catch (Exception e) {
            log.debug("Python RAG DELETE {} failed: {}", path, e.getMessage());
        }
    }
}
