package com.ngoquanghieu.itlearning.instructor.service;

import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import lombok.RequiredArgsConstructor;
import org.springframework.stereotype.Service;

import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.document.entity.Document;
import com.ngoquanghieu.itlearning.document.entity.DocumentShare;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.document.repository.DocumentShareRepository;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.practice.entity.PracticeWrongQuestion;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeWrongQuestionRepository;

@Service
@RequiredArgsConstructor
public class StudentAnalyticsCollectorService {

    private final EnrollmentRepository enrollmentRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final LessonCompletionRepository lessonCompletionRepository;
    private final PracticeSubmissionRepository practiceSubmissionRepository;
    private final PracticeWrongQuestionRepository practiceWrongQuestionRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final TaskSubmissionRepository taskSubmissionRepository;
    private final PracticalTaskRepository practicalTaskRepository;
    private final CertExamRepository certExamRepository;
    private final CodingProblemRepository codingProblemRepository;
    private final CodingProgressRepository codingProgressRepository;
    private final DocumentRepository documentRepository;
    private final DocumentShareRepository documentShareRepository;

    public Map<String, Object> collectStudentAnalytics(Long userId) {
        List<Enrollment> enrollments = enrollmentRepository.findByUserId(userId);
        List<LessonCompletion> completions = lessonCompletionRepository.findByUserId(userId);
        List<PracticeSubmission> practiceSubs = practiceSubmissionRepository.findByUserIdOrderBySubmittedAtDesc(userId);
        List<PracticeWrongQuestion> wrongQuestions = practiceWrongQuestionRepository.findByUserIdOrderByLastWrongAtDesc(userId);
        List<ExamAttempt> attempts = examAttemptRepository.findByStudentIdOrderByStartedAtDesc(userId);
        List<CodingProgress> codingProgressList = codingProgressRepository.findByUserId(userId);

        Set<Long> completedLessonIds = completions.stream()
                .map(LessonCompletion::getLessonId)
                .collect(Collectors.toSet());

        Map<Long, Course> courseMap = courseRepository.findAll().stream()
                .collect(Collectors.toMap(Course::getId, c -> c, (a, b) -> a));

        List<Map<String, Object>> enrolledCourses = new ArrayList<>();
        for (Enrollment e : enrollments) {
            Course c = courseMap.get(e.getCourseId());
            if (c == null) continue;
            List<Lesson> lessons = lessonRepository.findByCourseIdOrderByOrderIndex(c.getId());
            long doneCount = lessons.stream().filter(l -> completedLessonIds.contains(l.getId())).count();
            double pct = lessons.isEmpty() ? 0.0 : (doneCount * 100.0 / lessons.size());
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("courseId", c.getId());
            row.put("title", c.getTitle());
            row.put("category", c.getCategory());
            row.put("level", c.getLevel());
            row.put("totalLessons", lessons.size());
            row.put("completedLessons", doneCount);
            row.put("progressPercent", Math.round(pct * 10.0) / 10.0);
            enrolledCourses.add(row);
        }

        // Office practical scores by type (WORD, EXCEL, POWERPOINT)
        Map<String, List<Double>> officeScoresByType = new LinkedHashMap<>();
        for (PracticeSubmission ps : practiceSubs) {
            String type = ps.getFileType() != null ? ps.getFileType().toUpperCase(Locale.ROOT) : "OTHER";
            officeScoresByType.computeIfAbsent(type, k -> new ArrayList<>())
                    .add(ps.getTotalScore() != null ? ps.getTotalScore() : 0.0);
        }

        List<Map<String, Object>> assessmentSummaries = new ArrayList<>();
        List<Double> theoryScores = new ArrayList<>();
        for (ExamAttempt a : attempts) {
            if ("IN_PROGRESS".equalsIgnoreCase(a.getStatus())) continue;
            double total = a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0;
            double mcq = a.getMcqScore() != null ? a.getMcqScore().doubleValue() : 0.0;
            double prac = a.getPracticalScore() != null ? a.getPracticalScore().doubleValue() : 0.0;
            theoryScores.add(mcq);

            Map<String, Object> aRow = new LinkedHashMap<>();
            aRow.put("attemptId", a.getId());
            aRow.put("examId", a.getExam() != null ? a.getExam().getId() : null);
            aRow.put("examTitle", a.getExam() != null ? a.getExam().getTitle() : "Bài đánh giá");
            aRow.put("totalScore", total);
            aRow.put("theoryScore", mcq);
            aRow.put("practicalScore", prac);
            aRow.put("passed", Boolean.TRUE.equals(a.getPassed()));
            assessmentSummaries.add(aRow);

            List<TaskSubmission> taskSubs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(a.getId());
            for (TaskSubmission ts : taskSubs) {
                if (ts.getScaledScore() == null) continue;
                String subjName = ts.getTask() != null && ts.getTask().getSubject() != null
                        ? ts.getTask().getSubject().getName().toUpperCase(Locale.ROOT)
                        : "OTHER";
                if (subjName.contains("WORD")) {
                    officeScoresByType.computeIfAbsent("WORD", k -> new ArrayList<>()).add(ts.getScaledScore().doubleValue());
                } else if (subjName.contains("EXCEL")) {
                    officeScoresByType.computeIfAbsent("EXCEL", k -> new ArrayList<>()).add(ts.getScaledScore().doubleValue());
                } else if (subjName.contains("POWERPOINT") || subjName.contains("PPT")) {
                    officeScoresByType.computeIfAbsent("POWERPOINT", k -> new ArrayList<>()).add(ts.getScaledScore().doubleValue());
                }
            }
        }

        // Coding progress by language
        Map<String, Map<String, Object>> codingByLang = new LinkedHashMap<>();
        for (CodingProgress cp : codingProgressList) {
            String lang = cp.getLanguageCode() != null ? cp.getLanguageCode().toLowerCase(Locale.ROOT) : "other";
            Map<String, Object> stat = codingByLang.computeIfAbsent(lang, k -> {
                Map<String, Object> m = new LinkedHashMap<>();
                m.put("attempted", 0);
                m.put("solved", 0);
                m.put("avgBestScore", 0.0);
                m.put("_sum", 0.0);
                return m;
            });
            stat.put("attempted", (int) stat.get("attempted") + 1);
            if ("SOLVED".equalsIgnoreCase(cp.getStatus())) {
                stat.put("solved", (int) stat.get("solved") + 1);
            }
            double bs = cp.getBestScore() != null ? cp.getBestScore().doubleValue() : 0.0;
            stat.put("_sum", (double) stat.get("_sum") + bs);
        }
        codingByLang.forEach((k, v) -> {
            int att = (int) v.get("attempted");
            double sum = (double) v.remove("_sum");
            v.put("avgBestScore", att > 0 ? Math.round((sum / att) * 100.0) / 100.0 : 0.0);
        });

        // Wrong categories
        Map<String, Integer> wrongTopics = new LinkedHashMap<>();
        for (PracticeWrongQuestion wq : wrongQuestions) {
            String cat = (wq.getCategory() != null && !wq.getCategory().isBlank()) ? wq.getCategory() : "Kiến thức chung";
            wrongTopics.merge(cat, wq.getWrongCount() != null ? wq.getWrongCount() : 1, Integer::sum);
        }

        // Skill classification (NO_DATA when no records exist - never penalize new students)
        List<Map<String, Object>> skillGroups = new ArrayList<>();
        List<String> weakAreas = new ArrayList<>();
        List<String> strongAreas = new ArrayList<>();

        addSkillGroup(skillGroups, weakAreas, strongAreas, "Lý thuyết Tin học", theoryScores, 5.0);
        addSkillGroup(skillGroups, weakAreas, strongAreas, "Microsoft Word", officeScoresByType.getOrDefault("WORD", List.of()), 5.0);
        addSkillGroup(skillGroups, weakAreas, strongAreas, "Microsoft Excel", officeScoresByType.getOrDefault("EXCEL", List.of()), 5.0);
        addSkillGroup(skillGroups, weakAreas, strongAreas, "Microsoft PowerPoint", officeScoresByType.getOrDefault("POWERPOINT", List.of()), 5.0);

        for (String lang : List.of("python", "java")) {
            Map<String, Object> cStat = codingByLang.get(lang);
            String label = lang.equals("python") ? "Lập trình Python" : "Lập trình Java";
            if (cStat == null || (int) cStat.get("attempted") == 0) {
                skillGroups.add(Map.of("group", label, "status", "NO_DATA", "averageScore", 0.0, "attempts", 0));
            } else {
                double avg = (double) cStat.get("avgBestScore");
                String st = avg >= 7.0 ? "STRONG" : (avg >= 5.0 ? "AVERAGE" : "NEEDS_IMPROVEMENT");
                if ("NEEDS_IMPROVEMENT".equals(st)) weakAreas.add(label);
                if ("STRONG".equals(st)) strongAreas.add(label);
                skillGroups.add(Map.of("group", label, "status", st, "averageScore", avg, "attempts", cStat.get("attempted")));
            }
        }

        boolean hasData = !enrollments.isEmpty() || !completions.isEmpty() || !practiceSubs.isEmpty()
                || !attempts.isEmpty() || !codingProgressList.isEmpty();

        // Recent real activities & today's activity count
        LocalDate today = LocalDate.now();
        int completedTodayCount = 0;
        List<Map<String, Object>> recentActivities = new ArrayList<>();
        Map<Long, Lesson> lessonMap = lessonRepository.findAll().stream()
                .collect(Collectors.toMap(Lesson::getId, l -> l, (a, b) -> a));

        for (LessonCompletion lc : completions) {
            if (lc.getCompletedAt() != null && lc.getCompletedAt().toLocalDate().equals(today)) {
                completedTodayCount++;
            }
            if (lc.getCompletedAt() != null) {
                Lesson l = lessonMap.get(lc.getLessonId());
                Map<String, Object> act = new LinkedHashMap<>();
                act.put("type", "LESSON");
                act.put("title", l != null ? l.getTitle() : ("Bài giảng #" + lc.getLessonId()));
                act.put("timestamp", lc.getCompletedAt().toString());
                act.put("lessonId", lc.getLessonId());
                act.put("courseId", lc.getCourseId());
                recentActivities.add(act);
            }
        }
        for (PracticeSubmission ps : practiceSubs) {
            if (ps.getSubmittedAt() != null && ps.getSubmittedAt().toLocalDate().equals(today)) {
                completedTodayCount++;
            }
            if (ps.getSubmittedAt() != null) {
                Lesson l = lessonMap.get(ps.getLessonId());
                Map<String, Object> act = new LinkedHashMap<>();
                act.put("type", "OFFICE_PRACTICE");
                act.put("title", l != null ? l.getTitle() : ("Thực hành " + (ps.getFileType() != null ? ps.getFileType() : "Office")));
                act.put("score", ps.getTotalScore());
                act.put("passed", Boolean.TRUE.equals(ps.getIsPassed()));
                act.put("timestamp", ps.getSubmittedAt().toString());
                act.put("lessonId", ps.getLessonId());
                recentActivities.add(act);
            }
        }
        for (ExamAttempt a : attempts) {
            if ("IN_PROGRESS".equalsIgnoreCase(a.getStatus())) continue;
            LocalDateTime ts = a.getSubmittedAt() != null ? a.getSubmittedAt() : a.getStartedAt();
            if (ts != null && ts.toLocalDate().equals(today)) {
                completedTodayCount++;
            }
            if (ts != null) {
                Map<String, Object> act = new LinkedHashMap<>();
                act.put("type", "ASSESSMENT");
                act.put("title", a.getExam() != null ? a.getExam().getTitle() : "Bài đánh giá năng lực");
                act.put("score", a.getTotalScore() != null ? a.getTotalScore().doubleValue() : null);
                act.put("passed", Boolean.TRUE.equals(a.getPassed()));
                act.put("timestamp", ts.toString());
                act.put("assessmentExamId", a.getExam() != null ? a.getExam().getId() : null);
                recentActivities.add(act);
            }
        }
        recentActivities.sort((a, b) -> String.valueOf(b.get("timestamp")).compareTo(String.valueOf(a.get("timestamp"))));
        if (recentActivities.size() > 8) {
            recentActivities = new ArrayList<>(recentActivities.subList(0, 8));
        }

        Map<String, Object> result = new LinkedHashMap<>();
        result.put("hasData", hasData);
        result.put("enrolledCourses", enrolledCourses);
        result.put("completedLessonCount", completedLessonIds.size());
        result.put("completedLessonIds", new ArrayList<>(completedLessonIds));
        result.put("completedTodayCount", completedTodayCount);
        result.put("recentActivities", recentActivities);
        result.put("assessmentCount", assessmentSummaries.size());
        result.put("assessments", assessmentSummaries.stream().limit(5).toList());
        result.put("practiceSubmissionCount", practiceSubs.size());
        result.put("codingStats", codingByLang);
        result.put("wrongTopics", wrongTopics);
        result.put("skillGroups", skillGroups);
        result.put("weakAreas", weakAreas);
        result.put("strongAreas", strongAreas);
        return result;
    }

