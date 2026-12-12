package com.ngoquanghieu.itlearning.common.controller;

import com.ngoquanghieu.itlearning.AI.dto.AiChatRequest;
import com.ngoquanghieu.itlearning.AI.dto.AiChatResponse;
import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.gamification.service.GamificationService;
import com.ngoquanghieu.itlearning.common.service.MailService;
import com.ngoquanghieu.itlearning.mistake.entity.StudentMistake;
import com.ngoquanghieu.itlearning.mistake.repository.StudentMistakeRepository;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.gamification.entity.UserBadge;
import com.ngoquanghieu.itlearning.gamification.entity.UserXpLog;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;

@RestController
@RequestMapping("/api/web")
public class WebHomeProfileProgressApiController {

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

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
    private CertExamRepository certExamRepository;

    @Autowired
    private DiscussionPostRepository discussionPostRepository;

    @Autowired
    private GamificationService gamificationService;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private MailService mailService;

    @Autowired(required = false)
    private PythonRagClientService pythonRagClientService;

    @Autowired(required = false)
    private StudentMistakeRepository studentMistakeRepository;

    // ==================== HOME ====================
    @GetMapping("/home")
    public ResponseEntity<Map<String, Object>> getHomeData(HttpSession session) {
        Map<String, Object> res = new LinkedHashMap<>();

        List<Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
        for (Course c : courses) {
            long count = lessonRepository.countByCourseId(c.getId());
            if (count > 0 && (c.getTotalLessons() == null || c.getTotalLessons() != (int) count)) {
                c.setTotalLessons((int) count);
                courseRepository.save(c);
            }
        }

        List<MockExam> mockExams = mockExamRepository.findByIsActiveAndStatusOrderByCreatedAtDesc(true, "PUBLISHED");
        if (mockExams.isEmpty()) {
            mockExams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        }
        List<CertExam> certExams = certExamRepository.findByStatusOrderByPublishedAtDesc(CertConstants.EXAM_PUBLISHED);

        List<Map<String, Object>> communityPosts = discussionPostRepository
                .findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc()
                .stream()
                .limit(5)
                .map(p -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", p.getId());
                    m.put("title", p.getTitle());
                    m.put("category", p.getCategory() != null ? p.getCategory() : "Hỏi đáp");
                    m.put("authorName", p.getAuthorName() != null ? p.getAuthorName() : "Học viên");
                    m.put("commentCount", p.getCommentCount() != null ? p.getCommentCount() : 0);
                    m.put("createdAt", p.getCreatedAt());
                    return m;
                })
                .collect(Collectors.toList());

        Long userId = WebApiHelper.getUserId(session);
        Set<Long> enrolledCourseIds = new HashSet<>();
        Set<Long> completedCourseIds = new HashSet<>();
        Map<Long, Long> completionsPerCourse = new HashMap<>();
        Set<Long> completedLessonIds = new HashSet<>();
        Map<Long, LocalDateTime> latestCourseActivity = new HashMap<>();

