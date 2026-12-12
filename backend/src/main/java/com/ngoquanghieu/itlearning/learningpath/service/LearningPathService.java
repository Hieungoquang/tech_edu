package com.ngoquanghieu.itlearning.learningpath.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.learningpath.event.LearningActivityCompletedEvent;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService.AccessibleCatalog;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDate;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.admin.entity.SystemSetting;
import com.ngoquanghieu.itlearning.admin.repository.SystemSettingRepository;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningGoal;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPath;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathAiLog;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathItem;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathProgress;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathRecommendation;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathStage;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathTemplate;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathVersion;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningGoalRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathAiLogRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathItemRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathProgressRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRecommendationRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathStageRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathTemplateRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathVersionRepository;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;

@Service
@RequiredArgsConstructor
@Slf4j
public class LearningPathService {

    public static final Set<String> VALID_GOAL_TYPES = Set.of(
            "TIN_HOC_CO_BAN", "TIN_HOC_NANG_CAO", "PYTHON", "JAVA", "SKILL_IMPROVEMENT"
    );
    public static final Set<String> VALID_ITEM_TYPES = Set.of(
            "THEORY_LESSON", "VIDEO", "DOCUMENT", "QUIZ", "OFFICE_PRACTICE", "CODING_PRACTICE", "ASSESSMENT"
    );

    private final LearningGoalRepository goalRepository;
    private final LearningPathRepository pathRepository;
    private final LearningPathStageRepository stageRepository;
    private final LearningPathItemRepository itemRepository;
    private final LearningPathProgressRepository progressRepository;
    private final LearningPathRecommendationRepository recommendationRepository;
    private final LearningPathVersionRepository versionRepository;
    private final LearningPathTemplateRepository templateRepository;
    private final LearningPathAiLogRepository aiLogRepository;

    private final StudentAnalyticsCollectorService analyticsCollector;
    private final LearningPathAiClientService aiClientService;

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final LessonCompletionRepository lessonCompletionRepository;
    private final PracticeSubmissionRepository practiceSubmissionRepository;
    private final CodingProgressRepository codingProgressRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final TaskSubmissionRepository taskSubmissionRepository;
    private final CertExamRepository certExamRepository;
    private final OnlineClassroomRepository classroomRepository;
    private final ClassroomAttendanceRepository classroomAttendanceRepository;
    private final SystemSettingRepository systemSettingRepository;

    private final ObjectMapper objectMapper = new ObjectMapper().findAndRegisterModules();

    // ==================== STUDENT: GOAL & DASHBOARD ====================

    @Transactional
    public Map<String, Object> getStudentDashboard(Long userId) {
        syncProgressFromDatabase(userId);
        LearningGoal activeGoal = goalRepository.findFirstByUserIdAndActiveTrueOrderByUpdatedAtDesc(userId).orElse(null);
        LearningPath activePath = pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(userId).orElse(null);

        Map<String, Object> analytics = analyticsCollector.collectStudentAnalytics(userId);
        List<LearningPathRecommendation> recs = recommendationRepository.findByUserIdOrderByCreatedAtDesc(userId)
                .stream().limit(15).toList();
        List<LearningPathVersion> versions = activePath != null
                ? versionRepository.findByPathIdOrderByVersionNumberDesc(activePath.getId())
                : List.of();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("goal", activeGoal);
        out.put("path", activePath != null ? serializePath(activePath) : null);
        out.put("recommendations", recs);
        out.put("versions", versions);
        out.put("analytics", analytics);
        out.put("templates", templateRepository.findByIsActiveTrueOrderByUpdatedAtDesc());
        return out;
    }

    @Transactional
    public LearningGoal saveGoal(Long userId, Map<String, Object> req) {
        String goalType = normalizeGoalType(str(req.get("goalType")));
        goalRepository.findByUserIdOrderByUpdatedAtDesc(userId).forEach(g -> {
            if (Boolean.TRUE.equals(g.getActive())) {
                g.setActive(false);
                g.setUpdatedAt(LocalDateTime.now());
                goalRepository.save(g);
            }
        });

        LearningGoal goal = new LearningGoal();
        goal.setUserId(userId);
        goal.setGoalType(goalType);
        goal.setTargetSkill(str(req.get("targetSkill")));
        goal.setCurrentLevel(nonBlank(str(req.get("currentLevel")), "BEGINNER"));
        int daily = toInt(req.get("dailyStudyMinutes"), 45);
        goal.setDailyStudyMinutes(Math.max(15, Math.min(360, daily)));
        String targetDateStr = str(req.get("targetDate"));
        if (targetDateStr != null && !targetDateStr.isBlank()) {
            try {
                goal.setTargetDate(LocalDate.parse(targetDateStr.trim()));
            } catch (Exception ignored) {}
        }
        goal.setTargetDescription(str(req.get("targetDescription")));
        goal.setActive(true);
        goal.setCreatedAt(LocalDateTime.now());
        goal.setUpdatedAt(LocalDateTime.now());
        return goalRepository.save(goal);
    }

    // ==================== STUDENT: GENERATE / REGENERATE PATH (LLM + RAG + FALLBACK) ====================

    @Transactional
    public Map<String, Object> generateLearningPath(Long userId, Map<String, Object> req) {
        long startMs = System.currentTimeMillis();

        LearningGoal goal = null;
        if (req != null && req.containsKey("goalType")) {
            goal = saveGoal(userId, req);
        } else {
            goal = goalRepository.findFirstByUserIdAndActiveTrueOrderByUpdatedAtDesc(userId)
                    .orElseGet(() -> saveGoal(userId, Map.of("goalType", "TIN_HOC_CO_BAN", "currentLevel", "BEGINNER")));
        }

        Map<String, Object> analytics = analyticsCollector.collectStudentAnalytics(userId);
        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);

        // Preserve existing path snapshot into LearningPathVersion before regenerating
        Optional<LearningPath> existingOpt = pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(userId);
        LearningPath path = existingOpt.orElseGet(LearningPath::new);
        int nextVersion = 1;
        if (path.getId() != null) {
            saveVersionSnapshot(path, userId, str(req != null ? req.get("changeReason") : null));
            nextVersion = (path.getActiveVersionNumber() != null ? path.getActiveVersionNumber() : 1) + 1;
            // Delete old stages/items only; LearningPathProgress history is strictly preserved!
            List<LearningPathItem> oldItems = itemRepository.findByPathIdOrderByItemOrderAsc(path.getId());
            if (!oldItems.isEmpty()) itemRepository.deleteAll(oldItems);
            List<LearningPathStage> oldStages = stageRepository.findByPathIdOrderByStageOrderAsc(path.getId());
            if (!oldStages.isEmpty()) stageRepository.deleteAll(oldStages);
        }

        boolean aiEnabled = getBoolSetting("learning_path.ai.enabled", true);
        boolean allowFallback = getBoolSetting("learning_path.fallback.enabled", true);
        int ragTopK = getIntSetting("learning_path.rag.top_k", 6);

        Map<String, Object> aiPayload = new LinkedHashMap<>();
        aiPayload.put("userId", userId);
        aiPayload.put("goal", Map.of(
                "goalType", goal.getGoalType(),
                "targetSkill", goal.getTargetSkill() != null ? goal.getTargetSkill() : "",
                "currentLevel", goal.getCurrentLevel(),
                "dailyStudyMinutes", goal.getDailyStudyMinutes(),
                "targetDescription", goal.getTargetDescription() != null ? goal.getTargetDescription() : ""
        ));
        aiPayload.put("analytics", analytics);
        aiPayload.put("accessibleCatalog", catalog.toPromptCatalog());
        aiPayload.put("ragTopK", ragTopK);

        ValidatedPathPlan plan = null;
        int ragHits = 0;
        int rejectedItems = 0;
        String aiStatus = "SUCCESS";
        String aiError = null;