    private void addSkillGroup(List<Map<String, Object>> skillGroups,
                               List<String> weakAreas,
                               List<String> strongAreas,
                               String label,
                               List<Double> scores,
                               double passThreshold) {
        if (scores == null || scores.isEmpty()) {
            skillGroups.add(Map.of("group", label, "status", "NO_DATA", "averageScore", 0.0, "attempts", 0));
            return;
        }
        double avg = scores.stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
        double rounded = Math.round(avg * 100.0) / 100.0;
        String status = rounded >= 7.5 ? "STRONG" : (rounded >= passThreshold ? "AVERAGE" : "NEEDS_IMPROVEMENT");
        if ("NEEDS_IMPROVEMENT".equals(status)) weakAreas.add(label);
        if ("STRONG".equals(status)) strongAreas.add(label);
        skillGroups.add(Map.of(
                "group", label,
                "status", status,
                "averageScore", rounded,
                "attempts", scores.size()
        ));
    }

    /**
     * Thu thập toàn bộ học liệu tồn tại thật và học viên được phép truy cập để kiểm chứng đề xuất của LLM.
     */
    public AccessibleCatalog collectAccessibleCatalog(Long userId) {
        Set<Long> enrolledIds = enrollmentRepository.findByUserId(userId).stream()
                .map(Enrollment::getCourseId)
                .collect(Collectors.toSet());

        List<Course> accessibleCourses = courseRepository.findAll().stream()
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()) || enrolledIds.contains(c.getId()))
                .toList();
        Map<Long, Course> courseById = accessibleCourses.stream()
                .collect(Collectors.toMap(Course::getId, c -> c, (a, b) -> a));

        List<Lesson> accessibleLessons = lessonRepository.findAll().stream()
                .filter(l -> Boolean.TRUE.equals(l.getIsPublished()) && courseById.containsKey(l.getCourseId()))
                .toList();
        Map<Long, Lesson> lessonById = accessibleLessons.stream()
                .collect(Collectors.toMap(Lesson::getId, l -> l, (a, b) -> a));

        List<PracticalTask> accessibleTasks = practicalTaskRepository.findByStatusNotOrderByIdDesc("ARCHIVED");
        Map<Long, PracticalTask> taskById = accessibleTasks.stream()
                .collect(Collectors.toMap(PracticalTask::getId, t -> t, (a, b) -> a));

        List<CodingProblem> accessibleCoding = codingProblemRepository.findByStatusOrderByDisplayOrderAscIdAsc("PUBLISHED");
        Map<Long, CodingProblem> codingById = accessibleCoding.stream()
                .collect(Collectors.toMap(CodingProblem::getId, p -> p, (a, b) -> a));

        List<CertExam> accessibleExams = certExamRepository.findByStatusOrderByPublishedAtDesc("PUBLISHED");
        Map<Long, CertExam> examById = accessibleExams.stream()
                .collect(Collectors.toMap(CertExam::getId, e -> e, (a, b) -> a));

        Set<Long> sharedDocIds = documentShareRepository.findAll().stream()
                .filter(ds -> Objects.equals(ds.getSharedWithUserId(), userId))
                .map(DocumentShare::getDocumentId)
                .collect(Collectors.toSet());

        List<Document> accessibleDocs = documentRepository.findAll().stream()
                .filter(d -> !"FOLDER".equalsIgnoreCase(d.getFileType()))
                .filter(d -> "PUBLIC".equalsIgnoreCase(d.getVisibility())
                        || Objects.equals(d.getOwnerId(), userId)
                        || sharedDocIds.contains(d.getId()))
                .toList();
        Map<Long, Document> docById = accessibleDocs.stream()
                .collect(Collectors.toMap(Document::getId, d -> d, (a, b) -> a));

        return new AccessibleCatalog(courseById, lessonById, taskById, codingById, examById, docById);
    }

    public record AccessibleCatalog(
            Map<Long, Course> courses,
            Map<Long, Lesson> lessons,
            Map<Long, PracticalTask> practicalTasks,
            Map<Long, CodingProblem> codingProblems,
            Map<Long, CertExam> assessments,
            Map<Long, Document> documents
    ) {
        public List<Map<String, Object>> toPromptCatalog() {
            List<Map<String, Object>> list = new ArrayList<>();
            courses.values().stream().limit(20).forEach(c -> list.add(Map.of(
                    "kind", "COURSE", "courseId", c.getId(), "title", c.getTitle(),
                    "category", c.getCategory() != null ? c.getCategory() : "", "level", c.getLevel() != null ? c.getLevel() : ""
            )));
            lessons.values().stream().limit(40).forEach(l -> list.add(Map.of(
                    "kind", "LESSON", "lessonId", l.getId(), "courseId", l.getCourseId(),
                    "title", l.getTitle(), "lessonType", l.getLessonType() != null ? l.getLessonType() : "VIDEO",
                    "duration", l.getDuration() != null ? l.getDuration() : 20
            )));
            practicalTasks.values().stream().limit(20).forEach(t -> list.add(Map.of(
                    "kind", "OFFICE_PRACTICE", "practiceTaskId", t.getId(),
                    "title", t.getTitle(), "duration", t.getDuration() != null ? t.getDuration() : 30
            )));
            codingProblems.values().stream().limit(25).forEach(p -> list.add(Map.of(
                    "kind", "CODING_PRACTICE", "codingProblemId", p.getId(),
                    "title", p.getTitle(), "difficulty", p.getDifficulty() != null ? p.getDifficulty() : "EASY"
            )));
            assessments.values().stream().limit(15).forEach(e -> list.add(Map.of(
                    "kind", "ASSESSMENT", "assessmentExamId", e.getId(),
                    "title", e.getTitle(), "level", e.getAssessmentLevel() != null ? e.getAssessmentLevel() : "BASIC"
            )));
            documents.values().stream().limit(20).forEach(d -> list.add(Map.of(
                    "kind", "DOCUMENT", "documentId", d.getId(), "title", d.getTitle()
            )));
            return list;
        }
    }
}
