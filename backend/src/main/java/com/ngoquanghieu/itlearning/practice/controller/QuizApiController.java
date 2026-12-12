package com.ngoquanghieu.itlearning.practice.controller;

import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@RestController
@RequestMapping("/api/quizzes")
public class QuizApiController {

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    // Direct in-memory active attempts map (attemptId -> AttemptSession)
    private static final Map<String, AttemptSession> activeAttempts = new HashMap<>();

    public static class AttemptSession {
        public String attemptId;
        public Long userId;
        public Long quizId;
        public int durationMinutes;
        public int passMark;
        public LocalDateTime startedAt;
        public List<Question> originalQuestions;
        public Map<String, String> userAnswers = new HashMap<>();

        public AttemptSession(String attemptId, Long userId, Long quizId, int durationMinutes, int passMark, List<Question> questions) {
            this.attemptId = attemptId;
            this.userId = userId;
            this.quizId = quizId;
            this.durationMinutes = durationMinutes;
            this.passMark = passMark;
            this.startedAt = LocalDateTime.now();
            this.originalQuestions = questions;
        }

        public boolean isTimeUp() {
            // Buffer 2 minutes for network latency
            return LocalDateTime.now().isAfter(startedAt.plusMinutes(durationMinutes + 2));
        }
    }

    // 1. GET /api/quizzes - Xem danh sách bài kiểm tra đang mở (is_published = true / status = 'PUBLISHED')
    @GetMapping
    public ResponseEntity<?> getPublishedQuizzes() {
        List<MockExam> exams = mockExamRepository.findByIsActiveAndStatusOrderByCreatedAtDesc(true, "PUBLISHED");
        if (exams.isEmpty()) {
            exams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        }

        List<Map<String, Object>> response = new ArrayList<>();
        for (MockExam e : exams) {
            Map<String, Object> map = new HashMap<>();
            map.put("id", e.getId());
            map.put("title", e.getTitle());
            map.put("description", e.getDescription());
            map.put("category", e.getCategory());
            map.put("duration_minutes", e.getDurationMinutes());
            map.put("total_questions", e.getTotalQuestions());
            map.put("pass_mark", e.getPassMark() != null ? e.getPassMark() : 70);
            map.put("is_published", "PUBLISHED".equalsIgnoreCase(e.getStatus()));
            map.put("status", e.getStatusLabel());
            response.add(map);
        }
        return ResponseEntity.ok(response);
    }

