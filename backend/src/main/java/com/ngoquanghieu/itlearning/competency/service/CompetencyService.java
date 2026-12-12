package com.ngoquanghieu.itlearning.competency.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.practice.entity.PracticeWrongQuestion;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPath;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathRecommendation;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningGoalRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRecommendationRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRepository;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService.AccessibleCatalog;
import com.ngoquanghieu.itlearning.mistake.entity.StudentMistake;
import com.ngoquanghieu.itlearning.mistake.repository.StudentMistakeRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.apache.poi.ss.usermodel.Row;
import org.apache.poi.ss.usermodel.Sheet;
import org.apache.poi.ss.usermodel.Workbook;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.io.ByteArrayOutputStream;
import java.math.BigDecimal;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.competency.entity.Competency;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyAiInsight;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyCalculationLog;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyEvidence;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyGroup;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyMapping;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyRecommendation;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoreHistory;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoringConfig;
import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyProfile;
import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyScore;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyAiInsightRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyCalculationLogRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyEvidenceRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyGroupRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyMappingRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRecommendationRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoreHistoryRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoringConfigRepository;
import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyProfileRepository;
import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyScoreRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeWrongQuestionRepository;

@Service
@RequiredArgsConstructor
@Slf4j
public class CompetencyService {

    private final CompetencyEngineService engineService;
    private final CompetencyAiClientService aiClientService;
    private final StudentAnalyticsCollectorService analyticsCollector;

    private final CompetencyGroupRepository groupRepository;
    private final CompetencyRepository competencyRepository;
    private final CompetencyMappingRepository mappingRepository;
    private final CompetencyScoringConfigRepository configRepository;
    private final StudentCompetencyProfileRepository profileRepository;
    private final StudentCompetencyScoreRepository scoreRepository;
    private final CompetencyEvidenceRepository evidenceRepository;
    private final CompetencyScoreHistoryRepository historyRepository;
    private final CompetencyAiInsightRepository aiInsightRepository;
    private final CompetencyRecommendationRepository recommendationRepository;
    private final CompetencyCalculationLogRepository calcLogRepository;

    private final LearningPathRepository learningPathRepository;
    private final LearningPathRecommendationRepository lpRecommendationRepository;
    private final LearningGoalRepository learningGoalRepository;
    private final StudentMistakeRepository studentMistakeRepository;
    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final OnlineClassroomRepository classroomRepository;
    private final ClassroomAttendanceRepository classroomAttendanceRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final PracticeWrongQuestionRepository wrongQuestionRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // ==================== STUDENT: PROFILE, SKILL DETAIL, HISTORY ====================

    @Transactional
    public Map<String, Object> getStudentProfileDashboard(Long userId, String groupCode) {
        StudentCompetencyProfile profile = profileRepository.findByUserId(userId)
                .orElseGet(() -> engineService.recalculateForStudent(userId, "PROFILE_VIEW"));

        List<CompetencyGroup> groups = groupRepository.findByActiveTrueOrderByDisplayOrderAscIdAsc();
        String activeGroupCode = (groupCode != null && !groupCode.isBlank())
                ? groupCode.trim().toUpperCase(Locale.ROOT)
                : (groups.isEmpty() ? "TIN_HOC_CO_BAN" : groups.get(0).getCode());

        CompetencyGroup selectedGroup = groups.stream()
                .filter(g -> g.getCode().equalsIgnoreCase(activeGroupCode))
                .findFirst()
                .orElse(groups.isEmpty() ? null : groups.get(0));

        List<Competency> allActiveSkills = competencyRepository.findAllByOrderByDisplayOrderAscIdAsc().stream()
                .filter(c -> Boolean.TRUE.equals(c.getActive()))
                .toList();

        Map<Long, StudentCompetencyScore> scoreMap = scoreRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(StudentCompetencyScore::getCompetencyId, s -> s, (a, b) -> a));

        Map<Long, Long> mistakeCountBySkill = studentMistakeRepository.findByUserIdOrderByLastOccurredAtDesc(userId).stream()
                .filter(m -> m.getCompetencyId() != null && !"INVALIDATED".equalsIgnoreCase(m.getStatus()))
                .collect(Collectors.groupingBy(StudentMistake::getCompetencyId, Collectors.counting()));

        List<Competency> allSkillNodes = allActiveSkills.stream()
                .filter(c -> "SKILL".equalsIgnoreCase(c.getNodeType()))
                .toList();
        int totalSkillsCount = allSkillNodes.size();
        int assessedSkillsCount = profile.getAssessedSkillsCount() != null ? profile.getAssessedSkillsCount() : 0;
        int proficientOrAboveCount = profile.getProficientOrAboveCount() != null ? profile.getProficientOrAboveCount() : 0;
        int needsImprovementCount = profile.getNeedsImprovementCount() != null ? profile.getNeedsImprovementCount() : 0;
        int notAssessedCount = profile.getNotAssessedCount() != null ? profile.getNotAssessedCount() : Math.max(0, totalSkillsCount - assessedSkillsCount);
        int basicOrIntermediateCount = Math.max(0, assessedSkillsCount - proficientOrAboveCount - needsImprovementCount);
        double coveragePercent = totalSkillsCount > 0 ? Math.round(assessedSkillsCount * 1000.0 / totalSkillsCount) / 10.0 : 0.0;
        double passRatePercent = assessedSkillsCount > 0 ? Math.round(proficientOrAboveCount * 1000.0 / assessedSkillsCount) / 10.0 : 0.0;
        boolean isProvisionalOverall = assessedSkillsCount == 0 || assessedSkillsCount < totalSkillsCount;

