package com.ngoquanghieu.itlearning.common.controller;

import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;

import java.util.ArrayList;
import java.util.Collections;
import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.stream.Collectors;

@Controller
public class PageController {

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.course.repository.LessonRepository lessonRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.gamification.service.GamificationService gamificationService;

    @Autowired
    private com.ngoquanghieu.itlearning.codingchallenge.repository.CodingChallengeRepository codingChallengeRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository onlineClassroomRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository certExamRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService codingChallengeService;

    @Autowired
    private com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository discussionPostRepository;

    private void common(Model model, String pageTitle, String active) {
        model.addAttribute("pageTitle", pageTitle + " | TechEdu");
        model.addAttribute("active", active);
    }

    // ==================== HOME ====================
    @GetMapping("/")
    public String home(Model model, HttpSession session) {
        common(model, "Trang chủ", "home");

        // Real Courses
        List<Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
        model.addAttribute("courses", courses);

        // Real Mock Exams / Competitions (synchronized with /practice)
        List<MockExam> mockExams = mockExamRepository.findByIsActiveAndStatusOrderByCreatedAtDesc(true, "PUBLISHED");
        if (mockExams.isEmpty()) {
            mockExams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        }
        for (MockExam m : mockExams) {
            int qCount = questionRepository.findByQuizId(m.getId()).size();
            if (qCount > 0 && (m.getTotalQuestions() == null || m.getTotalQuestions() != qCount)) {
                m.setTotalQuestions(qCount);
                mockExamRepository.save(m);
            }
        }
        model.addAttribute("mockExams", mockExams);

        // Real CertExams (MOS / Tin học chuẩn)
        List<com.ngoquanghieu.itlearning.certbank.entity.CertExam> certExams =
                certExamRepository.findByStatusOrderByPublishedAtDesc(com.ngoquanghieu.itlearning.certbank.CertConstants.EXAM_PUBLISHED);
        model.addAttribute("certExams", certExams);

        // Real Coding Challenges
        List<com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge> challenges =
                new ArrayList<>(codingChallengeService.listPublished(null));
        model.addAttribute("challenges", challenges);

        Map<Long, String> courseTitles = new HashMap<>();
        for (Course crs : courses) {
            courseTitles.put(crs.getId(), crs.getTitle());
        }
        model.addAttribute("courseTitles", courseTitles);

        // Real Questions for Practice
        List<Question> questions = questionRepository.findAll();
        model.addAttribute("questions", questions);

        // Real Community Posts (latest 5 visible posts)
        List<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> communityPosts =
                discussionPostRepository.findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc()
                        .stream().limit(5).collect(Collectors.toList());
        model.addAttribute("communityPosts", communityPosts);

        // Sync and ensure each course has actual lesson count from DB
        for (Course c : courses) {
            long count = lessonRepository.countByCourseId(c.getId());
            if (count > 0 && (c.getTotalLessons() == null || c.getTotalLessons() != (int) count)) {
                c.setTotalLessons((int) count);
                courseRepository.save(c);
            }
        }

        Long userId = (Long) session.getAttribute("userId");
        if (userId != null) {
            model.addAttribute("userName", session.getAttribute("userName"));
            model.addAttribute("userFullName", session.getAttribute("userFullName"));
            model.addAttribute("userEmail", session.getAttribute("userEmail"));
            model.addAttribute("userRole", session.getAttribute("userRole"));

            // Fetch user details
            Optional<User> userOpt = userRepository.findById(userId);
            userOpt.ifPresent(u -> model.addAttribute("userObj", u));

            // Set of active course IDs
            Set<Long> activeCourseIds = courses.stream().map(Course::getId).collect(Collectors.toSet());

            // User enrollments filtered by active courses
            List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
            Set<Long> enrolledCourseIds = enrollments.stream()
                    .map(Enrollment::getCourseId)
                    .filter(activeCourseIds::contains)
                    .collect(Collectors.toSet());
            model.addAttribute("enrolledCourseIds", enrolledCourseIds);
            model.addAttribute("enrolledCount", enrolledCourseIds.size());

            // Completed lessons for the user
            List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
            int completedLessonsCount = completions.size();

            // Calculate total lessons in the enrolled courses
            int enrolledTotalLessons = 0;
            for (Course c : courses) {
                if (enrolledCourseIds.contains(c.getId())) {
                    enrolledTotalLessons += (c.getTotalLessons() != null ? c.getTotalLessons() : 0);
                }
            }
            if (enrolledTotalLessons == 0) {
                enrolledTotalLessons = courses.stream().mapToInt(c -> c.getTotalLessons() != null ? c.getTotalLessons() : 0).sum();
            }

            // Ensure denominator is never less than numerator to prevent "4/2" absurdity
            int displayTotalLessons = Math.max(completedLessonsCount, enrolledTotalLessons);
            int lessonCompletionPercent = displayTotalLessons > 0 ? Math.min(100, (completedLessonsCount * 100) / displayTotalLessons) : 0;

            model.addAttribute("completedLessonsCount", completedLessonsCount);
            model.addAttribute("enrolledTotalLessons", displayTotalLessons);
            model.addAttribute("lessonCompletionPercent", lessonCompletionPercent);

            // Calculate completed course IDs
            Map<Long, Long> completionsPerCourse = completions.stream()
                    .filter(c -> c.getCourseId() != null)
                    .collect(Collectors.groupingBy(LessonCompletion::getCourseId, Collectors.counting()));

            Set<Long> completedCourseIds = courses.stream()
                    .filter(c -> {
                        int totalLessons = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
                        long completed = completionsPerCourse.getOrDefault(c.getId(), 0L);
                        return totalLessons > 0 && completed >= totalLessons;
                    })
                    .map(Course::getId)
                    .collect(Collectors.toSet());

            model.addAttribute("completedCourseIds", completedCourseIds);
            model.addAttribute("completedCourseCount", completedCourseIds.size());

            // Exam results
            List<ExamResult> examResults = examResultRepository.findByUserId(userId);
            long passedExamsCount = examResults.stream().filter(er -> Boolean.TRUE.equals(er.getIsPassed())).count();
            List<ExamResult> recentExamResults = examResults.stream()
                    .sorted((a, b) -> {
                        if (a.getCompletedAt() == null && b.getCompletedAt() == null) return 0;
                        if (a.getCompletedAt() == null) return 1;
                        if (b.getCompletedAt() == null) return -1;
                        return b.getCompletedAt().compareTo(a.getCompletedAt());
                    })
                    .limit(5)
                    .collect(Collectors.toList());
            model.addAttribute("examCount", examResults.size());
            model.addAttribute("passedExamsCount", passedExamsCount);
            model.addAttribute("recentExamResults", recentExamResults);

            // Real Gamification Stats
            try {
                gamificationService.retroCheckAllBadges(userId);
            } catch (Exception ignored) {}

            int userXp = gamificationService.getUserTotalXp(userId);
            int userLevel = gamificationService.getUserLevel(userId);
            int levelProgress = gamificationService.getUserLevelProgress(userId); // 0 - 200
            int xpPercent = (levelProgress * 100) / 200;
            int streak = gamificationService.calculateStreak(userId);
            List<com.ngoquanghieu.itlearning.gamification.entity.UserBadge> userBadges = gamificationService.getUserBadges(userId);

            model.addAttribute("userXp", userXp);
            model.addAttribute("userLevel", userLevel);
            model.addAttribute("levelProgress", levelProgress);
            model.addAttribute("xpPercent", Math.max(5, xpPercent));
            model.addAttribute("streak", streak);
            model.addAttribute("userBadges", userBadges);
            model.addAttribute("earnedBadgesCount", userBadges.size());

            // Real User Activities Count
            int totalActivities = completions.size() + examResults.size();
            model.addAttribute("userActivitiesCount", totalActivities);

            // Real User Skills Map
            if (!completions.isEmpty()) {
                Map<String, Integer> userSkills = new HashMap<>();
                for (Course c : courses) {
                    long done = completionsPerCourse.getOrDefault(c.getId(), 0L);
                    if (done > 0) {
                        int courseTotal = c.getTotalLessons() != null ? c.getTotalLessons() : 1;
                        int stars = Math.min(5, Math.max(1, (int) Math.round((done * 5.0) / Math.max(1, courseTotal))));
                        userSkills.put(c.getCategory() != null ? c.getCategory() : c.getTitle(), stars);
                    }
                }
                model.addAttribute("userSkills", userSkills);
            } else {
                model.addAttribute("userSkills", Collections.emptyMap());
            }

        } else {
            model.addAttribute("enrolledCourseIds", Set.of());
            model.addAttribute("completedCourseIds", Set.of());
            model.addAttribute("enrolledCount", 0);
            model.addAttribute("completedLessonsCount", 0);
            model.addAttribute("enrolledTotalLessons", 0);
            model.addAttribute("lessonCompletionPercent", 0);
            model.addAttribute("completedCourseCount", 0);
            model.addAttribute("examCount", 0);
            model.addAttribute("passedExamsCount", 0);
            model.addAttribute("userXp", 0);
            model.addAttribute("userLevel", 1);
            model.addAttribute("levelProgress", 0);
            model.addAttribute("xpPercent", 5);
            model.addAttribute("streak", 0);
            model.addAttribute("userBadges", Collections.emptyList());
            model.addAttribute("earnedBadgesCount", 0);
            model.addAttribute("userActivitiesCount", 0);
            model.addAttribute("userSkills", Collections.emptyMap());
        }

        // Total questions & total lessons sum across all courses
        int totalLessons = courses.stream().mapToInt(c -> c.getTotalLessons() != null ? c.getTotalLessons() : 0).sum();
        model.addAttribute("totalLessonsCount", totalLessons);

        model.addAttribute("stats", Map.of(
            "courses", courses.size(),
            "questions", questions.size(),
            "learners", 1280
        ));
        return "index";
    }


