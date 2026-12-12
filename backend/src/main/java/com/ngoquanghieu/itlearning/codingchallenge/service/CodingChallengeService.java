package com.ngoquanghieu.itlearning.codingchallenge.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService.ExecResult;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService.ExecStatus;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService.Language;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService.PreparedProgram;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.codingchallenge.entity.ChallengeTestCase;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodeSubmission;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.codingchallenge.repository.ChallengeTestCaseRepository;
import com.ngoquanghieu.itlearning.codingchallenge.repository.CodeSubmissionRepository;
import com.ngoquanghieu.itlearning.codingchallenge.repository.CodingChallengeRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.gamification.service.GamificationService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import java.util.*;

/**
 * Nghiệp vụ quản lý & chấm bài tập lập trình (kiểu CodeLearn).
 */
@Service
public class CodingChallengeService {

    public static final String ACCEPTED = "ACCEPTED";
    public static final String WRONG_ANSWER = "WRONG_ANSWER";
    public static final String COMPILE_ERROR = "COMPILE_ERROR";
    public static final String RUNTIME_ERROR = "RUNTIME_ERROR";
    public static final String TIME_LIMIT_EXCEEDED = "TIME_LIMIT_EXCEEDED";
    public static final String SYSTEM_ERROR = "SYSTEM_ERROR";

    private static final int MAX_TEXT_PREVIEW = 2000;

    @Autowired private CodingChallengeRepository challengeRepository;
    @Autowired private ChallengeTestCaseRepository testCaseRepository;
    @Autowired private CodeSubmissionRepository submissionRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private CourseRepository courseRepository;
    @Autowired private LessonCompletionRepository lessonCompletionRepository;
    @Autowired private CodeRunnerService runner;
    @Autowired(required = false) private NotificationService notificationService;
    @Autowired(required = false) private GamificationService gamificationService;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // ======================= DTOs =======================

    public record TestCaseInput(String input, String expectedOutput, Boolean hidden) {}

    public record ChallengeInput(
            String title, String description, String inputFormat, String outputFormat, String constraintsText,
            String difficulty, List<String> allowedLanguages, Map<String, String> starterCodes,
            Long courseId, Long lessonId, Integer timeLimitMs, Integer points, String tags, Boolean isPublished,
            List<TestCaseInput> testCases) {}

    public record TestResult(int index, boolean hidden, String status, long timeMs,
                             String input, String expectedOutput, String actualOutput, String error) {}

    public record JudgeResult(String status, int passed, int total, int score, long maxRuntimeMs,
                              String compileOutput, List<TestResult> tests, Long submissionId,
                              boolean firstAccepted) {}

    // ======================= QUERY =======================

    public CodingChallenge getOrThrow(Long id) {
        return challengeRepository.findById(id)
                .orElseThrow(() -> new NoSuchElementException("Không tìm thấy bài tập #" + id));
    }

    public List<CodingChallenge> listAll() {
        return challengeRepository.findAllByOrderByIdDesc();
    }

    public List<CodingChallenge> listPublished(Long courseId) {
        return courseId == null
                ? challengeRepository.findByIsPublishedTrueOrderByIdDesc()
                : challengeRepository.findByCourseIdAndIsPublishedTrueOrderByIdAsc(courseId);
    }

    public List<ChallengeTestCase> getTestCases(Long challengeId) {
        return testCaseRepository.findByChallengeIdOrderByOrderIndexAsc(challengeId);
    }

    public List<ChallengeTestCase> getPublicTestCases(Long challengeId) {
        return getTestCases(challengeId).stream().filter(t -> !Boolean.TRUE.equals(t.getHidden())).toList();
    }