        if (userId != null) {
            res.put("authenticated", true);
            userRepository.findById(userId).ifPresent(u -> res.put("user", WebApiHelper.toUserDto(u)));

            Set<Long> activeCourseIds = courses.stream().map(Course::getId).collect(Collectors.toSet());
            List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
            enrolledCourseIds = enrollments.stream()
                    .map(Enrollment::getCourseId)
                    .filter(activeCourseIds::contains)
                    .collect(Collectors.toSet());
            for (Enrollment enr : enrollments) {
                if (enr.getCourseId() != null && enr.getEnrolledAt() != null) {
                    latestCourseActivity.merge(enr.getCourseId(), enr.getEnrolledAt(), (a, b) -> a.isAfter(b) ? a : b);
                }
            }

            List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
            int completedLessonsCount = completions.size();
            for (LessonCompletion lc : completions) {
                if (lc.getLessonId() != null) completedLessonIds.add(lc.getLessonId());
                if (lc.getCourseId() != null && lc.getCompletedAt() != null) {
                    latestCourseActivity.merge(lc.getCourseId(), lc.getCompletedAt(), (a, b) -> a.isAfter(b) ? a : b);
                }
            }

            int enrolledTotalLessons = 0;
            for (Course c : courses) {
                if (enrolledCourseIds.contains(c.getId())) {
                    enrolledTotalLessons += (c.getTotalLessons() != null ? c.getTotalLessons() : 0);
                }
            }
            if (enrolledTotalLessons == 0) {
                enrolledTotalLessons = courses.stream().mapToInt(c -> c.getTotalLessons() != null ? c.getTotalLessons() : 0).sum();
            }

            int displayTotalLessons = Math.max(completedLessonsCount, enrolledTotalLessons);
            int lessonCompletionPercent = displayTotalLessons > 0
                    ? Math.min(100, (completedLessonsCount * 100) / displayTotalLessons)
                    : 0;

            completionsPerCourse = completions.stream()
                    .filter(c -> c.getCourseId() != null)
                    .collect(Collectors.groupingBy(LessonCompletion::getCourseId, Collectors.counting()));

            final Map<Long, Long> cpc = completionsPerCourse;
            completedCourseIds = courses.stream()
                    .filter(c -> {
                        int total = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
                        long done = cpc.getOrDefault(c.getId(), 0L);
                        return total > 0 && done >= total;
                    })
                    .map(Course::getId)
                    .collect(Collectors.toSet());

            List<ExamResult> examResults = examResultRepository.findByUserId(userId);
            long passedExamsCount = examResults.stream().filter(er -> Boolean.TRUE.equals(er.getIsPassed())).count();
            List<Map<String, Object>> recentExamResults = examResults.stream()
                    .sorted((a, b) -> {
                        if (a.getCompletedAt() == null && b.getCompletedAt() == null) return 0;
                        if (a.getCompletedAt() == null) return 1;
                        if (b.getCompletedAt() == null) return -1;
                        return b.getCompletedAt().compareTo(a.getCompletedAt());
                    })
                    .limit(5)
                    .map(er -> {
                        Map<String, Object> m = new LinkedHashMap<>();
                        m.put("id", er.getId());
                        m.put("examId", er.getExamId());
                        m.put("examTitle", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử kỹ năng CNTT");
                        m.put("score", er.getScore() != null ? er.getScore() : 0);
                        m.put("correctAnswers", er.getCorrectAnswers() != null ? er.getCorrectAnswers() : 0);
                        m.put("totalQuestions", er.getTotalQuestions() != null ? er.getTotalQuestions() : 0);
                        m.put("isPassed", Boolean.TRUE.equals(er.getIsPassed()));
                        m.put("completedAt", er.getCompletedAt());
                        return m;
                    })
                    .collect(Collectors.toList());

            try {
                gamificationService.retroCheckAllBadges(userId);
            } catch (Exception ignored) {}

            int userXp = gamificationService.getUserTotalXp(userId);
            int userLevel = gamificationService.getUserLevel(userId);
            int levelProgress = gamificationService.getUserLevelProgress(userId);
            int xpPercent = Math.max(5, (levelProgress * 100) / 200);
            int streak = gamificationService.calculateStreak(userId);
            List<UserBadge> userBadges = gamificationService.getUserBadges(userId);
            List<Map<String, Object>> badgeDtos = userBadges.stream().map(ub -> {
                Map<String, Object> b = new LinkedHashMap<>();
                b.put("id", ub.getId());
                b.put("badgeCode", ub.getBadgeCode());
                b.put("badgeName", ub.getBadgeName());
                b.put("badgeDescription", ub.getBadgeDescription());
                b.put("badgeIcon", ub.getBadgeIcon());
                b.put("badgeColor", ub.getBadgeColor());
                b.put("badgeCategory", ub.getBadgeCategory());
                b.put("xpReward", ub.getXpReward());
                b.put("earnedAt", ub.getEarnedAt());
                return b;
            }).collect(Collectors.toList());

            res.put("enrolledCourseIds", enrolledCourseIds);
            res.put("completedCourseIds", completedCourseIds);
            res.put("enrolledCount", enrolledCourseIds.size());
            res.put("completedCourseCount", completedCourseIds.size());
            res.put("completedLessonsCount", completedLessonsCount);
            res.put("enrolledTotalLessons", displayTotalLessons);
            res.put("lessonCompletionPercent", lessonCompletionPercent);
            res.put("examCount", examResults.size());
            res.put("passedExamsCount", passedExamsCount);
            res.put("recentExamResults", recentExamResults);
            res.put("userXp", userXp);
            res.put("userLevel", userLevel);
            res.put("levelProgress", levelProgress);
            res.put("xpPercent", xpPercent);
            res.put("streak", streak);
            res.put("userBadges", badgeDtos);
            res.put("earnedBadgesCount", userBadges.size());
            res.put("userActivitiesCount", completions.size() + examResults.size());
            res.put("leaderboardSnippet", gamificationService.getLeaderboard(5));

            // 7-day learning activity chart (strictly from real completions, exams, XP logs)
            LocalDate today = LocalDate.now();
            LocalDate startDay = today.minusDays(6);
            Map<LocalDate, Integer> lessonsByDay = new HashMap<>();
            Map<LocalDate, Integer> examsByDay = new HashMap<>();
            Map<LocalDate, Integer> xpByDay = new HashMap<>();

            for (LessonCompletion lc : completions) {
                if (lc.getCompletedAt() != null) {
                    LocalDate d = lc.getCompletedAt().toLocalDate();
                    if (!d.isBefore(startDay) && !d.isAfter(today)) {
                        lessonsByDay.merge(d, 1, Integer::sum);
                    }
                }
            }
            for (ExamResult er : examResults) {
                if (er.getCompletedAt() != null) {
                    LocalDate d = er.getCompletedAt().toLocalDate();
                    if (!d.isBefore(startDay) && !d.isAfter(today)) {
                        examsByDay.merge(d, 1, Integer::sum);
                    }
                }
            }
            List<UserXpLog> xpHistory = Collections.emptyList();
            try {
                xpHistory = gamificationService.getUserXpHistory(userId);
                for (UserXpLog xlog : xpHistory) {
                    if (xlog.getCreatedAt() != null) {
                        LocalDate d = xlog.getCreatedAt().toLocalDate();
                        if (!d.isBefore(startDay) && !d.isAfter(today)) {
                            xpByDay.merge(d, xlog.getXpAmount() != null ? xlog.getXpAmount() : 0, Integer::sum);
                        }
                    }
                }
            } catch (Exception ignored) {}

            List<Map<String, Object>> weeklyActivity = new ArrayList<>();
            boolean hasWeeklyActivity = false;
            String[] dayNames = {"", "T2", "T3", "T4", "T5", "T6", "T7", "CN"};
            for (int i = 0; i < 7; i++) {
                LocalDate d = startDay.plusDays(i);
                int lCnt = lessonsByDay.getOrDefault(d, 0);
                int eCnt = examsByDay.getOrDefault(d, 0);
                int xSum = xpByDay.getOrDefault(d, 0);
                int totalAct = lCnt + eCnt;
                if (totalAct > 0 || xSum > 0) hasWeeklyActivity = true;
                Map<String, Object> dayMap = new LinkedHashMap<>();
                dayMap.put("date", d.toString());
                dayMap.put("label", dayNames[d.getDayOfWeek().getValue()]);
                dayMap.put("lessons", lCnt);
                dayMap.put("exams", eCnt);
                dayMap.put("xp", xSum);
                dayMap.put("total", totalAct);
                weeklyActivity.add(dayMap);
            }
            res.put("weeklyActivity", weeklyActivity);
            res.put("hasWeeklyActivity", hasWeeklyActivity);

            // Recent activities (real completions + exam results)
            Map<Long, String> lessonTitleMap = new HashMap<>();
            Map<Long, String> courseTitleMap = courses.stream()
                    .collect(Collectors.toMap(Course::getId, c -> c.getTitle() != null ? c.getTitle() : "Khóa học", (a, b) -> a));
            List<Map<String, Object>> rawActivities = new ArrayList<>();
            completions.stream()
                    .filter(lc -> lc.getCompletedAt() != null)
                    .sorted((a, b) -> b.getCompletedAt().compareTo(a.getCompletedAt()))
                    .limit(6)
                    .forEach(lc -> {
                        String lTitle = lessonTitleMap.computeIfAbsent(lc.getLessonId(), lid ->
                                lessonRepository.findById(lid).map(Lesson::getTitle).orElse("Bài học #" + lid));
                        String cTitle = courseTitleMap.getOrDefault(lc.getCourseId(), "Khóa học CNTT");
                        Map<String, Object> act = new LinkedHashMap<>();
                        act.put("type", "LESSON");
                        act.put("title", "Hoàn thành: " + lTitle);
                        act.put("subtitle", cTitle);
                        act.put("timestamp", lc.getCompletedAt());
                        act.put("link", "/lessons?lessonId=" + lc.getLessonId() + (lc.getCourseId() != null ? "&courseId=" + lc.getCourseId() : ""));
                        rawActivities.add(act);
                    });
            examResults.stream()
                    .filter(er -> er.getCompletedAt() != null)
                    .sorted((a, b) -> b.getCompletedAt().compareTo(a.getCompletedAt()))
                    .limit(4)
                    .forEach(er -> {
                        Map<String, Object> act = new LinkedHashMap<>();
                        act.put("type", "ASSESSMENT");
                        act.put("title", (er.getExamTitle() != null ? er.getExamTitle() : "Đánh giá năng lực") + " · " + (er.getScore() != null ? er.getScore() : 0) + "%");
                        act.put("subtitle", Boolean.TRUE.equals(er.getIsPassed()) ? "Đạt yêu cầu" : "Cần ôn tập thêm");
                        act.put("timestamp", er.getCompletedAt());
                        act.put("link", "/exam/result/" + er.getId());
                        rawActivities.add(act);
                    });
            rawActivities.sort((a, b) -> ((LocalDateTime) b.get("timestamp")).compareTo((LocalDateTime) a.get("timestamp")));
            res.put("recentActivities", rawActivities.stream().limit(6).collect(Collectors.toList()));
        } else {
            res.put("authenticated", false);
            res.put("enrolledCourseIds", List.of());
            res.put("completedCourseIds", List.of());
            res.put("enrolledCount", 0);
            res.put("completedCourseCount", 0);
            res.put("completedLessonsCount", 0);
            res.put("enrolledTotalLessons", 0);
            res.put("lessonCompletionPercent", 0);
            res.put("examCount", 0);
            res.put("passedExamsCount", 0);
            res.put("recentExamResults", List.of());
            res.put("userXp", 0);
            res.put("userLevel", 1);
            res.put("levelProgress", 0);
            res.put("xpPercent", 5);
            res.put("streak", 0);
            res.put("userBadges", List.of());
            res.put("earnedBadgesCount", 0);
            res.put("userActivitiesCount", 0);
            res.put("weeklyActivity", List.of());
            res.put("hasWeeklyActivity", false);
            res.put("recentActivities", List.of());
        }

        final Set<Long> finalEnrolled = enrolledCourseIds;
        final Set<Long> finalCompleted = completedCourseIds;
        final Map<Long, Long> finalCompletionsPerCourse = completionsPerCourse;
        final Set<Long> finalCompletedLessonIds = completedLessonIds;
        Map<String, Object> continueLearning = null;
        LocalDateTime bestActivityTime = null;

        List<Map<String, Object>> courseDtos = new ArrayList<>();
        for (Course c : courses) {
            Map<String, Object> dto = WebApiHelper.toCourseDto(c);
            boolean enrolled = finalEnrolled.contains(c.getId());
            boolean completed = finalCompleted.contains(c.getId());
            long doneCount = enrolled ? finalCompletionsPerCourse.getOrDefault(c.getId(), 0L) : 0L;
            int totalLessonsInCourse = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
            int progressPercent = (enrolled && totalLessonsInCourse > 0)
                    ? Math.min(100, (int) ((doneCount * 100) / totalLessonsInCourse))
                    : 0;

            dto.put("isEnrolled", enrolled);
            dto.put("isCompleted", completed);
            dto.put("completedLessons", doneCount);
            dto.put("progressPercent", progressPercent);

            if (enrolled && userId != null) {
                List<Lesson> courseLessons = lessonRepository.findByCourseIdOrderByOrderIndex(c.getId());
                Lesson nextLesson = courseLessons.stream()
                        .filter(l -> !finalCompletedLessonIds.contains(l.getId()))
                        .findFirst()
                        .orElse(courseLessons.isEmpty() ? null : courseLessons.get(0));
                if (nextLesson != null) {
                    dto.put("nextLessonId", nextLesson.getId());
                    dto.put("nextLessonTitle", nextLesson.getTitle());
                }

                // Pick most recently active in-progress course (or fallback to any enrolled course)
                LocalDateTime actTime = latestCourseActivity.get(c.getId());
                boolean candidateBetter = continueLearning == null
                        || (!completed && Boolean.TRUE.equals(continueLearning.get("isCompleted")))
                        || (completed == Boolean.TRUE.equals(continueLearning.get("isCompleted"))
                            && actTime != null && (bestActivityTime == null || actTime.isAfter(bestActivityTime)));
                if (candidateBetter) {
                    bestActivityTime = actTime;
                    Map<String, Object> cl = new LinkedHashMap<>();
                    cl.put("courseId", c.getId());
                    cl.put("title", c.getTitle());
                    cl.put("category", c.getCategory());
                    cl.put("completedLessons", doneCount);
                    cl.put("totalLessons", totalLessonsInCourse);
                    cl.put("progressPercent", progressPercent);
                    cl.put("isCompleted", completed);
                    if (nextLesson != null) {
                        cl.put("nextLessonId", nextLesson.getId());
                        cl.put("nextLessonTitle", nextLesson.getTitle());
                    }
                    continueLearning = cl;
                }
            }
            courseDtos.add(dto);
        }
        res.put("continueLearning", continueLearning);

        int totalLessonsCount = courses.stream().mapToInt(c -> c.getTotalLessons() != null ? c.getTotalLessons() : 0).sum();

        res.put("courses", courseDtos);
        res.put("communityPosts", communityPosts);
        res.put("totalOpenExams", mockExams.size() + certExams.size());
        res.put("totalLessonsCount", totalLessonsCount);
        res.put("stats", Map.of(
                "courses", courses.size(),
                "questions", questionRepository.count(),
                "learners", Math.max(1280L, userRepository.count())
        ));

        return ResponseEntity.ok(res);
    }

