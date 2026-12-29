package com.ngoquanghieu.itlearning.AI.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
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
import com.ngoquanghieu.itlearning.AI.dto.AiChatRequest;
import com.ngoquanghieu.itlearning.AI.dto.AiChatResponse;
import com.ngoquanghieu.itlearning.AI.dto.AiQuizRequest;
import com.ngoquanghieu.itlearning.AI.dto.ExplainErrorRequest;
import com.ngoquanghieu.itlearning.AI.dto.GeneratedQuestionDto;
import com.ngoquanghieu.itlearning.AI.dto.ProactiveTipRequest;
import com.ngoquanghieu.itlearning.AI.dto.ProactiveTipResponse;
import com.ngoquanghieu.itlearning.AI.dto.SaveGeneratedQuizRequest;
import com.ngoquanghieu.itlearning.AI.dto.SourceCitation;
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
            .version(HttpClient.Version.HTTP_1_1)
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
            if (request.getUserId() != null) {
                body.put("userId", request.getUserId());
            }
            if (request.getImageBase64() != null && !request.getImageBase64().isBlank()) {
                body.put("imageBase64", request.getImageBase64());
                body.put("imageMimeType", request.getImageMimeType() != null ? request.getImageMimeType() : "image/png");
            }
            if (request.getHistory() != null && !request.getHistory().isEmpty()) {
                body.put("history", request.getHistory());
            }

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
                .answer("**Python RAG Service chưa chạy** tại `" + pythonBaseUrl + "`.\n\nVui lòng khởi động dịch vụ Python RAG (`ai-rag-service/run.bat` hoặc `uvicorn main:app --port 8000`) rồi thử hỏi lại nhé!")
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
        return "Không thể kết nối Python RAG Service tại " + pythonBaseUrl + " để giải thích câu hỏi.";
    }

    public Map<String, Object> gradeOfficeSubmissionWithAi(
            String assignmentTitle,
            String assignmentDescription,
            String assignmentAttachmentText,
            String fileType,
            String studentFileName,
            String studentExtractedContent,
            List<String> poiDetails,
            List<String> poiWarnings,
            double poiScaledScore,
            double maxScore) {
        Map<String, Object> result = new LinkedHashMap<>();
        result.put("aiUsed", false);
        try {
            StringBuilder prompt = new StringBuilder();
            prompt.append("Bạn là giảng viên Tin học văn phòng (Word/Excel/PowerPoint). ");
            prompt.append("Hãy chấm điểm bài nộp của học viên dựa trên KẾT QUẢ BÓC TÁCH APACHE POI và NỘI DUNG THỰC TẾ dưới đây.\n\n");
            prompt.append("=== ĐỀ BÀI ===\n");
            prompt.append("- Tiêu đề: ").append(assignmentTitle != null ? assignmentTitle : "Bài tập thực hành").append("\n");
            if (assignmentDescription != null && !assignmentDescription.isBlank()) {
                prompt.append("- Mô tả yêu cầu: ").append(assignmentDescription.trim()).append("\n");
            }
            if (assignmentAttachmentText != null && !assignmentAttachmentText.isBlank()) {
                prompt.append("- Nội dung file đề bài đính kèm:\n").append(assignmentAttachmentText.trim()).append("\n");
            }
            prompt.append("- Thang điểm tối đa: ").append(maxScore).append("\n\n");

            prompt.append("=== KẾT QUẢ PHÂN TÍCH APACHE POI ===\n");
            prompt.append("- Loại file: ").append(fileType).append(" (").append(studentFileName).append(")\n");
            prompt.append("- Điểm sơ bộ Apache POI: ").append(poiScaledScore).append("/").append(maxScore).append("\n");
            if (poiDetails != null && !poiDetails.isEmpty()) {
                prompt.append("- Chi tiết cấu trúc: ").append(String.join("; ", poiDetails)).append("\n");
            }
            if (poiWarnings != null && !poiWarnings.isEmpty()) {
                prompt.append("- Cảnh báo kỹ thuật: ").append(String.join("; ", poiWarnings)).append("\n");
            }

            if (studentExtractedContent != null && !studentExtractedContent.isBlank()) {
                prompt.append("\n=== NỘI DUNG BÀI LÀM HỌC VIÊN (TRÍCH XUẤT BẰNG APACHE POI) ===\n");
                prompt.append(studentExtractedContent.trim()).append("\n");
            }

            prompt.append("\n=== YÊU CẦU TRẢ LỜI ===\n");
            prompt.append("CHỈ trả về DUY NHẤT một đối tượng JSON hợp lệ (không thêm giải thích ngoài JSON) theo mẫu:\n");
            prompt.append("{\"score\": 8.5, \"feedback\": \"Nhận xét tổng quan ngắn gọn 2-3 câu bằng tiếng Việt\", \"strengths\": [\"Điểm làm tốt 1\"], \"improvements\": [\"Điểm cần sửa/bổ sung 1\"]}\n");
            prompt.append("Lưu ý: score phải nằm trong khoảng 0 đến ").append(maxScore).append(" (làm tròn 0.5 hoặc 0.1).");

            Map<String, Object> body = new HashMap<>();
            body.put("question", prompt.toString());

            String json = postJson("/api/rag/ask", body, 45);
            if (json == null || json.isBlank()) {
                result.put("reason", "AI service không phản hồi");
                return result;
            }

            JsonNode root = objectMapper.readTree(json);
            String answer = root.path("answer").asText("").trim();
            if (answer.isEmpty()) {
                result.put("reason", "AI trả về nội dung rỗng");
                return result;
            }

            int startIdx = answer.indexOf('{');
            int endIdx = answer.lastIndexOf('}');
            if (startIdx < 0 || endIdx <= startIdx) {
                result.put("reason", "AI không trả về định dạng JSON");
                return result;
            }

            String jsonSlice = answer.substring(startIdx, endIdx + 1);
            JsonNode parsed = objectMapper.readTree(jsonSlice);
            if (!parsed.has("score")) {
                result.put("reason", "Thiếu trường score trong JSON của AI");
                return result;
            }

            double aiScore = parsed.path("score").asDouble(poiScaledScore);
            aiScore = Math.max(0.0, Math.min(maxScore, aiScore));
            aiScore = Math.round(aiScore * 10.0) / 10.0;

            String aiFeedback = parsed.path("feedback").asText("").trim();
            List<String> strengths = new ArrayList<>();
            if (parsed.path("strengths").isArray()) {
                for (JsonNode s : parsed.path("strengths")) {
                    String txt = s.asText("").trim();
                    if (!txt.isEmpty()) strengths.add(txt);
                }
            }
            List<String> improvements = new ArrayList<>();
            if (parsed.path("improvements").isArray()) {
                for (JsonNode imp : parsed.path("improvements")) {
                    String txt = imp.asText("").trim();
                    if (!txt.isEmpty()) improvements.add(txt);
                }
            }

            result.put("aiUsed", true);
            result.put("score", aiScore);
            result.put("feedback", aiFeedback);
            result.put("strengths", strengths);
            result.put("improvements", improvements);
            return result;
        } catch (Exception e) {
            log.warn("AI hybrid grading fallback to pure Apache POI: {}", e.getMessage());
            result.put("reason", e.getMessage());
            return result;
        }
    }

    public ProactiveTipResponse generateProactiveTip(ProactiveTipRequest request) {
        try {
            Map<String, Object> body = new HashMap<>();
            body.put("pageContext", request.getPageType() != null ? request.getPageType() : "");
            body.put("title", request.getContextTitle());
            body.put("courseId", request.getCourseId());
            body.put("lessonId", request.getLessonId());
            if (request.getUserId() != null) {
                body.put("userId", request.getUserId());
            }
            if (request.getTriggerReason() != null && !request.getTriggerReason().isBlank()) {
                body.put("triggerReason", request.getTriggerReason());
            }

            String json = postJson("/api/rag/proactive-tip", body, 20);
            if (json != null) {
                JsonNode root = objectMapper.readTree(json);
                String tip = root.path("tip").asText("Mình luôn sẵn sàng hỗ trợ bạn học tập!");
                List<String> prompts = new ArrayList<>();
                JsonNode qa = root.path("quickActions");
                if (qa.isArray() && qa.size() > 0) {
                    for (JsonNode item : qa) {
                        String p = item.path("prompt").asText("");
                        if (!p.isBlank()) prompts.add(p);
                    }
                }
                if (prompts.isEmpty()) {
                    prompts.add(root.path("suggestedPrompt").asText("Tóm tắt kiến thức trọng tâm giúp mình!"));
                }
                return ProactiveTipResponse.builder()
                        .success(true)
                        .tip(tip)
                        .speechBubble(tip)
                        .emotion("idle")
                        .quickPrompts(prompts)
                        .build();
            }
        } catch (Exception e) {
            log.debug("Python RAG proactive-tip unreachable: {}", e.getMessage());
        }
        return ProactiveTipResponse.builder()
                .success(true)
                .tip("Chào bạn! Bấm vào mình nếu cần giải đáp bài học hoặc sửa lỗi bài tập nhé.")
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

    public int indexDocumentWithFile(Long documentId, byte[] fileBytes, String filename) {
        if (fileBytes == null || fileBytes.length == 0) {
            return indexDocument(documentId);
        }
        try {
            String boundary = "----TechEduDocIndex" + System.currentTimeMillis();
            java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
            java.nio.charset.Charset utf8 = java.nio.charset.StandardCharsets.UTF_8;
            String safeName = (filename != null && !filename.isBlank()) ? filename.replace("\"", "_") : "document.pdf";
            baos.write(("--" + boundary + "\r\n").getBytes(utf8));
            baos.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + safeName + "\"\r\n").getBytes(utf8));
            baos.write(("Content-Type: application/octet-stream\r\n\r\n").getBytes(utf8));
            baos.write(fileBytes);
            baos.write(("\r\n--" + boundary + "--\r\n").getBytes(utf8));

            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint("/api/rag/index-document/" + documentId + "/file")))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .timeout(Duration.ofSeconds(180))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(baos.toByteArray()))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(utf8));
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                return objectMapper.readTree(resp.body()).path("chunksCreated").asInt(0);
            }
            log.warn("Python RAG indexDocumentWithFile({}) returned HTTP {}: {}", documentId, resp.statusCode(), resp.body());
        } catch (Exception e) {
            log.warn("Python RAG indexDocumentWithFile({}) failed: {}", documentId, e.getMessage());
        }
        return indexDocument(documentId);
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

    public Map<String, Object> analyzePracticalExam(byte[] fileBytes, String filename, String subjectCode) {
        try {
            String boundary = "----TechEduBoundary" + System.currentTimeMillis();
            byte[] multipart = buildAnalyzeMultipart(boundary, fileBytes, filename, subjectCode);
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint("/api/rag/analyze-practical-exam")))
                    .header("Content-Type", "multipart/form-data; boundary=" + boundary)
                    .timeout(Duration.ofSeconds(90))
                    .POST(HttpRequest.BodyPublishers.ofByteArray(multipart))
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(java.nio.charset.StandardCharsets.UTF_8));
            if (resp.statusCode() >= 200 && resp.statusCode() < 300) {
                return objectMapper.readValue(resp.body(), new TypeReference<Map<String, Object>>() {});
            }
            return Map.of("success", false, "error", "Python AI Service trả về HTTP " + resp.statusCode());
        } catch (Exception e) {
            log.warn("analyzePracticalExam failed: {}", e.getMessage());
            return Map.of("success", false, "error", "Không thể kết nối Python AI Service: " + e.getMessage());
        }
    }

    public Map<String, Object> gradePracticalOffice(String subjectCode, byte[] fileBytes, List<Map<String, Object>> criteria) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("subjectCode", subjectCode);
            payload.put("fileBase64", Base64.getEncoder().encodeToString(fileBytes));
            payload.put("criteria", criteria);
            String json = postJson("/api/rag/grade-practical-office", payload, 45);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.debug("gradePracticalOffice fallback to Java POI: {}", e.getMessage());
        }
        return Map.of("success", false);
    }

    public Map<String, String> explainPracticalErrors(String subjectCode, List<Map<String, Object>> failedItems) {
        if (failedItems == null || failedItems.isEmpty()) return Map.of();
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("subjectCode", subjectCode);
            payload.put("failedItems", failedItems);
            String json = postJson("/api/rag/explain-practical-errors", payload, 25);
            if (json != null) {
                JsonNode root = objectMapper.readTree(json);
                JsonNode guidesNode = root.path("guides");
                if (guidesNode.isObject()) {
                    Map<String, String> out = new LinkedHashMap<>();
                    guidesNode.fields().forEachRemaining(e -> out.put(e.getKey(), e.getValue().asText("")));
                    return out;
                }
            }
        } catch (Exception e) {
            log.debug("explainPracticalErrors skipped: {}", e.getMessage());
        }
        return Map.of();
    }

    private byte[] buildAnalyzeMultipart(String boundary, byte[] fileBytes, String filename, String subjectCode) throws Exception {
        java.io.ByteArrayOutputStream baos = new java.io.ByteArrayOutputStream();
        java.nio.charset.Charset utf8 = java.nio.charset.StandardCharsets.UTF_8;
        String safeName = (filename != null && !filename.isBlank()) ? filename.replace("\"", "_") : "exam.pdf";
        baos.write(("--" + boundary + "\r\n").getBytes(utf8));
        baos.write(("Content-Disposition: form-data; name=\"subjectCode\"\r\n\r\n" + (subjectCode != null ? subjectCode : "WORD") + "\r\n").getBytes(utf8));
        baos.write(("--" + boundary + "\r\n").getBytes(utf8));
        baos.write(("Content-Disposition: form-data; name=\"file\"; filename=\"" + safeName + "\"\r\n").getBytes(utf8));
        baos.write(("Content-Type: application/octet-stream\r\n\r\n").getBytes(utf8));
        baos.write(fileBytes);
        baos.write(("\r\n--" + boundary + "--\r\n").getBytes(utf8));
        return baos.toByteArray();
    }

    public Map<String, Object> getVoiceCapabilities() {
        try {
            HttpRequest req = HttpRequest.newBuilder()
                    .uri(URI.create(endpoint("/api/rag/voice/voices")))
                    .timeout(Duration.ofSeconds(8))
                    .GET()
                    .build();
            HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(java.nio.charset.StandardCharsets.UTF_8));
            if (resp.statusCode() == 200) {
                return objectMapper.readValue(resp.body(), new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.debug("getVoiceCapabilities unreachable: {}", e.getMessage());
        }
        Map<String, Object> fallback = new LinkedHashMap<>();
        fallback.put("success", false);
        fallback.put("sttAvailable", false);
        fallback.put("ttsAvailable", false);
        fallback.put("voices", List.of());
        return fallback;
    }

    public Map<String, Object> transcribeVoice(Map<String, Object> payload) {
        try {
            String json = postJson("/api/rag/voice/stt", payload, 40);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.warn("transcribeVoice failed: {}", e.getMessage());
        }
        return Map.of("success", false, "transcript", "", "error", "Không thể kết nối dịch vụ nhận diện giọng nói.");
    }

    public Map<String, Object> synthesizeVoice(Map<String, Object> payload) {
        try {
            String json = postJson("/api/rag/voice/tts", payload, 35);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.warn("synthesizeVoice failed: {}", e.getMessage());
        }
        return Map.of("success", false, "fallbackToClientTts", true, "error", "Không thể tổng hợp giọng nói từ máy chủ.");
    }

    public Map<String, Object> askVoiceWithRag(Map<String, Object> payload) {
        try {
            String json = postJson("/api/rag/voice/ask", payload, 75);
            if (json != null) {
                return objectMapper.readValue(json, new TypeReference<Map<String, Object>>() {});
            }
        } catch (Exception e) {
            log.warn("askVoiceWithRag failed: {}", e.getMessage());
        }
        return Map.of("success", false, "error", "Dịch vụ AI Voice Tutor tạm thời không phản hồi.");
    }

    private String postJson(String path, Object payload, int timeoutSec) throws Exception {
        String jsonBody = objectMapper.writeValueAsString(payload);
        HttpRequest req = HttpRequest.newBuilder()
                .uri(URI.create(endpoint(path)))
                .header("Content-Type", "application/json; charset=UTF-8")
                .timeout(Duration.ofSeconds(timeoutSec))
                .POST(HttpRequest.BodyPublishers.ofString(jsonBody, java.nio.charset.StandardCharsets.UTF_8))
                .build();
        HttpResponse<String> resp = httpClient.send(req, HttpResponse.BodyHandlers.ofString(java.nio.charset.StandardCharsets.UTF_8));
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
