package com.ngoquanghieu.itlearning.AI.controller;

import com.ngoquanghieu.itlearning.AI.repository.DocumentChunkRepository;
import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.gamification.entity.UserXpLog;
import com.ngoquanghieu.itlearning.gamification.repository.UserXpLogRepository;
import com.ngoquanghieu.itlearning.security.AuthenticatedUser;
import jakarta.servlet.http.HttpSession;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import com.ngoquanghieu.itlearning.AI.dto.AiChatRequest;
import com.ngoquanghieu.itlearning.AI.dto.AiChatResponse;
import com.ngoquanghieu.itlearning.AI.dto.AiQuizRequest;
import com.ngoquanghieu.itlearning.AI.dto.ExplainErrorRequest;
import com.ngoquanghieu.itlearning.AI.dto.GeneratedQuestionDto;
import com.ngoquanghieu.itlearning.AI.dto.ProactiveTipRequest;
import com.ngoquanghieu.itlearning.AI.dto.ProactiveTipResponse;
import com.ngoquanghieu.itlearning.AI.dto.SaveGeneratedQuizRequest;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@RestController
@RequestMapping("/api/ai")
@RequiredArgsConstructor
@Slf4j
public class AiChatController {

    private final PythonRagClientService pythonRagClient;
    private final DocumentChunkRepository chunkRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonRepository lessonRepository;
    private final DocumentRepository documentRepository;
    private final MockExamRepository mockExamRepository;
    private final CourseRepository courseRepository;
    private final UserXpLogRepository userXpLogRepository;

