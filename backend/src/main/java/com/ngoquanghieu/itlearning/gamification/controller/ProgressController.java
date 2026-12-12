package com.ngoquanghieu.itlearning.gamification.controller;

import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.HashMap;
import java.util.Map;
import java.util.List;
import java.util.ArrayList;
import java.util.HashSet;
import java.util.Set;
import java.util.Optional;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.gamification.entity.UserXpLog;

@Controller
@RequestMapping("/progress")
public class ProgressController {

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    // GET - Trang tiến độ học tập
    @GetMapping
    public String progressPage(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        // 1. Fetch enrollments & lessons completed
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        int totalCourses = enrollments.size();

        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        int lessonsCompleted = completions.size();

        // 2. Calculate completion rate
        int totalLessonsInEnrolled = 0;
        int completedLessonsInEnrolled = 0;
        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                totalLessonsInEnrolled += (course.getTotalLessons() != null ? course.getTotalLessons() : 0);
                List<LessonCompletion> lcs = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
                completedLessonsInEnrolled += lcs.size();
            }
        }
        int completionRate = 0;
        if (totalLessonsInEnrolled > 0) {
            completionRate = (completedLessonsInEnrolled * 100) / totalLessonsInEnrolled;
        }

        // 3. Calculate average score of exams
        List<ExamResult> examResults = examResultRepository.findByUserId(userId);
        int averageScore = 0;
        if (!examResults.isEmpty()) {
            double sum = 0;
            for (ExamResult er : examResults) {
                sum += (er.getScore() != null ? er.getScore() : 0);
            }
            averageScore = (int) Math.round(sum / examResults.size());
        }

        // 4. Calculate learning streak
        Set<java.time.LocalDate> activeDates = new HashSet<>();
        for (LessonCompletion lc : completions) {
            if (lc.getCompletedAt() != null) {
                activeDates.add(lc.getCompletedAt().toLocalDate());
            }
        }
        for (ExamResult er : examResults) {
            if (er.getCompletedAt() != null) {
                activeDates.add(er.getCompletedAt().toLocalDate());
            }
        }
        
        int learningStreak = 0;
        if (!activeDates.isEmpty()) {
            java.time.LocalDate today = java.time.LocalDate.now();
            java.time.LocalDate checkDate = today;
            if (!activeDates.contains(today) && !activeDates.contains(today.minusDays(1))) {
                learningStreak = 0;
            } else {
                if (!activeDates.contains(today)) {
                    checkDate = today.minusDays(1);
                }
                while (activeDates.contains(checkDate)) {
                    learningStreak++;
                    checkDate = checkDate.minusDays(1);
                }
            }
        }

        // 5. Construct weak topics recommendation based on unfinished courses
        List<Map<String, String>> weakTopics = new ArrayList<>();
        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                List<LessonCompletion> lcs = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
                if (course.getTotalLessons() == null || lcs.size() < course.getTotalLessons()) {
                    Map<String, String> topic = new HashMap<>();
                    String category = course.getCategory() != null ? course.getCategory() : "Khác";
                    topic.put("subject", category + ": ");
                    if ("Word".equalsIgnoreCase(category)) {
                        topic.put("items", "Định dạng trang văn bản, Phím tắt, Trộn thư (Mail Merge)");
                    } else if ("Excel".equalsIgnoreCase(category)) {
                        topic.put("items", "Hàm VLOOKUP, HLOOKUP, PivotTable, Vẽ biểu đồ, Hàm IF");
                    } else if ("PowerPoint".equalsIgnoreCase(category)) {
                        topic.put("items", "Hiệu ứng Slide (Transitions), Animations, Thiết kế Slide Master");
                    } else {
                        topic.put("items", "Khái niệm căn bản và các bài thực hành liên quan");
                    }
                    weakTopics.add(topic);
                }
            }
        }
        if (weakTopics.isEmpty()) {
            Map<String, String> topic = new HashMap<>();
            topic.put("subject", "Gợi ý: ");
            topic.put("items", "Bạn chưa đăng ký khóa học nào hoặc đã hoàn thành xuất sắc tất cả!");
            weakTopics.add(topic);
        }

        // 6. Generate 7 days activity chart
        List<Map<String, Object>> last7DaysActivity = new ArrayList<>();
        java.time.LocalDate today = java.time.LocalDate.now();
        for (int i = 6; i >= 0; i--) {
            java.time.LocalDate date = today.minusDays(i);
            int count = 0;
            for (LessonCompletion lc : completions) {
                if (lc.getCompletedAt() != null && lc.getCompletedAt().toLocalDate().equals(date)) {
                    count++;
                }
            }
            for (ExamResult er : examResults) {
                if (er.getCompletedAt() != null && er.getCompletedAt().toLocalDate().equals(date)) {
                    count++;
                }
            }
            Map<String, Object> dayActivity = new HashMap<>();
            dayActivity.put("date", date.format(DateTimeFormatter.ofPattern("dd/MM")));
            dayActivity.put("count", count);
            int percentage = Math.min(100, count * 20); // 1 activity = 20%, max 5 = 100%
            dayActivity.put("percentage", percentage == 0 ? 5 : percentage); // min 5% for styling visual if there is at least some layout
            
            String label = "";
            switch (date.getDayOfWeek()) {
                case MONDAY: label = "T2"; break;
                case TUESDAY: label = "T3"; break;
                case WEDNESDAY: label = "T4"; break;
                case THURSDAY: label = "T5"; break;
                case FRIDAY: label = "T6"; break;
                case SATURDAY: label = "T7"; break;
                case SUNDAY: label = "CN"; break;
            }
            dayActivity.put("label", label);
            last7DaysActivity.add(dayActivity);
        }

        // 7. Exam results history
        List<Map<String, Object>> examHistory = new ArrayList<>();
        List<ExamResult> sortedResults = examResultRepository.findByUserIdOrderByCompletedAtDesc(userId);
        for (ExamResult er : sortedResults) {
            Map<String, Object> map = new HashMap<>();
            map.put("title", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            map.put("date", er.getCompletedAt() != null ? er.getCompletedAt().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) : "--");
            double scaledScore = (er.getScore() != null ? er.getScore() : 0) / 10.0;
            map.put("score", scaledScore);
            examHistory.add(map);
        }

        // 8. Compile unified activity log list for searching and filtering
        List<Map<String, Object>> activities = new ArrayList<>();
        for (LessonCompletion lc : completions) {
            Map<String, Object> act = new HashMap<>();
            act.put("id", "lc_" + lc.getId());
            act.put("type", "LESSON");
            act.put("typeName", "Bài học");
            act.put("icon", "fa-solid fa-book-open");
            act.put("color", "#0284c7");
            act.put("bgColor", "#e0f2fe");
            
            String title = "Hoàn thành bài học";
            if (lc.getLessonId() != null) {
                Optional<Lesson> lOpt = lessonRepository.findById(lc.getLessonId());
                if (lOpt.isPresent()) {
                    title = lOpt.get().getTitle();
                }
            }
            act.put("title", title);
            act.put("dateTime", lc.getCompletedAt());
            act.put("dateStr", lc.getCompletedAt() != null ? lc.getCompletedAt().format(DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy")) : "");
            act.put("linkUrl", "/courses/lesson?lessonId=" + lc.getLessonId());
            act.put("status", "HOÀN THÀNH");
            activities.add(act);
        }

        for (ExamResult er : sortedResults) {
            Map<String, Object> act = new HashMap<>();
            act.put("id", "er_" + er.getId());
            act.put("type", "EXAM");
            act.put("typeName", "Thi thử");
            act.put("icon", "fa-solid fa-trophy");
            act.put("color", "#d97706");
            act.put("bgColor", "#fef3c7");
            act.put("title", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            act.put("score", er.getScore() + "%");
            act.put("dateTime", er.getCompletedAt());
            act.put("dateStr", er.getCompletedAt() != null ? er.getCompletedAt().format(DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy")) : "");
            act.put("linkUrl", "/mock-exam/result/" + er.getId());
            act.put("status", Boolean.TRUE.equals(er.getIsPassed()) ? "ĐẠT" : "KHÔNG ĐẠT");
            activities.add(act);
        }

        for (Enrollment e : enrollments) {
            Map<String, Object> act = new HashMap<>();
            act.put("id", "en_" + e.getId());
            act.put("type", "COURSE");
            act.put("typeName", "Khóa học");
            act.put("icon", "fa-solid fa-graduation-cap");
            act.put("color", "#15803d");
            act.put("bgColor", "#dcfce7");
            
            String title = "Đăng ký khóa học";
            if (e.getCourseId() != null) {
                Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
                if (cOpt.isPresent()) {
                    title = cOpt.get().getTitle();
                }
            }
            act.put("title", title);
            act.put("dateTime", e.getEnrolledAt());
            act.put("dateStr", e.getEnrolledAt() != null ? e.getEnrolledAt().format(DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy")) : "");
            act.put("linkUrl", "/courses/lesson?courseId=" + e.getCourseId());
            act.put("status", "ĐÃ ĐĂNG KÝ");
            activities.add(act);
        }

        // Sort activities by dateTime desc
        activities.sort((a, b) -> {
            LocalDateTime dtA = (LocalDateTime) a.get("dateTime");
            LocalDateTime dtB = (LocalDateTime) b.get("dateTime");
            if (dtA == null) return 1;
            if (dtB == null) return -1;
            return dtB.compareTo(dtA);
        });

        // Calculate userSkills map
        Map<String, Integer> userSkills = new HashMap<>();
        if (!completions.isEmpty()) {
            Map<Long, Long> completionsPerCourse = new HashMap<>();
            for (LessonCompletion lc : completions) {
                if (lc.getCourseId() != null) {
                    completionsPerCourse.put(lc.getCourseId(), completionsPerCourse.getOrDefault(lc.getCourseId(), 0L) + 1);
                }
            }
            List<Course> allCourses = courseRepository.findAll();
            for (Course c : allCourses) {
                long done = completionsPerCourse.getOrDefault(c.getId(), 0L);
                if (done > 0) {
                    int courseTotal = c.getTotalLessons() != null ? c.getTotalLessons() : 1;
                    int stars = Math.min(5, Math.max(1, (int) Math.round((done * 5.0) / Math.max(1, courseTotal))));
                    userSkills.put(c.getCategory() != null ? c.getCategory() : c.getTitle(), stars);
                }
            }
        }

        model.addAttribute("pageTitle", "Tiến độ & Hoạt động học tập");
        model.addAttribute("active", "progress");
        model.addAttribute("totalCourses", totalCourses);
        model.addAttribute("completionRate", completionRate);
        model.addAttribute("lessonsCompleted", lessonsCompleted);
        model.addAttribute("averageScore", averageScore == 0 ? null : averageScore);
        model.addAttribute("learningStreak", learningStreak);
        model.addAttribute("weakTopics", weakTopics);
        model.addAttribute("last7DaysActivity", last7DaysActivity);
        model.addAttribute("examHistory", examHistory);
        model.addAttribute("activities", activities);
        model.addAttribute("userSkills", userSkills);
        model.addAttribute("userActivitiesCount", activities.size());

        // Gamification summary attributes
        try {
            gamificationService.retroCheckAllBadges(userId);
            model.addAttribute("totalXp", gamificationService.getUserTotalXp(userId));
            model.addAttribute("level", gamificationService.getUserLevel(userId));
            model.addAttribute("earnedBadgesCount", gamificationService.getUserBadges(userId).size());
        } catch (Exception ignored) {}

        return "progress/index";
    }

    // GET - Tổng quan tiến độ
    @GetMapping("/overview")
    public String progressOverview(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        // TODO: Lấy dữ liệu tổng quan
        // - Tổng khóa học đã đăng ký
        // - Khóa học đang học
        // - Khóa học hoàn thành
        // - Điểm trung bình
        // - Thời gian học tập

        model.addAttribute("pageTitle", "Tổng quan Tiến độ");
        model.addAttribute("active", "progress");
        model.addAttribute("totalCourses", 5);
        model.addAttribute("completedCourses", 2);
        model.addAttribute("averageScore", 78);

        return "redirect:/progress";
    }

    // GET - Chi tiết tiến độ khóa học
    @GetMapping("/course/{courseId}")
    public String getCourseProgress(@PathVariable("courseId") Long courseId, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/progress";
    }

    // GET - Lịch sử học tập
    @GetMapping("/history")
    public String learningHistory(HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/progress";
    }

    // GET - Thống kê chi tiết
    @GetMapping("/statistics")
    public String progressStatistics(HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/progress";
    }

    // GET - So sánh với người khác
    @GetMapping("/leaderboard")
    public String leaderboard(HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/progress/achievements";
    }

    @Autowired
    private com.ngoquanghieu.itlearning.gamification.service.GamificationService gamificationService;

    // GET - Badges & Achievements
    @GetMapping("/achievements")
    public String achievements(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        // Retro-check: award any badges the user already qualifies for but hasn't received
        try {
            gamificationService.retroCheckAllBadges(userId);
        } catch (Exception ignored) {}

        // Badge catalog with earned/locked status
        java.util.List<java.util.Map<String, Object>> badgeCatalog = gamificationService.getBadgeCatalog(userId);
        model.addAttribute("badgeCatalog", badgeCatalog);

        // User stats
        int totalXp = gamificationService.getUserTotalXp(userId);
        int level = gamificationService.getUserLevel(userId);
        int levelProgress = gamificationService.getUserLevelProgress(userId);
        int streak = gamificationService.calculateStreak(userId);
        long earnedCount = gamificationService.getUserBadges(userId).size();
        long totalBadges = com.ngoquanghieu.itlearning.gamification.service.GamificationService.ALL_BADGES.size();

        model.addAttribute("totalXp", totalXp);
        model.addAttribute("level", level);
        model.addAttribute("levelProgress", levelProgress);
        model.addAttribute("streak", streak);
        model.addAttribute("earnedCount", earnedCount);
        model.addAttribute("totalBadges", totalBadges);

        // XP history (latest 30)
        java.util.List<com.ngoquanghieu.itlearning.gamification.entity.UserXpLog> xpHistory = gamificationService.getUserXpHistory(userId);
        if (xpHistory.size() > 30) {
            xpHistory = xpHistory.subList(0, 30);
        }
        model.addAttribute("xpHistory", xpHistory);

        // Leaderboard (top 20)
        java.util.List<java.util.Map<String, Object>> leaderboard = gamificationService.getLeaderboard(20);
        model.addAttribute("leaderboard", leaderboard);

        // Find current user's rank
        int myRank = 0;
        for (java.util.Map<String, Object> entry : leaderboard) {
            if (userId.equals(entry.get("userId"))) {
                myRank = (int) entry.get("rank");
                break;
            }
        }
        model.addAttribute("myRank", myRank);

        model.addAttribute("pageTitle", "Huy Hiệu & Thành Tích");
        model.addAttribute("active", "achievements");

        return "progress/achievements";
    }

    // POST - Reset tiến độ (xóa tiến độ hoàn thành bài học của khóa học)
    @PostMapping("/{courseId}/reset")
    @org.springframework.transaction.annotation.Transactional
    public String resetCourseProgress(@PathVariable("courseId") Long courseId, HttpSession session,
                                      org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        Long userId = (Long) session.getAttribute("userId");

        try {
            List<LessonCompletion> toDelete = lessonCompletionRepository.findByUserId(userId).stream()
                    .filter(lc -> courseId.equals(lc.getCourseId()))
                    .toList();
            if (!toDelete.isEmpty()) {
                lessonCompletionRepository.deleteAll(toDelete);
            }
            redirectAttributes.addFlashAttribute("success", "Đã đặt lại tiến độ khóa học (" + toDelete.size() + " bài học).");
            return "redirect:/progress";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi đặt lại tiến độ: " + e.getMessage());
            return "redirect:/progress";
        }
    }

    // GET - API: Lấy dữ liệu tiến độ thực tế (JSON)
    @GetMapping("/api/data")
    @ResponseBody
    public Map<String, Object> getProgressData(HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");

        Map<String, Object> response = new HashMap<>();
        if (userId == null) {
            response.put("success", false);
            response.put("message", "Vui lòng đăng nhập");
            return response;
        }
        try {
            List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
            List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
            List<ExamResult> examResults = examResultRepository.findByUserId(userId);

            long completedCourses = 0;
            for (Enrollment en : enrollments) {
                Course c = courseRepository.findById(en.getCourseId()).orElse(null);
                if (c != null && c.getTotalLessons() != null && c.getTotalLessons() > 0) {
                    long done = completions.stream().filter(lc -> c.getId().equals(lc.getCourseId())).count();
                    if (done >= c.getTotalLessons()) completedCourses++;
                }
            }
            int avgScore = (int) Math.round(examResults.stream()
                    .filter(r -> r.getScore() != null)
                    .mapToDouble(ExamResult::getScore)
                    .average().orElse(0.0));

            response.put("success", true);
            response.put("totalCourses", enrollments.size());
            response.put("completedCourses", completedCourses);
            response.put("completedLessons", completions.size());
            response.put("averageScore", avgScore);
            response.put("totalLearningHours", Math.round((completions.size() * 0.5 + examResults.size() * 0.75) * 10.0) / 10.0);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", e.getMessage());
        }

        return response;
    }

    // GET - Export báo cáo tiến độ
    @GetMapping("/report/export")
    public String exportProgressReport(HttpSession session,
                                       org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        redirectAttributes.addFlashAttribute("info", "Chức năng xuất báo cáo tiến độ đang được phát triển.");
        return "redirect:/progress";
    }
}