    // ==================== HOME SMART AI RECOMMENDATIONS (LLM + RAG) ====================
    @GetMapping("/home/ai-recommendations")
    public ResponseEntity<Map<String, Object>> getHomeAiRecommendations(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        List<ExamResult> examResults = examResultRepository.findByUserId(userId);

        Set<Long> enrolledIds = enrollments.stream().map(Enrollment::getCourseId).collect(Collectors.toSet());
        Set<Long> completedLessonIds = completions.stream()
                .map(LessonCompletion::getLessonId)
                .filter(Objects::nonNull)
                .collect(Collectors.toSet());
        Map<Long, Long> doneByCourse = completions.stream()
                .filter(c -> c.getCourseId() != null)
                .collect(Collectors.groupingBy(LessonCompletion::getCourseId, Collectors.counting()));

        List<String> progressLines = new ArrayList<>();
        Long primaryCourseId = null;
        Lesson primaryNextLesson = null;
        Course primaryCourse = null;

        for (Course c : courses) {
            if (!enrolledIds.contains(c.getId())) continue;
            long done = doneByCourse.getOrDefault(c.getId(), 0L);
            int total = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
            int pct = total > 0 ? Math.min(100, (int) ((done * 100) / total)) : 0;
            progressLines.add(String.format("- %s: %d/%d bài (%d%%)", c.getTitle(), done, total, pct));
            if (primaryCourseId == null && pct < 100) {
                primaryCourseId = c.getId();
                primaryCourse = c;
                List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndex(c.getId());
                primaryNextLesson = lessons.stream()
                        .filter(l -> !completedLessonIds.contains(l.getId()))
                        .findFirst()
                        .orElse(lessons.isEmpty() ? null : lessons.get(0));
            }
        }

        List<String> weakTopics = new ArrayList<>();
        if (studentMistakeRepository != null) {
            try {
                List<StudentMistake> mistakes = studentMistakeRepository
                        .findByUserIdAndStatusInOrderByPriorityScoreDescLastOccurredAtDesc(
                                userId, List.of("UNRESOLVED", "REVIEWING", "REOPENED"));
                for (StudentMistake m : mistakes.stream().limit(4).toList()) {
                    String label = m.getTitle() != null && !m.getTitle().isBlank()
                            ? m.getTitle()
                            : (m.getSubjectName() != null ? m.getSubjectName() : "Kiến thức cần củng cố");
                    if (!weakTopics.contains(label)) weakTopics.add(label);
                }
            } catch (Exception ignored) {}
        }

        List<String> examSummaryLines = new ArrayList<>();
        examResults.stream()
                .sorted((a, b) -> {
                    if (a.getCompletedAt() == null || b.getCompletedAt() == null) return 0;
                    return b.getCompletedAt().compareTo(a.getCompletedAt());
                })
                .limit(3)
                .forEach(er -> examSummaryLines.add(String.format("- %s: %d%% (%s)",
                        er.getExamTitle() != null ? er.getExamTitle() : "Đánh giá năng lực",
                        er.getScore() != null ? er.getScore() : 0,
                        Boolean.TRUE.equals(er.getIsPassed()) ? "Đạt" : "Chưa đạt")));

        // Build structured action items from real data
        List<Map<String, Object>> actions = new ArrayList<>();
        if (primaryCourse != null && primaryNextLesson != null) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("title", "Học tiếp: " + primaryNextLesson.getTitle());
            a.put("description", "Thuộc khóa " + primaryCourse.getTitle());
            a.put("tag", "Tiếp tục bài học");
            a.put("to", "/lessons?lessonId=" + primaryNextLesson.getId() + "&courseId=" + primaryCourse.getId());
            actions.add(a);
        } else if (enrolledIds.isEmpty() && !courses.isEmpty()) {
            Course firstCourse = courses.get(0);
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("title", "Bắt đầu khóa: " + firstCourse.getTitle());
            a.put("description", "Khóa học phù hợp để bắt đầu xây dựng nền tảng.");
            a.put("tag", "Khởi đầu");
            a.put("to", "/courses");
            actions.add(a);
        }

