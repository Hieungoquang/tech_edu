package com.ngoquanghieu.itlearning.gamification.service;

import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyProfileRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathStageRepository;
import com.ngoquanghieu.itlearning.mistake.repository.StudentMistakeRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDate;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonComment;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCommentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.gamification.entity.UserBadge;
import com.ngoquanghieu.itlearning.gamification.entity.UserXpLog;
import com.ngoquanghieu.itlearning.gamification.repository.UserBadgeRepository;
import com.ngoquanghieu.itlearning.gamification.repository.UserXpLogRepository;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import java.util.*;

@Service
public class GamificationService {

    @Autowired
    private UserBadgeRepository userBadgeRepository;

    @Autowired
    private UserXpLogRepository userXpLogRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private ExamResultRepository examResultRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCommentRepository lessonCommentRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired(required = false)
    private LearningPathRepository learningPathRepository;

    @Autowired(required = false)
    private LearningPathStageRepository learningPathStageRepository;

    @Autowired(required = false)
    private StudentMistakeRepository studentMistakeRepository;

    @Autowired(required = false)
    private StudentCompetencyProfileRepository competencyProfileRepository;

    // =============================
    // XP CONSTANTS
    // =============================
    public static final int XP_LESSON_COMPLETE = 25;
    public static final int XP_EXAM_PASS = 80;
    public static final int XP_EXAM_PERFECT = 150;
    public static final int XP_COURSE_COMPLETE = 200;
    public static final int XP_FIRST_COMMENT = 10;
    public static final int XP_STREAK_3_DAYS = 30;
    public static final int XP_STREAK_7_DAYS = 75;
    public static final int XP_STREAK_14_DAYS = 150;
    public static final int XP_STREAK_30_DAYS = 300;

    // =============================
    // BADGE DEFINITIONS (Static catalog)
    // =============================
    public static class BadgeDef {
        public final String code;
        public final String name;
        public final String description;
        public final String icon;
        public final String color;
        public final String category;
        public final int xpReward;

        public BadgeDef(String code, String name, String description, String icon, String color, String category, int xpReward) {
            this.code = code;
            this.name = name;
            this.description = description;
            this.icon = icon;
            this.color = color;
            this.category = category;
            this.xpReward = xpReward;
        }
    }

