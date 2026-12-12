package com.ngoquanghieu.itlearning.practice.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.*;
import java.util.concurrent.ConcurrentHashMap;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.codingchallenge.entity.ChallengeTestCase;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.gamification.service.GamificationService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.GradingResult;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.practice.entity.PracticeWrongQuestion;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.GradingDetailRepository;
import com.ngoquanghieu.itlearning.practice.repository.GradingResultRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeWrongQuestionRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import com.ngoquanghieu.itlearning.typing.entity.TypingTestResult;
import com.ngoquanghieu.itlearning.typing.service.TypingPracticeService;

@RestController
@RequestMapping("/api/web")
public class WebPracticeExamApiController {

    @Autowired private QuestionRepository questionRepository;
    @Autowired private MockExamRepository mockExamRepository;
    @Autowired private ExamResultRepository examResultRepository;
    @Autowired private CertExamRepository certExamRepository;
    @Autowired private SubjectRepository subjectRepository;
    @Autowired private GradingResultRepository gradingResultRepository;
    @Autowired private GradingDetailRepository gradingDetailRepository;
    @Autowired private PracticeSubmissionRepository practiceSubmissionRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private CodingChallengeService codingChallengeService;
    @Autowired private CodeRunnerService codeRunnerService;
    @Autowired private TypingPracticeService typingPracticeService;
    @Autowired private PracticeWrongQuestionRepository practiceWrongQuestionRepository;

    @Autowired(required = false) private NotificationService notificationService;
    @Autowired(required = false) private GamificationService gamificationService;

    private final ObjectMapper objectMapper = new ObjectMapper();
    private final Map<String, ActiveExamSession> examSessions = new ConcurrentHashMap<>();

    private static class ActiveExamSession {
        final Long userId;
        final Long examId;
        final int durationMinutes;
        final int passMark;
        final LocalDateTime startTime;
        final List<Question> questions;
        final Map<Integer, String> answers = new ConcurrentHashMap<>();

        ActiveExamSession(Long userId, Long examId, int durationMinutes, int passMark, List<Question> questions) {
            this.userId = userId;
            this.examId = examId;
            this.durationMinutes = durationMinutes;
            this.passMark = passMark;
            this.startTime = LocalDateTime.now();
            this.questions = questions;
        }

        boolean isTimeUp() {
            return LocalDateTime.now().isAfter(startTime.plusMinutes(durationMinutes + 2L));
        }
    }

    private String sessionKey(Long userId, Long examId) {
        return userId + ":" + examId;
    }

    // ==================== DTO MAPPERS ====================

