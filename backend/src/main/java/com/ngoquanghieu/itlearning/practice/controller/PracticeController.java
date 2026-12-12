package com.ngoquanghieu.itlearning.practice.controller;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.GradingResult;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.entity.Rubric;
import com.ngoquanghieu.itlearning.practice.repository.GradingDetailRepository;
import com.ngoquanghieu.itlearning.practice.repository.GradingResultRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@Controller
@RequestMapping("/practice")
public class PracticeController {

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private CertExamRepository certExamRepository;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private GradingResultRepository gradingResultRepository;

    @Autowired
    private GradingDetailRepository gradingDetailRepository;

    @Autowired
    private PracticeSubmissionRepository practiceSubmissionRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService codingChallengeService;

    // GET - Trang luyện tập tổng hợp (Đề thi thử, Thi thử MOS, Bài tập lập trình, Luyện trắc nghiệm)
    @GetMapping
    public String practicePage(@RequestParam(value = "courseId", required = false) Long courseId,
                               @RequestParam(value = "difficulty", required = false) String difficulty,
                               @RequestParam(value = "subjectId", required = false) Long subjectId,
                               Model model, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            return "redirect:/auth/login";
        }

        List<Question> questions = new ArrayList<>();
        try {
            questions = questionRepository.findAll();
        } catch (Exception e) {
            System.err.println("[PracticeController] Error loading questions: " + e.getMessage());
        }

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
                } catch (Exception ex) {
                    System.err.println("[PracticeController] Skip syncing totalQuestions for exam #" + m.getId() + ": " + ex.getMessage());
                }
            }
        } catch (Exception e) {
            System.err.println("[PracticeController] Error loading mockExams: " + e.getMessage());
        }

        // Lấy danh sách Đề thi mô phỏng MOS (CertExam)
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
        } catch (Exception e) {
            System.err.println("[PracticeController] Error loading certExams: " + e.getMessage());
        }

        // Lấy danh sách Coding Challenges
        List<CodingChallenge> challenges = new ArrayList<>();
        Set<Long> solvedChallenges = new HashSet<>();
        Map<Long, Map<String, Object>> challengeStats = new HashMap<>();
        long totalPublished = 0;
        try {
            challenges = new ArrayList<>(codingChallengeService.listPublished(courseId));
            if (difficulty != null && !difficulty.isBlank()) {
                challenges.removeIf(c -> !difficulty.equalsIgnoreCase(c.getDifficulty()));
            }
            solvedChallenges = codingChallengeService.solvedIds(userId);
            for (CodingChallenge c : challenges) {
                challengeStats.put(c.getId(), codingChallengeService.stats(c));
            }
            totalPublished = codingChallengeService.listPublished(null).size();
        } catch (Exception e) {
            System.err.println("[PracticeController] Error loading coding challenges: " + e.getMessage());
        }

        List<Course> courses = new ArrayList<>();
        Map<Long, String> courseTitles = new HashMap<>();
        try {
            courses = courseRepository.findByIsActiveTrue();
            for (Course crs : courses) {
                courseTitles.put(crs.getId(), crs.getTitle());
            }
        } catch (Exception e) {
            System.err.println("[PracticeController] Error loading courses: " + e.getMessage());
        }

        model.addAttribute("questions", questions);
        model.addAttribute("mockExams", mockExams);
        model.addAttribute("certExams", certExams);
        model.addAttribute("totalCertExams", allCertExams.size());
        model.addAttribute("certSubjects", certSubjects);
        model.addAttribute("activeSubjectId", subjectId);
        model.addAttribute("challenges", challenges);
        model.addAttribute("courses", courses);
        model.addAttribute("courseTitles", courseTitles);
        model.addAttribute("selectedCourseId", courseId);
        model.addAttribute("selectedDifficulty", difficulty);
        model.addAttribute("solvedChallenges", solvedChallenges);
        model.addAttribute("solvedCount", solvedChallenges.size());
        model.addAttribute("totalCount", totalPublished);
        model.addAttribute("challengeStats", challengeStats);
        model.addAttribute("pageTitle", "Luyện tập & Thi thử MOS | TechEdu");
        model.addAttribute("active", "practice");
        model.addAttribute("userRole", session.getAttribute("userRole"));

        return "practice/index";
    }

    // GET - Chi tiết quiz/bài luyện
    @GetMapping({"/quiz", "/quiz/{quizId}"})
    public String getQuiz(@PathVariable(value = "quizId", required = false) Long quizId, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        List<Question> questions;
        if (quizId != null) {
            questions = questionRepository.findByQuizId(quizId);
            if (questions.isEmpty()) {
                questions = questionRepository.findAll();
            }
        } else {
            questions = questionRepository.findAll();
        }

        model.addAttribute("quizId", quizId != null ? quizId : 1L);
        model.addAttribute("questions", questions);
        model.addAttribute("pageTitle", "Bài luyện tập trắc nghiệm");
        model.addAttribute("active", "practice");
        model.addAttribute("userRole", session.getAttribute("userRole"));

        return "practice/quiz";
    }

    // GET - Tạo câu hỏi trắc nghiệm mới (Admin / Instructor)
    @GetMapping("/create")
    public String showCreateQuestionForm(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"INSTRUCTOR".equals(role) && !"ADMIN".equals(role)) {
            return "redirect:/practice";
        }

        model.addAttribute("pageTitle", "Đăng câu hỏi trắc nghiệm mới");
        model.addAttribute("active", "practice");
        return "practice/create";
    }

    // POST - Lưu câu hỏi trắc nghiệm
    @PostMapping("/create")
    public String createQuestion(@ModelAttribute Question question, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equals(role) && !"INSTRUCTOR".equals(role)) {
            return "redirect:/practice";
        }

        try {
            if (question.getQuizId() == null) {
                question.setQuizId(1L);
            }
            if (question.getPoints() == null) {
                question.setPoints(1);
            }
            questionRepository.save(question);
            String msg = java.net.URLEncoder.encode("Tạo câu hỏi trắc nghiệm thành công", java.nio.charset.StandardCharsets.UTF_8);
            return "redirect:/practice?success=" + msg;
        } catch (Exception e) {
            String err = java.net.URLEncoder.encode(e.getMessage() != null ? e.getMessage() : "Lỗi hệ thống", java.nio.charset.StandardCharsets.UTF_8);
            return "redirect:/practice/create?error=" + err;
        }
    }

    // GET - Lịch sử luyện tập & thực hành tự động
    @GetMapping("/history")
    public String practiceHistory(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        List<GradingResult> results = gradingResultRepository.findByUserIdOrderByGradedAtDesc(userId);

        // Map lesson titles and course info
        Map<Long, Lesson> lessonMap = new HashMap<>();
        Map<Long, Course> courseMap = new HashMap<>();
        for (GradingResult r : results) {
            if (r.getLessonId() != null && !lessonMap.containsKey(r.getLessonId())) {
                lessonRepository.findById(r.getLessonId()).ifPresent(lesson -> {
                    lessonMap.put(lesson.getId(), lesson);
                    if (lesson.getCourseId() != null && !courseMap.containsKey(lesson.getCourseId())) {
                        courseRepository.findById(lesson.getCourseId()).ifPresent(c -> courseMap.put(c.getId(), c));
                    }
                });
            }
        }

        model.addAttribute("results", results);
        model.addAttribute("lessonMap", lessonMap);
        model.addAttribute("courseMap", courseMap);
        model.addAttribute("pageTitle", "Lịch sử nộp bài thực hành & Chấm tự động");
        model.addAttribute("active", "practice-history");
        return "practice/history";
    }

    // GET - Chi tiết kết quả thực hành & Bảng điểm Rubric
    @GetMapping("/result/{resultId}")
    public String getPracticeResult(@PathVariable("resultId") Long resultId, Model model, HttpSession session,
                                    org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Optional<GradingResult> resultOpt = gradingResultRepository.findById(resultId);
        if (resultOpt.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy kết quả thực hành");
            return "redirect:/practice/history";
        }

        GradingResult result = resultOpt.get();
        Long currentUserId = (Long) session.getAttribute("userId");
        String role = (String) session.getAttribute("userRole");
        boolean isStaff = "ADMIN".equalsIgnoreCase(role) || "INSTRUCTOR".equalsIgnoreCase(role);
        if (!isStaff && (result.getUserId() == null || !result.getUserId().equals(currentUserId))) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền xem kết quả thực hành của người khác.");
            return "redirect:/practice/history";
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

        model.addAttribute("result", result);
        model.addAttribute("details", details);
        model.addAttribute("submission", submission);
        model.addAttribute("lesson", lesson);
        model.addAttribute("course", course);
        model.addAttribute("pageTitle", "Chi tiết bảng điểm Rubric bài thực hành");
        model.addAttribute("active", "practice");

        return "practice/result-detail";
    }

    // API - Chi tiết kết quả thực hành JSON
    @GetMapping("/api/result/{resultId}")
    @ResponseBody
    public ResponseEntity<Map<String, Object>> getPracticeResultApi(@PathVariable("resultId") Long resultId,
                                                                    HttpSession session) {
        Map<String, Object> resp = new HashMap<>();
        Long currentUserId = session != null ? (Long) session.getAttribute("userId") : null;
        if (currentUserId == null) {
            resp.put("success", false);
            resp.put("message", "Vui lòng đăng nhập");
            return ResponseEntity.status(401).body(resp);
        }
        Optional<GradingResult> resultOpt = gradingResultRepository.findById(resultId);
        if (resultOpt.isEmpty()) {
            resp.put("success", false);
            resp.put("message", "Không tìm thấy kết quả");
            return ResponseEntity.notFound().build();
        }

        GradingResult result = resultOpt.get();
        String role = (String) session.getAttribute("userRole");
        boolean isStaff = "ADMIN".equalsIgnoreCase(role) || "INSTRUCTOR".equalsIgnoreCase(role);
        if (!isStaff && (result.getUserId() == null || !result.getUserId().equals(currentUserId))) {
            resp.put("success", false);
            resp.put("message", "Bạn không có quyền xem kết quả này");
            return ResponseEntity.status(403).body(resp);
        }
        List<GradingDetail> details = gradingDetailRepository.findByResultId(result.getId());
        resp.put("success", true);
        resp.put("result", result);
        resp.put("details", details);
        return ResponseEntity.ok(resp);
    }
}