    // ==================== STATIC PAGES ====================
    @GetMapping("/about")
    public String about(Model model){
        common(model,"Giới thiệu","");
        return "pages/about";
    }

    @Autowired
    private com.ngoquanghieu.itlearning.notification.service.NotificationService notificationService;

    @Autowired
    private com.ngoquanghieu.itlearning.common.service.MailService mailService;

    @GetMapping("/contact")
    public String contact(Model model){
        common(model,"Liên hệ","");
        return "pages/contact";
    }

    @org.springframework.web.bind.annotation.PostMapping("/contact/submit")
    public String submitContact(@org.springframework.web.bind.annotation.RequestParam("name") String name,
                                @org.springframework.web.bind.annotation.RequestParam("email") String email,
                                @org.springframework.web.bind.annotation.RequestParam("message") String message,
                                org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        String cleanName = name != null ? name.trim() : "";
        String cleanEmail = email != null ? email.trim() : "";
        String cleanMsg = message != null ? message.trim() : "";
        if (cleanName.isEmpty() || cleanEmail.isEmpty() || cleanMsg.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Vui lòng điền đầy đủ họ tên, email và nội dung cần hỗ trợ.");
            return "redirect:/contact";
        }
        String notifTitle = "Liên hệ hỗ trợ mới từ " + cleanName;
        String notifBody = "[" + cleanEmail + "] " + cleanMsg;
        userRepository.findAll().stream()
                .filter(u -> "ADMIN".equalsIgnoreCase(u.getRole()))
                .forEach(admin -> {
                    notificationService.sendNotification(admin.getId(), notifTitle, notifBody, "SYSTEM", "/admin/dashboard");
                    if (admin.getEmail() != null && !admin.getEmail().isBlank()) {
                        mailService.sendPlainEmail(admin.getEmail(), "[TechEdu Contact] " + notifTitle, notifBody);
                    }
                });
        redirectAttributes.addFlashAttribute("success", "Cảm ơn " + cleanName + "! Yêu cầu hỗ trợ của bạn đã được gửi tới đội ngũ quản trị.");
        return "redirect:/contact";
    }