    public Map<String, String> getStarterCodes(CodingChallenge c) {
        Map<String, String> map = new LinkedHashMap<>();
        if (c.getStarterCodes() != null && !c.getStarterCodes().isBlank()) {
            try {
                map.putAll(objectMapper.readValue(c.getStarterCodes(), new TypeReference<Map<String, String>>() {}));
            } catch (Exception ignored) {
            }
        }
        for (String lang : getAllowedLanguages(c)) {
            map.putIfAbsent(lang, defaultStarter(lang));
        }
        return map;
    }

    public List<String> getAllowedLanguages(CodingChallenge c) {
        List<String> out = new ArrayList<>();
        String raw = c.getAllowedLanguages() == null ? "" : c.getAllowedLanguages();
        for (String s : raw.split(",")) {
            try {
                String name = Language.from(s).name();
                if (!out.contains(name)) out.add(name);
            } catch (Exception ignored) {
            }
        }
        if (out.isEmpty()) out.add(Language.PYTHON.name());
        return out;
    }

    /** Thống kê cho danh sách quản lý của giảng viên. */
    public Map<String, Object> stats(CodingChallenge c) {
        long total = testCaseRepository.countByChallengeId(c.getId());
        long hidden = testCaseRepository.countByChallengeIdAndHiddenTrue(c.getId());
        long subs = submissionRepository.countByChallengeId(c.getId());
        long ac = submissionRepository.countByChallengeIdAndStatus(c.getId(), ACCEPTED);
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("testCount", total);
        m.put("hiddenCount", hidden);
        m.put("publicCount", total - hidden);
        m.put("submissionCount", subs);
        m.put("acceptedCount", ac);
        m.put("acRate", subs == 0 ? 0 : Math.round(ac * 100.0 / subs));
        m.put("courseTitle", c.getCourseId() == null ? null
                : courseRepository.findById(c.getCourseId()).map(Course::getTitle).orElse(null));
        m.put("lessonTitle", c.getLessonId() == null ? null
                : lessonRepository.findById(c.getLessonId()).map(Lesson::getTitle).orElse(null));
        return m;
    }

    public Set<Long> solvedIds(Long userId) {
        return userId == null ? Set.of() : new HashSet<>(submissionRepository.findSolvedChallengeIds(userId));
    }

    public Set<Long> attemptedIds(Long userId) {
        return userId == null ? Set.of() : new HashSet<>(submissionRepository.findAttemptedChallengeIds(userId));
    }

    // ======================= CRUD =======================

    @Transactional
    public CodingChallenge create(ChallengeInput in, Long userId, String userName) {
        CodingChallenge c = new CodingChallenge();
        c.setCreatedById(userId);
        c.setCreatedByName(userName);
        c.setCreatedAt(LocalDateTime.now());
        apply(c, in);
        c = challengeRepository.save(c);
        replaceTestCases(c.getId(), in.testCases());
        return c;
    }

    @Transactional
    public CodingChallenge update(Long id, ChallengeInput in) {
        CodingChallenge c = getOrThrow(id);
        apply(c, in);
        c = challengeRepository.save(c);
        if (in.testCases() != null) replaceTestCases(id, in.testCases());
        return c;
    }

    @Transactional
    public void delete(Long id) {
        getOrThrow(id);
        testCaseRepository.deleteByChallengeId(id);
        submissionRepository.deleteByChallengeId(id);
        challengeRepository.deleteById(id);
    }

    @Transactional
    public CodingChallenge togglePublish(Long id) {
        CodingChallenge c = getOrThrow(id);
        if (!Boolean.TRUE.equals(c.getIsPublished()) && testCaseRepository.countByChallengeId(id) == 0) {
            throw new IllegalStateException("Cần ít nhất 1 test case trước khi xuất bản");
        }
        c.setIsPublished(!Boolean.TRUE.equals(c.getIsPublished()));
        c.setUpdatedAt(LocalDateTime.now());
        return challengeRepository.save(c);
    }