    public static final List<BadgeDef> ALL_BADGES = List.of(
        // --- Học tập ---
        new BadgeDef("FIRST_LESSON",    "Bước đầu tiên",         "Hoàn thành bài học đầu tiên trên hệ thống",      "🎯", "#059669", "Học tập", 20),
        new BadgeDef("LESSON_10",       "Học viên chăm chỉ",     "Hoàn thành 10 bài học",                           "📖", "#0284c7", "Học tập", 50),
        new BadgeDef("LESSON_25",       "Kỷ luật sắt đá",        "Hoàn thành 25 bài học",                           "💪", "#7c3aed", "Học tập", 100),
        new BadgeDef("LESSON_50",       "Bậc thầy kiến thức",    "Hoàn thành 50 bài học",                           "🏆", "#dc2626", "Học tập", 200),
        new BadgeDef("COURSE_COMPLETE", "Tốt nghiệp khóa học",   "Hoàn thành toàn bộ bài học trong 1 khóa",         "🎓", "#d97706", "Học tập", 150),

        // --- Thi thử ---
        new BadgeDef("FIRST_EXAM",      "Chiến binh thi thử",    "Hoàn thành bài thi thử đầu tiên",                 "⚔️", "#0369a1", "Thi thử", 30),
        new BadgeDef("EXAM_PASS",       "Vượt ải thành công",    "Đạt điểm ĐẠT ở bài thi thử",                     "✅", "#15803d", "Thi thử", 50),
        new BadgeDef("EXAM_PERFECT",    "Thợ săn điểm 10",       "Đạt 100% điểm trong bài thi thử",                 "💎", "#b91c1c", "Thi thử", 200),
        new BadgeDef("EXAM_5_PASS",     "5 lần chiến thắng",     "Đạt điểm ĐẠT ở 5 bài thi thử khác nhau",         "🔥", "#ea580c", "Thi thử", 100),

        // --- Streak ---
        new BadgeDef("STREAK_3",        "Ngọn lửa nhỏ",          "Học liên tục 3 ngày không nghỉ",                  "🔥", "#f97316", "Streak", XP_STREAK_3_DAYS),
        new BadgeDef("STREAK_7",        "Tuần lễ rực cháy",      "Duy trì streak học tập 7 ngày liên tiếp",         "🔥", "#dc2626", "Streak", XP_STREAK_7_DAYS),
        new BadgeDef("STREAK_14",       "Chiến binh 2 tuần",     "Duy trì streak học tập 14 ngày liên tiếp",        "⚡", "#9333ea", "Streak", XP_STREAK_14_DAYS),
        new BadgeDef("STREAK_30",       "Huyền thoại 30 ngày",   "Streak kinh ngạc: 30 ngày học liên tiếp!",        "👑", "#eab308", "Streak", XP_STREAK_30_DAYS),

        // --- Cộng đồng ---
        new BadgeDef("FIRST_COMMENT",   "Phát biểu đầu tiên",    "Đăng bình luận đầu tiên trong bài học",           "💬", "#6366f1", "Cộng đồng", 10),
        new BadgeDef("COMMENT_10",      "Thành viên tích cực",   "Đăng 10 bình luận trong các bài học",             "🗣️", "#0891b2", "Cộng đồng", 50),

        // --- Khám phá ---
        new BadgeDef("FIRST_ENROLL",    "Nhà khám phá",          "Đăng ký khóa học đầu tiên",                       "🧭", "#65a30d", "Khám phá", 10),
        new BadgeDef("ENROLL_3",        "Ham học hỏi",            "Đăng ký 3 khóa học trở lên",                      "📚", "#0d9488", "Khám phá", 30),

        // --- Lộ trình học tập ---
        new BadgeDef("PATH_STAGE_1",    "Đúng hướng",             "Hoàn thành một chặng trong lộ trình học tập",     "🗺️", "#ea580c", "Lộ trình học tập", 50),

        // --- Khắc phục lỗi sai ---
        new BadgeDef("MISTAKE_FIRST_FIXED", "Học từ lỗi sai",     "Khắc phục thành công lỗi sai đầu tiên",           "🛠️", "#2563eb", "Khắc phục lỗi sai", 40),
        new BadgeDef("MISTAKE_10_FIXED",    "Vượt qua thử thách", "Khắc phục thành công 10 lỗi sai",                 "🛡️", "#7c3aed", "Khắc phục lỗi sai", 120),

        // --- Phát triển năng lực ---
        new BadgeDef("COMPETENCY_MASTER",   "Làm chủ kiến thức",  "Đạt ngưỡng thành thạo ở một kỹ năng năng lực",    "⭐", "#16a34a", "Phát triển năng lực", 100)
    );

    // =============================
    // PUBLIC API METHODS
    // =============================

    /** Chuyển mã huy hiệu nội bộ (vd: FIRST_LESSON) sang tên hiển thị tiếng Việt. */
    public String getBadgeDisplayName(String badgeCode) {
        if (badgeCode == null || badgeCode.isBlank()) return "";
        for (BadgeDef bd : ALL_BADGES) {
            if (bd.code.equalsIgnoreCase(badgeCode.trim())) {
                return bd.name;
            }
        }
        return badgeCode;
    }

    /** Get the user's current XP total */
    public int getUserTotalXp(Long userId) {
        return userXpLogRepository.getTotalXpByUserId(userId);
    }

    /** Get the user's level based on XP (every 200 XP = 1 level) */
    public int getUserLevel(Long userId) {
        int xp = getUserTotalXp(userId);
        return Math.max(1, (xp / 200) + 1);
    }

    /** Get the XP progress within the current level (0-200) */
    public int getUserLevelProgress(Long userId) {
        int xp = getUserTotalXp(userId);
        return xp % 200;
    }

    /** Get all badges the user has earned */
    public List<UserBadge> getUserBadges(Long userId) {
        return userBadgeRepository.findByUserIdOrderByEarnedAtDesc(userId);
    }

    /** Get XP history log */
    public List<UserXpLog> getUserXpHistory(Long userId) {
        return userXpLogRepository.findByUserIdOrderByCreatedAtDesc(userId);
    }