    private AuthenticatedUser getPrincipal() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof AuthenticatedUser au) {
            return au;
        }
        return null;
    }

    private Long resolveUserId(HttpSession session) {
        AuthenticatedUser au = getPrincipal();
        if (au != null && au.id() != null) {
            return au.id();
        }
        return session != null ? (Long) session.getAttribute("userId") : null;
    }

    private String resolveUserRole(HttpSession session) {
        AuthenticatedUser au = getPrincipal();
        if (au != null && au.role() != null) {
            return au.role().name();
        }
        return session != null ? (String) session.getAttribute("userRole") : null;
    }

    /**
     * Endpoint kiểm tra trạng thái dịch vụ Python AI & RAG.
     */
    @GetMapping("/status")
    public ResponseEntity<Map<String, Object>> getAiStatus() {
        return ResponseEntity.ok(pythonRagClient.getStatus());
    }

    /**
     * Lấy danh sách nguồn dữ liệu (Bài học, Tài liệu, Đề thi hiện có) cho Form tạo Quiz AI.
     */
    @GetMapping("/quiz-sources")
    public ResponseEntity<Map<String, Object>> getQuizSources(HttpSession session) {
        Long userId = session != null ? (Long) session.getAttribute("userId") : null;
        String role = session != null ? (String) session.getAttribute("userRole") : null;
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("error", "Vui lòng đăng nhập."));
        }
        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return ResponseEntity.status(403).body(Map.of("error", "Bạn không có quyền truy cập nguồn tạo Quiz AI."));
        }

        var lessons = lessonRepository.findAll().stream().map(l -> Map.of(
                "id", l.getId(),
                "title", l.getTitle() != null ? l.getTitle() : "Bài học #" + l.getId(),
                "courseId", l.getCourseId() != null ? l.getCourseId() : 0
        )).toList();

        var docs = documentRepository.findAll().stream()
                .filter(d -> !"folder".equalsIgnoreCase(d.getFileType()))
                .map(d -> Map.of(
                        "id", d.getId(),
                        "title", d.getTitle() != null ? d.getTitle() : (d.getFileName() != null ? d.getFileName() : "Tài liệu #" + d.getId()),
                        "fileName", d.getFileName() != null ? d.getFileName() : "Tài liệu"
                )).toList();

        var exams = mockExamRepository.findAllByOrderByCreatedAtDesc().stream().map(e -> Map.of(
                "id", e.getId(),
                "title", e.getTitle() != null ? e.getTitle() : "Đề thi #" + e.getId(),
                "category", e.getCategory() != null ? e.getCategory() : "",
                "totalQuestions", e.getTotalQuestions() != null ? e.getTotalQuestions() : 0
        )).toList();

        return ResponseEntity.ok(Map.of(
                "lessons", lessons,
                "documents", docs,
                "exams", exams
        ));
    }

    /**
     * Tạo bộ câu hỏi trắc nghiệm tự động bằng Gemini AI từ bài học / tài liệu / chủ đề.
     */
    @PostMapping("/generate-quiz")
    public ResponseEntity<?> generateQuiz(@RequestBody AiQuizRequest request, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");

        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "message", "Vui lòng đăng nhập để sử dụng tính năng tạo câu hỏi bằng AI."
            ));
        }

        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "success", false,
                    "message", "Chỉ Quản trị viên hoặc Giảng viên mới có quyền tạo câu hỏi trắc nghiệm."
            ));
        }

        try {
            log.info("Generating AI Quiz for lessonId={}, docId={}, topic='{}', numQuestions={}",
                    request.getLessonId(), request.getDocumentId(), request.getTopic(), request.getNumQuestions());

            List<GeneratedQuestionDto> questions = pythonRagClient.generateQuizQuestions(request);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "totalGenerated", questions.size(),
                    "questions", questions
            ));
        } catch (Exception e) {
            log.error("Error generating quiz: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR).body(Map.of(
                    "success", false,
                    "message", "Lỗi tạo câu hỏi bằng AI: " + e.getMessage()
            ));
        }
    }

    /**
     * Lưu danh sách câu hỏi đã được Giảng viên/Admin duyệt vào đề thi hoặc ngân hàng câu hỏi.
     */
    @PostMapping("/save-quiz")
    public ResponseEntity<?> saveQuiz(@RequestBody SaveGeneratedQuizRequest request, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");
        String fullName = (String) session.getAttribute("userFullName");

        if (userId == null || (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "success", false,
                    "message", "Không có quyền lưu câu hỏi."
            ));
        }

        try {
            Map<String, Object> result = pythonRagClient.saveGeneratedQuiz(request, fullName, role);
            return ResponseEntity.ok(result);
        } catch (Exception e) {
            log.error("Error saving generated quiz: {}", e.getMessage(), e);
            return ResponseEntity.status(HttpStatus.BAD_REQUEST).body(Map.of(
                    "success", false,
                    "message", "Lỗi lưu câu hỏi: " + e.getMessage()
            ));
        }
    }

    /**
     * Endpoint nạp và vector hóa toàn bộ dữ liệu (Lessons + Documents) trong hệ thống.
     * Chỉ ADMIN hoặc INSTRUCTOR mới có quyền kích hoạt.
     */
    @PostMapping("/index-all")
    public ResponseEntity<Map<String, Object>> indexAll(HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");

        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "message", "Vui lòng đăng nhập để thực hiện tác vụ này."
            ));
        }

        if (!"ADMIN".equalsIgnoreCase(role)) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "success", false,
                    "message", "Chỉ Quản trị viên (ADMIN) mới có quyền đồng bộ và lập chỉ mục toàn bộ dữ liệu RAG."
            ));
        }

        Map<String, Object> result = pythonRagClient.indexAll();
        return ResponseEntity.ok(Map.of(
                "success", true,
                "data", result,
                "message", "Đã nạp và tạo vector thành công toàn bộ tài nguyên học tập."
        ));
    }

    /**
     * Endpoint hỏi đáp thông minh với AI Tutor (RAG).
     */
    @PostMapping("/ask")
    public ResponseEntity<?> askAi(@RequestBody AiChatRequest request, HttpSession session) {
        Long userId = resolveUserId(session);
        String role = resolveUserRole(session);

        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "error", "Vui lòng đăng nhập để sử dụng trợ lý AI Tutor."
            ));
        }

        log.info("AI Ask Request: user={}, role={}, question='{}', courseId={}, lessonId={}",
                userId, role, request.getQuestion(), request.getCourseId(), request.getLessonId());

        if ("STUDENT".equalsIgnoreCase(role) && request.getCourseId() != null) {
            boolean enrolled = enrollmentRepository.existsByUserIdAndCourseId(userId, request.getCourseId());
            if (!enrolled) {
                log.info("Student {} not enrolled in course {}. Expanding scope to public resources.", userId, request.getCourseId());
                request.setCourseId(null);
                request.setLessonId(null);
            }
        }

        request.setUserId(userId);
        AiChatResponse response = pythonRagClient.askWithRag(request);
        return ResponseEntity.ok(response);
    }

    /**
     * Danh sách giọng đọc tiếng Việt & khả năng STT/TTS của AI Voice Tutor (dùng chung Web & Mobile).
     */
    @GetMapping("/voice/voices")
    public ResponseEntity<Map<String, Object>> getVoiceCapabilities() {
        return ResponseEntity.ok(pythonRagClient.getVoiceCapabilities());
    }

    /**
     * Speech-to-Text tiếng Việt (nhận audio base64, xử lý trong bộ nhớ, không lưu file).
     */
    @PostMapping("/voice/stt")
    public ResponseEntity<Map<String, Object>> voiceStt(@RequestBody Map<String, Object> payload, HttpSession session) {
        Long userId = resolveUserId(session);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "error", "Vui lòng đăng nhập để sử dụng trợ lý giọng nói."
            ));
        }
        return ResponseEntity.ok(pythonRagClient.transcribeVoice(payload));
    }

    /**
     * Text-to-Speech tiếng Việt (chuyển văn bản trả lời thành MP3 base64).
     */
    @PostMapping("/voice/tts")
    public ResponseEntity<Map<String, Object>> voiceTts(@RequestBody Map<String, Object> payload, HttpSession session) {
        Long userId = resolveUserId(session);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "error", "Vui lòng đăng nhập để sử dụng giọng đọc AI."
            ));
        }
        return ResponseEntity.ok(pythonRagClient.synthesizeVoice(payload));
    }

    /**
     * Hội thoại AI Voice Tutor trọn gói: STT (nếu gửi audio) -> LLM + RAG -> TTS.
     * Hỗ trợ đồng thời Web Session và Mobile Bearer Token.
     */
    @PostMapping("/voice/ask")
    public ResponseEntity<Map<String, Object>> voiceAsk(@RequestBody Map<String, Object> payload, HttpSession session) {
        Long userId = resolveUserId(session);
        String role = resolveUserRole(session);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "error", "Vui lòng đăng nhập để sử dụng AI Voice Tutor."
            ));
        }

        Map<String, Object> safePayload = new LinkedHashMap<>(payload != null ? payload : Map.of());
        safePayload.put("userId", userId);
        if ("STUDENT".equalsIgnoreCase(role) && safePayload.get("courseId") instanceof Number num) {
            Long courseId = num.longValue();
            if (!enrollmentRepository.existsByUserIdAndCourseId(userId, courseId)) {
                safePayload.put("courseId", null);
                safePayload.put("lessonId", null);
            }
        }
        return ResponseEntity.ok(pythonRagClient.askVoiceWithRag(safePayload));
    }

    /**
     * Endpoint giải thích câu làm sai trong bài thi / Quiz.
     */
    @PostMapping("/explain-error")
    public ResponseEntity<Map<String, Object>> explainError(@RequestBody ExplainErrorRequest request, HttpSession session) {
        Long userId = resolveUserId(session);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "error", "Vui lòng đăng nhập để sử dụng tính năng giải thích lỗi AI."
            ));
        }
        log.info("Explaining mistake for question: {}", request.getQuestionContent());
        String explanation = pythonRagClient.explainMistake(request);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "explanation", explanation
        ));
    }

    /**
     * Endpoint cung cấp lời khuyên chủ động (Proactive Tips) của Mascot theo ngữ cảnh bài học và trang web.
     */
    @PostMapping("/proactive-tip")
    public ResponseEntity<ProactiveTipResponse> getProactiveTip(@RequestBody ProactiveTipRequest request, HttpSession session) {
        Long userId = resolveUserId(session);
        if (userId != null) {
            request.setUserId(userId);
        }
        AuthenticatedUser au = getPrincipal();
        String studentName = (au != null && au.fullName() != null)
                ? au.fullName()
                : (session != null ? (String) session.getAttribute("userFullName") : null);
        if (studentName != null && request.getStudentName() == null) {
            request.setStudentName(studentName);
        }
        log.info("Proactive Tip Request: pageType={}, lessonId={}, contextTitle='{}', student='{}'",
                request.getPageType(), request.getLessonId(), request.getContextTitle(), request.getStudentName());
        ProactiveTipResponse response = pythonRagClient.generateProactiveTip(request);
        return ResponseEntity.ok(response);
    }

    /**
     * Cộng XP thật (+15 XP) khi học viên hoàn thành bài kiểm tra nhanh Socratic Voice Quiz của Clippy AI.
     */
    @PostMapping("/mini-quiz-reward")
    public ResponseEntity<Map<String, Object>> rewardMiniQuiz(@RequestBody Map<String, Object> payload, HttpSession session) {
        Long userId = resolveUserId(session);
        if (userId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of(
                    "success", false,
                    "error", "Vui lòng đăng nhập để nhận thưởng XP."
            ));
        }
        int correct = payload != null && payload.get("correct") instanceof Number n ? n.intValue() : 0;
        int total = payload != null && payload.get("total") instanceof Number n ? n.intValue() : 0;
        String title = payload != null && payload.get("title") != null ? String.valueOf(payload.get("title")) : "Kiểm tra nhanh Clippy AI";

        if (total <= 0 || correct * 2 < total) {
            return ResponseEntity.ok(Map.of("success", true, "xpAwarded", 0, "message", "Cần trả lời đúng ít nhất 50% để nhận XP."));
        }

        int xp = correct == total ? 20 : 15;
        UserXpLog xpLog = new UserXpLog();
        xpLog.setUserId(userId);
        xpLog.setXpAmount(xp);
        xpLog.setActionType("AI_QUIZ_PASS");
        xpLog.setActionDescription("Hoàn thành " + title + " (" + correct + "/" + total + " câu đúng)");
        userXpLogRepository.save(xpLog);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "xpAwarded", xp,
                "message", "Chúc mừng! Bạn vừa nhận được +" + xp + " XP."
        ));
    }

    /**
     * Nạp và tạo Vector cho một bài học cụ thể.
     */
    @PostMapping("/index-lesson/{lessonId}")
    public ResponseEntity<Map<String, Object>> indexLesson(@PathVariable("lessonId") Long lessonId, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");

        if (userId == null || (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "success", false,
                    "message", "Không có quyền thực hiện tác vụ này."
            ));
        }

        int chunksCreated = pythonRagClient.indexLesson(lessonId);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "lessonId", lessonId,
                "chunksCreated", chunksCreated,
                "message", "Đã nạp và vector hóa thành công " + chunksCreated + " đoạn kiến thức từ bài học."
        ));
    }

    /**
     * Nạp và tạo Vector cho một tài liệu PDF / DOCX cụ thể.
     */
    @PostMapping("/index-document/{documentId}")
    public ResponseEntity<Map<String, Object>> indexDocument(@PathVariable("documentId") Long documentId, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");

        if (userId == null || (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role))) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of(
                    "success", false,
                    "message", "Không có quyền thực hiện tác vụ này."
            ));
        }

        int chunksCreated = pythonRagClient.indexDocument(documentId);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "documentId", documentId,
                "chunksCreated", chunksCreated,
                "message", "Đã nạp và vector hóa thành công " + chunksCreated + " đoạn kiến thức từ tài liệu."
        ));
    }
}