    @GetMapping("/privacy")
    public String privacy(Model model){
        common(model,"Chính sách bảo mật","");
        return "pages/privacy";
    }

    @GetMapping("/terms")
    public String terms(Model model){
        common(model,"Điều khoản sử dụng","");
        return "pages/terms";
    }

    @GetMapping("/faq")
    public String faq(Model model){
        common(model,"Hướng dẫn & FAQ","");
        return "pages/faq";
    }

    // ==================== DASHBOARD (cho admin/instructor) ====================
    @GetMapping("/dashboard")
    public String dashboard(Model model, HttpSession session) {
        if (session == null || session.getAttribute("userId") == null) {
            return "redirect:/?auth=login";
        }

        String userRole = (String) session.getAttribute("userRole");
        if ("ADMIN".equalsIgnoreCase(userRole)) {
            return "redirect:/admin/dashboard";
        } else if ("INSTRUCTOR".equalsIgnoreCase(userRole)) {
            return "redirect:/instructor/dashboard";
        }

        return "redirect:/";
    }

    // ==================== GLOBAL SEARCH API ====================
    @GetMapping("/api/search")
    @org.springframework.web.bind.annotation.ResponseBody
    public Map<String, Object> globalSearch(@org.springframework.web.bind.annotation.RequestParam(value = "q", required = false) String q) {
        String kw = q != null ? q.trim().toLowerCase() : "";
        Map<String, Object> result = new java.util.LinkedHashMap<>();
        if (kw.isEmpty()) {
            result.put("courses", List.of());
            result.put("lessons", List.of());
            result.put("exams", List.of());
            result.put("challenges", List.of());
            result.put("classrooms", List.of());
            return result;
        }

        List<Map<String, Object>> courses = new ArrayList<>();
        courseRepository.findByIsActiveTrue().stream()
                .filter(c -> (c.getTitle() != null && c.getTitle().toLowerCase().contains(kw))
                        || (c.getCategory() != null && c.getCategory().toLowerCase().contains(kw))
                        || (c.getDescription() != null && c.getDescription().toLowerCase().contains(kw)))
                .limit(6)
                .forEach(c -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("title", c.getTitle());
                    m.put("sub", c.getCategory() != null ? c.getCategory() : "Khóa học");
                    m.put("url", "/courses/lesson?courseId=" + c.getId());
                    courses.add(m);
                });