    private Set<LocalDate> collectActiveDates(Long userId) {
        Set<LocalDate> activeDates = new HashSet<>();

        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        for (LessonCompletion lc : completions) {
            if (lc.getCompletedAt() != null) {
                activeDates.add(lc.getCompletedAt().toLocalDate());
            }
        }

        List<ExamResult> examResults = examResultRepository.findByUserId(userId);
        for (ExamResult er : examResults) {
            if (er.getCompletedAt() != null) {
                activeDates.add(er.getCompletedAt().toLocalDate());
            }
        }
        return activeDates;
    }

    /** Get the learning streak for a user */
    public int calculateStreak(Long userId) {
        Set<LocalDate> activeDates = collectActiveDates(userId);
        if (activeDates.isEmpty()) return 0;

        LocalDate today = LocalDate.now();
        LocalDate checkDate = today;

        if (!activeDates.contains(today) && !activeDates.contains(today.minusDays(1))) {
            return 0;
        }

        if (!activeDates.contains(today)) {
            checkDate = today.minusDays(1);
        }

        int streak = 0;
        while (activeDates.contains(checkDate)) {
            streak++;
            checkDate = checkDate.minusDays(1);
        }
        return streak;
    }

    /** Get the longest learning streak ever achieved by the user */
    public int calculateLongestStreak(Long userId) {
        Set<LocalDate> activeDates = collectActiveDates(userId);
        if (activeDates.isEmpty()) return 0;
        List<LocalDate> sorted = new ArrayList<>(activeDates);
        Collections.sort(sorted);

        int longest = 1;
        int current = 1;
        for (int i = 1; i < sorted.size(); i++) {
            if (sorted.get(i - 1).plusDays(1).equals(sorted.get(i))) {
                current++;
                if (current > longest) longest = current;
            } else {
                current = 1;
            }
        }
        return longest;
    }

    /** Get the full badge catalog with user unlock status & real progress */
    public List<Map<String, Object>> getBadgeCatalog(Long userId) {
        Set<String> earnedCodes = new HashSet<>();
        List<UserBadge> userBadges = userBadgeRepository.findByUserId(userId);
        for (UserBadge ub : userBadges) {
            earnedCodes.add(ub.getBadgeCode());
        }

        long lessonCount = lessonCompletionRepository.findByUserId(userId).size();
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        long enrollCount = enrollments.size();
        long completedCourses = 0;
        for (Enrollment e : enrollments) {
            List<Lesson> courseLessons = lessonRepository.findByCourseIdOrderByOrderIndex(e.getCourseId());
            List<LessonCompletion> userCompletions = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
            if (!courseLessons.isEmpty() && userCompletions.size() >= courseLessons.size()) {
                completedCourses++;
            }
        }
        List<ExamResult> exams = examResultRepository.findByUserId(userId);
        long examCount = exams.size();
        long passedExamCount = exams.stream()
                .filter(er -> Boolean.TRUE.equals(er.getIsPassed()))
                .map(ExamResult::getExamId)
                .distinct()
                .count();
        int bestStreak = Math.max(calculateStreak(userId), calculateLongestStreak(userId));
        long completedStages = countCompletedStages(userId);
        long resolvedMistakes = countResolvedMistakes(userId);
        long proficientSkills = countProficientSkills(userId);

        List<Map<String, Object>> catalog = new ArrayList<>();
        for (BadgeDef def : ALL_BADGES) {
            Map<String, Object> item = new HashMap<>();
            item.put("code", def.code);
            item.put("name", def.name);
            item.put("description", def.description);
            item.put("icon", def.icon);
            item.put("color", def.color);
            item.put("category", def.category);
            item.put("xpReward", def.xpReward);
            boolean isEarned = earnedCodes.contains(def.code);
            item.put("earned", isEarned);

            long[] prog = resolveBadgeProgress(def.code, lessonCount, completedCourses, examCount, passedExamCount,
                    bestStreak, enrollCount, completedStages, resolvedMistakes, proficientSkills, isEarned);
            if (prog != null) {
                long cur = Math.min(prog[0], prog[1]);
                long tgt = prog[1];
                int pct = tgt > 0 ? (int) Math.min(100, Math.round(cur * 100.0 / tgt)) : 0;
                item.put("currentValue", cur);
                item.put("targetValue", tgt);
                item.put("progressPercent", pct);
            }

            if (isEarned) {
                for (UserBadge ub : userBadges) {
                    if (ub.getBadgeCode().equals(def.code)) {
                        item.put("earnedAt", ub.getEarnedAt());
                        break;
                    }
                }
            }
            catalog.add(item);
        }
        return catalog;
    }

