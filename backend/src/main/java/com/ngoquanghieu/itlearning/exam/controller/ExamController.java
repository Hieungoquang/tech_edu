package com.ngoquanghieu.itlearning.exam.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;

@Controller
@RequestMapping("/mock-exam")
public class ExamController {

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.notification.service.NotificationService notificationService;

    @Autowired
    private com.ngoquanghieu.itlearning.gamification.service.GamificationService gamificationService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    private Map<Long, ExamSession> examSessions = new java.util.concurrent.ConcurrentHashMap<>();

    private static class ExamSession {
        Long userId;
        Long examId;
        int durationMinutes;
        int passMark;
        LocalDateTime startTime;
        List<Question> questions;
        String[] answers;
        int score;

        ExamSession(Long userId, Long examId, int durationMinutes, int passMark, List<Question> questions) {
            this.userId = userId;
            this.examId = examId;
            this.durationMinutes = durationMinutes;
            this.passMark = passMark;
            this.startTime = LocalDateTime.now();
            this.questions = questions;
            this.answers = new String[questions.size()];
        }

        boolean isTimeUp() {
            // Buffer 2 minutes grace period for network latency
            return LocalDateTime.now().isAfter(startTime.plusMinutes(durationMinutes + 2));
        }
    }

    // GET - Trang thi thử (Chuyển hướng sang trang Luyện tập & Thi thử /practice hoặc xem danh sách)
    @GetMapping
    public String examPage(Model model, HttpSession session) {
        List<MockExam> exams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        model.addAttribute("exams", exams);
        model.addAttribute("pageTitle", "Luyện tập & Thi thử mô phỏng | TechEdu");
        model.addAttribute("active", "exam");
        model.addAttribute("userRole", session.getAttribute("userRole"));
        return "exam/index";
    }

    // GET - Danh sách kỳ thi
    @GetMapping("/list")
    public String listExams(Model model, HttpSession session) {
        return examPage(model, session);
    }

    // GET - Thông tin kỳ thi
    @GetMapping("/info/{examId}")
    public String getExamInfo(@PathVariable("examId") Long examId, Model model, HttpSession session,
                              org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy đề thi");
            return "redirect:/mock-exam";
        }

        MockExam exam = examOpt.get();
        model.addAttribute("examId", examId);
        model.addAttribute("exam", exam);
        model.addAttribute("examDuration", exam.getDurationMinutes());
        model.addAttribute("totalQuestions", exam.getTotalQuestions());
        model.addAttribute("passMark", exam.getPassMark() != null ? exam.getPassMark() : 70);
        model.addAttribute("pageTitle", "Thông tin kỳ thi - " + exam.getTitle());
        model.addAttribute("active", "exam");