        List<Map<String, Object>> lessons = new ArrayList<>();
        lessonRepository.findAll().stream()
                .filter(l -> !Boolean.FALSE.equals(l.getIsPublished()))
                .filter(l -> (l.getTitle() != null && l.getTitle().toLowerCase().contains(kw))
                        || (l.getDescription() != null && l.getDescription().toLowerCase().contains(kw)))
                .limit(6)
                .forEach(l -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("title", l.getTitle());
                    m.put("sub", "Bài giảng");
                    m.put("url", "/courses/lesson?courseId=" + l.getCourseId() + "&lessonId=" + l.getId());
                    lessons.add(m);
                });

        List<Map<String, Object>> exams = new ArrayList<>();
        certExamRepository.findByStatusOrderByPublishedAtDesc(com.ngoquanghieu.itlearning.certbank.CertConstants.EXAM_PUBLISHED).stream()
                .filter(e -> (e.getTitle() != null && e.getTitle().toLowerCase().contains(kw))
                        || (e.getCertificate() != null && e.getCertificate().toLowerCase().contains(kw)))
                .limit(4)
                .forEach(e -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("title", e.getTitle());
                    m.put("sub", e.getCertificate() != null ? e.getCertificate() : "Đề mô phỏng MOS");
                    m.put("url", "/certbank/simulation/exam/" + e.getId());
                    exams.add(m);
                });
        mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc().stream()
                .filter(e -> (e.getTitle() != null && e.getTitle().toLowerCase().contains(kw))
                        || (e.getCategory() != null && e.getCategory().toLowerCase().contains(kw)))
                .limit(4)
                .forEach(e -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("title", e.getTitle());
                    m.put("sub", e.getCategory() != null ? e.getCategory() : "Đề thi thử");
                    m.put("url", "/mock-exam/info/" + e.getId());
                    exams.add(m);
                });

        List<Map<String, Object>> challenges = new ArrayList<>();
        codingChallengeRepository.findByIsPublishedTrueOrderByIdDesc().stream()
                .filter(c -> (c.getTitle() != null && c.getTitle().toLowerCase().contains(kw))
                        || (c.getTags() != null && c.getTags().toLowerCase().contains(kw)))
                .limit(5)
                .forEach(c -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("title", c.getTitle());
                    m.put("sub", "Luyện tập Code • " + (c.getDifficulty() != null ? c.getDifficulty() : ""));
                    m.put("url", "/challenges/" + c.getId());
                    challenges.add(m);
                });

        List<Map<String, Object>> classrooms = new ArrayList<>();
        onlineClassroomRepository.findAll().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()))
                .filter(c -> (c.getTitle() != null && c.getTitle().toLowerCase().contains(kw))
                        || (c.getSubject() != null && c.getSubject().toLowerCase().contains(kw)))
                .limit(5)
                .forEach(c -> {
                    Map<String, Object> m = new HashMap<>();
                    m.put("title", c.getTitle());
                    m.put("sub", c.getSubject() != null ? c.getSubject() : "Lớp học trực tuyến");
                    m.put("url", "/classrooms/" + c.getId());
                    classrooms.add(m);
                });

        result.put("courses", courses);
        result.put("lessons", lessons);
        result.put("exams", exams);
        result.put("challenges", challenges);
        result.put("classrooms", classrooms);
        return result;
    }

    // ==================== ERROR PAGES ====================
    @GetMapping("/page-not-found")
    public String notFound(Model model) {
        model.addAttribute("pageTitle", "404 - Không tìm thấy trang | TechEdu");
        return "error/404";
    }

    @GetMapping("/500")
    public String serverError(Model model) {
        model.addAttribute("pageTitle", "Lỗi Máy Chủ");
        return "error/404";
    }

    @GetMapping("/403")
    public String forbidden(Model model) {
        model.addAttribute("pageTitle", "Truy Cập Bị Từ Chối");
        return "error/404";
    }
}