    private long[] resolveBadgeProgress(String code, long lessons, long courses, long exams, long passedExams,
                                        int bestStreak, long enrolls, long stages, long resolvedMistakes,
                                        long proficientSkills, boolean earned) {
        return switch (code) {
            case "FIRST_LESSON" -> new long[]{lessons, 1};
            case "LESSON_10" -> new long[]{lessons, 10};
            case "LESSON_25" -> new long[]{lessons, 25};
            case "LESSON_50" -> new long[]{lessons, 50};
            case "COURSE_COMPLETE" -> new long[]{courses, 1};
            case "FIRST_EXAM" -> new long[]{exams, 1};
            case "EXAM_PASS" -> new long[]{passedExams, 1};
            case "EXAM_5_PASS" -> new long[]{passedExams, 5};
            case "EXAM_PERFECT" -> new long[]{earned ? 1 : 0, 1};
            case "STREAK_3" -> new long[]{bestStreak, 3};
            case "STREAK_7" -> new long[]{bestStreak, 7};
            case "STREAK_14" -> new long[]{bestStreak, 14};
            case "STREAK_30" -> new long[]{bestStreak, 30};
            case "FIRST_ENROLL" -> new long[]{enrolls, 1};
            case "ENROLL_3" -> new long[]{enrolls, 3};
            case "PATH_STAGE_1" -> new long[]{stages, 1};
            case "MISTAKE_FIRST_FIXED" -> new long[]{resolvedMistakes, 1};
            case "MISTAKE_10_FIXED" -> new long[]{resolvedMistakes, 10};
            case "COMPETENCY_MASTER" -> new long[]{proficientSkills, 1};
            default -> null;
        };
    }

    private long countCompletedStages(Long userId) {
        if (learningPathRepository == null || learningPathStageRepository == null) return 0;
        return learningPathRepository.findFirstByUserIdOrderByUpdatedAtDesc(userId)
                .map(p -> learningPathStageRepository.findByPathIdOrderByStageOrderAsc(p.getId()).stream()
                        .filter(st -> "COMPLETED".equalsIgnoreCase(st.getStatus()))
                        .count())
                .orElse(0L);
    }

    private long countResolvedMistakes(Long userId) {
        if (studentMistakeRepository == null) return 0;
        return studentMistakeRepository.findByUserIdOrderByLastOccurredAtDesc(userId).stream()
                .filter(m -> "RESOLVED".equalsIgnoreCase(m.getStatus()))
                .count();
    }

    private long countProficientSkills(Long userId) {
        if (competencyProfileRepository == null) return 0;
        return competencyProfileRepository.findByUserId(userId)
                .map(p -> p.getProficientOrAboveCount() != null ? p.getProficientOrAboveCount().longValue() : 0L)
                .orElse(0L);
    }

    /** Get XP leaderboard with user info */
    public List<Map<String, Object>> getLeaderboard(int limit) {
        List<Object[]> rawBoard = userXpLogRepository.getXpLeaderboard();
        List<Map<String, Object>> leaderboard = new ArrayList<>();

        int rank = 1;
        for (Object[] row : rawBoard) {
            if (rank > limit) break;

            Long uid = (Long) row[0];
            long totalXp = ((Number) row[1]).longValue();

            Map<String, Object> entry = new HashMap<>();
            entry.put("rank", rank);
            entry.put("userId", uid);
            entry.put("totalXp", totalXp);
            entry.put("level", Math.max(1, (int) (totalXp / 200) + 1));

            Optional<User> userOpt = userRepository.findById(uid);
            if (userOpt.isPresent()) {
                User u = userOpt.get();
                entry.put("fullName", u.getFullName() != null && !u.getFullName().trim().isEmpty() ? u.getFullName() : u.getUserName());
                entry.put("avatar", u.getAvatarUrl());
            } else {
                entry.put("fullName", "Người dùng #" + uid);
                entry.put("avatar", null);
            }

            long badgeCount = userBadgeRepository.countByUserId(uid);
            entry.put("badgeCount", badgeCount);

            leaderboard.add(entry);
            rank++;
        }

        return leaderboard;
    }