    private void apply(CodingChallenge c, ChallengeInput in) {
        if (in.title() == null || in.title().isBlank()) throw new IllegalArgumentException("Tiêu đề không được để trống");
        c.setTitle(in.title().trim());
        c.setDescription(in.description());
        c.setInputFormat(in.inputFormat());
        c.setOutputFormat(in.outputFormat());
        c.setConstraintsText(in.constraintsText());

        String diff = in.difficulty() == null ? "EASY" : in.difficulty().trim().toUpperCase(Locale.ROOT);
        if (!List.of("EASY", "MEDIUM", "HARD").contains(diff)) diff = "EASY";
        c.setDifficulty(diff);

        List<String> langs = new ArrayList<>();
        if (in.allowedLanguages() != null) {
            for (String l : in.allowedLanguages()) {
                String name = Language.from(l).name();
                if (!langs.contains(name)) langs.add(name);
            }
        }
        if (langs.isEmpty()) langs = List.of("PYTHON", "JAVA", "JAVASCRIPT", "CPP");
        c.setAllowedLanguages(String.join(",", langs));

        Map<String, String> starters = new LinkedHashMap<>();
        if (in.starterCodes() != null) {
            in.starterCodes().forEach((k, v) -> {
                if (v != null && !v.isBlank()) starters.put(Language.from(k).name(), v);
            });
        }
        try {
            c.setStarterCodes(objectMapper.writeValueAsString(starters));
        } catch (Exception e) {
            c.setStarterCodes("{}");
        }

        if (in.courseId() != null && !courseRepository.existsById(in.courseId())) {
            throw new IllegalArgumentException("Khóa học không tồn tại");
        }
        c.setCourseId(in.courseId());
        if (in.lessonId() != null) {
            Lesson lesson = lessonRepository.findById(in.lessonId())
                    .orElseThrow(() -> new IllegalArgumentException("Bài học không tồn tại"));
            c.setLessonId(lesson.getId());
            if (c.getCourseId() == null) c.setCourseId(lesson.getCourseId());
        } else {
            c.setLessonId(null);
        }

        int tl = in.timeLimitMs() == null ? 2000 : in.timeLimitMs();
        c.setTimeLimitMs(Math.max(200, Math.min(tl, 10_000)));
        int pts = in.points() == null ? 100 : in.points();
        c.setPoints(Math.max(1, Math.min(pts, 1000)));
        c.setTags(in.tags());
        if (in.isPublished() != null) c.setIsPublished(in.isPublished());
        c.setUpdatedAt(LocalDateTime.now());
    }

    private void replaceTestCases(Long challengeId, List<TestCaseInput> cases) {
        testCaseRepository.deleteByChallengeId(challengeId);
        if (cases == null) return;
        int idx = 0;
        for (TestCaseInput t : cases) {
            if (t == null) continue;
            ChallengeTestCase tc = new ChallengeTestCase();
            tc.setChallengeId(challengeId);
            tc.setInput(t.input() == null ? "" : t.input());
            tc.setExpectedOutput(t.expectedOutput() == null ? "" : t.expectedOutput());
            tc.setHidden(Boolean.TRUE.equals(t.hidden()));
            tc.setOrderIndex(idx++);
            testCaseRepository.save(tc);
        }
    }

    // ======================= RUN / JUDGE =======================

    /**
     * "Chạy thử": chạy với input tùy chỉnh (nếu có) hoặc với các test công khai. Không lưu bài nộp.
     */
    public JudgeResult run(Long challengeId, String language, String sourceCode, String customInput) {
        CodingChallenge c = getOrThrow(challengeId);
        Language lang = checkLanguage(c, language);

        if (customInput != null) {
            try (PreparedProgram p = runner.prepare(lang, sourceCode)) {
                if (!p.compileOk) {
                    return new JudgeResult(COMPILE_ERROR, 0, 0, 0, 0, p.compileOutput, List.of(), null, false);
                }
                ExecResult r = runner.execute(p, customInput, c.getTimeLimitMs());
                String status = mapExecStatus(r.status(), true);
                TestResult tr = new TestResult(1, false, status, r.timeMs(), clip(customInput), null,
                        clip(r.stdout()), clip(r.stderr()));
                return new JudgeResult(status.equals(ACCEPTED) ? "OK" : status, 0, 0, 0, r.timeMs(), null,
                        List.of(tr), null, false);
            } catch (java.io.IOException e) {
                return systemError(e.getMessage());
            }
        }
        return judge(c, lang, sourceCode, getPublicTestCases(challengeId), false);
    }