        if (!weakTopics.isEmpty()) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("title", "Ôn tập điểm yếu: " + String.join(", ", weakTopics.stream().limit(2).toList()));
            a.put("description", "Củng cố lại các chủ đề bạn còn hay mắc lỗi trong sổ tay lỗi sai.");
            a.put("tag", "Kiến thức chưa vững");
            a.put("to", "/mistakes");
            actions.add(a);
        }

        if (examResults.isEmpty()) {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("title", "Làm bài Đánh giá năng lực đầu vào");
            a.put("description", "Đo lường trình độ hiện tại để AI tối ưu lộ trình học tập.");
            a.put("tag", "Đánh giá năng lực");
            a.put("to", "/assessments");
            actions.add(a);
        } else {
            Map<String, Object> a = new LinkedHashMap<>();
            a.put("title", "Xem Lộ trình học tập cá nhân hóa");
            a.put("description", "Cập nhật mục tiêu và theo dõi các chặng học tiếp theo.");
            a.put("tag", "Lộ trình");
            a.put("to", "/learning-path");
            actions.add(a);
        }

        String aiSummary = null;
        String source = "data-driven";
        List<?> citations = List.of();

        if (pythonRagClientService != null) {
            try {
                StringBuilder prompt = new StringBuilder();
                prompt.append("Dựa trên dữ liệu học tập thực tế của học viên dưới đây, hãy viết 2-3 câu ngắn gọn, thực tế gợi ý bước học tiếp theo phù hợp nhất (không tự bịa thêm điểm số hay khóa học ngoài dữ liệu):\n");
                prompt.append("Khóa học đang theo học:\n");
                prompt.append(progressLines.isEmpty() ? "- Chưa đăng ký khóa học nào\n" : String.join("\n", progressLines) + "\n");
                if (!examSummaryLines.isEmpty()) {
                    prompt.append("Kết quả đánh giá năng lực gần đây:\n").append(String.join("\n", examSummaryLines)).append("\n");
                }
                if (!weakTopics.isEmpty()) {
                    prompt.append("Chủ đề còn yếu / cần ôn tập: ").append(String.join(", ", weakTopics)).append("\n");
                }

                AiChatRequest aiReq = new AiChatRequest();
                aiReq.setQuestion(prompt.toString());
                aiReq.setCourseId(primaryCourseId);
                if (primaryNextLesson != null) {
                    aiReq.setLessonId(primaryNextLesson.getId());
                }

                AiChatResponse aiResp = pythonRagClientService.askWithRag(aiReq);
                if (aiResp != null && aiResp.isSuccess() && aiResp.getAnswer() != null && !aiResp.getAnswer().isBlank()) {
                    aiSummary = aiResp.getAnswer().trim();
                    source = "rag-llm";
                    if (aiResp.getSources() != null) {
                        citations = aiResp.getSources();
                    }
                }
            } catch (Exception ignored) {}
        }

        if (aiSummary == null || aiSummary.isBlank()) {
            if (enrolledIds.isEmpty()) {
                aiSummary = "Bạn chưa đăng ký khóa học nào. Hãy chọn một khóa học nền tảng và làm bài Đánh giá năng lực để hệ thống cá nhân hóa lộ trình cho bạn.";
            } else if (!weakTopics.isEmpty()) {
                aiSummary = String.format("Bạn đã hoàn thành %d bài học. Nên ưu tiên ôn lại chủ đề %s trước khi tiếp tục bài học mới.",
                        completions.size(), String.join(", ", weakTopics.stream().limit(2).toList()));
            } else if (primaryCourse != null && primaryNextLesson != null) {
                aiSummary = String.format("Tiến độ khóa %s đang ổn định. Bước tiếp theo phù hợp là học bài \"%s\".",
                        primaryCourse.getTitle(), primaryNextLesson.getTitle());
            } else {
                aiSummary = String.format("Bạn đã hoàn thành %d bài học và %d lượt đánh giá năng lực. Hãy duy trì nhịp độ học tập hằng ngày.",
                        completions.size(), examResults.size());
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("success", true);
        out.put("source", source);
        out.put("summary", aiSummary);
        out.put("weakTopics", weakTopics);
        out.put("actions", actions);
        out.put("sources", citations);
        return ResponseEntity.ok(out);
    }

    // ==================== PROFILE ====================
    @GetMapping("/profile")
    public ResponseEntity<Map<String, Object>> getProfile(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        User user = userOpt.get();
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        List<ExamResult> examResults = examResultRepository.findByUserId(userId);

        Map<Long, Long> doneByCourse = completions.stream()
                .filter(lc -> lc.getCourseId() != null)
                .collect(Collectors.groupingBy(LessonCompletion::getCourseId, Collectors.counting()));

        List<Map<String, Object>> enrolledCourses = new ArrayList<>();
        int completedCoursesCount = 0;
        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course c = cOpt.get();
                int total = c.getTotalLessons() != null ? c.getTotalLessons() : 0;
                long done = doneByCourse.getOrDefault(c.getId(), 0L);
                int percent = total > 0 ? Math.min(100, (int) ((done * 100) / total)) : 0;
                if (total > 0 && done >= total) completedCoursesCount++;

                Map<String, Object> cm = WebApiHelper.toCourseDto(c);
                cm.put("completedLessons", done);
                cm.put("progressPercent", percent);
                cm.put("enrolledAt", e.getEnrolledAt());
                enrolledCourses.add(cm);
            }
        }

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("enrolledCount", enrolledCourses.size());
        stats.put("completedCoursesCount", completedCoursesCount);
        stats.put("completedLessonsCount", completions.size());
        stats.put("examCount", examResults.size());
        try {
            stats.put("totalXp", gamificationService.getUserTotalXp(userId));
            stats.put("level", gamificationService.getUserLevel(userId));
            stats.put("streak", gamificationService.calculateStreak(userId));
            stats.put("earnedBadgesCount", gamificationService.getUserBadges(userId).size());
        } catch (Exception ignored) {
            stats.put("totalXp", 0);
            stats.put("level", 1);
            stats.put("streak", 0);
            stats.put("earnedBadgesCount", 0);
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("user", WebApiHelper.toUserDto(user));
        res.put("stats", stats);
        res.put("enrolledCourses", enrolledCourses);
        return ResponseEntity.ok(res);
    }



    @PostMapping("/profile/update")
    public ResponseEntity<Map<String, Object>> updateProfile(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        try {
            User user = userOpt.get();
            String fullName = body.get("fullName") != null ? body.get("fullName").toString().trim() : "";
            String phone = body.get("phone") != null ? body.get("phone").toString().trim() : "";
            String avatarUrl = body.get("avatarUrl") != null ? body.get("avatarUrl").toString().trim() : null;

            String cleanFullName = !fullName.isEmpty() ? fullName : user.getUserName();
            user.setFullName(cleanFullName);
            user.setPhone(phone);
            if (avatarUrl != null && !avatarUrl.isEmpty()) {
                user.setAvatarUrl(avatarUrl);
            }

            userRepository.save(user);
            WebApiHelper.establishUserSession(user, session);
            session.setAttribute("userPhone", phone);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Cập nhật thông tin thành công!",
                    "user", WebApiHelper.toUserDto(user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật: " + e.getMessage());
        }
    }

    @PostMapping("/profile/change-password")
    public ResponseEntity<Map<String, Object>> changePassword(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        try {
            String oldPassword = body.get("oldPassword") != null ? body.get("oldPassword").toString() : "";
            String newPassword = body.get("newPassword") != null ? body.get("newPassword").toString() : "";
            String confirmPassword = body.get("confirmPassword") != null ? body.get("confirmPassword").toString() : "";

            if (newPassword.length() < 8) {
                return WebApiHelper.badRequest("Mật khẩu mới phải có ít nhất 8 ký tự!");
            }
            if (!newPassword.equals(confirmPassword)) {
                return WebApiHelper.badRequest("Mật khẩu xác nhận không khớp!");
            }

            User user = userOpt.get();
            String hashedOld = WebApiHelper.hashPassword(oldPassword);
            if (user.getPasswordHash() == null || !user.getPasswordHash().equals(hashedOld)) {
                return WebApiHelper.badRequest("Mật khẩu cũ không chính xác!");
            }

            user.setPasswordHash(WebApiHelper.hashPassword(newPassword));
            userRepository.save(user);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã thay đổi mật khẩu thành công!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi hệ thống: " + e.getMessage());
        }
    }

    @PostMapping("/profile/avatar")
    public ResponseEntity<Map<String, Object>> uploadAvatar(
            @RequestParam("avatarFile") MultipartFile avatarFile,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<User> userOpt = userRepository.findById(userId);
        if (userOpt.isEmpty()) return WebApiHelper.unauthorized();

        if (avatarFile == null || avatarFile.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp ảnh đại diện.");
        }

        try {
            String originalName = avatarFile.getOriginalFilename();
            String ext = ".jpg";
            if (originalName != null && originalName.contains(".")) {
                ext = originalName.substring(originalName.lastIndexOf(".")).toLowerCase();
            }
            if (!Set.of(".jpg", ".jpeg", ".png", ".gif", ".webp").contains(ext)) {
                return WebApiHelper.badRequest("Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG, GIF hoặc WEBP!");
            }

            String filename = "avatar_" + userId + "_" + System.currentTimeMillis() + ext;
            Path uploadPath = Paths.get("uploads", "avatars");
            if (!Files.exists(uploadPath)) {
                Files.createDirectories(uploadPath);
            }
            Path targetPath = uploadPath.resolve(filename);
            Files.copy(avatarFile.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

            String finalAvatarUrl = "/uploads/avatars/" + filename;
            User user = userOpt.get();
            user.setAvatarUrl(finalAvatarUrl);
            userRepository.save(user);

            WebApiHelper.establishUserSession(user, session);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Cập nhật ảnh đại diện thành công!",
                    "avatarUrl", finalAvatarUrl,
                    "user", WebApiHelper.toUserDto(user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi tải ảnh đại diện: " + e.getMessage());
        }
    }

    // ==================== CONTACT ====================
    @PostMapping("/contact")
    public ResponseEntity<Map<String, Object>> submitContact(@RequestBody Map<String, Object> body) {
        String cleanName = body.get("name") != null ? body.get("name").toString().trim() : "";
        String cleanEmail = body.get("email") != null ? body.get("email").toString().trim() : "";
        String cleanMsg = body.get("message") != null ? body.get("message").toString().trim() : "";

        if (cleanName.isEmpty() || cleanEmail.isEmpty() || cleanMsg.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng điền đầy đủ họ tên, email và nội dung cần hỗ trợ.");
        }

        String notifTitle = "Liên hệ hỗ trợ mới từ " + cleanName;
        String notifBody = "[" + cleanEmail + "] " + cleanMsg;
        userRepository.findAll().stream()
                .filter(u -> "ADMIN".equalsIgnoreCase(u.getRole()))
                .forEach(admin -> {
                    try {
                        notificationService.sendNotification(admin.getId(), notifTitle, notifBody, "SYSTEM", "/admin/dashboard");
                    } catch (Exception ignored) {}
                    try {
                        if (admin.getEmail() != null && !admin.getEmail().isBlank()) {
                            mailService.sendPlainEmail(admin.getEmail(), "[TechEdu Contact] " + notifTitle, notifBody);
                        }
                    } catch (Exception ignored) {}
                });

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Cảm ơn " + cleanName + "! Yêu cầu hỗ trợ của bạn đã được gửi tới đội ngũ quản trị."
        ));
    }

    // ==================== PROGRESS ====================
    @GetMapping("/progress")
    public ResponseEntity<Map<String, Object>> getProgress(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        int totalCourses = enrollments.size();

        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        int lessonsCompleted = completions.size();

        int totalLessonsInEnrolled = 0;
        int completedLessonsInEnrolled = 0;
        List<Map<String, Object>> courseProgressList = new ArrayList<>();

        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                int cTotal = course.getTotalLessons() != null ? course.getTotalLessons() : 0;
                List<LessonCompletion> lcs = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
                int cDone = lcs.size();
                totalLessonsInEnrolled += cTotal;
                completedLessonsInEnrolled += cDone;

                Map<String, Object> cp = new LinkedHashMap<>();
                cp.put("courseId", course.getId());
                cp.put("title", course.getTitle());
                cp.put("category", course.getCategory());
                cp.put("level", course.getLevel());
                cp.put("completedLessons", cDone);
                cp.put("totalLessons", cTotal);
                cp.put("percent", cTotal > 0 ? Math.min(100, (cDone * 100) / cTotal) : 0);
                courseProgressList.add(cp);
            }
        }
        int completionRate = totalLessonsInEnrolled > 0
                ? Math.min(100, (completedLessonsInEnrolled * 100) / totalLessonsInEnrolled)
                : 0;

        List<ExamResult> examResults = examResultRepository.findByUserId(userId);
        Integer averageScore = null;
        if (!examResults.isEmpty()) {
            double sum = 0;
            for (ExamResult er : examResults) {
                sum += (er.getScore() != null ? er.getScore() : 0);
            }
            int avg = (int) Math.round(sum / examResults.size());
            averageScore = avg == 0 ? null : avg;
        }

        // Streak calculation
        Set<LocalDate> activeDates = new HashSet<>();
        for (LessonCompletion lc : completions) {
            if (lc.getCompletedAt() != null) activeDates.add(lc.getCompletedAt().toLocalDate());
        }
        for (ExamResult er : examResults) {
            if (er.getCompletedAt() != null) activeDates.add(er.getCompletedAt().toLocalDate());
        }

        int learningStreak = 0;
        if (!activeDates.isEmpty()) {
            LocalDate today = LocalDate.now();
            LocalDate checkDate = today;
            if (activeDates.contains(today) || activeDates.contains(today.minusDays(1))) {
                if (!activeDates.contains(today)) {
                    checkDate = today.minusDays(1);
                }
                while (activeDates.contains(checkDate)) {
                    learningStreak++;
                    checkDate = checkDate.minusDays(1);
                }
            }
        }

        // Weak topics
        List<Map<String, String>> weakTopics = new ArrayList<>();
        for (Enrollment e : enrollments) {
            Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
            if (cOpt.isPresent()) {
                Course course = cOpt.get();
                List<LessonCompletion> lcs = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
                if (course.getTotalLessons() == null || lcs.size() < course.getTotalLessons()) {
                    Map<String, String> topic = new LinkedHashMap<>();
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
            Map<String, String> topic = new LinkedHashMap<>();
            topic.put("subject", "Gợi ý: ");
            topic.put("items", "Bạn chưa đăng ký khóa học nào hoặc đã hoàn thành xuất sắc tất cả!");
            weakTopics.add(topic);
        }

        // Last 7 days activity chart
        List<Map<String, Object>> last7DaysActivity = new ArrayList<>();
        LocalDate today = LocalDate.now();
        for (int i = 6; i >= 0; i--) {
            LocalDate date = today.minusDays(i);
            int count = 0;
            for (LessonCompletion lc : completions) {
                if (lc.getCompletedAt() != null && lc.getCompletedAt().toLocalDate().equals(date)) count++;
            }
            for (ExamResult er : examResults) {
                if (er.getCompletedAt() != null && er.getCompletedAt().toLocalDate().equals(date)) count++;
            }
            Map<String, Object> dayActivity = new LinkedHashMap<>();
            dayActivity.put("date", date.format(DateTimeFormatter.ofPattern("dd/MM")));
            dayActivity.put("count", count);
            int percentage = Math.min(100, count * 20);
            dayActivity.put("percentage", percentage == 0 ? 5 : percentage);
            String label = switch (date.getDayOfWeek()) {
                case MONDAY -> "T2";
                case TUESDAY -> "T3";
                case WEDNESDAY -> "T4";
                case THURSDAY -> "T5";
                case FRIDAY -> "T6";
                case SATURDAY -> "T7";
                case SUNDAY -> "CN";
            };
            dayActivity.put("label", label);
            last7DaysActivity.add(dayActivity);
        }

        // Exam history
        List<ExamResult> sortedResults = examResultRepository.findByUserIdOrderByCompletedAtDesc(userId);
        List<Map<String, Object>> examHistory = new ArrayList<>();
        for (ExamResult er : sortedResults) {
            Map<String, Object> map = new LinkedHashMap<>();
            map.put("id", er.getId());
            map.put("title", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            map.put("date", er.getCompletedAt() != null ? er.getCompletedAt().format(DateTimeFormatter.ofPattern("dd/MM/yyyy")) : "--");
            map.put("score", (er.getScore() != null ? er.getScore() : 0) / 10.0);
            map.put("scorePercent", er.getScore() != null ? er.getScore() : 0);
            map.put("isPassed", Boolean.TRUE.equals(er.getIsPassed()));
            examHistory.add(map);
        }

        // Unified activity log
        List<Map<String, Object>> activities = new ArrayList<>();
        DateTimeFormatter actFmt = DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy");
        for (LessonCompletion lc : completions) {
            Map<String, Object> act = new LinkedHashMap<>();
            act.put("id", "lc_" + lc.getId());
            act.put("type", "LESSON");
            act.put("typeName", "Bài học");
            act.put("icon", "fa-solid fa-book-open");
            act.put("color", "#0284c7");
            act.put("bgColor", "#e0f2fe");
            String title = "Hoàn thành bài học";
            if (lc.getLessonId() != null) {
                Optional<Lesson> lOpt = lessonRepository.findById(lc.getLessonId());
                if (lOpt.isPresent()) title = lOpt.get().getTitle();
            }
            act.put("title", title);
            act.put("dateTime", lc.getCompletedAt());
            act.put("dateStr", lc.getCompletedAt() != null ? lc.getCompletedAt().format(actFmt) : "");
            act.put("linkUrl", "/courses/lesson?lessonId=" + lc.getLessonId());
            act.put("status", "HOÀN THÀNH");
            activities.add(act);
        }

        for (ExamResult er : sortedResults) {
            Map<String, Object> act = new LinkedHashMap<>();
            act.put("id", "er_" + er.getId());
            act.put("type", "EXAM");
            act.put("typeName", "Thi thử");
            act.put("icon", "fa-solid fa-trophy");
            act.put("color", "#d97706");
            act.put("bgColor", "#fef3c7");
            act.put("title", er.getExamTitle() != null ? er.getExamTitle() : "Bài thi thử");
            act.put("score", (er.getScore() != null ? er.getScore() : 0) + "%");
            act.put("dateTime", er.getCompletedAt());
            act.put("dateStr", er.getCompletedAt() != null ? er.getCompletedAt().format(actFmt) : "");
            act.put("linkUrl", "/mock-exam/result/" + er.getId());
            act.put("status", Boolean.TRUE.equals(er.getIsPassed()) ? "ĐẠT" : "KHÔNG ĐẠT");
            activities.add(act);
        }

        for (Enrollment e : enrollments) {
            Map<String, Object> act = new LinkedHashMap<>();
            act.put("id", "en_" + e.getId());
            act.put("type", "COURSE");
            act.put("typeName", "Khóa học");
            act.put("icon", "fa-solid fa-graduation-cap");
            act.put("color", "#15803d");
            act.put("bgColor", "#dcfce7");
            String title = "Đăng ký khóa học";
            if (e.getCourseId() != null) {
                Optional<Course> cOpt = courseRepository.findById(e.getCourseId());
                if (cOpt.isPresent()) title = cOpt.get().getTitle();
            }
            act.put("title", title);
            act.put("dateTime", e.getEnrolledAt());
            act.put("dateStr", e.getEnrolledAt() != null ? e.getEnrolledAt().format(actFmt) : "");
            act.put("linkUrl", "/courses/lesson?courseId=" + e.getCourseId());
            act.put("status", "ĐÃ ĐĂNG KÝ");
            activities.add(act);
        }

        activities.sort((a, b) -> {
            LocalDateTime dtA = (LocalDateTime) a.get("dateTime");
            LocalDateTime dtB = (LocalDateTime) b.get("dateTime");
            if (dtA == null) return 1;
            if (dtB == null) return -1;
            return dtB.compareTo(dtA);
        });

        // User skills
        Map<String, Integer> userSkills = new LinkedHashMap<>();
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

        int totalXp = 0;
        int level = 1;
        int earnedBadgesCount = 0;
        try {
            gamificationService.retroCheckAllBadges(userId);
            totalXp = gamificationService.getUserTotalXp(userId);
            level = gamificationService.getUserLevel(userId);
            earnedBadgesCount = gamificationService.getUserBadges(userId).size();
        } catch (Exception ignored) {}

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("totalCourses", totalCourses);
        res.put("completionRate", completionRate);
        res.put("lessonsCompleted", lessonsCompleted);
        res.put("averageScore", averageScore);
        res.put("learningStreak", learningStreak);
        res.put("courseProgressList", courseProgressList);
        res.put("weakTopics", weakTopics);
        res.put("last7DaysActivity", last7DaysActivity);
        res.put("examHistory", examHistory);
        res.put("activities", activities);
        res.put("userSkills", userSkills);
        res.put("userActivitiesCount", activities.size());
        res.put("totalXp", totalXp);
        res.put("level", level);
        res.put("earnedBadgesCount", earnedBadgesCount);
        return ResponseEntity.ok(res);
    }



    @PostMapping("/progress/{courseId}/reset")
    @Transactional
    public ResponseEntity<Map<String, Object>> resetCourseProgress(
            @PathVariable("courseId") Long courseId,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        try {
            List<LessonCompletion> toDelete = lessonCompletionRepository.findByUserId(userId).stream()
                    .filter(lc -> courseId.equals(lc.getCourseId()))
                    .toList();
            if (!toDelete.isEmpty()) {
                lessonCompletionRepository.deleteAll(toDelete);
            }
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đã đặt lại tiến độ khóa học (" + toDelete.size() + " bài học)."
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi đặt lại tiến độ: " + e.getMessage());
        }
    }

    // ==================== ACHIEVEMENTS ====================
    @GetMapping("/progress/achievements")
    public ResponseEntity<Map<String, Object>> getAchievements(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        try {
            gamificationService.retroCheckAllBadges(userId);
        } catch (Exception ignored) {}

        List<Map<String, Object>> badgeCatalog = gamificationService.getBadgeCatalog(userId);
        int totalXp = gamificationService.getUserTotalXp(userId);
        int level = gamificationService.getUserLevel(userId);
        int levelProgress = gamificationService.getUserLevelProgress(userId);
        int streak = gamificationService.calculateStreak(userId);
        int earnedCount = gamificationService.getUserBadges(userId).size();
        int totalBadges = GamificationService.ALL_BADGES.size();

        List<UserXpLog> rawXpHistory = gamificationService.getUserXpHistory(userId);
        if (rawXpHistory.size() > 30) {
            rawXpHistory = rawXpHistory.subList(0, 30);
        }
        List<Map<String, Object>> xpHistory = rawXpHistory.stream().map(xp -> {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", xp.getId());
            m.put("xpAmount", xp.getXpAmount());
            m.put("actionType", xp.getActionType());
            m.put("actionDescription", xp.getActionDescription());
            m.put("createdAt", xp.getCreatedAt());
            return m;
        }).collect(Collectors.toList());

        List<Map<String, Object>> leaderboard = gamificationService.getLeaderboard(20);
        int myRank = 0;
        for (Map<String, Object> entry : leaderboard) {
            Object uid = entry.get("userId");
            if (uid != null && userId.toString().equals(uid.toString())) {
                Object rankObj = entry.get("rank");
                if (rankObj instanceof Number) {
                    myRank = ((Number) rankObj).intValue();
                }
                break;
            }
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("badgeCatalog", badgeCatalog);
        res.put("totalXp", totalXp);
        res.put("level", level);
        res.put("levelProgress", levelProgress);
        res.put("streak", streak);
        res.put("earnedCount", earnedCount);
        res.put("totalBadges", totalBadges);
        res.put("xpHistory", xpHistory);
        res.put("leaderboard", leaderboard);
        res.put("myRank", myRank);
        res.put("currentUserId", userId);
        return ResponseEntity.ok(res);
    }


}