    // =============================
    // EVENT TRIGGERS (called from other controllers/services)
    // =============================

    /** Called when a lesson is completed */
    @Transactional
    public List<String> onLessonCompleted(Long userId, Long lessonId, Long courseId) {
        List<String> newBadgeCodes = new ArrayList<>();

        // Award XP for lesson completion
        addXp(userId, XP_LESSON_COMPLETE, "LESSON_COMPLETE", "Hoàn thành bài học", lessonId);

        // Check badge: FIRST_LESSON
        long totalLessons = lessonCompletionRepository.findByUserId(userId).size();
        if (totalLessons == 1) {
            if (awardBadge(userId, "FIRST_LESSON")) newBadgeCodes.add("FIRST_LESSON");
        }
        if (totalLessons >= 10) {
            if (awardBadge(userId, "LESSON_10")) newBadgeCodes.add("LESSON_10");
        }
        if (totalLessons >= 25) {
            if (awardBadge(userId, "LESSON_25")) newBadgeCodes.add("LESSON_25");
        }
        if (totalLessons >= 50) {
            if (awardBadge(userId, "LESSON_50")) newBadgeCodes.add("LESSON_50");
        }

        // Check badge: COURSE_COMPLETE
        if (courseId != null) {
            Optional<Course> courseOpt = courseRepository.findById(courseId);
            if (courseOpt.isPresent()) {
                Course course = courseOpt.get();
                List<Lesson> allCourseLessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
                List<LessonCompletion> userCourseCompletions = lessonCompletionRepository.findByUserIdAndCourseId(userId, courseId);
                if (!allCourseLessons.isEmpty() && userCourseCompletions.size() >= allCourseLessons.size()) {
                    if (awardBadge(userId, "COURSE_COMPLETE")) {
                        newBadgeCodes.add("COURSE_COMPLETE");
                        addXp(userId, XP_COURSE_COMPLETE, "COURSE_COMPLETE", "Hoàn thành toàn bộ khóa: " + course.getTitle(), courseId);
                    }
                }
            }
        }

        // Check streak badges
        checkStreakBadges(userId, newBadgeCodes);

        return newBadgeCodes;
    }

    /** Called when an exam is completed */
    @Transactional
    public List<String> onExamCompleted(Long userId, Long examId, int score, boolean passed) {
        List<String> newBadgeCodes = new ArrayList<>();

        // Award XP
        if (passed) {
            addXp(userId, XP_EXAM_PASS, "EXAM_PASS", "Đạt bài thi thử (điểm: " + score + "%)", examId);
        }
        if (score >= 100) {
            addXp(userId, XP_EXAM_PERFECT, "EXAM_PERFECT", "Đạt điểm tuyệt đối 100%!", examId);
        }

        // Check badge: FIRST_EXAM
        long totalExams = examResultRepository.findByUserId(userId).size();
        if (totalExams == 1) {
            if (awardBadge(userId, "FIRST_EXAM")) newBadgeCodes.add("FIRST_EXAM");
        }

        // Check badge: EXAM_PASS
        if (passed) {
            if (awardBadge(userId, "EXAM_PASS")) newBadgeCodes.add("EXAM_PASS");

            // Check EXAM_5_PASS - 5 passed exams with different examIds
            List<ExamResult> allResults = examResultRepository.findByUserId(userId);
            Set<Long> passedExamIds = new HashSet<>();
            for (ExamResult er : allResults) {
                if (Boolean.TRUE.equals(er.getIsPassed())) {
                    passedExamIds.add(er.getExamId());
                }
            }
            if (passedExamIds.size() >= 5) {
                if (awardBadge(userId, "EXAM_5_PASS")) newBadgeCodes.add("EXAM_5_PASS");
            }
        }

        // Check badge: EXAM_PERFECT
        if (score >= 100) {
            if (awardBadge(userId, "EXAM_PERFECT")) newBadgeCodes.add("EXAM_PERFECT");
        }

        // Check streak
        checkStreakBadges(userId, newBadgeCodes);

        return newBadgeCodes;
    }