    /** "Nộp bài": chấm trên toàn bộ test case (kể cả test ẩn) và lưu kết quả. */
    @Transactional
    public JudgeResult submit(Long challengeId, Long userId, String userName, String language, String sourceCode) {
        CodingChallenge c = getOrThrow(challengeId);
        Language lang = checkLanguage(c, language);
        List<ChallengeTestCase> tests = getTestCases(challengeId);
        if (tests.isEmpty()) throw new IllegalStateException("Bài tập chưa có test case");

        boolean solvedBefore = submissionRepository.existsByUserIdAndChallengeIdAndStatus(userId, challengeId, ACCEPTED);
        JudgeResult jr = judge(c, lang, sourceCode, tests, true);

        CodeSubmission s = new CodeSubmission();
        s.setChallengeId(challengeId);
        s.setUserId(userId);
        s.setUserName(userName);
        s.setLanguage(lang.name());
        s.setSourceCode(sourceCode);
        s.setStatus(jr.status());
        s.setPassedCount(jr.passed());
        s.setTotalCount(jr.total());
        s.setScore(jr.score());
        s.setMaxRuntimeMs(jr.maxRuntimeMs());
        s.setCompileOutput(jr.compileOutput());
        try {
            s.setResultDetails(objectMapper.writeValueAsString(jr.tests()));
        } catch (Exception ignored) {
        }
        s.setCreatedAt(LocalDateTime.now());
        s = submissionRepository.save(s);

        boolean firstAc = ACCEPTED.equals(jr.status()) && !solvedBefore;
        if (firstAc) onFirstAccepted(c, userId);

        return new JudgeResult(jr.status(), jr.passed(), jr.total(), jr.score(), jr.maxRuntimeMs(),
                jr.compileOutput(), jr.tests(), s.getId(), firstAc);
    }

    private JudgeResult judge(CodingChallenge c, Language lang, String sourceCode,
                              List<ChallengeTestCase> tests, boolean maskHidden) {
        if (tests.isEmpty()) {
            return new JudgeResult(SYSTEM_ERROR, 0, 0, 0, 0, "Bài tập chưa có test case công khai để chạy thử.",
                    List.of(), null, false);
        }
        try (PreparedProgram p = runner.prepare(lang, sourceCode)) {
            if (!p.compileOk) {
                return new JudgeResult(COMPILE_ERROR, 0, tests.size(), 0, 0, p.compileOutput, List.of(), null, false);
            }
            List<TestResult> results = new ArrayList<>();
            int passed = 0;
            long maxTime = 0;
            String firstFail = null;
            int i = 0;
            for (ChallengeTestCase tc : tests) {
                i++;
                ExecResult r = runner.execute(p, tc.getInput(), c.getTimeLimitMs());
                String status;
                if (r.status() == ExecStatus.OK) {
                    status = CodeRunnerService.outputMatches(r.stdout(), tc.getExpectedOutput()) ? ACCEPTED : WRONG_ANSWER;
                } else {
                    status = mapExecStatus(r.status(), false);
                }
                if (ACCEPTED.equals(status)) passed++;
                else if (firstFail == null) firstFail = status;
                maxTime = Math.max(maxTime, r.timeMs());

                boolean hide = maskHidden && Boolean.TRUE.equals(tc.getHidden());
                results.add(new TestResult(i, Boolean.TRUE.equals(tc.getHidden()), status, r.timeMs(),
                        hide ? null : clip(tc.getInput()),
                        hide ? null : clip(tc.getExpectedOutput()),
                        hide ? null : clip(r.stdout()),
                        hide ? null : clip(r.stderr())));
            }
            String overall = firstFail == null ? ACCEPTED : firstFail;
            int score = (int) Math.round(c.getPoints() * (passed / (double) tests.size()));
            return new JudgeResult(overall, passed, tests.size(), score, maxTime, null, results, null, false);
        } catch (java.io.IOException e) {
            return systemError(e.getMessage());
        }
    }