        if (aiEnabled) {
            Map<String, Object> aiResp = aiClientService.generateLearningPath(aiPayload);
            ragHits = toInt(aiResp.get("ragHitsCount"), 0);
            if (Boolean.TRUE.equals(aiResp.get("success"))) {
                Object rawPlan = aiResp.get("learningPath");
                ValidationResult vr = validateAndFilterPlan(rawPlan, catalog);
                rejectedItems = vr.rejectedCount();
                if (vr.valid() && !vr.plan().stages().isEmpty()) {
                    plan = vr.plan();
                    if (ragHits == 0) {
                        aiStatus = "RAG_EMPTY";
                    }
                } else {
                    aiStatus = "SCHEMA_INVALID";
                    aiError = vr.error();
                }
            } else {
                aiStatus = "AI_ERROR";
                aiError = str(aiResp.get("error"));
            }
        } else {
            aiStatus = "AI_ERROR";
            aiError = "Tính năng AI tạo lộ trình đang được quản trị viên tạm tắt.";
        }

        boolean usedFallback = false;
        String fallbackNotice = null;
        String sourceType = "AI_RAG";

        if (plan == null) {
            if (!allowFallback) {
                logAiEvent(userId, path.getId(), "GENERATE", aiStatus, ragHits, 0, rejectedItems,
                        System.currentTimeMillis() - startMs, aiError);
                throw new IllegalStateException(aiError != null ? aiError : "Không thể tạo lộ trình bằng AI.");
            }
            usedFallback = true;
            sourceType = "TEMPLATE_FALLBACK";
            fallbackNotice = "Đây là lộ trình mẫu chuẩn theo mục tiêu của bạn, không phải lộ trình được cá nhân hóa bằng AI"
                    + (aiError != null ? " (Lý do: " + aiError + ")." : ".");
            plan = buildPlanFromTemplate(goal.getGoalType(), catalog);
            if (!"AI_ERROR".equals(aiStatus) && !"SCHEMA_INVALID".equals(aiStatus)) {
                aiStatus = "FALLBACK_USED";
            }
        }

        path.setUserId(userId);
        path.setGoalId(goal.getId());
        path.setTitle(plan.title());
        path.setSummary(plan.summary());
        path.setGoalType(goal.getGoalType());
        path.setStatus("NOT_STARTED");
        path.setSourceType(sourceType);
        path.setIsTemplateFallback(usedFallback);
        path.setFallbackNotice(fallbackNotice);
        path.setActiveVersionNumber(nextVersion);
        path.setRagSourceCount(ragHits);
        path.setUpdatedAt(LocalDateTime.now());
        if (path.getCreatedAt() == null) path.setCreatedAt(LocalDateTime.now());
        path = pathRepository.save(path);

        int validatedItemsCount = persistStagesAndItems(path, plan, userId);

        // Re-sync progress so previously completed items in DB & LearningPathProgress are preserved immediately!
        syncProgressFromDatabase(userId);
        path = pathRepository.findById(path.getId()).orElse(path);

        // If student has no prior learning data, suggest entry assessment (without labeling them low ability!)
        if (!Boolean.TRUE.equals(analytics.get("hasData"))) {
            ensureEntryAssessmentRecommendation(userId, path.getId(), catalog);
        }

        logAiEvent(userId, path.getId(), "GENERATE", usedFallback ? "FALLBACK_USED" : aiStatus,
                ragHits, validatedItemsCount, rejectedItems, System.currentTimeMillis() - startMs, aiError);