        return "exam/info";
    }

    // GET / POST - Bắt đầu làm bài thi
    @RequestMapping(value = {"/{examId}/start", "/{examId}/room"}, method = {RequestMethod.GET, RequestMethod.POST})
    public String startExam(@PathVariable("examId") Long examId, HttpSession session, Model model,
                            org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        // Kiểm tra đề thi
        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty() || !Boolean.TRUE.equals(examOpt.get().getIsActive())) {
            redirectAttributes.addFlashAttribute("error", "Đề thi không tồn tại hoặc đã bị ẩn");
            return "redirect:/mock-exam";
        }
        MockExam exam = examOpt.get();

        // Kiểm tra số lần được làm lại tối đa (nếu maxAttempts > 0)
        if (exam.getMaxAttempts() != null && exam.getMaxAttempts() > 0) {
            long existingAttempts = examResultRepository.findByUserId(userId)
                    .stream().filter(r -> r.getExamId().equals(examId)).count();
            if (existingAttempts >= exam.getMaxAttempts()) {
                redirectAttributes.addFlashAttribute("error", "Bạn đã vượt quá số lần làm lại cho phép (" + exam.getMaxAttempts() + " lần)");
                return "redirect:/mock-exam";
            }
        }

        // Lấy danh sách câu hỏi gốc từ DB
        List<Question> questions = questionRepository.findByQuizId(examId);

        if (questions.isEmpty()) {
            model.addAttribute("questions", Collections.emptyList());
            model.addAttribute("examId", examId);
            model.addAttribute("examTitle", exam.getTitle());
            model.addAttribute("durationMinutes", exam.getDurationMinutes());
            model.addAttribute("passMark", exam.getPassMark() != null ? exam.getPassMark() : 70);
            model.addAttribute("totalQuestions", 0);
            model.addAttribute("pageTitle", "Phòng Thi - Chưa có câu hỏi");
            model.addAttribute("active", "exam");
            return "exam/room";
        }

        // Xáo trộn câu hỏi nếu cấu hình shuffleQuestions = true
        if (Boolean.TRUE.equals(exam.getShuffleQuestions())) {
            questions = new ArrayList<>(questions);
            Collections.shuffle(questions);
        }

        int passMark = exam.getPassMark() != null ? exam.getPassMark() : 70;
        ExamSession examSession = new ExamSession(userId, examId, exam.getDurationMinutes(), passMark, questions);
        examSessions.put(userId, examSession);

        session.setAttribute("examId", examId);
        session.setAttribute("examStartTime", examSession.startTime);

        // QUY TẮC AN TOÀN BẢO MẬT: Tạo danh sách DTO làm sạch, 100% LỌC BỎ correctAnswer và explanation
        List<Map<String, Object>> safeQuestions = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            Question q = questions.get(i);
            Map<String, Object> safeQ = new HashMap<>();
            safeQ.put("id", q.getId());
            safeQ.put("index", i);
            safeQ.put("questionText", q.getQuestionText());
            safeQ.put("optionA", q.getOptionA());
            safeQ.put("optionB", q.getOptionB());
            safeQ.put("optionC", q.getOptionC());
            safeQ.put("optionD", q.getOptionD());
            safeQ.put("type", q.getType());
            safeQ.put("points", q.getPoints());
            // TUYỆT ĐỐI KHÔNG CHÈN correctAnswer & explanation Ở ĐÂY
            safeQuestions.add(safeQ);
        }

        model.addAttribute("questions", safeQuestions);
        model.addAttribute("examId", examId);
        model.addAttribute("examTitle", exam.getTitle());
        model.addAttribute("durationMinutes", exam.getDurationMinutes());
        model.addAttribute("passMark", passMark);
        model.addAttribute("startTime", examSession.startTime);
        model.addAttribute("totalQuestions", safeQuestions.size());
        model.addAttribute("pageTitle", "Phòng Thi - " + exam.getTitle());
        model.addAttribute("active", "exam");

        return "exam/room";
    }

    // POST - Lưu câu trả lời tạm thời (Auto-save)
    @PostMapping("/{examId}/save-answer")
    @ResponseBody
    public Map<String, Object> saveAnswer(@PathVariable("examId") Long examId,
                                          @RequestParam("questionIndex") int questionIndex,
                                          @RequestParam("answer") String answer,
                                          HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        ExamSession examSession = examSessions.get(userId);

        Map<String, Object> response = new HashMap<>();

        if (examSession == null) {
            response.put("success", false);
            response.put("message", "Phiên thi không tồn tại");
            return response;
        }

        if (examSession.isTimeUp()) {
            response.put("success", false);
            response.put("message", "Đã hết thời gian làm bài thi");
            return response;
        }

        if (questionIndex >= 0 && questionIndex < examSession.answers.length) {
            examSession.answers[questionIndex] = answer;
        }
        response.put("success", true);
        response.put("message", "Đã lưu tạm câu trả lời");

        return response;
    }

    // POST - Nộp bài thi (CHẤM ĐIỂM 100% TRÊN BACKEND LOGIC)
    @PostMapping("/{examId}/submit")
    public String submitExam(@PathVariable("examId") Long examId,
                            @RequestParam(value = "answers", required = false) String[] answers,
                            jakarta.servlet.http.HttpServletRequest request,
                            HttpSession session, Model model,
                            org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        ExamSession examSession = examSessions.get(userId);

        try {
            if (examSession == null || !examId.equals(examSession.examId)) {
                redirectAttributes.addFlashAttribute("error", "Phiên thi không tồn tại hoặc đã nộp rồi");
                return "redirect:/mock-exam";
            }

            int correctAnswers = 0;
            int totalQuestions = examSession.questions.size();

            String[] finalAnswers = examSession.answers;
            if (answers != null && answers.length > 0) {
                for (int i = 0; i < answers.length && i < finalAnswers.length; i++) {
                    if (answers[i] != null && !answers[i].isEmpty()) {
                        finalAnswers[i] = answers[i];
                    }
                }
            }
            for (int i = 0; i < totalQuestions && i < finalAnswers.length; i++) {
                String indexedParam = request.getParameter("answers[" + i + "]");
                if (indexedParam != null && !indexedParam.trim().isEmpty()) {
                    finalAnswers[i] = indexedParam.trim();
                }
            }

            // SO KHỚP ĐÁP ÁN TRÊN BACKEND 100%
            List<Map<String, Object>> reviewList = new ArrayList<>();
            Map<String, String> userAnswersMap = new HashMap<>();

            for (int i = 0; i < totalQuestions; i++) {
                Question q = examSession.questions.get(i);
                String userChoice = (finalAnswers != null && i < finalAnswers.length) ? finalAnswers[i] : null;

                if (userChoice != null) {
                    userAnswersMap.put("q_" + q.getId(), userChoice);
                    userAnswersMap.put(String.valueOf(q.getId()), userChoice);
                }

                boolean isCorrect = (userChoice != null && userChoice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim()));
                if (isCorrect) {
                    correctAnswers++;
                }

                Map<String, Object> review = new HashMap<>();
                review.put("index", i + 1);
                review.put("questionId", q.getId());
                review.put("questionText", q.getQuestionText());
                review.put("optionA", q.getOptionA());
                review.put("optionB", q.getOptionB());
                review.put("optionC", q.getOptionC());
                review.put("optionD", q.getOptionD());
                review.put("userChoice", userChoice != null ? userChoice : "Chưa trả lời");
                review.put("correctAnswer", q.getCorrectAnswer());
                review.put("isCorrect", isCorrect);
                review.put("explanation", q.getExplanation());
                reviewList.add(review);
            }

            int scorePercent = (totalQuestions > 0) ? (correctAnswers * 100 / totalQuestions) : 0;
            int passMark = examSession.passMark;
            boolean isPassed = (scorePercent >= passMark);

            // Lấy tiêu đề bài thi
            String examTitle = mockExamRepository.findById(examId)
                    .map(MockExam::getTitle)
                    .orElse("Bài kiểm tra trắc nghiệm");

            // Lưu kết quả vào DB
            ExamResult er = new ExamResult();
            er.setUserId(userId);
            er.setExamId(examId);
            er.setScore(scorePercent);
            er.setCorrectAnswers(correctAnswers);
            er.setTotalQuestions(totalQuestions);
            er.setExamTitle(examTitle);
            er.setPassMark(passMark);
            er.setIsPassed(isPassed);
            er.setStatus("COMPLETED");
            er.setStartedAt(examSession.startTime);
            er.setCompletedAt(LocalDateTime.now());

            try {
                er.setUserAnswersJson(objectMapper.writeValueAsString(userAnswersMap));
            } catch (Exception ignored) {}

            examResultRepository.save(er);

            try {
                String notifTitle = isPassed ? "🎉 Đạt kết quả bài thi thử!" : "📝 Đã nộp bài thi thử";
                String notifMsg = "Bạn đã hoàn thành bài thi '" + examTitle + "' với số điểm " + scorePercent + "% (" + (isPassed ? "ĐẠT" : "KHÔNG ĐẠT") + ").";
                notificationService.sendNotification(userId, notifTitle, notifMsg, "EXAM", "/mock-exam/result/" + er.getId());
            } catch (Exception ignored) {}

            // Trigger gamification (XP, Streak, Badges)
            try {
                List<String> newBadges = gamificationService.onExamCompleted(userId, examId, scorePercent, isPassed);
                model.addAttribute("newBadges", newBadges);
                model.addAttribute("streak", gamificationService.calculateStreak(userId));
                model.addAttribute("totalXp", gamificationService.getUserTotalXp(userId));
                model.addAttribute("level", gamificationService.getUserLevel(userId));
            } catch (Exception ignored) {}

            model.addAttribute("resultId", er.getId());
            model.addAttribute("score", scorePercent);
            model.addAttribute("totalQuestions", totalQuestions);
            model.addAttribute("correctAnswers", correctAnswers);
            model.addAttribute("passMark", passMark);
            model.addAttribute("isPassed", isPassed);
            model.addAttribute("examId", examId);
            model.addAttribute("examTitle", examTitle);
            model.addAttribute("reviews", reviewList);
            model.addAttribute("pageTitle", "Kết Quả Thi - " + (isPassed ? "ĐẠT" : "KHÔNG ĐẠT"));
            model.addAttribute("active", "exam");

            // Xóa phiên làm bài khỏi bộ nhớ
            examSessions.remove(userId);
            return "exam/result";

        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi nộp bài thi: " + e.getMessage());
            return "redirect:/mock-exam";
        }
    }

    // GET - Lịch sử thi
    @GetMapping("/history")
    public String examHistory(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        List<ExamResult> history = examResultRepository.findByUserIdOrderByCompletedAtDesc(userId);

        model.addAttribute("history", history);
        model.addAttribute("pageTitle", "Lịch sử thi thử");
        model.addAttribute("active", "exam");

        return "exam/history";
    }

    // GET - Chi tiết kết quả thi
    @GetMapping("/result/{resultId}")
    public String getExamResult(@PathVariable("resultId") Long resultId, Model model, HttpSession session,
                                org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Optional<ExamResult> erOpt = examResultRepository.findById(resultId);
        if (erOpt.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy kết quả thi");
            return "redirect:/mock-exam";
        }

        ExamResult er = erOpt.get();
        Long currentUserId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");
        boolean isStaff = "ADMIN".equalsIgnoreCase(role) || "INSTRUCTOR".equalsIgnoreCase(role);
        if (!isStaff && (er.getUserId() == null || !er.getUserId().equals(currentUserId))) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền xem kết quả thi của người khác.");
            return "redirect:/mock-exam";
        }
        List<Question> questions = questionRepository.findByQuizId(er.getExamId());

        Map<String, String> userAnswersMap = new HashMap<>();
        if (er.getUserAnswersJson() != null && !er.getUserAnswersJson().isEmpty()) {
            try {
                userAnswersMap = objectMapper.readValue(er.getUserAnswersJson(), Map.class);
            } catch (Exception ignored) {}
        }

        List<Map<String, Object>> reviewList = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            Question q = questions.get(i);
            String userChoice = userAnswersMap.get("q_" + q.getId());
            if (userChoice == null) userChoice = userAnswersMap.get(String.valueOf(q.getId()));
            if (userChoice == null) userChoice = userAnswersMap.get(String.valueOf(i));

            boolean isCorrect = (userChoice != null && userChoice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim()));

            Map<String, Object> review = new HashMap<>();
            review.put("index", i + 1);
            review.put("questionId", q.getId());
            review.put("questionText", q.getQuestionText());
            review.put("optionA", q.getOptionA());
            review.put("optionB", q.getOptionB());
            review.put("optionC", q.getOptionC());
            review.put("optionD", q.getOptionD());
            review.put("userChoice", userChoice != null ? userChoice : "Chưa trả lời");
            review.put("correctAnswer", q.getCorrectAnswer());
            review.put("isCorrect", isCorrect);
            review.put("explanation", q.getExplanation());
            reviewList.add(review);
        }

        model.addAttribute("resultId", er.getId());
        model.addAttribute("score", er.getScore());
        model.addAttribute("totalQuestions", er.getTotalQuestions());
        model.addAttribute("correctAnswers", er.getCorrectAnswers());
        model.addAttribute("passMark", er.getPassMark() != null ? er.getPassMark() : 70);
        model.addAttribute("isPassed", Boolean.TRUE.equals(er.getIsPassed()));
        model.addAttribute("examId", er.getExamId());
        model.addAttribute("examTitle", er.getExamTitle());
        model.addAttribute("reviews", reviewList);
        model.addAttribute("pageTitle", "Chi tiết kết quả thi - " + er.getExamTitle());
        model.addAttribute("active", "exam");

        return "exam/result";
    }

    // POST - Hủy bài thi
    @PostMapping("/{examId}/cancel")
    public String cancelExam(@PathVariable("examId") Long examId, HttpSession session,
                             org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        Long userId = (Long) session.getAttribute("userId");
        if (userId != null) {
            examSessions.remove(userId);
        }
        session.removeAttribute("examId");
        redirectAttributes.addFlashAttribute("info", "Đã hủy bài thi");
        return "redirect:/mock-exam";
    }
}