    private void onFirstAccepted(CodingChallenge c, Long userId) {
        // Tự động đánh dấu hoàn thành bài học nếu bài tập gắn với bài học
        if (c.getLessonId() != null && !lessonCompletionRepository.existsByUserIdAndLessonId(userId, c.getLessonId())) {
            lessonRepository.findById(c.getLessonId()).ifPresent(lesson -> {
                LessonCompletion lc = new LessonCompletion();
                lc.setUserId(userId);
                lc.setLessonId(lesson.getId());
                lc.setCourseId(lesson.getCourseId());
                lc.setCompletedAt(LocalDateTime.now());
                lessonCompletionRepository.save(lc);
                try {
                    if (gamificationService != null) {
                        gamificationService.onLessonCompleted(userId, lesson.getId(), lesson.getCourseId());
                    }
                } catch (Exception ignored) {
                }
            });
        }
        try {
            if (notificationService != null) {
                notificationService.sendNotification(userId, "🎉 Accepted!",
                        "Bạn đã giải thành công bài tập '" + c.getTitle() + "'.", "CHALLENGE",
                        "/challenges/" + c.getId());
            }
        } catch (Exception ignored) {
        }
    }

    private Language checkLanguage(CodingChallenge c, String language) {
        Language lang = Language.from(language);
        if (!getAllowedLanguages(c).contains(lang.name())) {
            throw new IllegalArgumentException("Bài tập này không cho phép ngôn ngữ " + lang.displayName);
        }
        return lang;
    }

    private static String mapExecStatus(ExecStatus s, boolean okAsAccepted) {
        return switch (s) {
            case OK -> okAsAccepted ? ACCEPTED : WRONG_ANSWER;
            case TIME_LIMIT_EXCEEDED -> TIME_LIMIT_EXCEEDED;
            case RUNTIME_ERROR, OUTPUT_LIMIT_EXCEEDED -> RUNTIME_ERROR;
            case SYSTEM_ERROR -> SYSTEM_ERROR;
        };
    }

    private static JudgeResult systemError(String msg) {
        return new JudgeResult(SYSTEM_ERROR, 0, 0, 0, 0, "Lỗi hệ thống chấm: " + msg, List.of(), null, false);
    }

    private static String clip(String s) {
        if (s == null) return null;
        return s.length() > MAX_TEXT_PREVIEW ? s.substring(0, MAX_TEXT_PREVIEW) + "\n...(đã cắt bớt)" : s;
    }

    public static String defaultStarter(String lang) {
        return switch (lang) {
            case "JAVA" -> """
                    import java.util.*;

                    public class Main {
                        public static void main(String[] args) {
                            Scanner sc = new Scanner(System.in);
                            // Đọc input và in kết quả ra màn hình
                        }
                    }
                    """;
            case "JAVASCRIPT" -> """
                    const lines = require('fs').readFileSync(0, 'utf8').split('\\n');
                    // Đọc input từ mảng lines và in kết quả bằng console.log
                    """;
            case "CPP" -> """
                    #include <bits/stdc++.h>
                    using namespace std;

                    int main() {
                        // Đọc input và in kết quả ra màn hình
                        return 0;
                    }
                    """;
            default -> """
                    # Đọc input bằng input() và in kết quả bằng print()
                    """;
        };
    }
}