        return Map.of(
                "success", true,
                "usedTemplateFallback", usedFallback,
                "fallbackNotice", fallbackNotice != null ? fallbackNotice : "",
                "path", serializePath(path),
                "analytics", analytics
        );
    }

    private int persistStagesAndItems(LearningPath path, ValidatedPathPlan plan, Long userId) {
        int totalItems = 0;
        int totalMinutes = 0;
        int sIdx = 1;

        for (ValidatedStage st : plan.stages()) {
            LearningPathStage stage = new LearningPathStage();
            stage.setPathId(path.getId());
            stage.setStageOrder(sIdx++);
            stage.setTitle(st.title());
            stage.setDescription(st.description());
            stage.setSkillGroup(st.skillGroup());
            stage.setReason(st.reason());
            stage.setStatus("NOT_STARTED");
            stage.setEstimatedMinutes(st.estimatedMinutes());
            stage.setCompletionCriteria(st.completionCriteria());
            stage.setOptionalStage(st.optionalStage());
            stage = stageRepository.save(stage);

            totalMinutes += st.estimatedMinutes();
            int iIdx = 1;
            for (ValidatedItem it : st.items()) {
                LearningPathItem item = new LearningPathItem();
                item.setPathId(path.getId());
                item.setStageId(stage.getId());
                item.setItemOrder(iIdx++);
                item.setItemType(it.itemType());
                item.setTitle(it.title());
                item.setReason(it.reason());
                item.setCourseId(it.courseId());
                item.setLessonId(it.lessonId());
                item.setPracticeTaskId(it.practiceTaskId());
                item.setCodingProblemId(it.codingProblemId());
                item.setAssessmentExamId(it.assessmentExamId());
                item.setDocumentId(it.documentId());
                item.setEstimatedMinutes(it.estimatedMinutes());
                item.setCompletionRule(it.completionRule());
                item.setRequiredItem(it.requiredItem());
                item.setStatus("NOT_STARTED");
                itemRepository.save(item);
                totalItems++;
            }
        }

        path.setTotalStages(plan.stages().size());
        path.setEstimatedTotalMinutes(totalMinutes);
        pathRepository.save(path);
        return totalItems;
    }

    private void ensureEntryAssessmentRecommendation(Long userId, Long pathId, AccessibleCatalog catalog) {
        List<LearningPathRecommendation> existing = recommendationRepository.findByPathIdAndStatusOrderByCreatedAtDesc(pathId, "PENDING");
        boolean already = existing.stream().anyMatch(r -> "ENTRY_ASSESSMENT".equals(r.getRecommendationType()));
        if (already) return;

        Long examId = catalog.assessments().values().stream().map(CertExam::getId).findFirst().orElse(null);
        LearningPathRecommendation rec = new LearningPathRecommendation();
        rec.setUserId(userId);
        rec.setPathId(pathId);
        rec.setTriggerEvent("AI_ADAPTATION");
        rec.setRecommendationType("ENTRY_ASSESSMENT");
        rec.setTitle("Đề xuất làm bài đánh giá đầu vào (tùy chọn)");
        rec.setReason("Bạn chưa có dữ liệu học tập trước đó. Bạn có thể làm bài đánh giá năng lực đầu vào để AI tinh chỉnh lộ trình sát với kiến thức hiện tại, hoặc tiếp tục học theo lộ trình mẫu phù hợp.");
        rec.setSuggestedAssessmentId(examId);
        rec.setRequiresConfirmation(true);
        rec.setStatus("PENDING");
        recommendationRepository.save(rec);
    }

    // ==================== VALIDATION & TEMPLATE FALLBACK ====================

    private record ValidatedItem(
            String itemType, String title, String reason,
            Long courseId, Long lessonId, Long practiceTaskId, Long codingProblemId,
            Long assessmentExamId, Long documentId,
            int estimatedMinutes, String completionRule, boolean requiredItem
    ) {}

    private record ValidatedStage(
            String title, String description, String skillGroup, String reason,
            int estimatedMinutes, String completionCriteria, boolean optionalStage,
            List<ValidatedItem> items
    ) {}

    private record ValidatedPathPlan(String title, String summary, List<ValidatedStage> stages) {}

    private record ValidationResult(boolean valid, String error, ValidatedPathPlan plan, int rejectedCount) {}

    @SuppressWarnings("unchecked")
    private ValidationResult validateAndFilterPlan(Object rawPlanObj, AccessibleCatalog catalog) {
        if (!(rawPlanObj instanceof Map<?, ?> rawPlan)) {
            return new ValidationResult(false, "Dữ liệu lộ trình không đúng định dạng JSON object.", null, 0);
        }
        String title = str(rawPlan.get("title"));
        String summary = str(rawPlan.get("summary"));
        Object stagesObj = rawPlan.get("stages");
        if (title == null || title.isBlank() || !(stagesObj instanceof List<?> rawStages) || rawStages.isEmpty()) {
            return new ValidationResult(false, "Thiếu tiêu đề lộ trình hoặc danh sách chặng học tập.", null, 0);
        }

        int rejected = 0;
        List<ValidatedStage> validStages = new ArrayList<>();
        for (Object stObj : rawStages) {
            if (!(stObj instanceof Map<?, ?> stMap)) continue;
            String stTitle = str(stMap.get("title"));
            if (stTitle == null || stTitle.isBlank()) continue;

            Object itemsObj = stMap.get("items");
            List<ValidatedItem> validItems = new ArrayList<>();
            if (itemsObj instanceof List<?> rawItems) {
                for (Object itObj : rawItems) {
                    if (!(itObj instanceof Map<?, ?> itMap)) {
                        rejected++;
                        continue;
                    }
                    ValidatedItem vi = validateSingleItem(itMap, catalog);
                    if (vi == null) {
                        rejected++;
                    } else {
                        validItems.add(vi);
                    }
                }
            }
            if (!validItems.isEmpty()) {
                validStages.add(new ValidatedStage(
                        stTitle,
                        nonBlank(str(stMap.get("description")), ""),
                        nonBlank(str(stMap.get("skillGroup")), "Tổng hợp"),
                        nonBlank(str(stMap.get("reason")), "Đề xuất theo dữ liệu học tập và mục tiêu."),
                        Math.max(15, toInt(stMap.get("estimatedMinutes"), validItems.stream().mapToInt(ValidatedItem::estimatedMinutes).sum())),
                        nonBlank(str(stMap.get("completionCriteria")), "Hoàn thành các nội dung trong chặng"),
                        Boolean.TRUE.equals(stMap.get("optionalStage")),
                        validItems
                ));
            }
        }

        if (validStages.isEmpty()) {
            return new ValidationResult(false, "Không có học liệu hợp lệ hoặc thuộc quyền truy cập của học viên.", null, rejected);
        }
        return new ValidationResult(true, null, new ValidatedPathPlan(title, nonBlank(summary, ""), validStages), rejected);
    }

    private ValidatedItem validateSingleItem(Map<?, ?> itMap, AccessibleCatalog catalog) {
        String itemType = nonBlank(str(itMap.get("itemType")), "THEORY_LESSON").toUpperCase(Locale.ROOT);
        if (!VALID_ITEM_TYPES.contains(itemType)) {
            itemType = "THEORY_LESSON";
        }
        Long courseId = toLongOrNull(itMap.get("courseId"));
        Long lessonId = toLongOrNull(itMap.get("lessonId"));
        Long taskId = toLongOrNull(itMap.get("practiceTaskId"));
        Long codingId = toLongOrNull(itMap.get("codingProblemId"));
        Long examId = toLongOrNull(itMap.get("assessmentExamId"));
        Long docId = toLongOrNull(itMap.get("documentId"));

        // Verify existence & ownership/access rights against real DB catalog
        if (lessonId != null) {
            Lesson l = catalog.lessons().get(lessonId);
            if (l == null) return null;
            courseId = l.getCourseId();
        } else if (courseId != null && !catalog.courses().containsKey(courseId)) {
            return null;
        }
        if (taskId != null && !catalog.practicalTasks().containsKey(taskId)) return null;
        if (codingId != null && !catalog.codingProblems().containsKey(codingId)) return null;
        if (examId != null && !catalog.assessments().containsKey(examId)) return null;
        if (docId != null && !catalog.documents().containsKey(docId)) return null;

        boolean hasAnyRef = courseId != null || lessonId != null || taskId != null
                || codingId != null || examId != null || docId != null;
        if (!hasAnyRef) return null;

        String title = str(itMap.get("title"));
        if (title == null || title.isBlank()) {
            if (lessonId != null) title = catalog.lessons().get(lessonId).getTitle();
            else if (taskId != null) title = catalog.practicalTasks().get(taskId).getTitle();
            else if (codingId != null) title = catalog.codingProblems().get(codingId).getTitle();
            else if (examId != null) title = catalog.assessments().get(examId).getTitle();
            else if (docId != null) title = catalog.documents().get(docId).getTitle();
            else if (courseId != null) title = catalog.courses().get(courseId).getTitle();
        }
        if (title == null || title.isBlank()) return null;

        return new ValidatedItem(
                itemType,
                title,
                nonBlank(str(itMap.get("reason")), "Phù hợp với mục tiêu hiện tại."),
                courseId, lessonId, taskId, codingId, examId, docId,
                Math.max(10, toInt(itMap.get("estimatedMinutes"), 25)),
                nonBlank(str(itMap.get("completionRule")), "Hoàn thành nội dung"),
                itMap.get("requiredItem") == null || Boolean.TRUE.equals(itMap.get("requiredItem"))
        );
    }

    private ValidatedPathPlan buildPlanFromTemplate(String goalType, AccessibleCatalog catalog) {
        Optional<LearningPathTemplate> tplOpt = templateRepository
                .findFirstByGoalTypeAndIsActiveTrueOrderByIsDefaultFallbackDescUpdatedAtDesc(goalType);
        if (tplOpt.isPresent()) {
            try {
                List<Map<String, Object>> stagesRaw = objectMapper.readValue(
                        tplOpt.get().getStagesJson(), new TypeReference<>() {}
                );
                ValidationResult vr = validateAndFilterPlan(
                        Map.of(
                                "title", tplOpt.get().getTitle(),
                                "summary", nonBlank(tplOpt.get().getDescription(), "Lộ trình mẫu chuẩn."),
                                "stages", stagesRaw
                        ),
                        catalog
                );
                if (vr.valid() && !vr.plan().stages().isEmpty()) {
                    return vr.plan();
                }
            } catch (Exception e) {
                log.warn("Failed parsing template {}: {}", tplOpt.get().getId(), e.getMessage());
            }
        }

        // Dynamic fallback using whatever accessible content exists in DB
        List<ValidatedItem> fallbackItems = new ArrayList<>();
        catalog.lessons().values().stream().limit(3).forEach(l -> fallbackItems.add(new ValidatedItem(
                "THEORY_LESSON", l.getTitle(), "Bài giảng nền tảng hiện có trong hệ thống.",
                l.getCourseId(), l.getId(), null, null, null, null,
                l.getDuration() != null && l.getDuration() > 0 ? l.getDuration() : 25,
                "Hoàn thành bài giảng", true
        )));
        catalog.practicalTasks().values().stream().limit(2).forEach(t -> fallbackItems.add(new ValidatedItem(
                "OFFICE_PRACTICE", t.getTitle(), "Bài thực hành chuẩn bị kỹ năng thao tác.",
                null, null, t.getId(), null, null, null,
                t.getDuration() != null ? t.getDuration() : 30,
                "Đạt >= 5.0/10 điểm", true
        )));
        catalog.assessments().values().stream().limit(1).forEach(e -> fallbackItems.add(new ValidatedItem(
                "ASSESSMENT", e.getTitle(), "Bài đánh giá tổng hợp.",
                null, null, null, null, e.getId(), null,
                e.getDurationMinutes() != null ? e.getDurationMinutes() : 45,
                "Hoàn thành bài đánh giá", true
        )));

        if (fallbackItems.isEmpty()) {
            return new ValidatedPathPlan(
                    "Lộ trình mẫu: " + goalLabel(goalType),
                    "Hiện hệ thống chưa có đủ học liệu công khai phù hợp cho mục tiêu này. Vui lòng liên hệ giảng viên hoặc quản trị viên.",
                    List.of()
            );
        }

        ValidatedStage st = new ValidatedStage(
                "Chặng 1: Nội dung nền tảng " + goalLabel(goalType),
                "Tổng hợp các học liệu khả dụng phù hợp với mục tiêu đã chọn.",
                goalLabel(goalType),
                "Sử dụng lộ trình mẫu từ học liệu hiện có của hệ thống.",
                fallbackItems.stream().mapToInt(ValidatedItem::estimatedMinutes).sum(),
                "Hoàn thành các học liệu trong chặng",
                false,
                fallbackItems
        );
        return new ValidatedPathPlan("Lộ trình mẫu: " + goalLabel(goalType), "Lộ trình mẫu tham khảo.", List.of(st));
    }

    // ==================== LIFECYCLE: PAUSE, RESUME, PROGRESS SYNC ====================

    @Transactional
    public LearningPath pausePath(Long userId, Long pathId) {
        LearningPath path = requireOwnedPath(userId, pathId);
        path.setStatus("PAUSED");
        path.setPausedAt(LocalDateTime.now());
        path.setUpdatedAt(LocalDateTime.now());
        return pathRepository.save(path);
    }

    @Transactional
    public LearningPath resumePath(Long userId, Long pathId) {
        LearningPath path = requireOwnedPath(userId, pathId);
        path.setPausedAt(null);
        path.setStatus(path.getProgressPercent() != null && path.getProgressPercent().doubleValue() > 0 ? "IN_PROGRESS" : "NOT_STARTED");
        path.setUpdatedAt(LocalDateTime.now());
        path = pathRepository.save(path);
        syncProgressFromDatabase(userId);
        return pathRepository.findById(pathId).orElse(path);
    }

    /**
     * Đồng bộ tiến độ hoàn toàn từ dữ liệu thật trong DB (LessonCompletion, PracticeSubmission,
     * CodingProgress, ExamAttempt, LearningPathProgress). Không nhận % từ Frontend.
     */
    @Transactional
    public void syncProgressFromDatabase(Long userId) {
        Optional<LearningPath> pathOpt = pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(userId);
        if (pathOpt.isEmpty()) return;
        LearningPath path = pathOpt.get();

        Set<Long> completedLessons = lessonCompletionRepository.findByUserId(userId).stream()
                .map(LessonCompletion::getLessonId).collect(Collectors.toSet());
        Map<Long, Double> bestPracticeByLesson = new HashMap<>();
        for (PracticeSubmission ps : practiceSubmissionRepository.findByUserIdOrderBySubmittedAtDesc(userId)) {
            double sc = ps.getTotalScore() != null ? ps.getTotalScore() : 0.0;
            bestPracticeByLesson.merge(ps.getLessonId(), sc, Math::max);
        }
        Map<Long, Double> bestTaskScores = new HashMap<>();
        Map<Long, Double> bestExamScores = new HashMap<>();
        for (ExamAttempt a : examAttemptRepository.findByStudentIdOrderByStartedAtDesc(userId)) {
            if ("IN_PROGRESS".equalsIgnoreCase(a.getStatus())) continue;
            if (a.getExam() != null && a.getTotalScore() != null) {
                bestExamScores.merge(a.getExam().getId(), a.getTotalScore().doubleValue(), Math::max);
            }
            for (TaskSubmission ts : taskSubmissionRepository.findByAttemptIdOrderByIdAsc(a.getId())) {
                if (ts.getTask() != null && ts.getScaledScore() != null) {
                    bestTaskScores.merge(ts.getTask().getId(), ts.getScaledScore().doubleValue(), Math::max);
                }
            }
        }
        Map<Long, CodingProgress> codingByProblem = new HashMap<>();
        for (CodingProgress cp : codingProgressRepository.findByUserId(userId)) {
            if (cp.getProblem() != null) {
                codingByProblem.merge(cp.getProblem().getId(), cp, (a, b) ->
                        "SOLVED".equalsIgnoreCase(a.getStatus()) ? a : b);
            }
        }
        Set<String> recordedProgressKeys = progressRepository.findByUserIdAndCompletedTrue(userId).stream()
                .map(p -> p.getItemType() + ":" + p.getReferenceId())
                .collect(Collectors.toSet());

        List<LearningPathStage> stages = stageRepository.findByPathIdOrderByStageOrderAsc(path.getId());
        List<LearningPathItem> allItems = itemRepository.findByPathIdOrderByItemOrderAsc(path.getId());
        Map<Long, List<LearningPathItem>> itemsByStage = allItems.stream()
                .collect(Collectors.groupingBy(LearningPathItem::getStageId));

        int completedStagesCount = 0;
        int totalItemsCount = 0;
        int completedItemsCount = 0;
        Integer firstActiveStageOrder = null;

        for (LearningPathStage stage : stages) {
            List<LearningPathItem> stageItems = itemsByStage.getOrDefault(stage.getId(), List.of());
            int stageTotal = stageItems.size();
            int stageDone = 0;

            for (LearningPathItem item : stageItems) {
                if ("SKIPPED".equalsIgnoreCase(item.getStatus())) {
                    stageDone++;
                    totalItemsCount++;
                    completedItemsCount++;
                    continue;
                }
                totalItemsCount++;
                boolean completedNow = false;
                Double latestScore = null;
                Long refId = resolveReferenceId(item);
                String sourceEvent = null;

                if (item.getLessonId() != null) {
                    if (completedLessons.contains(item.getLessonId())) {
                        completedNow = true;
                        sourceEvent = "LESSON_COMPLETION";
                    } else if (bestPracticeByLesson.containsKey(item.getLessonId())
                            && bestPracticeByLesson.get(item.getLessonId()) >= 5.0) {
                        completedNow = true;
                        latestScore = bestPracticeByLesson.get(item.getLessonId());
                        sourceEvent = "OFFICE_PRACTICE";
                    }
                } else if (item.getPracticeTaskId() != null && bestTaskScores.containsKey(item.getPracticeTaskId())) {
                    latestScore = bestTaskScores.get(item.getPracticeTaskId());
                    if (latestScore >= 5.0) {
                        completedNow = true;
                        sourceEvent = "OFFICE_PRACTICE";
                    }
                } else if (item.getCodingProblemId() != null && codingByProblem.containsKey(item.getCodingProblemId())) {
                    CodingProgress cp = codingByProblem.get(item.getCodingProblemId());
                    latestScore = cp.getBestScore() != null ? cp.getBestScore().doubleValue() : null;
                    if ("SOLVED".equalsIgnoreCase(cp.getStatus())) {
                        completedNow = true;
                        sourceEvent = "CODING_PASS";
                    }
                } else if (item.getAssessmentExamId() != null && bestExamScores.containsKey(item.getAssessmentExamId())) {
                    latestScore = bestExamScores.get(item.getAssessmentExamId());
                    completedNow = true;
                    sourceEvent = "ASSESSMENT_COMPLETE";
                }

                if (!completedNow && refId != null && recordedProgressKeys.contains(item.getItemType() + ":" + refId)) {
                    completedNow = true;
                }

                if (latestScore != null) {
                    item.setLastScore(BigDecimal.valueOf(latestScore).setScale(2, RoundingMode.HALF_UP));
                }
                if (completedNow) {
                    item.setStatus("COMPLETED");
                    if (item.getCompletedAt() == null) item.setCompletedAt(LocalDateTime.now());
                    stageDone++;
                    completedItemsCount++;
                    upsertProgressHistory(userId, path.getId(), stage.getId(), item, refId, latestScore, sourceEvent);
                } else if (latestScore != null) {
                    item.setStatus("IN_PROGRESS");
                }
                itemRepository.save(item);
            }

            BigDecimal stagePct = stageTotal == 0
                    ? BigDecimal.ZERO
                    : BigDecimal.valueOf(stageDone * 100.0 / stageTotal).setScale(2, RoundingMode.HALF_UP);
            stage.setProgressPercent(stagePct);
            if (stageTotal > 0 && stageDone == stageTotal) {
                stage.setStatus("COMPLETED");
                if (stage.getCompletedAt() == null) stage.setCompletedAt(LocalDateTime.now());
                completedStagesCount++;
            } else if (stageDone > 0) {
                stage.setStatus("IN_PROGRESS");
                if (stage.getStartedAt() == null) stage.setStartedAt(LocalDateTime.now());
                if (firstActiveStageOrder == null) firstActiveStageOrder = stage.getStageOrder();
            } else {
                if ("PAUSED".equalsIgnoreCase(path.getStatus())) {
                    stage.setStatus("PAUSED");
                } else {
                    stage.setStatus("NOT_STARTED");
                }
                if (firstActiveStageOrder == null) firstActiveStageOrder = stage.getStageOrder();
            }
            stageRepository.save(stage);
        }

        BigDecimal pathPct = totalItemsCount == 0
                ? BigDecimal.ZERO
                : BigDecimal.valueOf(completedItemsCount * 100.0 / totalItemsCount).setScale(2, RoundingMode.HALF_UP);
        path.setProgressPercent(pathPct);
        path.setTotalStages(stages.size());
        path.setCompletedStages(completedStagesCount);
        path.setCurrentStageOrder(firstActiveStageOrder != null ? firstActiveStageOrder : Math.max(1, stages.size()));

        if (!"PAUSED".equalsIgnoreCase(path.getStatus())) {
            if (!stages.isEmpty() && completedStagesCount == stages.size()) {
                path.setStatus("COMPLETED");
                if (path.getCompletedAt() == null) path.setCompletedAt(LocalDateTime.now());
            } else if (completedItemsCount > 0) {
                path.setStatus("IN_PROGRESS");
            } else {
                path.setStatus("NOT_STARTED");
            }
        }
        path.setUpdatedAt(LocalDateTime.now());
        pathRepository.save(path);
    }

    @EventListener
    @Transactional
    public void onLearningActivityCompleted(LearningActivityCompletedEvent event) {
        if (event.getUserId() == null) return;
        syncProgressFromDatabase(event.getUserId());
        pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(event.getUserId()).ifPresent(path -> {
            if (event.getScore() != null && event.getScore() < 5.0) {
                createRemedialOrAdvanceRecommendation(event.getUserId(), path, event.getSourceEvent(), event.getScore(), "Điểm kết quả gần nhất dưới ngưỡng đạt (" + event.getScore() + "/10).");
            } else if (event.getScore() != null && event.getScore() >= 8.5) {
                createRemedialOrAdvanceRecommendation(event.getUserId(), path, event.getSourceEvent(), event.getScore(), "Bạn đạt kết quả xuất sắc (" + event.getScore() + "/10).");
            }
        });
    }

    // ==================== SMART ADAPTATION & RECOMMENDATIONS ====================

    @Transactional
    public Map<String, Object> adaptPath(Long userId, Long pathId, Map<String, Object> body) {
        LearningPath path = requireOwnedPath(userId, pathId);
        syncProgressFromDatabase(userId);

        Map<String, Object> analytics = analyticsCollector.collectStudentAnalytics(userId);
        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);

        long t0 = System.currentTimeMillis();
        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("userId", userId);
        payload.put("pathTitle", path.getTitle());
        payload.put("goalType", path.getGoalType());
        payload.put("analytics", analytics);
        payload.put("accessibleCatalog", catalog.toPromptCatalog());
        payload.put("triggerEvent", body != null ? nonBlank(str(body.get("triggerEvent")), "AI_ADAPTATION") : "AI_ADAPTATION");

        Map<String, Object> aiResp = aiClientService.adaptLearningPath(payload);
        List<LearningPathRecommendation> created = new ArrayList<>();

        if (Boolean.TRUE.equals(aiResp.get("success")) && aiResp.get("recommendations") instanceof List<?> rawList) {
            for (Object o : rawList) {
                if (!(o instanceof Map<?, ?> m)) continue;
                LearningPathRecommendation rec = buildValidatedRecommendation(userId, path.getId(), m, catalog);
                if (rec != null) {
                    created.add(recommendationRepository.save(rec));
                }
            }
            logAiEvent(userId, path.getId(), "ADAPT", "SUCCESS", toInt(aiResp.get("ragHitsCount"), 0),
                    created.size(), 0, System.currentTimeMillis() - t0, null);
        } else {
            // Rule-based fallback using real analytics when AI Service is offline
            @SuppressWarnings("unchecked")
            List<String> weakAreas = (List<String>) analytics.getOrDefault("weakAreas", List.of());
            if (!weakAreas.isEmpty()) {
                LearningPathRecommendation rec = createRemedialOrAdvanceRecommendation(
                        userId, path, "AI_ADAPTATION", 4.0,
                        "Phát hiện kỹ năng cần củng cố: " + String.join(", ", weakAreas) + ". Đề xuất ôn tập trước khi chuyển sang nội dung nâng cao."
                );
                if (rec != null) created.add(rec);
            }
            logAiEvent(userId, path.getId(), "ADAPT", "FALLBACK_USED", 0, created.size(), 0,
                    System.currentTimeMillis() - t0, str(aiResp.get("error")));
        }

        return Map.of(
                "success", true,
                "createdCount", created.size(),
                "recommendations", created
        );
    }

    @Transactional
    public Map<String, Object> respondRecommendation(Long userId, Long recId, String action) {
        LearningPathRecommendation rec = recommendationRepository.findById(recId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đề xuất điều chỉnh."));
        if (!Objects.equals(rec.getUserId(), userId)) {
            throw new AccessDeniedException("Bạn không có quyền thao tác trên đề xuất này.");
        }
        String normalized = nonBlank(action, "DISMISS").toUpperCase(Locale.ROOT);
        rec.setStatus("ACCEPT".equals(normalized) || "ACCEPTED".equals(normalized) ? "ACCEPTED" : "DISMISSED");
        rec.setRespondedAt(LocalDateTime.now());
        recommendationRepository.save(rec);

        if ("ACCEPTED".equals(rec.getStatus()) && rec.getPathId() != null) {
            boolean applied = applyRecommendationToPath(rec);
            syncProgressFromDatabase(userId);
            return Map.of("success", true, "recommendation", rec, "appliedNewItem", applied);
        }

        return Map.of("success", true, "recommendation", rec, "appliedNewItem", false);
    }

    private boolean applyRecommendationToPath(LearningPathRecommendation rec) {
        List<LearningPathStage> stages = stageRepository.findByPathIdOrderByStageOrderAsc(rec.getPathId());
        if (stages.isEmpty()) return false;

        if ("SKIP_OPTIONAL".equalsIgnoreCase(rec.getRecommendationType())) {
            for (LearningPathStage st : stages) {
                if (Boolean.TRUE.equals(st.getOptionalStage()) && !"COMPLETED".equalsIgnoreCase(st.getStatus())) {
                    st.setStatus("SKIPPED");
                    stageRepository.save(st);
                    itemRepository.findByStageIdOrderByItemOrderAsc(st.getId()).forEach(it -> {
                        if (!Boolean.TRUE.equals(it.getRequiredItem()) && !"COMPLETED".equalsIgnoreCase(it.getStatus())) {
                            it.setStatus("SKIPPED");
                            itemRepository.save(it);
                        }
                    });
                }
            }
            return true;
        }

        // Prevent duplicate content across the entire path
        List<LearningPathItem> allPathItems = itemRepository.findByPathIdOrderByItemOrderAsc(rec.getPathId());
        String normRecTitle = rec.getTitle() != null ? rec.getTitle().trim().toLowerCase(Locale.ROOT) : "";
        boolean alreadyExists = allPathItems.stream().anyMatch(it -> {
            if (rec.getSuggestedLessonId() != null && Objects.equals(it.getLessonId(), rec.getSuggestedLessonId())) return true;
            if (rec.getSuggestedPracticeTaskId() != null && Objects.equals(it.getPracticeTaskId(), rec.getSuggestedPracticeTaskId())) return true;
            if (rec.getSuggestedCodingProblemId() != null && Objects.equals(it.getCodingProblemId(), rec.getSuggestedCodingProblemId())) return true;
            if (rec.getSuggestedAssessmentId() != null && Objects.equals(it.getAssessmentExamId(), rec.getSuggestedAssessmentId())) return true;
            if (rec.getSuggestedLessonId() == null && rec.getSuggestedPracticeTaskId() == null
                    && rec.getSuggestedCodingProblemId() == null && rec.getSuggestedAssessmentId() == null) {
                if (rec.getSuggestedCourseId() != null && Objects.equals(it.getCourseId(), rec.getSuggestedCourseId())
                        && it.getLessonId() == null) {
                    return true;
                }
                String normItTitle = it.getTitle() != null ? it.getTitle().trim().toLowerCase(Locale.ROOT) : "";
                return !normRecTitle.isEmpty() && normRecTitle.equals(normItTitle);
            }
            return false;
        });
        if (alreadyExists) {
            return false;
        }

        LearningPathStage targetStage = stages.stream()
                .filter(s -> rec.getTargetStageId() != null && Objects.equals(s.getId(), rec.getTargetStageId()))
                .findFirst()
                .orElseGet(() -> stages.stream()
                        .filter(s -> !"COMPLETED".equalsIgnoreCase(s.getStatus()))
                        .findFirst()
                        .orElse(stages.get(stages.size() - 1)));

        List<LearningPathItem> existingItems = itemRepository.findByStageIdOrderByItemOrderAsc(targetStage.getId());
        LearningPathItem newItem = new LearningPathItem();
        newItem.setPathId(rec.getPathId());
        newItem.setStageId(targetStage.getId());
        newItem.setItemOrder(existingItems.size() + 1);
        newItem.setTitle(rec.getTitle());
        newItem.setReason(rec.getReason());
        newItem.setCourseId(rec.getSuggestedCourseId());
        newItem.setLessonId(rec.getSuggestedLessonId());
        newItem.setPracticeTaskId(rec.getSuggestedPracticeTaskId());
        newItem.setCodingProblemId(rec.getSuggestedCodingProblemId());
        newItem.setAssessmentExamId(rec.getSuggestedAssessmentId());
        if (rec.getSuggestedPracticeTaskId() != null) newItem.setItemType("OFFICE_PRACTICE");
        else if (rec.getSuggestedCodingProblemId() != null) newItem.setItemType("CODING_PRACTICE");
        else if (rec.getSuggestedAssessmentId() != null) newItem.setItemType("ASSESSMENT");
        else newItem.setItemType("THEORY_LESSON");
        newItem.setEstimatedMinutes(25);
        newItem.setCompletionRule("Hoàn thành nội dung bổ sung theo đề xuất");
        newItem.setRequiredItem(true);
        newItem.setStatus("NOT_STARTED");
        itemRepository.save(newItem);
        return true;
    }

    private LearningPathRecommendation buildValidatedRecommendation(Long userId, Long pathId, Map<?, ?> m, AccessibleCatalog catalog) {
        String title = str(m.get("title"));
        String reason = str(m.get("reason"));
        if (title == null || title.isBlank() || reason == null || reason.isBlank()) return null;

        Long courseId = toLongOrNull(m.get("suggestedCourseId"));
        Long lessonId = toLongOrNull(m.get("suggestedLessonId"));
        Long taskId = toLongOrNull(m.get("suggestedPracticeTaskId"));
        Long codingId = toLongOrNull(m.get("suggestedCodingProblemId"));
        Long examId = toLongOrNull(m.get("suggestedAssessmentId"));

        if (lessonId != null && !catalog.lessons().containsKey(lessonId)) lessonId = null;
        if (courseId != null && !catalog.courses().containsKey(courseId)) courseId = null;
        if (taskId != null && !catalog.practicalTasks().containsKey(taskId)) taskId = null;
        if (codingId != null && !catalog.codingProblems().containsKey(codingId)) codingId = null;
        if (examId != null && !catalog.assessments().containsKey(examId)) examId = null;

        LearningPathRecommendation rec = new LearningPathRecommendation();
        rec.setUserId(userId);
        rec.setPathId(pathId);
        rec.setTriggerEvent("AI_ADAPTATION");
        rec.setRecommendationType(nonBlank(str(m.get("recommendationType")), "REMEDIAL"));
        rec.setTitle(title);
        rec.setReason(reason);
        rec.setSuggestedCourseId(courseId);
        rec.setSuggestedLessonId(lessonId);
        rec.setSuggestedPracticeTaskId(taskId);
        rec.setSuggestedCodingProblemId(codingId);
        rec.setSuggestedAssessmentId(examId);
        rec.setRequiresConfirmation(true);
        rec.setStatus("PENDING");
        return rec;
    }

    private LearningPathRecommendation createRemedialOrAdvanceRecommendation(Long userId, LearningPath path,
                                                                             String triggerEvent, double score, String reason) {
        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);
        LearningPathRecommendation rec = new LearningPathRecommendation();
        rec.setUserId(userId);
        rec.setPathId(path.getId());
        rec.setTriggerEvent(triggerEvent);
        rec.setRequiresConfirmation(true);
        rec.setStatus("PENDING");

        if (score < 5.0) {
            rec.setRecommendationType("REMEDIAL");
            rec.setTitle("Ôn tập & bổ sung bài luyện tập trước khi học tiếp");
            rec.setReason(reason);
            catalog.lessons().values().stream().findFirst().ifPresent(l -> {
                rec.setSuggestedLessonId(l.getId());
                rec.setSuggestedCourseId(l.getCourseId());
            });
            catalog.practicalTasks().values().stream().findFirst().ifPresent(t -> rec.setSuggestedPracticeTaskId(t.getId()));
        } else {
            rec.setRecommendationType("ADVANCE");
            rec.setTitle("Đề xuất chuyển sang nội dung tiếp theo");
            rec.setReason(reason + " Bạn có thể chuyển tiếp sang chặng kế tiếp hoặc bỏ qua nội dung cơ bản không bắt buộc.");
        }
        return recommendationRepository.save(rec);
    }

    // ==================== INSTRUCTOR (SCOPED TO ASSIGNED STUDENTS) ====================

    public List<Map<String, Object>> getInstructorStudentsLearningPaths(Long instructorId) {
        Set<Long> scopedStudentIds = resolveInstructorStudentIds(instructorId);
        if (scopedStudentIds.isEmpty()) return List.of();

        Map<Long, User> users = userRepository.findAllById(scopedStudentIds).stream()
                .collect(Collectors.toMap(User::getId, u -> u));
        List<Map<String, Object>> rows = new ArrayList<>();
        for (Long sid : scopedStudentIds) {
            User u = users.get(sid);
            if (u == null) continue;
            LearningPath p = pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(sid).orElse(null);
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", u.getId());
            row.put("fullName", u.getFullName());
            row.put("email", u.getEmail());
            row.put("hasPath", p != null);
            if (p != null) {
                row.put("pathId", p.getId());
                row.put("pathTitle", p.getTitle());
                row.put("goalType", p.getGoalType());
                row.put("status", p.getStatus());
                row.put("progressPercent", p.getProgressPercent());
                row.put("completedStages", p.getCompletedStages());
                row.put("totalStages", p.getTotalStages());
                row.put("updatedAt", p.getUpdatedAt());
            }
            rows.add(row);
        }
        return rows;
    }

    public Map<String, Object> getInstructorStudentDetail(Long instructorId, Long studentId) {
        assertInstructorCanAccessStudent(instructorId, studentId);
        User student = userRepository.findById(studentId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học viên."));
        LearningPath p = pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(studentId).orElse(null);
        List<LearningPathItem> incompleteItems = p != null
                ? itemRepository.findByPathIdOrderByItemOrderAsc(p.getId()).stream()
                    .filter(i -> !"COMPLETED".equalsIgnoreCase(i.getStatus()) && !"SKIPPED".equalsIgnoreCase(i.getStatus()))
                    .toList()
                : List.of();
        Map<String, Object> out = new LinkedHashMap<>();
        out.put("student", Map.of("id", student.getId(), "fullName", student.getFullName(), "email", student.getEmail()));
        out.put("path", p != null ? serializePath(p) : null);
        out.put("incompleteItems", incompleteItems);
        out.put("analytics", analyticsCollector.collectStudentAnalytics(studentId));
        return out;
    }

    @Transactional
    public LearningPathRecommendation instructorSuggestItem(Long instructorId, Long studentId, Map<String, Object> req) {
        assertInstructorCanAccessStudent(instructorId, studentId);
        LearningPath path = pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(studentId).orElse(null);
        LearningPathRecommendation rec = new LearningPathRecommendation();
        rec.setUserId(studentId);
        rec.setPathId(path != null ? path.getId() : null);
        rec.setTriggerEvent("INSTRUCTOR_SUGGESTION");
        rec.setRecommendationType("REMEDIAL");
        rec.setTitle(nonBlank(str(req.get("title")), "Bài học bổ sung từ giảng viên"));
        rec.setReason(nonBlank(str(req.get("reason")), "Giảng viên đề xuất học viên ôn tập thêm nội dung này."));
        rec.setSuggestedCourseId(toLongOrNull(req.get("suggestedCourseId")));
        rec.setSuggestedLessonId(toLongOrNull(req.get("suggestedLessonId")));
        rec.setSuggestedPracticeTaskId(toLongOrNull(req.get("suggestedPracticeTaskId")));
        rec.setSuggestedCodingProblemId(toLongOrNull(req.get("suggestedCodingProblemId")));
        rec.setSuggestedAssessmentId(toLongOrNull(req.get("suggestedAssessmentId")));
        rec.setRequiresConfirmation(true);
        rec.setCreatedByInstructorId(instructorId);
        rec.setStatus("PENDING");
        return recommendationRepository.save(rec);
    }

    private Set<Long> resolveInstructorStudentIds(Long instructorId) {
        Set<Long> studentIds = new LinkedHashSet<>();
        List<Long> myCourseIds = courseRepository.findAll().stream()
                .filter(c -> Objects.equals(c.getInstructorId(), instructorId))
                .map(Course::getId)
                .toList();
        for (Long cid : myCourseIds) {
            enrollmentRepository.findByCourseId(cid).forEach(e -> studentIds.add(e.getUserId()));
        }
        List<Long> myClassroomIds = classroomRepository.findAll().stream()
                .filter(cl -> Objects.equals(cl.getCreatedByUserId(), instructorId))
                .map(OnlineClassroom::getId)
                .toList();
        if (!myClassroomIds.isEmpty()) {
            classroomAttendanceRepository.findAll().stream()
                    .filter(att -> myClassroomIds.contains(att.getClassroomId()))
                    .forEach(att -> studentIds.add(att.getUserId()));
        }
        examAttemptRepository.findAllByOrderByStartedAtDesc().stream()
                .filter(a -> a.getExam() != null && Objects.equals(a.getExam().getCreatedBy(), instructorId))
                .forEach(a -> studentIds.add(a.getStudentId()));
        return studentIds;
    }

    private void assertInstructorCanAccessStudent(Long instructorId, Long studentId) {
        if (!resolveInstructorStudentIds(instructorId).contains(studentId)) {
            throw new AccessDeniedException("Học viên này không thuộc phạm vi lớp học/khóa học bạn phụ trách.");
        }
    }

    // ==================== TEMPLATES & ADMIN MANAGEMENT ====================

    public List<LearningPathTemplate> listTemplates(boolean activeOnly) {
        return activeOnly
                ? templateRepository.findByIsActiveTrueOrderByUpdatedAtDesc()
                : templateRepository.findAllByOrderByUpdatedAtDesc();
    }

    @Transactional
    public LearningPathTemplate saveTemplate(Long actorId, String actorName, Long templateId, Map<String, Object> req) {
        LearningPathTemplate tpl = templateId != null
                ? templateRepository.findById(templateId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lộ trình mẫu."))
                : new LearningPathTemplate();
        tpl.setTitle(nonBlank(str(req.get("title")), "Lộ trình mẫu"));
        tpl.setDescription(str(req.get("description")));
        tpl.setGoalType(normalizeGoalType(str(req.get("goalType"))));
        tpl.setTargetLevel(nonBlank(str(req.get("targetLevel")), "BEGINNER"));
        tpl.setEstimatedTotalMinutes(toInt(req.get("estimatedTotalMinutes"), 120));
        Object stagesObj = req.get("stages");
        if (stagesObj != null) {
            try {
                tpl.setStagesJson(stagesObj instanceof String s ? s : objectMapper.writeValueAsString(stagesObj));
            } catch (Exception e) {
                throw new IllegalArgumentException("Cấu trúc chặng mẫu không hợp lệ.");
            }
        } else if (req.get("stagesJson") != null) {
            tpl.setStagesJson(String.valueOf(req.get("stagesJson")));
        }
        if (req.containsKey("isActive")) tpl.setIsActive(Boolean.TRUE.equals(req.get("isActive")));
        if (req.containsKey("isDefaultFallback")) tpl.setIsDefaultFallback(Boolean.TRUE.equals(req.get("isDefaultFallback")));
        if (tpl.getCreatedBy() == null) {
            tpl.setCreatedBy(actorId);
            tpl.setCreatedByName(actorName);
            tpl.setCreatedAt(LocalDateTime.now());
        }
        tpl.setUpdatedAt(LocalDateTime.now());
        return templateRepository.save(tpl);
    }

    @Transactional
    public void deleteTemplate(Long templateId) {
        templateRepository.deleteById(templateId);
    }

    public Map<String, Object> getAdminOverview() {
        List<LearningPath> allPaths = pathRepository.findAllByOrderByUpdatedAtDesc();
        List<LearningPathAiLog> logs = aiLogRepository.findTop100ByOrderByCreatedAtDesc();

        long activeStudents = allPaths.stream().map(LearningPath::getUserId).distinct().count();
        long completedPaths = allPaths.stream().filter(p -> "COMPLETED".equalsIgnoreCase(p.getStatus())).count();
        double avgProgress = allPaths.stream()
                .mapToDouble(p -> p.getProgressPercent() != null ? p.getProgressPercent().doubleValue() : 0.0)
                .average().orElse(0.0);
        long ragErrors = logs.stream().filter(l -> !"SUCCESS".equalsIgnoreCase(l.getStatus())).count();

        Map<String, Object> config = new LinkedHashMap<>();
        config.put("aiEnabled", getBoolSetting("learning_path.ai.enabled", true));
        config.put("fallbackEnabled", getBoolSetting("learning_path.fallback.enabled", true));
        config.put("ragTopK", getIntSetting("learning_path.rag.top_k", 6));

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalPaths", allPaths.size());
        out.put("activeStudents", activeStudents);
        out.put("completedPaths", completedPaths);
        out.put("completionRate", allPaths.isEmpty() ? 0.0 : Math.round((completedPaths * 1000.0 / allPaths.size())) / 10.0);
        out.put("averageProgress", Math.round(avgProgress * 10.0) / 10.0);
        out.put("aiLogCount", logs.size());
        out.put("ragErrorCount", ragErrors);
        out.put("config", config);
        out.put("logs", logs);
        out.put("templates", templateRepository.findAllByOrderByUpdatedAtDesc());
        return out;
    }

    @Transactional
    public Map<String, Object> updateAdminConfig(Map<String, Object> req) {
        if (req.containsKey("aiEnabled")) saveSetting("learning_path.ai.enabled", String.valueOf(Boolean.TRUE.equals(req.get("aiEnabled"))));
        if (req.containsKey("fallbackEnabled")) saveSetting("learning_path.fallback.enabled", String.valueOf(Boolean.TRUE.equals(req.get("fallbackEnabled"))));
        if (req.containsKey("ragTopK")) saveSetting("learning_path.rag.top_k", String.valueOf(Math.max(1, Math.min(20, toInt(req.get("ragTopK"), 6)))));
        return getAdminOverview();
    }

    // ==================== HELPERS ====================

    public Map<String, Object> serializePath(LearningPath path) {
        List<LearningPathStage> stages = stageRepository.findByPathIdOrderByStageOrderAsc(path.getId());
        List<LearningPathItem> items = itemRepository.findByPathIdOrderByItemOrderAsc(path.getId());
        Map<Long, List<LearningPathItem>> itemsByStage = items.stream()
                .collect(Collectors.groupingBy(LearningPathItem::getStageId));

        List<Map<String, Object>> stageRows = new ArrayList<>();
        for (LearningPathStage st : stages) {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("id", st.getId());
            row.put("stageOrder", st.getStageOrder());
            row.put("title", st.getTitle());
            row.put("description", st.getDescription());
            row.put("skillGroup", st.getSkillGroup());
            row.put("reason", st.getReason());
            row.put("status", st.getStatus());
            row.put("progressPercent", st.getProgressPercent());
            row.put("estimatedMinutes", st.getEstimatedMinutes());
            row.put("completionCriteria", st.getCompletionCriteria());
            row.put("optionalStage", st.getOptionalStage());
            row.put("items", itemsByStage.getOrDefault(st.getId(), List.of()));
            stageRows.add(row);
        }

        Map<String, Object> dto = new LinkedHashMap<>();
        dto.put("id", path.getId());
        dto.put("userId", path.getUserId());
        dto.put("goalId", path.getGoalId());
        dto.put("title", path.getTitle());
        dto.put("summary", path.getSummary());
        dto.put("goalType", path.getGoalType());
        dto.put("status", path.getStatus());
        dto.put("sourceType", path.getSourceType());
        dto.put("isTemplateFallback", path.getIsTemplateFallback());
        dto.put("fallbackNotice", path.getFallbackNotice());
        dto.put("progressPercent", path.getProgressPercent());
        dto.put("totalStages", path.getTotalStages());
        dto.put("completedStages", path.getCompletedStages());
        dto.put("currentStageOrder", path.getCurrentStageOrder());
        dto.put("estimatedTotalMinutes", path.getEstimatedTotalMinutes());
        dto.put("activeVersionNumber", path.getActiveVersionNumber());
        dto.put("ragSourceCount", path.getRagSourceCount());
        dto.put("createdAt", path.getCreatedAt() != null ? path.getCreatedAt().toString() : null);
        dto.put("updatedAt", path.getUpdatedAt() != null ? path.getUpdatedAt().toString() : null);
        dto.put("stages", stageRows);
        return dto;
    }

    public Map<String, Object> getStageDetail(Long userId, Long pathId, Long stageId) {
        LearningPath path = requireOwnedPath(userId, pathId);
        LearningPathStage stage = stageRepository.findById(stageId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy chặng học tập."));
        if (!Objects.equals(stage.getPathId(), path.getId())) {
            throw new AccessDeniedException("Chặng không thuộc lộ trình này.");
        }
        return Map.of(
                "stage", stage,
                "items", itemRepository.findByStageIdOrderByItemOrderAsc(stage.getId())
        );
    }

    private LearningPath requireOwnedPath(Long userId, Long pathId) {
        LearningPath path = pathRepository.findById(pathId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lộ trình học tập."));
        if (!Objects.equals(path.getUserId(), userId)) {
            throw new AccessDeniedException("Bạn không có quyền truy cập lộ trình của học viên khác.");
        }
        return path;
    }

    private void saveVersionSnapshot(LearningPath path, Long userId, String changeReason) {
        try {
            LearningPathVersion v = new LearningPathVersion();
            v.setPathId(path.getId());
            v.setUserId(userId);
            v.setVersionNumber(path.getActiveVersionNumber() != null ? path.getActiveVersionNumber() : 1);
            v.setSourceType(path.getSourceType());
            v.setSnapshotJson(objectMapper.writeValueAsString(serializePath(path)));
            v.setChangeReason(nonBlank(changeReason, "Học viên yêu cầu tạo lại lộ trình"));
            versionRepository.save(v);
        } catch (Exception e) {
            log.warn("Failed saving LearningPathVersion snapshot: {}", e.getMessage());
        }
    }

    private void upsertProgressHistory(Long userId, Long pathId, Long stageId, LearningPathItem item,
                                       Long refId, Double score, String sourceEvent) {
        if (refId == null) return;
        LearningPathProgress p = progressRepository
                .findFirstByUserIdAndItemTypeAndReferenceId(userId, item.getItemType(), refId)
                .orElseGet(LearningPathProgress::new);
        p.setUserId(userId);
        p.setPathId(pathId);
        p.setStageId(stageId);
        p.setItemId(item.getId());
        p.setItemType(item.getItemType());
        p.setReferenceId(refId);
        p.setCompleted(true);
        if (score != null) p.setScore(BigDecimal.valueOf(score).setScale(2, RoundingMode.HALF_UP));
        p.setSourceEvent(nonBlank(sourceEvent, "SYSTEM_SYNC"));
        p.setRecordedAt(LocalDateTime.now());
        progressRepository.save(p);
    }

    private Long resolveReferenceId(LearningPathItem item) {
        if (item.getLessonId() != null) return item.getLessonId();
        if (item.getPracticeTaskId() != null) return item.getPracticeTaskId();
        if (item.getCodingProblemId() != null) return item.getCodingProblemId();
        if (item.getAssessmentExamId() != null) return item.getAssessmentExamId();
        if (item.getDocumentId() != null) return item.getDocumentId();
        return item.getCourseId();
    }

    private void logAiEvent(Long userId, Long pathId, String actionType, String status, int ragHits,
                            int validatedCount, int rejectedCount, long latencyMs, String errorMessage) {
        LearningPathAiLog l = new LearningPathAiLog();
        l.setUserId(userId);
        l.setPathId(pathId);
        l.setActionType(actionType);
        l.setStatus(status);
        l.setRagHitsCount(ragHits);
        l.setValidatedItemsCount(validatedCount);
        l.setRejectedItemsCount(rejectedCount);
        l.setLatencyMs(latencyMs);
        l.setErrorMessage(errorMessage);
        aiLogRepository.save(l);
    }

    private boolean getBoolSetting(String key, boolean defaultVal) {
        return systemSettingRepository.findById(key)
                .map(s -> Boolean.parseBoolean(s.getSettingValue()))
                .orElse(defaultVal);
    }

    private int getIntSetting(String key, int defaultVal) {
        return systemSettingRepository.findById(key)
                .map(s -> toInt(s.getSettingValue(), defaultVal))
                .orElse(defaultVal);
    }

    private void saveSetting(String key, String value) {
        systemSettingRepository.save(new SystemSetting(key, value, LocalDateTime.now()));
    }

    private String normalizeGoalType(String raw) {
        if (raw == null) return "TIN_HOC_CO_BAN";
        String up = raw.trim().toUpperCase(Locale.ROOT);
        return VALID_GOAL_TYPES.contains(up) ? up : "TIN_HOC_CO_BAN";
    }

    private String goalLabel(String goalType) {
        return switch (goalType) {
            case "TIN_HOC_NANG_CAO" -> "Tin học nâng cao";
            case "PYTHON" -> "Lập trình Python";
            case "JAVA" -> "Lập trình Java";
            case "SKILL_IMPROVEMENT" -> "Cải thiện kỹ năng";
            default -> "Tin học cơ bản";
        };
    }

    private String str(Object o) {
        return o == null ? null : String.valueOf(o).trim();
    }

    private String nonBlank(String s, String def) {
        return (s != null && !s.isBlank()) ? s : def;
    }

    private int toInt(Object o, int def) {
        if (o == null) return def;
        try {
            return Integer.parseInt(String.valueOf(o).trim());
        } catch (Exception e) {
            return def;
        }
    }

    private Long toLongOrNull(Object o) {
        if (o == null) return null;
        try {
            long val = Long.parseLong(String.valueOf(o).trim());
            return val > 0 ? val : null;
        } catch (Exception e) {
            return null;
        }
    }
}