    /** Called when a comment is posted */
    @Transactional
    public List<String> onCommentPosted(Long userId) {
        List<String> newBadgeCodes = new ArrayList<>();

        // We don't award XP for every comment to avoid spam, only for milestones
        long totalComments = lessonCommentRepository.countByLessonId(0L); // we need a count by userId method
        // Use a simple count approach
        List<LessonComment> allUserComments = new ArrayList<>();
        // Since we don't have countByUserId, check badge based on existence
        if (awardBadge(userId, "FIRST_COMMENT")) {
            newBadgeCodes.add("FIRST_COMMENT");
            addXp(userId, XP_FIRST_COMMENT, "COMMENT_POST", "Đăng bình luận đầu tiên", null);
        }

        return newBadgeCodes;
    }

    /** Called when user enrolls in a course */
    @Transactional
    public List<String> onCourseEnrolled(Long userId) {
        List<String> newBadgeCodes = new ArrayList<>();

        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);

        if (enrollments.size() == 1) {
            if (awardBadge(userId, "FIRST_ENROLL")) newBadgeCodes.add("FIRST_ENROLL");
        }
        if (enrollments.size() >= 3) {
            if (awardBadge(userId, "ENROLL_3")) newBadgeCodes.add("ENROLL_3");
        }

        return newBadgeCodes;
    }

    /** Called when course certificate is issued or 100% course completed */
    @Transactional
    public void onCourseCompleted(Long userId, Long courseId) {
        if (awardBadge(userId, "COURSE_COMPLETE")) {
            Optional<Course> courseOpt = courseRepository.findById(courseId);
            String courseTitle = courseOpt.map(Course::getTitle).orElse("Khóa học");
            addXp(userId, XP_COURSE_COMPLETE, "COURSE_COMPLETE", "Hoàn thành toàn bộ khóa & nhận Chứng chỉ: " + courseTitle, courseId);
        }
    }

    // =============================
    // INTERNAL HELPERS
    // =============================

    private void checkStreakBadges(Long userId, List<String> newBadgeCodes) {
        int streak = calculateStreak(userId);

        if (streak >= 3) {
            if (awardBadge(userId, "STREAK_3")) newBadgeCodes.add("STREAK_3");
        }
        if (streak >= 7) {
            if (awardBadge(userId, "STREAK_7")) newBadgeCodes.add("STREAK_7");
        }
        if (streak >= 14) {
            if (awardBadge(userId, "STREAK_14")) newBadgeCodes.add("STREAK_14");
        }
        if (streak >= 30) {
            if (awardBadge(userId, "STREAK_30")) newBadgeCodes.add("STREAK_30");
        }
    }

    /** Award a badge if not already earned. Returns true if newly awarded. */
    private boolean awardBadge(Long userId, String badgeCode) {
        if (userBadgeRepository.existsByUserIdAndBadgeCode(userId, badgeCode)) {
            return false;
        }

        BadgeDef def = null;
        for (BadgeDef bd : ALL_BADGES) {
            if (bd.code.equals(badgeCode)) {
                def = bd;
                break;
            }
        }
        if (def == null) return false;

        UserBadge ub = new UserBadge();
        ub.setUserId(userId);
        ub.setBadgeCode(def.code);
        ub.setBadgeName(def.name);
        ub.setBadgeDescription(def.description);
        ub.setBadgeIcon(def.icon);
        ub.setBadgeColor(def.color);
        ub.setBadgeCategory(def.category);
        ub.setXpReward(def.xpReward);
        ub.setEarnedAt(LocalDateTime.now());
        userBadgeRepository.save(ub);

        // Award bonus XP for earning the badge
        if (def.xpReward > 0) {
            addXp(userId, def.xpReward, "BADGE_EARNED", "Mở khóa huy hiệu: " + def.icon + " " + def.name, null);
        }

        // Send notification
        try {
            notificationService.sendNotification(
                userId,
                def.icon + " Huy hiệu mới: " + def.name,
                def.description + " (+" + def.xpReward + " XP)",
                "BADGE",
                "/progress/achievements"
            );
        } catch (Exception e) {
            // Ignore notification failure
        }

        return true;
    }

    /** Add XP to user's log */
    private void addXp(Long userId, int amount, String actionType, String description, Long referenceId) {
        if (amount <= 0) return;

        UserXpLog log = new UserXpLog();
        log.setUserId(userId);
        log.setXpAmount(amount);
        log.setActionType(actionType);
        log.setActionDescription(description);
        log.setReferenceId(referenceId);
        log.setCreatedAt(LocalDateTime.now());
        userXpLogRepository.save(log);
    }

    /** Retroactively check and award all badges the user is eligible for (for existing users) */
    @Transactional
    public List<String> retroCheckAllBadges(Long userId) {
        List<String> newBadgeCodes = new ArrayList<>();

        // Lesson badges
        long totalLessons = lessonCompletionRepository.findByUserId(userId).size();
        if (totalLessons >= 1 && awardBadge(userId, "FIRST_LESSON")) newBadgeCodes.add("FIRST_LESSON");
        if (totalLessons >= 10 && awardBadge(userId, "LESSON_10")) newBadgeCodes.add("LESSON_10");
        if (totalLessons >= 25 && awardBadge(userId, "LESSON_25")) newBadgeCodes.add("LESSON_25");
        if (totalLessons >= 50 && awardBadge(userId, "LESSON_50")) newBadgeCodes.add("LESSON_50");

        // Course complete badge
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        for (Enrollment e : enrollments) {
            List<Lesson> courseLessons = lessonRepository.findByCourseIdOrderByOrderIndex(e.getCourseId());
            List<LessonCompletion> userCompletions = lessonCompletionRepository.findByUserIdAndCourseId(userId, e.getCourseId());
            if (!courseLessons.isEmpty() && userCompletions.size() >= courseLessons.size()) {
                if (awardBadge(userId, "COURSE_COMPLETE")) newBadgeCodes.add("COURSE_COMPLETE");
                break;
            }
        }

        // Exam badges
        List<ExamResult> exams = examResultRepository.findByUserId(userId);
        if (!exams.isEmpty() && awardBadge(userId, "FIRST_EXAM")) newBadgeCodes.add("FIRST_EXAM");
        Set<Long> passedExamIds = new HashSet<>();
        for (ExamResult er : exams) {
            if (Boolean.TRUE.equals(er.getIsPassed())) {
                passedExamIds.add(er.getExamId());
                if (awardBadge(userId, "EXAM_PASS")) newBadgeCodes.add("EXAM_PASS");
            }
            if (er.getScore() != null && er.getScore() >= 100) {
                if (awardBadge(userId, "EXAM_PERFECT")) newBadgeCodes.add("EXAM_PERFECT");
            }
        }
        if (passedExamIds.size() >= 5 && awardBadge(userId, "EXAM_5_PASS")) newBadgeCodes.add("EXAM_5_PASS");

        // Enrollment badges
        if (enrollments.size() >= 1 && awardBadge(userId, "FIRST_ENROLL")) newBadgeCodes.add("FIRST_ENROLL");
        if (enrollments.size() >= 3 && awardBadge(userId, "ENROLL_3")) newBadgeCodes.add("ENROLL_3");

        // Streak badges
        checkStreakBadges(userId, newBadgeCodes);

        // Learning Path, Mistake Notebook & Competency badges
        if (countCompletedStages(userId) >= 1 && awardBadge(userId, "PATH_STAGE_1")) {
            newBadgeCodes.add("PATH_STAGE_1");
        }
        long resolvedMistakes = countResolvedMistakes(userId);
        if (resolvedMistakes >= 1 && awardBadge(userId, "MISTAKE_FIRST_FIXED")) {
            newBadgeCodes.add("MISTAKE_FIRST_FIXED");
        }
        if (resolvedMistakes >= 10 && awardBadge(userId, "MISTAKE_10_FIXED")) {
            newBadgeCodes.add("MISTAKE_10_FIXED");
        }
        if (countProficientSkills(userId) >= 1 && awardBadge(userId, "COMPETENCY_MASTER")) {
            newBadgeCodes.add("COMPETENCY_MASTER");
        }

        return newBadgeCodes;
    }
}