    // 2. POST /api/quizzes/{id}/start - Bắt đầu làm bài thi
    // BẢO MẬT: Lọc bỏ tuyệt đối column is_correct / correctAnswer và explanation
    @PostMapping("/{id}/start")
    public ResponseEntity<?> startQuiz(@PathVariable Long id, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "error", "Vui lòng đăng nhập để làm bài thi."));
        }

        Optional<MockExam> examOpt = mockExamRepository.findById(id);
        if (examOpt.isEmpty() || !Boolean.TRUE.equals(examOpt.get().getIsActive())) {
            return ResponseEntity.status(404).body(Map.of("success", false, "error", "Bài thi không tồn tại hoặc đã bị đóng."));
        }

        MockExam exam = examOpt.get();
        List<Question> questions = questionRepository.findByQuizId(id);

        if (Boolean.TRUE.equals(exam.getShuffleQuestions())) {
            questions = new ArrayList<>(questions);
            Collections.shuffle(questions);
        }

        String attemptId = "ATTEMPT_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 6);
        int passMark = exam.getPassMark() != null ? exam.getPassMark() : 70;

        AttemptSession attemptSession = new AttemptSession(attemptId, userId, id, exam.getDurationMinutes(), passMark, questions);
        activeAttempts.put(attemptId, attemptSession);

        // Sanitize questions array for client response (STRIP correctAnswer & explanation)
        List<Map<String, Object>> sanitizedQuestions = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            Question q = questions.get(i);
            Map<String, Object> qMap = new HashMap<>();
            qMap.put("question_id", q.getId());
            qMap.put("index", i);
            qMap.put("question_text", q.getQuestionText());
            qMap.put("option_a", q.getOptionA());
            qMap.put("option_b", q.getOptionB());
            qMap.put("option_c", q.getOptionC());
            qMap.put("option_d", q.getOptionD());
            qMap.put("points", q.getPoints());
            // CHÚ Ý: Tuyệt đối KHÔNG trả về correctAnswer hay explanation ở endpoint start này
            sanitizedQuestions.add(qMap);
        }

        Map<String, Object> res = new HashMap<>();
        res.put("attempt_id", attemptId);
        res.put("quiz_id", id);
        res.put("quiz_title", exam.getTitle());
        res.put("started_at", attemptSession.startedAt);
        res.put("duration_minutes", exam.getDurationMinutes());
        res.put("pass_mark", passMark);
        res.put("questions", sanitizedQuestions);

        return ResponseEntity.ok(res);
    }

    // 3. POST /api/quizzes/attempts/{id}/save-answer - Tự động lưu đáp án tạm thời
    @PostMapping("/attempts/{attemptId}/save-answer")
    public ResponseEntity<?> saveAnswer(
            @PathVariable String attemptId,
            @RequestBody Map<String, String> body,
            HttpSession httpSession) {
        Long currentUserId = (Long) httpSession.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "error", "Vui lòng đăng nhập."));
        }
        AttemptSession session = activeAttempts.get(attemptId);
        if (session == null) {
            return ResponseEntity.status(404).body(Map.of("success", false, "error", "Phiên làm bài không tồn tại."));
        }
        if (!currentUserId.equals(session.userId)) {
            return ResponseEntity.status(403).body(Map.of("success", false, "error", "Bạn không có quyền truy cập phiên làm bài này."));
        }
        if (session.isTimeUp()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Đã hết thời gian làm bài thi."));
        }

        String questionIdStr = body.get("question_id");
        String selectedOption = body.get("selected_option"); // "A", "B", "C", "D"

        if (questionIdStr != null && selectedOption != null) {
            session.userAnswers.put(questionIdStr, selectedOption);
        }

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã lưu tạm câu trả lời"));
    }

    // 4. POST /api/quizzes/attempts/{id}/submit - Nộp bài thi & Chấm điểm 100% Backend
    @PostMapping("/attempts/{attemptId}/submit")
    public ResponseEntity<?> submitQuiz(
            @PathVariable String attemptId,
            @RequestBody(required = false) Map<String, Object> payload,
            HttpSession httpSession) {
        Long currentUserId = (Long) httpSession.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "error", "Vui lòng đăng nhập."));
        }
        AttemptSession session = activeAttempts.get(attemptId);
        if (session == null) {
            return ResponseEntity.status(404).body(Map.of("success", false, "error", "Phiên thi không tồn tại hoặc đã nộp bài rồi."));
        }
        if (!currentUserId.equals(session.userId)) {
            return ResponseEntity.status(403).body(Map.of("success", false, "error", "Bạn không có quyền nộp phiên làm bài này."));
        }

        // Lấy danh sách đáp án gửi lên từ body (nếu có)
        if (payload != null && payload.containsKey("answers")) {
            Object answersObj = payload.get("answers");
            if (answersObj instanceof Map) {
                Map<?, ?> map = (Map<?, ?>) answersObj;
                map.forEach((k, v) -> session.userAnswers.put(String.valueOf(k), String.valueOf(v)));
            } else if (answersObj instanceof List) {
                List<?> list = (List<?>) answersObj;
                for (Object item : list) {
                    if (item instanceof Map) {
                        Map<?, ?> m = (Map<?, ?>) item;
                        Object qId = m.get("question_id");
                        Object opt = m.get("selected_option");
                        if (qId != null && opt != null) {
                            session.userAnswers.put(String.valueOf(qId), String.valueOf(opt));
                        }
                    }
                }
            }
        }

        // XỬ LÝ CHẤM ĐIỂM BACKEND LOGIC
        int correctCount = 0;
        int totalQuestions = session.originalQuestions.size();
        List<Map<String, Object>> reviewDetails = new ArrayList<>();

        for (int i = 0; i < totalQuestions; i++) {
            Question q = session.originalQuestions.get(i);
            String qIdStr = String.valueOf(q.getId());
            String indexStr = String.valueOf(i);

            // Tìm câu trả lời theo question_id hoặc index
            String userChoice = session.userAnswers.getOrDefault(qIdStr, session.userAnswers.get(indexStr));

            boolean isCorrect = (userChoice != null && userChoice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim()));
            if (isCorrect) {
                correctCount++;
            }

            Map<String, Object> item = new HashMap<>();
            item.put("question_id", q.getId());
            item.put("question_text", q.getQuestionText());
            item.put("option_a", q.getOptionA());
            item.put("option_b", q.getOptionB());
            item.put("option_c", q.getOptionC());
            item.put("option_d", q.getOptionD());
            item.put("user_choice", userChoice != null ? userChoice : "Chưa chọn");
            item.put("correct_answer", q.getCorrectAnswer());
            item.put("is_correct", isCorrect);
            item.put("explanation", q.getExplanation());
            reviewDetails.add(item);
        }

        int scorePercent = totalQuestions > 0 ? (correctCount * 100 / totalQuestions) : 0;
        boolean isPassed = scorePercent >= session.passMark;

        MockExam exam = mockExamRepository.findById(session.quizId).orElse(null);
        String examTitle = exam != null ? exam.getTitle() : "Bài kiểm tra trắc nghiệm";

        // Lưu bản ghi kết quả bài thi
        ExamResult er = new ExamResult();
        er.setUserId(session.userId);
        er.setExamId(session.quizId);
        er.setScore(scorePercent);
        er.setCorrectAnswers(correctCount);
        er.setTotalQuestions(totalQuestions);
        er.setExamTitle(examTitle);
        er.setPassMark(session.passMark);
        er.setIsPassed(isPassed);
        er.setStatus("COMPLETED");
        er.setStartedAt(session.startedAt);
        er.setCompletedAt(LocalDateTime.now());

        // Serialized answers string
        er.setUserAnswersJson(session.userAnswers.toString());
        examResultRepository.save(er);

        // Clear active session
        activeAttempts.remove(attemptId);

        Map<String, Object> result = new HashMap<>();
        result.put("attempt_id", attemptId);
        result.put("exam_id", session.quizId);
        result.put("exam_title", examTitle);
        result.put("score", scorePercent);
        result.put("correct_answers", correctCount);
        result.put("total_questions", totalQuestions);
        result.put("pass_mark", session.passMark);
        result.put("is_passed", isPassed);
        result.put("status_label", isPassed ? "ĐẠT" : "KHÔNG ĐẠT");
        result.put("submitted_at", er.getCompletedAt());
        result.put("question_reviews", reviewDetails);

        return ResponseEntity.ok(result);
    }
}