        Map<String, Object> summary = new LinkedHashMap<>();
        summary.put("assessedOverallScore", profile.getOverallScore());
        summary.put("totalSkillsCount", totalSkillsCount);
        summary.put("assessedSkillsCount", assessedSkillsCount);
        summary.put("proficientOrAboveCount", proficientOrAboveCount);
        summary.put("needsImprovementCount", needsImprovementCount);
        summary.put("basicOrIntermediateCount", basicOrIntermediateCount);
        summary.put("notAssessedCount", notAssessedCount);
        summary.put("coveragePercent", coveragePercent);
        summary.put("passRatePercent", passRatePercent);
        summary.put("isProvisionalOverall", isProvisionalOverall);

        List<Map<String, Object>> skillsInGroup = new ArrayList<>();
        if (selectedGroup != null) {
            for (Competency c : allActiveSkills) {
                if (!Objects.equals(c.getGroupId(), selectedGroup.getId()) || !"SKILL".equalsIgnoreCase(c.getNodeType())) {
                    continue;
                }
                StudentCompetencyScore sc = scoreMap.get(c.getId());
                Map<String, Object> row = new LinkedHashMap<>();
                row.put("competencyId", c.getId());
                row.put("groupId", c.getGroupId());
                row.put("groupName", selectedGroup.getName());
                row.put("code", c.getCode());
                row.put("name", c.getName());
                row.put("description", c.getDescription());
                row.put("score", sc != null ? sc.getScore() : null);
                row.put("level", sc != null ? sc.getLevel() : "NOT_ASSESSED");
                row.put("evidenceCount", sc != null ? sc.getEvidenceCount() : 0);
                row.put("dataSufficiency", sc != null ? sc.getDataSufficiency() : "INSUFFICIENT");
                row.put("provisional", sc == null || Boolean.TRUE.equals(sc.getProvisional()));
                row.put("relatedMistakesCount", mistakeCountBySkill.getOrDefault(c.getId(), 0L));
                skillsInGroup.add(row);
            }
        }