    private Map<String, Object> toMockExamDto(MockExam e) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", e.getId());
        m.put("title", e.getTitle());
        m.put("description", e.getDescription());
        m.put("category", e.getCategory());
        m.put("type", e.getType());
        m.put("totalQuestions", e.getTotalQuestions() != null ? e.getTotalQuestions() : 0);
        m.put("durationMinutes", e.getDurationMinutes() != null ? e.getDurationMinutes() : 60);
        m.put("passMark", e.getPassMark());
        m.put("shuffleQuestions", e.getShuffleQuestions());
        m.put("shuffleOptions", e.getShuffleOptions());
        m.put("status", e.getStatus());
        m.put("statusLabel", e.getStatusLabel());
        m.put("isActive", e.getIsActive());
        m.put("isContest", e.getIsContest());
        m.put("maxAttempts", e.getMaxAttempts() != null ? e.getMaxAttempts() : 0);
        m.put("prizeInfo", e.getPrizeInfo());
        m.put("createdBy", e.getCreatedBy());
        m.put("createdByRole", e.getCreatedByRole());
        m.put("createdAt", e.getCreatedAt());
        return m;
    }

    private Map<String, Object> toCertExamDto(CertExam ce) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", ce.getId());
        m.put("title", ce.getTitle());
        m.put("certificate", ce.getCertificate());
        m.put("description", ce.getDescription());
        m.put("durationMinutes", ce.getDurationMinutes());
        m.put("passScore", ce.getPassScore());
        m.put("totalScore", ce.getTotalScore());
        m.put("examFormat", ce.getExamFormat());
        m.put("formatLabel", ce.getFormatLabel());
        m.put("theoryOnly", ce.isTheoryOnly());
        m.put("practiceOnly", ce.isPracticeOnly());
        m.put("combined", ce.isCombined());
        m.put("questionCount", ce.getQuestionCount());
        m.put("taskCount", ce.getTaskCount());
        m.put("maxAttempts", ce.getMaxAttempts());
        m.put("status", ce.getStatus());
        m.put("publishedAt", ce.getPublishedAt());
        if (ce.getSubject() != null) {
            Subject s = ce.getSubject();
            Map<String, Object> sm = new LinkedHashMap<>();
            sm.put("id", s.getId());
            sm.put("code", s.getCode());
            sm.put("name", s.getName());
            sm.put("icon", s.getIcon());
            m.put("subject", sm);
        }
        return m;
    }

    private Map<String, Object> toSubjectDto(Subject s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("code", s.getCode());
        m.put("name", s.getName());
        m.put("icon", s.getIcon());
        m.put("description", s.getDescription());
        return m;
    }

    private Map<String, Object> toChallengeDto(CodingChallenge c, Map<String, Object> stats, boolean solved, String courseTitle) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("description", c.getDescription());
        m.put("inputFormat", c.getInputFormat());
        m.put("outputFormat", c.getOutputFormat());
        m.put("constraintsText", c.getConstraintsText());
        m.put("difficulty", c.getDifficulty());
        m.put("allowedLanguages", codingChallengeService.getAllowedLanguages(c));
        m.put("courseId", c.getCourseId());
        m.put("courseTitle", courseTitle);
        m.put("lessonId", c.getLessonId());
        m.put("timeLimitMs", c.getTimeLimitMs());
        m.put("points", c.getPoints());
        m.put("tags", c.getTags());
        m.put("isPublished", c.getIsPublished());
        m.put("solved", solved);
        m.put("stats", stats);
        return m;
    }

    private Map<String, Object> toQuestionDto(Question q, boolean includeAnswer) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", q.getId());
        m.put("quizId", q.getQuizId());
        m.put("questionText", q.getQuestionText());
        m.put("optionA", q.getOptionA());
        m.put("optionB", q.getOptionB());
        m.put("optionC", q.getOptionC());
        m.put("optionD", q.getOptionD());
        m.put("type", q.getType());
        m.put("category", q.getCategory());
        m.put("difficulty", q.getDifficulty());
        m.put("difficultyLabel", q.getDifficultyLabel());
        m.put("points", q.getPoints());
        if (includeAnswer) {
            m.put("correctAnswer", q.getCorrectAnswer());
            m.put("explanation", q.getExplanation());
        }
        return m;
    }

    private Map<String, Object> toGradingResultDto(GradingResult r, Lesson lesson, Course course) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", r.getId());
        m.put("submissionId", r.getSubmissionId());
        m.put("userId", r.getUserId());
        m.put("lessonId", r.getLessonId());
        m.put("score", r.getScore());
        m.put("maxPossibleScore", r.getMaxPossibleScore());
        m.put("isPassed", r.getIsPassed());
        m.put("summary", r.getSummary());
        m.put("gradedAt", r.getGradedAt());
        if (lesson != null) {
            m.put("lessonTitle", lesson.getTitle());
            m.put("courseId", lesson.getCourseId());
        }
        if (course != null) {
            m.put("courseTitle", course.getTitle());
        }
        return m;
    }

    private Map<String, Object> toExamResultDto(ExamResult er) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", er.getId());
        m.put("userId", er.getUserId());
        m.put("examId", er.getExamId());
        m.put("examTitle", er.getExamTitle());
        m.put("score", er.getScore());
        m.put("correctAnswers", er.getCorrectAnswers());
        m.put("totalQuestions", er.getTotalQuestions());
        m.put("passMark", er.getPassMark());
        m.put("isPassed", er.getIsPassed());
        m.put("status", er.getStatus());
        m.put("startedAt", er.getStartedAt());
        m.put("completedAt", er.getCompletedAt());
        return m;
    }

    // ==================== 1. PRACTICE HUB ====================

    @GetMapping("/practice")
    public ResponseEntity<Map<String, Object>> getPracticeHub(
            @RequestParam(value = "courseId", required = false) Long courseId,
            @RequestParam(value = "difficulty", required = false) String difficulty,
            @RequestParam(value = "subjectId", required = false) Long subjectId,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Question> questions = new ArrayList<>();
        try {
            questions = questionRepository.findAll();
        } catch (Exception ignored) {}

        List<MockExam> mockExams = new ArrayList<>();
        try {
            mockExams = mockExamRepository.findByIsActiveAndStatusOrderByCreatedAtDesc(true, "PUBLISHED");
            if (mockExams.isEmpty()) {
                mockExams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
            }
            for (MockExam m : mockExams) {
                try {
                    int qCount = questionRepository.findByQuizId(m.getId()).size();
                    if (qCount > 0 && (m.getTotalQuestions() == null || m.getTotalQuestions() != qCount)) {
                        m.setTotalQuestions(qCount);
                        mockExamRepository.save(m);
                    }
                } catch (Exception ignored) {}
            }
        } catch (Exception ignored) {}

        List<Subject> certSubjects = new ArrayList<>();
        List<CertExam> allCertExams = new ArrayList<>();
        List<CertExam> certExams = new ArrayList<>();
        try {
            certSubjects = subjectRepository.findAllByOrderByIdAsc();
            allCertExams = certExamRepository.findByStatusOrderByPublishedAtDesc(CertConstants.EXAM_PUBLISHED);
            certExams = allCertExams;
            if (subjectId != null) {
                certExams = allCertExams.stream()
                        .filter(e -> e.getSubject() != null && subjectId.equals(e.getSubject().getId()))
                        .toList();
            }
        } catch (Exception ignored) {}

        List<Course> courses = new ArrayList<>();
        Map<Long, String> courseTitles = new HashMap<>();
        try {
            courses = courseRepository.findByIsActiveTrue();
            for (Course crs : courses) {
                courseTitles.put(crs.getId(), crs.getTitle());
            }
        } catch (Exception ignored) {}

        List<Map<String, Object>> challengeDtos = new ArrayList<>();
        Set<Long> solvedChallenges = new HashSet<>();
        int totalPublishedChallenges = 0;
        try {
            List<CodingChallenge> challenges = new ArrayList<>(codingChallengeService.listPublished(courseId));
            if (difficulty != null && !difficulty.isBlank()) {
                challenges.removeIf(c -> !difficulty.equalsIgnoreCase(c.getDifficulty()));
            }
            solvedChallenges = codingChallengeService.solvedIds(userId);
            totalPublishedChallenges = codingChallengeService.listPublished(null).size();
            for (CodingChallenge c : challenges) {
                Map<String, Object> stats = codingChallengeService.stats(c);
                String cTitle = c.getCourseId() != null ? courseTitles.get(c.getCourseId()) : null;
                challengeDtos.add(toChallengeDto(c, stats, solvedChallenges.contains(c.getId()), cTitle));
            }
        } catch (Exception ignored) {}

        Set<String> categories = new LinkedHashSet<>();
        for (MockExam m : mockExams) {
            if (m.getCategory() != null) categories.add(m.getCategory());
        }
        for (Question q : questions) {
            if (q.getCategory() != null) categories.add(q.getCategory());
        }

        Map<String, Object> userStats = new LinkedHashMap<>();
        userStats.put("solvedChallengesCount", solvedChallenges.size());
        userStats.put("totalChallengesCount", totalPublishedChallenges);
        userStats.put("totalQuestionsCount", questions.size());
        try {
            List<ExamResult> recentExams = examResultRepository.findByUserIdOrderByCompletedAtDesc(userId);
            userStats.put("examsTakenCount", recentExams.size());
            userStats.put("examsPassedCount", recentExams.stream().filter(r -> Boolean.TRUE.equals(r.getIsPassed())).count());
        } catch (Exception ignored) {}
        try {
            typingPracticeService.getUserPersonalBest(userId).ifPresent(pb -> {
                userStats.put("bestTypingWpm", pb.getWpm());
                userStats.put("bestTypingAccuracy", pb.getAccuracy());
            });
        } catch (Exception ignored) {}

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("mockExams", mockExams.stream().map(this::toMockExamDto).toList());
        resp.put("certExams", certExams.stream().map(this::toCertExamDto).toList());
        resp.put("totalCertExams", allCertExams.size());
        resp.put("certSubjects", certSubjects.stream().map(this::toSubjectDto).toList());
        resp.put("challenges", challengeDtos);
        resp.put("courses", courses.stream().map(WebApiHelper::toCourseDto).toList());
        resp.put("categories", new ArrayList<>(categories));
        resp.put("totalQuestions", questions.size());
        resp.put("solvedCount", solvedChallenges.size());
        resp.put("totalCount", totalPublishedChallenges);
        resp.put("userStats", userStats);
        resp.put("userRole", WebApiHelper.getUserRole(session));
        return ResponseEntity.ok(resp);
    }

    // ==================== 2. PRACTICE CREATE QUESTION ====================

    @PostMapping("/practice/create")
    public ResponseEntity<Map<String, Object>> createPracticeQuestion(
            @RequestBody Map<String, Object> body, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ giảng viên hoặc quản trị viên mới có thể tạo câu hỏi.");
        }

        String questionText = str(body.get("questionText"));
        if (questionText == null || questionText.isBlank()) {
            return WebApiHelper.badRequest("Nội dung câu hỏi không được để trống.");
        }
        String correctAnswer = str(body.get("correctAnswer"));
        if (correctAnswer == null || correctAnswer.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng chọn đáp án đúng.");
        }

        long targetQuizId = parseLong(body.get("quizId"), 1L);
        if (body.get("quizId") != null) {
            Optional<MockExam> examOpt = mockExamRepository.findById(targetQuizId);
            if (examOpt.isPresent() && !WebApiHelper.canModifyInstructorResource(session, examOpt.get().getCreatedById())) {
                return WebApiHelper.forbidden("Bạn không có quyền thêm câu hỏi vào đề thi của giảng viên khác.");
            }
        }

        Question q = new Question();
        q.setQuizId(targetQuizId);
        q.setQuestionText(questionText.trim());
        q.setOptionA(str(body.get("optionA")));
        q.setOptionB(str(body.get("optionB")));
        q.setOptionC(str(body.get("optionC")));
        q.setOptionD(str(body.get("optionD")));
        q.setCorrectAnswer(correctAnswer.trim().toUpperCase(Locale.ROOT));
        q.setExplanation(str(body.get("explanation")));
        q.setCategory(str(body.get("category")) != null && !str(body.get("category")).isBlank()
                ? str(body.get("category")).trim() : "Microsoft Word");
        q.setDifficulty(parseInt(body.get("difficulty"), 1));
        q.setPoints(parseInt(body.get("points"), 1));
        q.setType(str(body.get("type")) != null && !str(body.get("type")).isBlank()
                ? str(body.get("type")).trim() : "MULTIPLE_CHOICE");

        Question saved = questionRepository.save(q);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("message", "Tạo câu hỏi trắc nghiệm thành công.");
        resp.put("question", toQuestionDto(saved, true));
        return ResponseEntity.ok(resp);
    }

    // ==================== 3. PRACTICE QUIZ & CUSTOM SESSION ====================

    @GetMapping("/practice/meta")
    public ResponseEntity<Map<String, Object>> getPracticeMeta(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Question> allQuestions = questionRepository.findAll();
        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        Map<String, Set<String>> subjectTopics = new LinkedHashMap<>();
        subjectTopics.put("Tất cả môn học", new LinkedHashSet<>());

        for (Question q : allQuestions) {
            String cat = (q.getCategory() != null && !q.getCategory().isBlank()) ? q.getCategory().trim() : "Tin học cơ bản";
            categoryCounts.merge(cat, 1L, Long::sum);
            String subj = inferSubjectGroup(cat);
            subjectTopics.computeIfAbsent(subj, k -> new LinkedHashSet<>()).add(cat);
            subjectTopics.get("Tất cả môn học").add(cat);
        }

        List<PracticeWrongQuestion> wrongList = practiceWrongQuestionRepository.findByUserIdOrderByLastWrongAtDesc(userId);
        Map<String, Long> wrongByTopic = new LinkedHashMap<>();
        for (PracticeWrongQuestion w : wrongList) {
            String cat = (w.getCategory() != null && !w.getCategory().isBlank()) ? w.getCategory().trim() : "Chung";
            wrongByTopic.merge(cat, 1L, Long::sum);
        }

        List<Map<String, Object>> subjects = new ArrayList<>();
        for (Map.Entry<String, Set<String>> e : subjectTopics.entrySet()) {
            long count = "Tất cả môn học".equals(e.getKey())
                    ? allQuestions.size()
                    : e.getValue().stream().mapToLong(t -> categoryCounts.getOrDefault(t, 0L)).sum();
            if (count > 0 || "Tất cả môn học".equals(e.getKey())) {
                Map<String, Object> sm = new LinkedHashMap<>();
                sm.put("name", e.getKey());
                sm.put("count", count);
                sm.put("topics", new ArrayList<>(e.getValue()));
                subjects.add(sm);
            }
        }

        List<Map<String, Object>> weakTopics = new ArrayList<>();
        for (Map.Entry<String, Long> e : wrongByTopic.entrySet()) {
            long totalInTopic = categoryCounts.getOrDefault(e.getKey(), e.getValue());
            Map<String, Object> wm = new LinkedHashMap<>();
            wm.put("topic", e.getKey());
            wm.put("wrongCount", e.getValue());
            wm.put("totalCount", totalInTopic);
            weakTopics.add(wm);
        }
        weakTopics.sort((a, b) -> Long.compare((Long) b.get("wrongCount"), (Long) a.get("wrongCount")));

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("totalQuestions", allQuestions.size());
        resp.put("wrongQuestionCount", wrongList.size());
        resp.put("subjects", subjects);
        resp.put("categoryCounts", categoryCounts);
        resp.put("weakTopics", weakTopics);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/practice/start")
    public ResponseEntity<Map<String, Object>> startCustomPractice(
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Map<String, Object> cfg = body != null ? body : Map.of();
        String subject = cfg.get("subject") != null ? String.valueOf(cfg.get("subject")).trim() : "Tất cả môn học";
        String difficulty = cfg.get("difficulty") != null ? String.valueOf(cfg.get("difficulty")).trim().toUpperCase(Locale.ROOT) : "ALL";
        int requestedCount = 20;
        if (cfg.get("questionCount") instanceof Number n) {
            requestedCount = Math.max(1, Math.min(100, n.intValue()));
        } else if (cfg.get("questionCount") != null) {
            try {
                requestedCount = Math.max(1, Math.min(100, Integer.parseInt(String.valueOf(cfg.get("questionCount")))));
            } catch (NumberFormatException ignored) {}
        }
        boolean shuffle = cfg.get("shuffle") == null || Boolean.parseBoolean(String.valueOf(cfg.get("shuffle")));
        boolean showAnswerImmediately = cfg.get("showAnswerImmediately") == null || Boolean.parseBoolean(String.valueOf(cfg.get("showAnswerImmediately")));
        boolean enableAiExplain = cfg.get("enableAiExplain") == null || Boolean.parseBoolean(String.valueOf(cfg.get("enableAiExplain")));
        boolean onlyWrongQuestions = Boolean.parseBoolean(String.valueOf(cfg.get("onlyWrongQuestions")));

        List<String> topics = new ArrayList<>();
        if (cfg.get("topics") instanceof List<?> rawTopics) {
            for (Object t : rawTopics) {
                if (t != null && !String.valueOf(t).isBlank()) {
                    topics.add(String.valueOf(t).trim().toLowerCase(Locale.ROOT));
                }
            }
        }

        List<Question> pool = new ArrayList<>(questionRepository.findAll());

        // Filter by wrong questions if requested
        if (onlyWrongQuestions) {
            Set<Long> wrongIds = new HashSet<>();
            for (PracticeWrongQuestion w : practiceWrongQuestionRepository.findByUserIdOrderByLastWrongAtDesc(userId)) {
                wrongIds.add(w.getQuestionId());
            }
            pool.removeIf(q -> !wrongIds.contains(q.getId()));
        }

        // Filter by subject group
        if (!subject.isBlank() && !"Tất cả môn học".equalsIgnoreCase(subject) && !"ALL".equalsIgnoreCase(subject)) {
            String subjLower = subject.toLowerCase(Locale.ROOT);
            pool.removeIf(q -> {
                String cat = q.getCategory() != null ? q.getCategory().trim() : "Tin học cơ bản";
                String inferred = inferSubjectGroup(cat).toLowerCase(Locale.ROOT);
                return !inferred.equals(subjLower) && !cat.toLowerCase(Locale.ROOT).contains(subjLower);
            });
        }

        // Filter by selected topics
        if (!topics.isEmpty()) {
            pool.removeIf(q -> {
                String cat = q.getCategory() != null ? q.getCategory().trim().toLowerCase(Locale.ROOT) : "";
                return topics.stream().noneMatch(t -> cat.equals(t) || cat.contains(t));
            });
        }

        // Filter by difficulty (1=EASY, 2=MEDIUM, 3=HARD)
        if (!"ALL".equals(difficulty) && !"MIXED".equals(difficulty)) {
            int targetDiff = "EASY".equals(difficulty) ? 1 : ("MEDIUM".equals(difficulty) ? 2 : ("HARD".equals(difficulty) ? 3 : 0));
            if (targetDiff > 0) {
                pool.removeIf(q -> q.getDifficulty() != null && q.getDifficulty() != targetDiff);
            }
        }

        // Deduplicate by normalized question text
        Map<String, Question> unique = new LinkedHashMap<>();
        for (Question q : pool) {
            String key = q.getQuestionText() != null ? q.getQuestionText().trim().toLowerCase(Locale.ROOT) : String.valueOf(q.getId());
            unique.putIfAbsent(key, q);
        }
        List<Question> selected = new ArrayList<>(unique.values());
        int availableCount = selected.size();

        if (availableCount == 0) {
            return WebApiHelper.badRequest(onlyWrongQuestions
                    ? "Bạn chưa có câu hỏi nào làm sai phù hợp với bộ lọc này!"
                    : "Không tìm thấy câu hỏi nào phù hợp với bộ lọc đã chọn. Hãy mở rộng chủ đề hoặc độ khó.");
        }

        if (shuffle) {
            Collections.shuffle(selected);
        }
        if (selected.size() > requestedCount) {
            selected = new ArrayList<>(selected.subList(0, requestedCount));
        }

        StringBuilder titleSb = new StringBuilder("Luyện tập");
        if (onlyWrongQuestions) {
            titleSb.append(" câu từng sai");
        } else if (!"Tất cả môn học".equalsIgnoreCase(subject) && !"ALL".equalsIgnoreCase(subject)) {
            titleSb.append(" ").append(subject);
        } else {
            titleSb.append(" Trắc nghiệm tổng hợp");
        }
        if (!topics.isEmpty() && topics.size() <= 2) {
            titleSb.append(" (").append(String.join(", ", topics)).append(")");
        }

        String warning = availableCount < requestedCount
                ? "Chỉ có " + availableCount + " câu hỏi phù hợp (bạn yêu cầu " + requestedCount + " câu). Hệ thống đã lấy toàn bộ câu khả dụng."
                : null;

        Map<String, Object> configOut = new LinkedHashMap<>();
        configOut.put("subject", subject);
        configOut.put("topics", topics);
        configOut.put("difficulty", difficulty);
        configOut.put("questionCount", selected.size());
        configOut.put("shuffle", shuffle);
        configOut.put("showAnswerImmediately", showAnswerImmediately);
        configOut.put("enableAiExplain", enableAiExplain);
        configOut.put("onlyWrongQuestions", onlyWrongQuestions);

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("quizTitle", titleSb.toString());
        resp.put("availableCount", availableCount);
        resp.put("totalQuestions", selected.size());
        resp.put("warning", warning);
        resp.put("config", configOut);
        resp.put("questions", selected.stream().map(q -> toQuestionDto(q, true)).toList());
        return ResponseEntity.ok(resp);
    }

    private String inferSubjectGroup(String category) {
        if (category == null || category.isBlank()) return "Tin học cơ bản";
        String low = category.toLowerCase(Locale.ROOT);
        if (low.contains("word")) return "Microsoft Word";
        if (low.contains("excel")) return "Microsoft Excel";
        if (low.contains("powerpoint") || low.contains("ppt") || low.contains("trình chiếu")) return "Microsoft PowerPoint";
        if (low.contains("lập trình") || low.contains("java") || low.contains("python") || low.contains("c++") || low.contains("sql") || low.contains("web")) return "Lập trình";
        return "Tin học cơ bản";
    }

    @GetMapping({"/practice/quiz", "/practice/quiz/{id}"})
    public ResponseEntity<Map<String, Object>> getPracticeQuiz(
            @PathVariable(value = "id", required = false) Long id,
            @RequestParam(value = "category", required = false) String category,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Question> questions;
        if (id != null && id > 0) {
            questions = questionRepository.findByQuizId(id);
            if (questions.isEmpty()) {
                questions = questionRepository.findAll();
            }
        } else {
            questions = questionRepository.findAll();
        }

        if (category != null && !category.isBlank() && !"ALL".equalsIgnoreCase(category)) {
            String catLower = category.toLowerCase(Locale.ROOT);
            questions = questions.stream()
                    .filter(q -> q.getCategory() != null && q.getCategory().toLowerCase(Locale.ROOT).contains(catLower))
                    .toList();
        }

        String quizTitle = "Luyện tập Trắc nghiệm Tin học";
        if (id != null) {
            quizTitle = mockExamRepository.findById(id).map(MockExam::getTitle).orElse(quizTitle);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("quizId", id != null ? id : 1L);
        resp.put("quizTitle", quizTitle);
        resp.put("questions", questions.stream().map(q -> toQuestionDto(q, true)).toList());
        resp.put("totalQuestions", questions.size());
        return ResponseEntity.ok(resp);
    }

    @PostMapping({"/practice/quiz/submit", "/practice/quiz/{id}/submit"})
    public ResponseEntity<Map<String, Object>> submitPracticeQuiz(
            @PathVariable(value = "id", required = false) Long id,
            @RequestBody(required = false) Map<String, Object> payload,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Long quizId = id != null ? id : 1L;
        List<Question> questions = new ArrayList<>();

        // Support custom practice sessions sending explicit questionIds
        if (payload != null && payload.get("questionIds") instanceof List<?> rawIds && !rawIds.isEmpty()) {
            List<Long> qIds = new ArrayList<>();
            for (Object o : rawIds) {
                try {
                    qIds.add(o instanceof Number n ? n.longValue() : Long.parseLong(String.valueOf(o)));
                } catch (NumberFormatException ignored) {}
            }
            if (!qIds.isEmpty()) {
                Map<Long, Question> byId = new HashMap<>();
                questionRepository.findAllById(qIds).forEach(q -> byId.put(q.getId(), q));
                for (Long qId : qIds) {
                    if (byId.containsKey(qId)) questions.add(byId.get(qId));
                }
            }
        }

        if (questions.isEmpty()) {
            questions = id != null ? questionRepository.findByQuizId(quizId) : questionRepository.findAll();
            if (questions.isEmpty()) {
                questions = questionRepository.findAll();
            }
        }

        Map<String, String> userAnswers = extractAnswersMap(payload);
        int correctCount = 0;
        int wrongCount = 0;
        int skippedCount = 0;
        List<Map<String, Object>> reviews = new ArrayList<>();
        Map<String, int[]> topicStats = new LinkedHashMap<>(); // [correct, total]

        for (int i = 0; i < questions.size(); i++) {
            Question q = questions.get(i);
            String choice = userAnswers.get(String.valueOf(q.getId()));
            if (choice == null) choice = userAnswers.get(String.valueOf(i));
            boolean isSkipped = (choice == null || choice.trim().isEmpty());
            boolean isCorrect = !isSkipped && q.getCorrectAnswer() != null
                    && choice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim());

            String cat = (q.getCategory() != null && !q.getCategory().isBlank()) ? q.getCategory().trim() : "Tin học cơ bản";
            int[] st = topicStats.computeIfAbsent(cat, k -> new int[2]);
            st[1]++;

            if (isCorrect) {
                correctCount++;
                st[0]++;
                // User answered correctly -> remove from personal wrong-question list
                practiceWrongQuestionRepository.findByUserIdAndQuestionId(userId, q.getId())
                        .ifPresent(practiceWrongQuestionRepository::delete);
            } else {
                if (isSkipped) skippedCount++;
                else wrongCount++;
                // Track wrong/unanswered question for "Chỉ luyện câu từng sai"
                PracticeWrongQuestion wq = practiceWrongQuestionRepository.findByUserIdAndQuestionId(userId, q.getId())
                        .orElseGet(() -> {
                            PracticeWrongQuestion nw = new PracticeWrongQuestion();
                            nw.setUserId(userId);
                            nw.setQuestionId(q.getId());
                            nw.setWrongCount(0);
                            return nw;
                        });
                wq.setCategory(cat);
                wq.setWrongCount((wq.getWrongCount() != null ? wq.getWrongCount() : 0) + 1);
                wq.setLastWrongAt(LocalDateTime.now());
                practiceWrongQuestionRepository.save(wq);
            }

            Map<String, Object> r = new LinkedHashMap<>();
            r.put("index", i + 1);
            r.put("questionId", q.getId());
            r.put("category", cat);
            r.put("questionText", q.getQuestionText());
            r.put("optionA", q.getOptionA());
            r.put("optionB", q.getOptionB());
            r.put("optionC", q.getOptionC());
            r.put("optionD", q.getOptionD());
            r.put("userChoice", choice);
            r.put("correctAnswer", q.getCorrectAnswer());
            r.put("isCorrect", isCorrect);
            r.put("explanation", q.getExplanation());
            reviews.add(r);
        }

        int total = questions.size();
        int scorePercent = total > 0 ? (correctCount * 100 / total) : 0;

        List<Map<String, Object>> topicBreakdown = new ArrayList<>();
        for (Map.Entry<String, int[]> e : topicStats.entrySet()) {
            int c = e.getValue()[0];
            int t = e.getValue()[1];
            Map<String, Object> tm = new LinkedHashMap<>();
            tm.put("topic", e.getKey());
            tm.put("correct", c);
            tm.put("total", t);
            tm.put("percent", t > 0 ? (c * 100 / t) : 0);
            topicBreakdown.add(tm);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("quizId", quizId);
        resp.put("correctAnswers", correctCount);
        resp.put("wrongAnswers", wrongCount);
        resp.put("skippedAnswers", skippedCount);
        resp.put("totalQuestions", total);
        resp.put("score", scorePercent);
        resp.put("isPassed", scorePercent >= 70);
        resp.put("topicBreakdown", topicBreakdown);
        resp.put("reviews", reviews);
        return ResponseEntity.ok(resp);
    }

    // ==================== 4. PRACTICE HISTORY & RUBRIC RESULT ====================

    @GetMapping("/practice/history")
    public ResponseEntity<Map<String, Object>> getPracticeHistory(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<GradingResult> results = gradingResultRepository.findByUserIdOrderByGradedAtDesc(userId);
        Map<Long, Lesson> lessonMap = new HashMap<>();
        Map<Long, Course> courseMap = new HashMap<>();

        List<Map<String, Object>> items = new ArrayList<>();
        for (GradingResult r : results) {
            Lesson lesson = null;
            Course course = null;
            if (r.getLessonId() != null) {
                lesson = lessonMap.computeIfAbsent(r.getLessonId(),
                        lid -> lessonRepository.findById(lid).orElse(null));
                if (lesson != null && lesson.getCourseId() != null) {
                    course = courseMap.computeIfAbsent(lesson.getCourseId(),
                            cid -> courseRepository.findById(cid).orElse(null));
                }
            }
            items.add(toGradingResultDto(r, lesson, course));
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("results", items);
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/practice/result/{id}")
    public ResponseEntity<Map<String, Object>> getPracticeResultDetail(
            @PathVariable("id") Long resultId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<GradingResult> opt = gradingResultRepository.findById(resultId);
        if (opt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy kết quả thực hành.");
        }

        GradingResult result = opt.get();
        if (!WebApiHelper.isInstructorOrAdmin(session)
                && (result.getUserId() == null || !result.getUserId().equals(userId))) {
            return WebApiHelper.forbidden("Bạn không có quyền xem kết quả thực hành của người khác.");
        }

        List<GradingDetail> details = gradingDetailRepository.findByResultId(result.getId());
        PracticeSubmission submission = result.getSubmissionId() != null
                ? practiceSubmissionRepository.findById(result.getSubmissionId()).orElse(null)
                : null;

        Lesson lesson = null;
        Course course = null;
        if (result.getLessonId() != null) {
            lesson = lessonRepository.findById(result.getLessonId()).orElse(null);
            if (lesson != null && lesson.getCourseId() != null) {
                course = courseRepository.findById(lesson.getCourseId()).orElse(null);
            }
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("result", toGradingResultDto(result, lesson, course));
        resp.put("details", details);
        if (submission != null) {
            Map<String, Object> sub = new LinkedHashMap<>();
            sub.put("id", submission.getId());
            sub.put("originalFileName", submission.getOriginalFileName());
            sub.put("fileType", submission.getFileType());
            sub.put("totalScore", submission.getTotalScore());
            sub.put("isPassed", submission.getIsPassed());
            sub.put("submittedAt", submission.getSubmittedAt());
            resp.put("submission", sub);
        }
        resp.put("lesson", WebApiHelper.toLessonDto(lesson));
        resp.put("course", WebApiHelper.toCourseDto(course));
        return ResponseEntity.ok(resp);
    }

    // ==================== 5. TYPING PRACTICE ====================

    @GetMapping("/practice/typing")
    public ResponseEntity<Map<String, Object>> getTypingData(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);

        List<TypingPracticeService.TypingSample> samples = typingPracticeService.getAllSamples();
        List<Map<String, Object>> leaderboard = typingPracticeService.getLeaderboard();

        TypingTestResult personalBest = null;
        List<TypingTestResult> userHistory = List.of();
        if (userId != null) {
            personalBest = typingPracticeService.getUserPersonalBest(userId).orElse(null);
            List<TypingTestResult> hist = typingPracticeService.getUserHistory(userId);
            userHistory = hist.size() > 8 ? hist.subList(0, 8) : hist;
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("samples", samples);
        resp.put("leaderboard", leaderboard);
        resp.put("personalBest", personalBest);
        resp.put("userHistory", userHistory);
        resp.put("authenticated", userId != null);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/practice/typing/save")
    public ResponseEntity<Map<String, Object>> saveTypingResult(
            @RequestBody Map<String, Object> payload, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        int wpm = parseInt(payload.get("wpm"), 0);
        int rawWpm = parseInt(payload.get("rawWpm"), 0);
        double accuracy = parseDouble(payload.get("accuracy"), 0.0);
        int cpm = parseInt(payload.get("cpm"), 0);
        int correctChars = parseInt(payload.get("correctChars"), 0);
        int errorChars = parseInt(payload.get("errorChars"), 0);
        int totalChars = parseInt(payload.get("totalChars"), 0);
        int timeSpentSeconds = parseInt(payload.get("timeSpentSeconds"), 60);
        String category = str(payload.get("documentCategory"));
        if (category == null || category.isBlank()) category = "HÀNH CHÍNH";
        String title = str(payload.get("documentTitle"));
        if (title == null || title.isBlank()) title = "Soạn thảo văn bản";

        Optional<TypingTestResult> oldBest = typingPracticeService.getUserPersonalBest(userId);
        boolean isNewRecord = oldBest.isEmpty() || wpm > oldBest.get().getWpm();

        TypingTestResult saved = typingPracticeService.saveResult(
                userId, wpm, rawWpm, accuracy, cpm, correctChars, errorChars, totalChars,
                timeSpentSeconds, category, title
        );

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("id", saved.getId());
        resp.put("wpm", saved.getWpm());
        resp.put("rawWpm", saved.getRawWpm());
        resp.put("accuracy", saved.getAccuracy());
        resp.put("cpm", saved.getCpm());
        resp.put("rankTitle", saved.getRankTitle());
        resp.put("xpEarned", saved.getXpEarned());
        resp.put("isNewRecord", isNewRecord);
        return ResponseEntity.ok(resp);
    }

    // ==================== 6. CODING CHALLENGES ====================

    @GetMapping("/challenges")
    public ResponseEntity<Map<String, Object>> getChallengesList(
            @RequestParam(value = "courseId", required = false) Long courseId,
            @RequestParam(value = "difficulty", required = false) String difficulty,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);

        List<Course> courses = courseRepository.findByIsActiveTrue();
        Map<Long, String> courseTitles = new HashMap<>();
        for (Course crs : courses) {
            courseTitles.put(crs.getId(), crs.getTitle());
        }

        List<CodingChallenge> challenges = new ArrayList<>(codingChallengeService.listPublished(courseId));
        if (difficulty != null && !difficulty.isBlank()) {
            challenges.removeIf(c -> !difficulty.equalsIgnoreCase(c.getDifficulty()));
        }

        Set<Long> solvedIds = userId != null ? codingChallengeService.solvedIds(userId) : Set.of();
        List<Map<String, Object>> list = new ArrayList<>();
        for (CodingChallenge c : challenges) {
            Map<String, Object> stats = codingChallengeService.stats(c);
            String cTitle = c.getCourseId() != null ? courseTitles.get(c.getCourseId()) : null;
            list.add(toChallengeDto(c, stats, solvedIds.contains(c.getId()), cTitle));
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("challenges", list);
        resp.put("courses", courses.stream().map(WebApiHelper::toCourseDto).toList());
        resp.put("solvedCount", solvedIds.size());
        resp.put("totalCount", codingChallengeService.listPublished(null).size());
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/challenges/{id}")
    public ResponseEntity<Map<String, Object>> getChallengeDetail(
            @PathVariable("id") Long id, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        CodingChallenge c;
        try {
            c = codingChallengeService.getOrThrow(id);
        } catch (NoSuchElementException e) {
            return WebApiHelper.notFound("Không tìm thấy bài tập lập trình.");
        }

        boolean isManager = WebApiHelper.isInstructorOrAdmin(session);
        if (!Boolean.TRUE.equals(c.getIsPublished()) && !isManager) {
            return WebApiHelper.notFound("Bài tập chưa được xuất bản.");
        }

        List<ChallengeTestCase> publicTests = codingChallengeService.getPublicTestCases(id);
        Map<String, Object> langs = new LinkedHashMap<>();
        for (String l : codingChallengeService.getAllowedLanguages(c)) {
            CodeRunnerService.Language lang = CodeRunnerService.Language.valueOf(l);
            Map<String, Object> lm = new LinkedHashMap<>();
            lm.put("code", l);
            lm.put("name", lang.displayName);
            lm.put("available", codeRunnerService.isAvailable(lang));
            langs.put(l, lm);
        }

        Map<String, Object> stats = codingChallengeService.stats(c);
        boolean isSolved = codingChallengeService.solvedIds(userId).contains(id);
        String courseTitle = stats.get("courseTitle") != null ? stats.get("courseTitle").toString() : null;

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("challenge", toChallengeDto(c, stats, isSolved, courseTitle));
        resp.put("publicTests", publicTests);
        resp.put("languages", langs);
        resp.put("starterCodes", codingChallengeService.getStarterCodes(c));
        resp.put("stats", stats);
        resp.put("isSolved", isSolved);
        return ResponseEntity.ok(resp);
    }

    // ==================== 7. MOCK EXAMS ====================

    @GetMapping("/exam")
    public ResponseEntity<Map<String, Object>> getMockExamsList(HttpSession session) {
        List<MockExam> exams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("exams", exams.stream().map(this::toMockExamDto).toList());
        resp.put("userRole", WebApiHelper.getUserRole(session));
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/exam/{id}/info")
    public ResponseEntity<Map<String, Object>> getExamInfo(
            @PathVariable("id") Long examId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<MockExam> opt = mockExamRepository.findById(examId);
        if (opt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy đề thi.");
        }
        MockExam exam = opt.get();
        int qCount = questionRepository.findByQuizId(examId).size();
        if (qCount > 0 && (exam.getTotalQuestions() == null || exam.getTotalQuestions() != qCount)) {
            exam.setTotalQuestions(qCount);
            mockExamRepository.save(exam);
        }

        long existingAttempts = examResultRepository.findByUserId(userId)
                .stream().filter(r -> examId.equals(r.getExamId())).count();

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("exam", toMockExamDto(exam));
        resp.put("existingAttempts", existingAttempts);
        return ResponseEntity.ok(resp);
    }

    @RequestMapping(value = {"/exam/{id}/room", "/exam/{id}/start"}, method = {RequestMethod.GET, RequestMethod.POST})
    public ResponseEntity<Map<String, Object>> startOrLoadExamRoom(
            @PathVariable("id") Long examId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty() || !Boolean.TRUE.equals(examOpt.get().getIsActive())) {
            return WebApiHelper.notFound("Đề thi không tồn tại hoặc đã bị ẩn.");
        }
        MockExam exam = examOpt.get();

        if (exam.getMaxAttempts() != null && exam.getMaxAttempts() > 0) {
            long existingAttempts = examResultRepository.findByUserId(userId)
                    .stream().filter(r -> examId.equals(r.getExamId())).count();
            if (existingAttempts >= exam.getMaxAttempts()) {
                return WebApiHelper.badRequest("Bạn đã vượt quá số lần làm lại cho phép (" + exam.getMaxAttempts() + " lần).");
            }
        }

        List<Question> questions = questionRepository.findByQuizId(examId);
        int passMark = exam.getPassMark() != null ? exam.getPassMark() : 70;
        int durationMinutes = exam.getDurationMinutes() != null ? exam.getDurationMinutes() : 60;

        if (questions.isEmpty()) {
            Map<String, Object> resp = new LinkedHashMap<>();
            resp.put("success", true);
            resp.put("examId", examId);
            resp.put("examTitle", exam.getTitle());
            resp.put("durationMinutes", durationMinutes);
            resp.put("passMark", passMark);
            resp.put("totalQuestions", 0);
            resp.put("questions", List.of());
            return ResponseEntity.ok(resp);
        }

        if (Boolean.TRUE.equals(exam.getShuffleQuestions())) {
            questions = new ArrayList<>(questions);
            Collections.shuffle(questions);
        }

        ActiveExamSession active = new ActiveExamSession(userId, examId, durationMinutes, passMark, questions);
        examSessions.put(sessionKey(userId, examId), active);

        // Strip correctAnswer and explanation before sending to client
        List<Map<String, Object>> safeQuestions = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            Map<String, Object> qDto = toQuestionDto(questions.get(i), false);
            qDto.put("index", i);
            safeQuestions.add(qDto);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("examId", examId);
        resp.put("examTitle", exam.getTitle());
        resp.put("durationMinutes", durationMinutes);
        resp.put("passMark", passMark);
        resp.put("startTime", active.startTime);
        resp.put("totalQuestions", safeQuestions.size());
        resp.put("questions", safeQuestions);
        return ResponseEntity.ok(resp);
    }

    @PostMapping("/exam/{id}/save-answer")
    public ResponseEntity<Map<String, Object>> saveExamAnswer(
            @PathVariable("id") Long examId,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        ActiveExamSession active = examSessions.get(sessionKey(userId, examId));
        if (active == null) {
            return WebApiHelper.badRequest("Phiên thi không tồn tại.");
        }
        if (active.isTimeUp()) {
            return WebApiHelper.badRequest("Đã hết thời gian làm bài thi.");
        }

        int qIndex = parseInt(body.get("questionIndex"), -1);
        String answer = str(body.get("answer"));
        if (qIndex >= 0 && qIndex < active.questions.size() && answer != null) {
            active.answers.put(qIndex, answer.trim());
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã lưu tạm câu trả lời"));
    }

    @PostMapping("/exam/{id}/submit")
    public ResponseEntity<Map<String, Object>> submitMockExam(
            @PathVariable("id") Long examId,
            @RequestBody(required = false) Map<String, Object> payload,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        ActiveExamSession active = examSessions.get(sessionKey(userId, examId));
        List<Question> questions;
        int passMark;
        LocalDateTime startedAt;

        if (active != null) {
            questions = active.questions;
            passMark = active.passMark;
            startedAt = active.startTime;
        } else {
            Optional<MockExam> examOpt = mockExamRepository.findById(examId);
            if (examOpt.isEmpty()) {
                return WebApiHelper.notFound("Không tìm thấy đề thi.");
            }
            questions = questionRepository.findByQuizId(examId);
            passMark = examOpt.get().getPassMark() != null ? examOpt.get().getPassMark() : 70;
            startedAt = LocalDateTime.now();
        }

        Map<String, String> submittedAnswers = extractAnswersMap(payload);
        int totalQuestions = questions.size();
        int correctAnswers = 0;
        List<Map<String, Object>> reviewList = new ArrayList<>();
        Map<String, String> userAnswersMap = new LinkedHashMap<>();

        for (int i = 0; i < totalQuestions; i++) {
            Question q = questions.get(i);
            String userChoice = submittedAnswers.get(String.valueOf(q.getId()));
            if (userChoice == null) userChoice = submittedAnswers.get("q_" + q.getId());
            if (userChoice == null) userChoice = submittedAnswers.get(String.valueOf(i));
            if (userChoice == null && active != null) userChoice = active.answers.get(i);

            if (userChoice != null && !userChoice.isBlank()) {
                userAnswersMap.put("q_" + q.getId(), userChoice.trim());
                userAnswersMap.put(String.valueOf(q.getId()), userChoice.trim());
            }

            boolean isCorrect = userChoice != null && q.getCorrectAnswer() != null
                    && userChoice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim());
            if (isCorrect) correctAnswers++;

            Map<String, Object> review = new LinkedHashMap<>();
            review.put("index", i + 1);
            review.put("questionId", q.getId());
            review.put("questionText", q.getQuestionText());
            review.put("optionA", q.getOptionA());
            review.put("optionB", q.getOptionB());
            review.put("optionC", q.getOptionC());
            review.put("optionD", q.getOptionD());
            review.put("userChoice", userChoice != null && !userChoice.isBlank() ? userChoice.trim() : null);
            review.put("correctAnswer", q.getCorrectAnswer());
            review.put("isCorrect", isCorrect);
            review.put("explanation", q.getExplanation());
            reviewList.add(review);
        }

        int scorePercent = totalQuestions > 0 ? (correctAnswers * 100 / totalQuestions) : 0;
        boolean isPassed = scorePercent >= passMark;
        String examTitle = mockExamRepository.findById(examId)
                .map(MockExam::getTitle)
                .orElse("Bài kiểm tra trắc nghiệm");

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
        er.setStartedAt(startedAt);
        er.setCompletedAt(LocalDateTime.now());
        try {
            er.setUserAnswersJson(objectMapper.writeValueAsString(userAnswersMap));
        } catch (Exception ignored) {}
        examResultRepository.save(er);

        examSessions.remove(sessionKey(userId, examId));

        try {
            if (notificationService != null) {
                String notifTitle = isPassed ? "🎉 Đạt kết quả bài thi thử!" : "📝 Đã nộp bài thi thử";
                String notifMsg = "Bạn đã hoàn thành bài thi '" + examTitle + "' với số điểm " + scorePercent + "% (" + (isPassed ? "ĐẠT" : "KHÔNG ĐẠT") + ").";
                notificationService.sendNotification(userId, notifTitle, notifMsg, "EXAM", "/mock-exam/result/" + er.getId());
            }
        } catch (Exception ignored) {}

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("resultId", er.getId());
        resp.put("examId", examId);
        resp.put("examTitle", examTitle);
        resp.put("score", scorePercent);
        resp.put("correctAnswers", correctAnswers);
        resp.put("totalQuestions", totalQuestions);
        resp.put("passMark", passMark);
        resp.put("isPassed", isPassed);
        resp.put("reviews", reviewList);

        try {
            if (gamificationService != null) {
                List<String> newBadges = gamificationService.onExamCompleted(userId, examId, scorePercent, isPassed);
                resp.put("newBadges", newBadges);
                resp.put("streak", gamificationService.calculateStreak(userId));
                resp.put("totalXp", gamificationService.getUserTotalXp(userId));
                resp.put("level", gamificationService.getUserLevel(userId));
            }
        } catch (Exception ignored) {}

        return ResponseEntity.ok(resp);
    }

    @PostMapping("/exam/{id}/cancel")
    public ResponseEntity<Map<String, Object>> cancelExam(
            @PathVariable("id") Long examId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId != null) {
            examSessions.remove(sessionKey(userId, examId));
        }
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã hủy phiên thi"));
    }

    @GetMapping("/exam/result/{attemptId}")
    public ResponseEntity<Map<String, Object>> getExamResult(
            @PathVariable("attemptId") Long resultId, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<ExamResult> erOpt = examResultRepository.findById(resultId);
        if (erOpt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy kết quả thi.");
        }

        ExamResult er = erOpt.get();
        if (!WebApiHelper.isInstructorOrAdmin(session)
                && (er.getUserId() == null || !er.getUserId().equals(userId))) {
            return WebApiHelper.forbidden("Bạn không có quyền xem kết quả thi của người khác.");
        }

        List<Question> questions = questionRepository.findByQuizId(er.getExamId());
        Map<String, String> userAnswersMap = new HashMap<>();
        if (er.getUserAnswersJson() != null && !er.getUserAnswersJson().isBlank()) {
            try {
                @SuppressWarnings("unchecked")
                Map<String, Object> raw = objectMapper.readValue(er.getUserAnswersJson(), Map.class);
                raw.forEach((k, v) -> {
                    if (v != null) userAnswersMap.put(k, String.valueOf(v));
                });
            } catch (Exception ignored) {}
        }

        List<Map<String, Object>> reviewList = new ArrayList<>();
        for (int i = 0; i < questions.size(); i++) {
            Question q = questions.get(i);
            String userChoice = userAnswersMap.get("q_" + q.getId());
            if (userChoice == null) userChoice = userAnswersMap.get(String.valueOf(q.getId()));
            if (userChoice == null) userChoice = userAnswersMap.get(String.valueOf(i));

            boolean isCorrect = userChoice != null && q.getCorrectAnswer() != null
                    && userChoice.trim().equalsIgnoreCase(q.getCorrectAnswer().trim());

            Map<String, Object> review = new LinkedHashMap<>();
            review.put("index", i + 1);
            review.put("questionId", q.getId());
            review.put("questionText", q.getQuestionText());
            review.put("optionA", q.getOptionA());
            review.put("optionB", q.getOptionB());
            review.put("optionC", q.getOptionC());
            review.put("optionD", q.getOptionD());
            review.put("userChoice", userChoice);
            review.put("correctAnswer", q.getCorrectAnswer());
            review.put("isCorrect", isCorrect);
            review.put("explanation", q.getExplanation());
            reviewList.add(review);
        }

        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("resultId", er.getId());
        resp.put("examId", er.getExamId());
        resp.put("examTitle", er.getExamTitle());
        resp.put("score", er.getScore());
        resp.put("correctAnswers", er.getCorrectAnswers());
        resp.put("totalQuestions", er.getTotalQuestions());
        resp.put("passMark", er.getPassMark());
        resp.put("isPassed", er.getIsPassed());
        resp.put("completedAt", er.getCompletedAt());
        resp.put("reviews", reviewList);
        return ResponseEntity.ok(resp);
    }

    @GetMapping("/exam/history")
    public ResponseEntity<Map<String, Object>> getExamHistory(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<ExamResult> history = examResultRepository.findByUserIdOrderByCompletedAtDesc(userId);
        Map<String, Object> resp = new LinkedHashMap<>();
        resp.put("success", true);
        resp.put("history", history.stream().map(this::toExamResultDto).toList());
        return ResponseEntity.ok(resp);
    }

    // ==================== HELPERS ====================

    private Map<String, String> extractAnswersMap(Map<String, Object> payload) {
        Map<String, String> map = new HashMap<>();
        if (payload == null) return map;
        Object answersObj = payload.get("answers");
        if (answersObj instanceof Map<?, ?> m) {
            m.forEach((k, v) -> {
                if (k != null && v != null) map.put(String.valueOf(k), String.valueOf(v));
            });
        } else if (answersObj instanceof List<?> list) {
            for (int i = 0; i < list.size(); i++) {
                Object item = list.get(i);
                if (item instanceof String s && !s.isBlank()) {
                    map.put(String.valueOf(i), s);
                } else if (item instanceof Map<?, ?> m) {
                    Object qId = m.get("questionId") != null ? m.get("questionId") : m.get("question_id");
                    Object opt = m.get("answer") != null ? m.get("answer") : m.get("selected_option");
                    if (qId != null && opt != null) {
                        map.put(String.valueOf(qId), String.valueOf(opt));
                    }
                }
            }
        }
        return map;
    }

    private String str(Object obj) {
        return obj == null ? null : obj.toString();
    }

    private int parseInt(Object obj, int defaultVal) {
        if (obj == null) return defaultVal;
        if (obj instanceof Number n) return n.intValue();
        try {
            return Integer.parseInt(obj.toString().trim());
        } catch (Exception e) {
            return defaultVal;
        }
    }

    private long parseLong(Object obj, long defaultVal) {
        if (obj == null) return defaultVal;
        if (obj instanceof Number n) return n.longValue();
        try {
            return Long.parseLong(obj.toString().trim());
        } catch (Exception e) {
            return defaultVal;
        }
    }

    private double parseDouble(Object obj, double defaultVal) {
        if (obj == null) return defaultVal;
        if (obj instanceof Number n) return n.doubleValue();
        try {
            return Double.parseDouble(obj.toString().trim());
        } catch (Exception e) {
            return defaultVal;
        }
    }
}