        List<CompetencyScoreHistory> history = historyRepository.findByUserIdOrderByRecordedAtAsc(userId);
        List<CompetencyRecommendation> recommendations = recommendationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().limit(15).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("profile", profile);
        out.put("summary", summary);
        out.put("groups", groups);
        out.put("selectedGroupCode", selectedGroup != null ? selectedGroup.getCode() : activeGroupCode);
        out.put("skills", skillsInGroup);
        out.put("history", history);
        out.put("recommendations", recommendations);
        return out;
    }

    public Map<String, Object> getSkillDetail(Long userId, Long competencyId) {
        Competency skill = competencyRepository.findById(competencyId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kỹ năng."));
        StudentCompetencyScore sc = scoreRepository.findByUserIdAndCompetencyId(userId, competencyId).orElse(null);

        List<Competency> subSkills = competencyRepository.findByParentIdOrderByDisplayOrderAscIdAsc(competencyId);
        Map<Long, StudentCompetencyScore> scoreMap = scoreRepository.findByUserId(userId).stream()
                .collect(Collectors.toMap(StudentCompetencyScore::getCompetencyId, s -> s, (a, b) -> a));

        List<Map<String, Object>> subSkillRows = new ArrayList<>();
        for (Competency sub : subSkills) {
            StudentCompetencyScore subSc = scoreMap.get(sub.getId());
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", sub.getId());
            m.put("code", sub.getCode());
            m.put("name", sub.getName());
            m.put("score", subSc != null ? subSc.getScore() : null);
            m.put("level", subSc != null ? subSc.getLevel() : "NOT_ASSESSED");
            m.put("evidenceCount", subSc != null ? subSc.getEvidenceCount() : 0);
            subSkillRows.add(m);
        }

        List<CompetencyEvidence> evidences = evidenceRepository.findByUserIdAndCompetencyIdOrderByRecordedAtDesc(userId, competencyId);
        List<CompetencyScoreHistory> history = historyRepository.findByUserIdAndCompetencyIdOrderByRecordedAtAsc(userId, competencyId);
        List<CompetencyRecommendation> recs = recommendationRepository.findByUserIdAndCompetencyIdOrderByCreatedAtDesc(userId, competencyId);
        List<StudentMistake> relatedMistakes = studentMistakeRepository.findByUserIdOrderByLastOccurredAtDesc(userId).stream()
                .filter(m -> Objects.equals(m.getCompetencyId(), competencyId) && !"INVALIDATED".equalsIgnoreCase(m.getStatus()))
                .limit(10)
                .toList();

        String groupName = skill.getGroupId() != null
                ? groupRepository.findById(skill.getGroupId()).map(CompetencyGroup::getName).orElse("")
                : "";

        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);
        List<Map<String, Object>> recommendedLessons = new ArrayList<>();
        for (CompetencyMapping mp : mappingRepository.findByCompetencyId(competencyId)) {
            if (("LESSON".equalsIgnoreCase(mp.getTargetType()) || "PRACTICE_LESSON".equalsIgnoreCase(mp.getTargetType()))
                    && catalog.lessons().containsKey(mp.getTargetId())) {
                var lesson = catalog.lessons().get(mp.getTargetId());
                recommendedLessons.add(Map.of(
                        "lessonId", lesson.getId(),
                        "courseId", lesson.getCourseId(),
                        "title", lesson.getTitle()
                ));
            }
        }

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("skill", skill);
        out.put("groupName", groupName);
        out.put("scoreInfo", sc);
        out.put("subSkills", subSkillRows);
        out.put("evidences", evidences);
        out.put("history", history);
        out.put("recommendations", recs);
        out.put("relatedMistakes", relatedMistakes);
        out.put("recommendedLessons", recommendedLessons);
        return out;
    }

    public List<CompetencyScoreHistory> getHistory(Long userId, Long competencyId, LocalDateTime from, LocalDateTime to) {
        if (competencyId != null) {
            return historyRepository.findByUserIdAndCompetencyIdOrderByRecordedAtAsc(userId, competencyId);
        }
        if (from != null && to != null) {
            return historyRepository.findByUserIdAndRecordedAtBetweenOrderByRecordedAtAsc(userId, from, to);
        }
        return historyRepository.findByUserIdOrderByRecordedAtAsc(userId);
    }

    // ==================== LLM + RAG INSIGHTS (NO PII, CACHED BY PROFILE VERSION) ====================

    @Transactional
    public Map<String, Object> getOrGenerateAiInsights(Long userId, String groupCode, boolean forceRefresh) {
        Map<String, Object> profileData = getStudentProfileDashboard(userId, groupCode);
        String resolvedGroup = String.valueOf(profileData.get("selectedGroupCode"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> skills = (List<Map<String, Object>>) profileData.get("skills");

        String versionHash = computeProfileHash(resolvedGroup, skills);
        if (!forceRefresh) {
            Optional<CompetencyAiInsight> cached = aiInsightRepository
                    .findFirstByUserIdAndGroupCodeAndProfileVersionHashOrderByCreatedAtDesc(userId, resolvedGroup, versionHash);
            if (cached.isPresent()) {
                return serializeInsight(cached.get(), true);
            }
        }

        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);
        List<Map<String, Object>> recentMistakes = studentMistakeRepository.findByUserIdOrderByLastOccurredAtDesc(userId).stream()
                .filter(m -> !"INVALIDATED".equalsIgnoreCase(m.getStatus()) && !"RESOLVED".equalsIgnoreCase(m.getStatus()))
                .limit(8)
                .map(m -> Map.<String, Object>of(
                        "title", m.getTitle() != null ? m.getTitle() : "",
                        "subjectName", m.getSubjectName() != null ? m.getSubjectName() : "",
                        "occurrenceCount", m.getOccurrenceCount() != null ? m.getOccurrenceCount() : 1,
                        "competencyId", m.getCompetencyId() != null ? m.getCompetencyId() : 0L
                ))
                .toList();
        String goalText = learningGoalRepository.findFirstByUserIdAndActiveTrueOrderByUpdatedAtDesc(userId)
                .map(g -> (g.getTargetSkill() != null ? g.getTargetSkill() : (g.getGoalType() != null ? g.getGoalType() : ""))
                        + (g.getDailyStudyMinutes() != null ? " (" + g.getDailyStudyMinutes() + " phút/ngày)" : ""))
                .orElse("");

        Map<String, Object> aiPayload = new LinkedHashMap<>();
        aiPayload.put("groupCode", resolvedGroup);
        aiPayload.put("profileSummary", profileData.get("summary"));
        aiPayload.put("skills", skills);
        aiPayload.put("recentMistakes", recentMistakes);
        aiPayload.put("learningGoal", goalText);
        aiPayload.put("accessibleCatalog", catalog.toPromptCatalog());
        // Strictly NO PII (no userId, email, fullName) sent to LLM provider

        Map<String, Object> aiResp = aiClientService.generateInsights(aiPayload);
        CompetencyAiInsight insight = new CompetencyAiInsight();
        insight.setUserId(userId);
        insight.setGroupCode(resolvedGroup);
        insight.setProfileVersionHash(versionHash);
        insight.setRagSourcesCount(toInt(aiResp.get("ragSourcesCount"), 0));

        if (Boolean.TRUE.equals(aiResp.get("success"))) {
            insight.setIsFallback(false);
            insight.setSummaryText(str(aiResp.get("summaryText")));
            insight.setStrengthsJson(toJson(aiResp.get("strengths")));
            insight.setWeaknessesJson(toJson(aiResp.get("weaknesses")));
            List<Map<String, Object>> validatedRecs = filterValidRecommendations(userId, aiResp.get("recommendations"), catalog);
            insight.setRecommendationsJson(toJson(validatedRecs));
        } else {
            // Safe deterministic fallback if AI service is unavailable
            insight.setIsFallback(true);
            long assessed = skills.stream().filter(s -> !"NOT_ASSESSED".equals(s.get("level"))).count();
            if (assessed == 0) {
                insight.setSummaryText("Chưa đủ cơ sở phân tích vì bạn chưa có bài kiểm tra hoặc thực hành nào cho nhóm kỹ năng này.");
            } else {
                List<String> weakNames = skills.stream()
                        .filter(s -> "NEEDS_IMPROVEMENT".equals(s.get("level")) || "BASIC".equals(s.get("level")))
                        .map(s -> String.valueOf(s.get("name")))
                        .toList();
                insight.setSummaryText(weakNames.isEmpty()
                        ? "Các kỹ năng đã đánh giá hiện đạt mức khá/tốt dựa trên bằng chứng thực tế."
                        : "Dựa trên dữ liệu đánh giá thực tế, bạn nên ưu tiên củng cố: " + String.join(", ", weakNames) + ".");
            }
            insight.setStrengthsJson("[]");
            insight.setWeaknessesJson("[]");
            insight.setRecommendationsJson("[]");
        }
        insight = aiInsightRepository.save(insight);
        return serializeInsight(insight, false);
    }

    @Transactional
    public Map<String, Object> improveSkillToLearningPath(Long userId, Long competencyId) {
        Competency skill = competencyRepository.findById(competencyId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kỹ năng."));
        Optional<LearningPath> pathOpt = learningPathRepository.findFirstByUserIdOrderByUpdatedAtDesc(userId);
        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);

        // Find real accessible learning material linked to this competency
        Long lessonId = null;
        Long courseId = null;
        Long taskId = null;
        Long codingId = null;
        for (CompetencyMapping m : mappingRepository.findByCompetencyId(competencyId)) {
            if ("LESSON".equalsIgnoreCase(m.getTargetType()) && catalog.lessons().containsKey(m.getTargetId())) {
                lessonId = m.getTargetId();
                courseId = catalog.lessons().get(lessonId).getCourseId();
            } else if ("PRACTICAL_TASK".equalsIgnoreCase(m.getTargetType()) && catalog.practicalTasks().containsKey(m.getTargetId())) {
                taskId = m.getTargetId();
            } else if ("CODING_PROBLEM".equalsIgnoreCase(m.getTargetType()) && catalog.codingProblems().containsKey(m.getTargetId())) {
                codingId = m.getTargetId();
            } else if ("COURSE".equalsIgnoreCase(m.getTargetType()) && catalog.courses().containsKey(m.getTargetId())) {
                courseId = m.getTargetId();
            }
        }
        if (lessonId == null && taskId == null && codingId == null && !catalog.lessons().isEmpty()) {
            var firstLesson = catalog.lessons().values().iterator().next();
            lessonId = firstLesson.getId();
            courseId = firstLesson.getCourseId();
        }

        if (pathOpt.isPresent()) {
            // Add recommendation into existing learning path without deleting completed stages or creating duplicate path
            LearningPathRecommendation rec = new LearningPathRecommendation();
            rec.setUserId(userId);
            rec.setPathId(pathOpt.get().getId());
            rec.setTriggerEvent("COMPETENCY_IMPROVE");
            rec.setRecommendationType("REMEDIAL");
            rec.setTitle("Cải thiện kỹ năng: " + skill.getName());
            rec.setReason("Đề xuất từ Hồ sơ năng lực nhằm củng cố kỹ năng " + skill.getName() + ".");
            rec.setSuggestedCourseId(courseId);
            rec.setSuggestedLessonId(lessonId);
            rec.setSuggestedPracticeTaskId(taskId);
            rec.setSuggestedCodingProblemId(codingId);
            rec.setRequiresConfirmation(true);
            rec.setStatus("PENDING");
            lpRecommendationRepository.save(rec);
            return Map.of(
                    "success", true,
                    "hasLearningPath", true,
                    "message", "Đã thêm đề xuất cải thiện kỹ năng '" + skill.getName() + "' vào lộ trình học tập hiện tại."
            );
        }

        return Map.of(
                "success", true,
                "hasLearningPath", false,
                "suggestedLessonId", lessonId != null ? lessonId : 0,
                "suggestedPracticeTaskId", taskId != null ? taskId : 0,
                "message", "Bạn chưa có lộ trình học tập. Hãy tạo lộ trình hoặc mở trực tiếp bài học phù hợp."
        );
    }

    // ==================== INSTRUCTOR (SCOPED) & EXCEL REPORT ====================

    public Map<String, Object> getInstructorOverview(Long instructorId, Long courseId, Long classroomId, String groupCode) {
        Set<Long> scopedStudentIds = resolveInstructorStudentIds(instructorId, courseId, classroomId);
        List<CompetencyGroup> groups = groupRepository.findByActiveTrueOrderByDisplayOrderAscIdAsc();
        String targetGroup = (groupCode != null && !groupCode.isBlank()) ? groupCode : (groups.isEmpty() ? "TIN_HOC_CO_BAN" : groups.get(0).getCode());
        CompetencyGroup gObj = groups.stream().filter(g -> g.getCode().equalsIgnoreCase(targetGroup)).findFirst().orElse(null);

        List<User> students = scopedStudentIds.isEmpty() ? List.of() : userRepository.findAllById(scopedStudentIds);
        List<Map<String, Object>> studentRows = new ArrayList<>();
        List<Double> assessedOverallScores = new ArrayList<>();
        int assessedStudents = 0;
        int needSupportStudents = 0;

        List<Competency> groupSkills = gObj != null
                ? competencyRepository.findByGroupIdOrderByDisplayOrderAscIdAsc(gObj.getId()).stream()
                    .filter(c -> "SKILL".equalsIgnoreCase(c.getNodeType()) && Boolean.TRUE.equals(c.getActive()))
                    .toList()
                : List.of();
        Map<Long, List<Double>> skillScoreBuckets = new LinkedHashMap<>();

        for (User st : students) {
            StudentCompetencyProfile prof = profileRepository.findByUserId(st.getId())
                    .orElseGet(() -> engineService.recalculateForStudent(st.getId(), "INSTRUCTOR_VIEW"));
            Map<Long, StudentCompetencyScore> scMap = scoreRepository.findByUserId(st.getId()).stream()
                    .collect(Collectors.toMap(StudentCompetencyScore::getCompetencyId, s -> s, (a, b) -> a));

            if (prof.getOverallScore() != null) {
                assessedStudents++;
                assessedOverallScores.add(prof.getOverallScore().doubleValue());
            }
            if (prof.getNeedsImprovementCount() != null && prof.getNeedsImprovementCount() > 0) {
                needSupportStudents++;
            }

            for (Competency sk : groupSkills) {
                StudentCompetencyScore sc = scMap.get(sk.getId());
                if (sc != null && sc.getScore() != null) {
                    skillScoreBuckets.computeIfAbsent(sk.getId(), k -> new ArrayList<>()).add(sc.getScore().doubleValue());
                }
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", st.getId());
            row.put("fullName", st.getFullName());
            row.put("email", st.getEmail());
            row.put("overallScore", prof.getOverallScore());
            row.put("assessedSkillsCount", prof.getAssessedSkillsCount());
            row.put("needsImprovementCount", prof.getNeedsImprovementCount());
            row.put("notAssessedCount", prof.getNotAssessedCount());
            studentRows.add(row);
        }

        List<Map<String, Object>> skillAverages = new ArrayList<>();
        for (Competency sk : groupSkills) {
            List<Double> vals = skillScoreBuckets.getOrDefault(sk.getId(), List.of());
            Double avg = vals.isEmpty() ? null : Math.round(vals.stream().mapToDouble(Double::doubleValue).average().orElse(0.0) * 100.0) / 100.0;
            skillAverages.add(Map.of(
                    "competencyId", sk.getId(),
                    "name", sk.getName(),
                    "averageScore", avg != null ? avg : 0.0,
                    "hasData", !vals.isEmpty(),
                    "assessedCount", vals.size()
            ));
        }

        // Common difficult topics among scoped students
        Map<String, Integer> commonWeakTopics = new LinkedHashMap<>();
        if (!scopedStudentIds.isEmpty()) {
            for (Long sid : scopedStudentIds) {
                for (PracticeWrongQuestion wq : wrongQuestionRepository.findByUserIdOrderByLastWrongAtDesc(sid)) {
                    String cat = wq.getCategory() != null ? wq.getCategory() : "Kiến thức chung";
                    commonWeakTopics.merge(cat, wq.getWrongCount() != null ? wq.getWrongCount() : 1, Integer::sum);
                }
            }
        }

        Double classAvg = assessedOverallScores.isEmpty() ? null
                : Math.round(assessedOverallScores.stream().mapToDouble(Double::doubleValue).average().orElse(0.0) * 100.0) / 100.0;

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalStudents", students.size());
        out.put("assessedStudents", assessedStudents);
        out.put("needSupportStudents", needSupportStudents);
        out.put("averageScore", classAvg);
        out.put("groups", groups);
        out.put("selectedGroupCode", targetGroup);
        out.put("skillAverages", skillAverages);
        out.put("students", studentRows);
        out.put("commonWeakTopics", commonWeakTopics);
        out.put("courses", courseRepository.findAll().stream().filter(c -> Objects.equals(c.getInstructorId(), instructorId)).toList());
        out.put("classrooms", classroomRepository.findAll().stream().filter(cl -> Objects.equals(cl.getCreatedByUserId(), instructorId)).toList());
        return out;
    }

    public Map<String, Object> getInstructorStudentProfile(Long instructorId, Long studentId, String groupCode) {
        assertInstructorCanAccessStudent(instructorId, studentId);
        User st = userRepository.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học viên."));
        Map<String, Object> data = getStudentProfileDashboard(studentId, groupCode);
        data.put("student", Map.of("id", st.getId(), "fullName", st.getFullName(), "email", st.getEmail()));
        return data;
    }

    @Transactional
    public CompetencyRecommendation instructorRecommend(Long instructorId, Long studentId, Map<String, Object> req) {
        assertInstructorCanAccessStudent(instructorId, studentId);
        CompetencyRecommendation rec = new CompetencyRecommendation();
        rec.setUserId(studentId);
        rec.setCompetencyId(toLongOrNull(req.get("competencyId")));
        rec.setLessonId(toLongOrNull(req.get("lessonId")));
        rec.setPracticeTaskId(toLongOrNull(req.get("practiceTaskId")));
        rec.setCodingProblemId(toLongOrNull(req.get("codingProblemId")));
        rec.setTitle(nonBlank(str(req.get("title")), "Đề xuất ôn tập từ giảng viên"));
        rec.setReason(nonBlank(str(req.get("reason")), "Giảng viên đề xuất học viên củng cố kỹ năng này."));
        rec.setSource("INSTRUCTOR");
        rec.setCreatedByInstructorId(instructorId);
        rec.setStatus("PENDING");
        return recommendationRepository.save(rec);
    }

    public byte[] exportInstructorExcelReport(Long instructorId, Long courseId, Long classroomId, String groupCode) {
        Map<String, Object> overview = getInstructorOverview(instructorId, courseId, classroomId, groupCode);
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> students = (List<Map<String, Object>>) overview.get("students");

        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("BaoCaoNangLuc");
            Row header = sheet.createRow(0);
            String[] cols = {"ID Học viên", "Họ và tên", "Email", "Điểm tổng thể", "Kỹ năng đã đánh giá", "Kỹ năng cần hỗ trợ", "Chưa đánh giá"};
            for (int i = 0; i < cols.length; i++) {
                header.createCell(i).setCellValue(cols[i]);
            }
            int r = 1;
            for (Map<String, Object> st : students) {
                Row row = sheet.createRow(r++);
                row.createCell(0).setCellValue(String.valueOf(st.get("studentId")));
                row.createCell(1).setCellValue(String.valueOf(st.get("fullName")));
                row.createCell(2).setCellValue(String.valueOf(st.get("email")));
                row.createCell(3).setCellValue(st.get("overallScore") != null ? String.valueOf(st.get("overallScore")) : "Chưa đánh giá");
                row.createCell(4).setCellValue(toInt(st.get("assessedSkillsCount"), 0));
                row.createCell(5).setCellValue(toInt(st.get("needsImprovementCount"), 0));
                row.createCell(6).setCellValue(toInt(st.get("notAssessedCount"), 0));
            }
            wb.write(out);
            return out.toByteArray();
        } catch (Exception e) {
            throw new IllegalStateException("Không thể xuất file Excel: " + e.getMessage());
        }
    }

    // ==================== ADMIN & MAPPINGS ====================

    public Map<String, Object> getAdminCatalogAndConfig() {
        List<CompetencyGroup> groups = groupRepository.findAllByOrderByDisplayOrderAscIdAsc();
        List<Competency> competencies = competencyRepository.findAllByOrderByDisplayOrderAscIdAsc();
        List<CompetencyScoringConfig> configHistory = configRepository.findAllByOrderByCreatedAtDesc();
        List<CompetencyCalculationLog> logs = calcLogRepository.findTop100ByOrderByCreatedAtDesc();

        return Map.of(
                "groups", groups,
                "competencies", competencies,
                "activeConfig", engineService.getEffectiveConfig(null),
                "configHistory", configHistory,
                "calculationLogs", logs
        );
    }

    @Transactional
    public Competency saveCompetency(Map<String, Object> req, Long id) {
        Competency c = id != null
                ? competencyRepository.findById(id).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kỹ năng."))
                : new Competency();
        c.setGroupId(toLongOrNull(req.get("groupId")));
        c.setParentId(toLongOrNull(req.get("parentId")));
        c.setCode(nonBlank(str(req.get("code")), "SKILL_" + System.currentTimeMillis()));
        c.setName(nonBlank(str(req.get("name")), "Kỹ năng mới"));
        c.setDescription(str(req.get("description")));
        c.setNodeType(c.getParentId() == null ? "SKILL" : "SUB_SKILL");
        c.setDisplayOrder(toInt(req.get("displayOrder"), 1));
        if (req.containsKey("active")) c.setActive(Boolean.TRUE.equals(req.get("active")));
        c.setUpdatedAt(LocalDateTime.now());
        return competencyRepository.save(c);
    }

    @Transactional
    public void deleteOrDeactivateCompetency(Long competencyId) {
        Competency c = competencyRepository.findById(competencyId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy kỹ năng."));
        if (scoreRepository.countByCompetencyId(competencyId) > 0) {
            throw new IllegalStateException("Không thể xóa cứng kỹ năng đã có dữ liệu đánh giá. Hãy chuyển trạng thái sang Ngừng sử dụng.");
        }
        competencyRepository.delete(c);
    }

    @Transactional
    public CompetencyScoringConfig updateScoringConfig(Long adminId, Map<String, Object> req) {
        Long groupId = toLongOrNull(req.get("groupId"));
        CompetencyScoringConfig current = engineService.getEffectiveConfig(groupId);
        if (current.getId() != null && Objects.equals(current.getGroupId(), groupId)) {
            current.setActive(false);
            configRepository.save(current);
        }

        CompetencyScoringConfig next = new CompetencyScoringConfig();
        next.setGroupId(groupId);
        next.setVersionNumber((current.getVersionNumber() != null ? current.getVersionNumber() : 1) + 1);
        next.setPracticeWeight(toDecimal(req.get("practiceWeight"), current.getPracticeWeight()));
        next.setPracticalWeight(toDecimal(req.get("practicalWeight"), current.getPracticalWeight()));
        next.setAssessmentWeight(toDecimal(req.get("assessmentWeight"), current.getAssessmentWeight()));
        next.setCodingWeight(toDecimal(req.get("codingWeight"), current.getCodingWeight()));
        next.setMinEvidences(toInt(req.get("minEvidences"), current.getMinEvidences() != null ? current.getMinEvidences() : 2));
        next.setAggregationPolicy(nonBlank(str(req.get("aggregationPolicy")), current.getAggregationPolicy()));
        next.setNeedsImprovementMax(toDecimal(req.get("needsImprovementMax"), current.getNeedsImprovementMax()));
        next.setBasicMax(toDecimal(req.get("basicMax"), current.getBasicMax()));
        next.setIntermediateMax(toDecimal(req.get("intermediateMax"), current.getIntermediateMax()));
        next.setProficientMax(toDecimal(req.get("proficientMax"), current.getProficientMax()));
        next.setActive(true);
        next.setChangeNote(nonBlank(str(req.get("changeNote")), "Cập nhật cấu hình công thức tính năng lực"));
        next.setUpdatedBy(adminId);
        next.setCreatedAt(LocalDateTime.now());
        return configRepository.save(next);
    }

    @Transactional
    public CompetencyMapping saveMapping(Long actorId, Map<String, Object> req) {
        Long competencyId = toLongOrNull(req.get("competencyId"));
        String targetType = nonBlank(str(req.get("targetType")), "LESSON").toUpperCase(Locale.ROOT);
        Long targetId = toLongOrNull(req.get("targetId"));
        if (competencyId == null || targetId == null) {
            throw new IllegalArgumentException("Thiếu competencyId hoặc targetId.");
        }
        CompetencyMapping m = mappingRepository
                .findFirstByCompetencyIdAndTargetTypeAndTargetId(competencyId, targetType, targetId)
                .orElseGet(CompetencyMapping::new);
        m.setCompetencyId(competencyId);
        m.setTargetType(targetType);
        m.setTargetId(targetId);
        m.setWeight(toDecimal(req.get("weight"), BigDecimal.ONE));
        m.setAiSuggested(Boolean.TRUE.equals(req.get("aiSuggested")));
        m.setVerifiedByInstructor(req.get("verifiedByInstructor") == null || Boolean.TRUE.equals(req.get("verifiedByInstructor")));
        m.setVerifiedBy(actorId);
        m.setVerifiedAt(LocalDateTime.now());
        return mappingRepository.save(m);
    }

    public Map<String, Object> suggestTagsWithAi(String title, String content) {
        List<Map<String, Object>> skills = competencyRepository.findAllByOrderByDisplayOrderAscIdAsc().stream()
                .filter(c -> Boolean.TRUE.equals(c.getActive()))
                .map(c -> Map.<String, Object>of("id", c.getId(), "code", c.getCode(), "name", c.getName()))
                .toList();
        return aiClientService.suggestSkillTags(Map.of("title", title != null ? title : "", "content", content != null ? content : "", "availableSkills", skills));
    }

    // ==================== HELPERS ====================

    private Set<Long> resolveInstructorStudentIds(Long instructorId, Long courseIdFilter, Long classroomIdFilter) {
        Set<Long> studentIds = new LinkedHashSet<>();
        List<Long> myCourseIds = courseRepository.findAll().stream()
                .filter(c -> Objects.equals(c.getInstructorId(), instructorId))
                .filter(c -> courseIdFilter == null || Objects.equals(c.getId(), courseIdFilter))
                .map(Course::getId)
                .toList();
        for (Long cid : myCourseIds) {
            enrollmentRepository.findByCourseId(cid).forEach(e -> studentIds.add(e.getUserId()));
        }
        List<Long> myClassroomIds = classroomRepository.findAll().stream()
                .filter(cl -> Objects.equals(cl.getCreatedByUserId(), instructorId))
                .filter(cl -> classroomIdFilter == null || Objects.equals(cl.getId(), classroomIdFilter))
                .map(OnlineClassroom::getId)
                .toList();
        if (!myClassroomIds.isEmpty()) {
            classroomAttendanceRepository.findAll().stream()
                    .filter(att -> myClassroomIds.contains(att.getClassroomId()))
                    .forEach(att -> studentIds.add(att.getUserId()));
        }
        if (courseIdFilter == null && classroomIdFilter == null) {
            examAttemptRepository.findAllByOrderByStartedAtDesc().stream()
                    .filter(a -> a.getExam() != null && Objects.equals(a.getExam().getCreatedBy(), instructorId))
                    .forEach(a -> studentIds.add(a.getStudentId()));
        }
        return studentIds;
    }

    private void assertInstructorCanAccessStudent(Long instructorId, Long studentId) {
        if (!resolveInstructorStudentIds(instructorId, null, null).contains(studentId)) {
            throw new AccessDeniedException("Học viên không thuộc lớp học hoặc khóa học bạn phụ trách.");
        }
    }

    private List<Map<String, Object>> filterValidRecommendations(Long userId, Object rawRecs, AccessibleCatalog catalog) {
        List<Map<String, Object>> valid = new ArrayList<>();
        if (!(rawRecs instanceof List<?> list)) return valid;
        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m)) continue;
            Long courseId = toLongOrNull(m.get("courseId"));
            Long lessonId = toLongOrNull(m.get("lessonId"));
            Long taskId = toLongOrNull(m.get("practiceTaskId"));
            Long codingId = toLongOrNull(m.get("codingProblemId"));
            if (lessonId != null && !catalog.lessons().containsKey(lessonId)) lessonId = null;
            if (courseId != null && !catalog.courses().containsKey(courseId)) courseId = null;
            if (taskId != null && !catalog.practicalTasks().containsKey(taskId)) taskId = null;
            if (codingId != null && !catalog.codingProblems().containsKey(codingId)) codingId = null;
            if (lessonId == null && courseId == null && taskId == null && codingId == null) continue;

            Map<String, Object> item = new LinkedHashMap<>();
            item.put("title", nonBlank(str(m.get("title")), "Học liệu đề xuất"));
            item.put("reason", nonBlank(str(m.get("reason")), ""));
            item.put("courseId", courseId);
            item.put("lessonId", lessonId);
            item.put("practiceTaskId", taskId);
            item.put("codingProblemId", codingId);
            valid.add(item);

            CompetencyRecommendation rec = new CompetencyRecommendation();
            rec.setUserId(userId);
            rec.setCourseId(courseId);
            rec.setLessonId(lessonId);
            rec.setPracticeTaskId(taskId);
            rec.setCodingProblemId(codingId);
            rec.setTitle(String.valueOf(item.get("title")));
            rec.setReason(String.valueOf(item.get("reason")));
            rec.setSource("AI_RAG");
            rec.setStatus("PENDING");
            recommendationRepository.save(rec);
        }
        return valid;
    }

    private Map<String, Object> serializeInsight(CompetencyAiInsight ins, boolean fromCache) {
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("id", ins.getId());
        out.put("groupCode", ins.getGroupCode());
        out.put("summaryText", ins.getSummaryText());
        out.put("strengths", parseJsonList(ins.getStrengthsJson()));
        out.put("weaknesses", parseJsonList(ins.getWeaknessesJson()));
        out.put("recommendations", parseJsonList(ins.getRecommendationsJson()));
        out.put("ragSourcesCount", ins.getRagSourcesCount());
        out.put("isFallback", ins.getIsFallback());
        out.put("fromCache", fromCache);
        out.put("createdAt", ins.getCreatedAt());
        return out;
    }

    private List<Object> parseJsonList(String json) {
        if (json == null || json.isBlank()) return List.of();
        try {
            return objectMapper.readValue(json, new TypeReference<>() {});
        } catch (Exception e) {
            return List.of();
        }
    }

    private String toJson(Object obj) {
        try {
            return objectMapper.writeValueAsString(obj != null ? obj : List.of());
        } catch (Exception e) {
            return "[]";
        }
    }

    private String computeProfileHash(String groupCode, List<Map<String, Object>> skills) {
        try {
            String raw = groupCode + "::" + objectMapper.writeValueAsString(skills);
            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] dig = md.digest(raw.getBytes(StandardCharsets.UTF_8));
            StringBuilder sb = new StringBuilder();
            for (int i = 0; i < 12; i++) sb.append(String.format("%02x", dig[i]));
            return sb.toString();
        } catch (Exception e) {
            return groupCode + "_" + skills.size();
        }
    }

    private String str(Object o) { return o == null ? null : String.valueOf(o).trim(); }
    private String nonBlank(String s, String def) { return (s != null && !s.isBlank()) ? s : def; }
    private int toInt(Object o, int def) {
        if (o == null) return def;
        try { return Integer.parseInt(String.valueOf(o).trim()); } catch (Exception e) { return def; }
    }
    private Long toLongOrNull(Object o) {
        if (o == null) return null;
        try { long v = Long.parseLong(String.valueOf(o).trim()); return v > 0 ? v : null; } catch (Exception e) { return null; }
    }
    private BigDecimal toDecimal(Object o, BigDecimal def) {
        if (o == null) return def;
        try { return new BigDecimal(String.valueOf(o).trim()); } catch (Exception e) { return def; }
    }
}
