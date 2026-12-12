package com.ngoquanghieu.itlearning.mistake.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyMapping;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyMappingRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPath;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathRecommendation;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRecommendationRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRepository;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService.AccessibleCatalog;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeAiExplanation;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeConfig;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeEvidence;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeNote;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeOccurrence;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeRecommendation;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeResolutionHistory;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewItem;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewSchedule;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewSession;
import com.ngoquanghieu.itlearning.mistake.entity.StudentMistake;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeAiExplanationRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeCategoryRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeConfigRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeEvidenceRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeNoteRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeOccurrenceRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeRecommendationRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeResolutionHistoryRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeReviewItemRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeReviewScheduleRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeReviewSessionRepository;
import com.ngoquanghieu.itlearning.mistake.repository.StudentMistakeRepository;

@Service
@RequiredArgsConstructor
@Slf4j
public class MistakeService {

    private final MistakeAnalysisEngineService engineService;
    private final MistakeAiClientService aiClientService;
    private final StudentAnalyticsCollectorService analyticsCollector;

    private final MistakeCategoryRepository categoryRepository;
    private final StudentMistakeRepository mistakeRepository;
    private final MistakeOccurrenceRepository occurrenceRepository;
    private final MistakeEvidenceRepository evidenceRepository;
    private final MistakeAiExplanationRepository aiExplanationRepository;
    private final MistakeNoteRepository noteRepository;
    private final MistakeRecommendationRepository recommendationRepository;
    private final MistakeReviewSessionRepository sessionRepository;
    private final MistakeReviewItemRepository reviewItemRepository;
    private final MistakeResolutionHistoryRepository resolutionHistoryRepository;
    private final MistakeReviewScheduleRepository scheduleRepository;
    private final MistakeConfigRepository configRepository;

    private final BankQuestionRepository bankQuestionRepository;
    private final CompetencyMappingRepository competencyMappingRepository;
    private final CompetencyRepository competencyRepository;
    private final LearningPathRepository learningPathRepository;
    private final LearningPathRecommendationRepository lpRecommendationRepository;

    private final UserRepository userRepository;
    private final CourseRepository courseRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final OnlineClassroomRepository classroomRepository;
    private final ClassroomAttendanceRepository classroomAttendanceRepository;
    private final ExamAttemptRepository examAttemptRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // ==================== STUDENT: DASHBOARD & LIST (PAGINATED) ====================

    @Transactional
    public Map<String, Object> getStudentDashboard(Long userId, String domain, Long competencyId,
                                                   String status, String priority, String search,
                                                   boolean includeHidden, int page, int size) {
        return getStudentDashboard(userId, domain, null, null, competencyId, status, priority, search, null, false, includeHidden, page, size);
    }

    @Transactional
    public Map<String, Object> getStudentDashboard(Long userId, String domain, String subjectName,
                                                   String mistakeType, Long competencyId,
                                                   String status, String priority, String search,
                                                   String sortBy, boolean excludeCoding,
                                                   boolean includeHidden, int page, int size) {
        engineService.syncMistakesForUser(userId);

        List<StudentMistake> all = mistakeRepository.findByUserIdOrderByLastOccurredAtDesc(userId).stream()
                .filter(m -> !excludeCoding || !"CODING".equalsIgnoreCase(m.getDomain()))
                .toList();
        long totalGroups = all.stream().filter(m -> !"INVALIDATED".equals(m.getStatus())).count();
        long unresolved = all.stream().filter(m -> "UNRESOLVED".equals(m.getStatus()) || "REOPENED".equals(m.getStatus())).count();
        long reviewing = all.stream().filter(m -> "REVIEWING".equals(m.getStatus())).count();
        long resolved = all.stream().filter(m -> "RESOLVED".equals(m.getStatus())).count();

        List<String> subjects = all.stream()
                .filter(m -> !"INVALIDATED".equals(m.getStatus()))
                .map(StudentMistake::getSubjectName)
                .filter(s -> s != null && !s.isBlank())
                .distinct()
                .sorted()
                .toList();

        Comparator<StudentMistake> comparator;
        if ("OCCURRENCE_DESC".equalsIgnoreCase(sortBy)) {
            comparator = Comparator.comparing(StudentMistake::getOccurrenceCount, Comparator.nullsLast(Comparator.reverseOrder()))
                    .thenComparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.reverseOrder()));
        } else if ("RECENT".equalsIgnoreCase(sortBy)) {
            comparator = Comparator.comparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.reverseOrder()));
        } else if ("OLDEST".equalsIgnoreCase(sortBy)) {
            comparator = Comparator.comparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.naturalOrder()));
        } else {
            comparator = Comparator.comparing(StudentMistake::getPriorityScore, Comparator.nullsLast(Comparator.reverseOrder()))
                    .thenComparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.reverseOrder()));
        }

        String qLower = search != null ? search.trim().toLowerCase(Locale.ROOT) : "";
        List<StudentMistake> filtered = all.stream()
                .filter(m -> includeHidden || !Boolean.TRUE.equals(m.getHiddenFromMain()))
                .filter(m -> !"INVALIDATED".equals(m.getStatus()))
                .filter(m -> domain == null || domain.isBlank() || "ALL".equalsIgnoreCase(domain) || domain.equalsIgnoreCase(m.getDomain()))
                .filter(m -> subjectName == null || subjectName.isBlank() || "ALL".equalsIgnoreCase(subjectName)
                        || subjectName.equalsIgnoreCase(m.getSubjectName()))
                .filter(m -> mistakeType == null || mistakeType.isBlank() || "ALL".equalsIgnoreCase(mistakeType)
                        || mistakeType.equalsIgnoreCase(m.getMistakeType()))
                .filter(m -> competencyId == null || Objects.equals(m.getCompetencyId(), competencyId))
                .filter(m -> {
                    if (status == null || status.isBlank() || "ALL".equalsIgnoreCase(status)) return true;
                    if ("UNRESOLVED".equalsIgnoreCase(status)) {
                        return "UNRESOLVED".equalsIgnoreCase(m.getStatus()) || "REOPENED".equalsIgnoreCase(m.getStatus());
                    }
                    return status.equalsIgnoreCase(m.getStatus());
                })
                .filter(m -> priority == null || priority.isBlank() || "ALL".equalsIgnoreCase(priority) || priority.equalsIgnoreCase(m.getPriority()))
                .filter(m -> qLower.isEmpty()
                        || (m.getTitle() != null && m.getTitle().toLowerCase(Locale.ROOT).contains(qLower))
                        || (m.getShortDescription() != null && m.getShortDescription().toLowerCase(Locale.ROOT).contains(qLower))
                        || (m.getSubjectName() != null && m.getSubjectName().toLowerCase(Locale.ROOT).contains(qLower)))
                .sorted(comparator)
                .toList();

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(50, size));
        int fromIdx = Math.min(safePage * safeSize, filtered.size());
        int toIdx = Math.min(fromIdx + safeSize, filtered.size());
        List<StudentMistake> pageItems = filtered.subList(fromIdx, toIdx);

        List<MistakeReviewSchedule> dueSchedules = scheduleRepository
                .findByUserIdAndNextReviewAtLessThanEqualOrderByNextReviewAtAsc(userId, LocalDateTime.now());
        List<MistakeReviewSession> recentSessions = sessionRepository.findByUserIdOrderByStartedAtDesc(userId)
                .stream().limit(10).toList();

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("stats", Map.of(
                "totalGroups", totalGroups,
                "unresolvedCount", unresolved,
                "reviewingCount", reviewing,
                "resolvedCount", resolved,
                "dueReviewCount", dueSchedules.size()
        ));
        out.put("mistakes", pageItems);
        out.put("subjects", subjects);
        out.put("totalElements", filtered.size());
        out.put("page", safePage);
        out.put("size", safeSize);
        out.put("dueSchedules", dueSchedules);
        out.put("recentSessions", recentSessions);
        out.put("competencies", competencyRepository.findByParentIdIsNullAndActiveTrueOrderByDisplayOrderAscIdAsc());
        return out;
    }

    public Map<String, Object> getMistakeDetail(Long userId, Long mistakeId) {
        StudentMistake m = requireOwnedMistake(userId, mistakeId);
        List<MistakeEvidence> evidences = evidenceRepository.findByMistakeIdOrderByCreatedAtDesc(mistakeId).stream()
                .map(this::sanitizeEvidenceForViewer)
                .toList();
        List<MistakeOccurrence> occurrences = occurrenceRepository.findByMistakeIdOrderByOccurredAtDesc(mistakeId);
        List<MistakeResolutionHistory> resolutionHistory = resolutionHistoryRepository.findByMistakeIdOrderByRecordedAtDesc(mistakeId);
        List<MistakeNote> notes = noteRepository.findByMistakeIdAndUserIdOrderByUpdatedAtDesc(mistakeId, userId);
        MistakeAiExplanation aiExp = aiExplanationRepository.findFirstByMistakeIdOrderByCreatedAtDesc(mistakeId).orElse(null);
        List<MistakeRecommendation> recs = recommendationRepository.findByMistakeIdOrderByCreatedAtDesc(mistakeId);
        MistakeReviewSchedule schedule = scheduleRepository.findByMistakeId(mistakeId).orElse(null);

        Map<String, Object> questionDetail = buildQuestionDetailFromEvidences(evidences);

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("mistake", m);
        out.put("evidences", evidences);
        out.put("questionDetail", questionDetail);
        out.put("occurrences", occurrences);
        out.put("resolutionHistory", resolutionHistory);
        out.put("notes", notes);
        out.put("aiExplanation", aiExp);
        out.put("recommendations", recs);
        out.put("schedule", schedule);
        return out;
    }

    private Map<String, Object> buildQuestionDetailFromEvidences(List<MistakeEvidence> evidences) {
        if (evidences == null || evidences.isEmpty()) return null;
        MistakeEvidence latest = evidences.stream()
                .filter(e -> e.getQuestionId() != null)
                .findFirst()
                .orElse(null);
        if (latest == null || latest.getQuestionId() == null) return null;

        Optional<BankQuestion> qOpt = bankQuestionRepository.findById(latest.getQuestionId());
        if (qOpt.isEmpty()) return null;
        BankQuestion q = qOpt.get();
        boolean disclosed = !Boolean.FALSE.equals(latest.getAnswerDisclosed());

        Set<Long> selectedIds = new LinkedHashSet<>();
        if (latest.getSelectedAnswer() != null) {
            for (String part : latest.getSelectedAnswer().split(",")) {
                Long oid = toLongOrNull(part);
                if (oid != null) selectedIds.add(oid);
            }
        }

        List<Map<String, Object>> optionRows = new ArrayList<>();
        List<String> selectedTexts = new ArrayList<>();
        List<String> correctTexts = new ArrayList<>();
        if (q.getOptions() != null) {
            for (int i = 0; i < q.getOptions().size(); i++) {
                QuestionOption opt = q.getOptions().get(i);
                String letter = String.valueOf((char) ('A' + i));
                boolean isSel = opt.getId() != null && selectedIds.contains(opt.getId());
                boolean isCorr = Boolean.TRUE.equals(opt.getIsCorrect());
                if (isSel && opt.getContent() != null) selectedTexts.add(letter + ". " + opt.getContent());
                if (disclosed && isCorr && opt.getContent() != null) correctTexts.add(letter + ". " + opt.getContent());

                Map<String, Object> optMap = new LinkedHashMap<>();
                optMap.put("id", opt.getId());
                optMap.put("letter", letter);
                optMap.put("content", opt.getContent());
                optMap.put("selected", isSel);
                if (disclosed) optMap.put("isCorrect", isCorr);
                optionRows.add(optMap);
            }
        }

        String selectedDisplay = !selectedTexts.isEmpty()
                ? String.join("; ", selectedTexts)
                : nonBlank(latest.getSelectedAnswer(), "Chưa chọn đáp án");
        String correctDisplay = !disclosed
                ? "[Chưa công bố đáp án]"
                : (!correctTexts.isEmpty() ? String.join("; ", correctTexts) : nonBlank(latest.getCorrectAnswer(), ""));

        Map<String, Object> qd = new LinkedHashMap<>();
        qd.put("questionId", q.getId());
        qd.put("questionType", q.getType());
        qd.put("content", q.getContent());
        qd.put("subjectId", q.getSubject() != null ? q.getSubject().getId() : null);
        qd.put("subjectName", q.getSubject() != null ? q.getSubject().getName() : null);
        qd.put("topicId", q.getTopic() != null ? q.getTopic().getId() : null);
        qd.put("topicName", q.getTopic() != null ? q.getTopic().getName() : null);
        qd.put("options", optionRows);
        qd.put("selectedOptionIds", new ArrayList<>(selectedIds));
        qd.put("selectedAnswerText", selectedDisplay);
        qd.put("correctAnswerText", correctDisplay);
        qd.put("answerDisclosed", disclosed);
        qd.put("officialExplanation", disclosed ? q.getExplanation() : null);
        return qd;
    }

    @Transactional
    public MistakeNote addNote(Long userId, Long mistakeId, String content) {
        requireOwnedMistake(userId, mistakeId);
        if (content == null || content.isBlank()) throw new IllegalArgumentException("Nội dung ghi chú không được trống.");
        MistakeNote n = new MistakeNote();
        n.setMistakeId(mistakeId);
        n.setUserId(userId);
        n.setContent(content.trim());
        return noteRepository.save(n);
    }

    @Transactional
    public StudentMistake toggleHideOrPin(Long userId, Long mistakeId, Boolean hidden, Boolean pinned) {
        StudentMistake m = requireOwnedMistake(userId, mistakeId);
        // Không cho phép tự chuyển sang RESOLVED qua API toggle!
        if (hidden != null) m.setHiddenFromMain(hidden);
        if (pinned != null) m.setPinnedForReview(pinned);
        return mistakeRepository.save(m);
    }

    @Transactional
    public MistakeReviewSchedule updateScheduleNotification(Long userId, Long mistakeId, boolean enabled) {
        requireOwnedMistake(userId, mistakeId);
        MistakeReviewSchedule sch = scheduleRepository.findByMistakeId(mistakeId)
                .orElseThrow(() -> new IllegalArgumentException("Chưa có lịch ôn tập cho lỗi này."));
        sch.setNotificationsEnabled(enabled);
        sch.setUpdatedAt(LocalDateTime.now());
        return scheduleRepository.save(sch);
    }

    // ==================== LLM + RAG EXPLANATION ====================

    @Transactional
    public MistakeAiExplanation explainMistakeWithAi(Long userId, Long mistakeId) {
        StudentMistake m = requireOwnedMistake(userId, mistakeId);
        List<MistakeEvidence> rawEvidences = evidenceRepository.findByMistakeIdOrderByCreatedAtDesc(mistakeId);
        boolean answerDisclosed = rawEvidences.stream().allMatch(e -> !Boolean.FALSE.equals(e.getAnswerDisclosed()));

        AccessibleCatalog catalog = analyticsCollector.collectAccessibleCatalog(userId);
        Map<String, Object> qDetail = buildQuestionDetailFromEvidences(rawEvidences);
        List<Map<String, Object>> evPayload = rawEvidences.stream().limit(3).map(e -> {
            Map<String, Object> row = new LinkedHashMap<>();
            row.put("sourceType", e.getSourceType());
            row.put("questionId", e.getQuestionId());
            row.put("questionContent", e.getQuestionContent());
            row.put("selectedAnswer", qDetail != null && Objects.equals(qDetail.get("questionId"), e.getQuestionId())
                    ? qDetail.get("selectedAnswerText") : e.getSelectedAnswer());
            if (Boolean.TRUE.equals(e.getAnswerDisclosed())) {
                row.put("correctAnswer", qDetail != null && Objects.equals(qDetail.get("questionId"), e.getQuestionId())
                        ? qDetail.get("correctAnswerText") : e.getCorrectAnswer());
            }
            row.put("criterionName", e.getCriterionName());
            row.put("expectedValue", e.getExpectedValue());
            row.put("actualValue", e.getActualValue());
            row.put("codeLanguage", e.getCodeLanguage());
            row.put("submittedCode", e.getSubmittedCode());
            row.put("sanitizedErrorMessage", e.getSanitizedErrorMessage());
            row.put("failedPublicTestCase", e.getFailedPublicTestCase());
            return row;
        }).toList();

        Map<String, Object> mistakeMeta = new LinkedHashMap<>();
        mistakeMeta.put("title", m.getTitle());
        mistakeMeta.put("domain", m.getDomain());
        mistakeMeta.put("mistakeType", m.getMistakeType() != null ? m.getMistakeType() : "");
        mistakeMeta.put("subjectName", m.getSubjectName() != null ? m.getSubjectName() : "");
        mistakeMeta.put("occurrenceCount", m.getOccurrenceCount());
        mistakeMeta.put("shortDescription", m.getShortDescription() != null ? m.getShortDescription() : "");
        if (qDetail != null) {
            mistakeMeta.put("questionId", qDetail.get("questionId"));
            mistakeMeta.put("subjectId", qDetail.get("subjectId"));
            mistakeMeta.put("topicId", qDetail.get("topicId"));
        }

        Map<String, Object> payload = new LinkedHashMap<>();
        payload.put("mistake", mistakeMeta);
        payload.put("answerDisclosed", answerDisclosed);
        payload.put("evidences", evPayload);
        payload.put("accessibleCatalog", catalog.toPromptCatalog());

        Map<String, Object> aiResp = aiClientService.explainMistake(payload);
        MistakeAiExplanation exp = new MistakeAiExplanation();
        exp.setMistakeId(mistakeId);
        exp.setRagSourcesCount(toInt(aiResp.get("ragSourcesCount"), 0));

        if (Boolean.TRUE.equals(aiResp.get("success"))) {
            exp.setIsFallback(false);
            exp.setEvidenceSufficient(!Boolean.FALSE.equals(aiResp.get("evidenceSufficient")));
            exp.setSummaryText(str(aiResp.get("summaryText")));
            exp.setVerifiedCause(str(aiResp.get("verifiedCause")));
            exp.setAiHypothesis(str(aiResp.get("aiHypothesis")));
            exp.setKnowledgeToReinforce(str(aiResp.get("knowledgeToReinforce")));
            exp.setRemediationGuide(str(aiResp.get("remediationGuide")));
            exp.setExampleText(str(aiResp.get("exampleText")));
            exp.setRelatedLessonsJson(toJson(filterValidLessons(aiResp.get("relatedLessons"), catalog)));
            exp.setRelatedPracticesJson(toJson(filterValidPractices(aiResp.get("relatedPractices"), catalog)));
        } else {
            exp.setIsFallback(true);
            exp.setEvidenceSufficient(!rawEvidences.isEmpty());
            exp.setSummaryText("Dịch vụ AI tạm thời gián đoạn. Dưới đây là tóm tắt lỗi dựa trên bằng chứng chấm điểm thực tế: "
                    + (m.getShortDescription() != null ? m.getShortDescription() : m.getTitle()));
            exp.setVerifiedCause(m.getShortDescription());
            exp.setAiHypothesis("");
            exp.setKnowledgeToReinforce(m.getTitle());
            exp.setRemediationGuide("Hãy xem lại phần bằng chứng lỗi sai và thực hành lại bài tập tương đương.");
            exp.setRelatedLessonsJson("[]");
            exp.setRelatedPracticesJson("[]");
        }
        return aiExplanationRepository.save(exp);
    }

    // ==================== SMART REVIEW SESSIONS & RESOLUTION VERIFICATION ====================

    @Transactional
    public Map<String, Object> createReviewSession(Long userId, Map<String, Object> req) {
        String filterDomain = req != null ? str(req.get("domain")) : null;
        String filterSubject = req != null ? str(req.get("subjectName")) : null;
        String mode = req != null ? nonBlank(str(req.get("mode")), "COMPREHENSIVE").toUpperCase(Locale.ROOT) : "COMPREHENSIVE";
        Long filterCompId = req != null ? toLongOrNull(req.get("competencyId")) : null;
        Long singleMistakeId = req != null ? toLongOrNull(req.get("mistakeId")) : null;
        boolean mobileOnly = req != null && Boolean.TRUE.equals(req.get("mobileOnly"));
        Object rawCount = req != null ? req.get("count") : null;
        int targetCount = (rawCount != null && "ALL".equalsIgnoreCase(String.valueOf(rawCount)))
                ? 100
                : Math.max(1, Math.min(100, req != null ? toInt(rawCount, 5) : 5));

        Comparator<StudentMistake> order = switch (mode) {
            case "HIGH_FREQUENCY" -> Comparator.comparing(StudentMistake::getOccurrenceCount, Comparator.nullsLast(Comparator.reverseOrder()))
                    .thenComparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.reverseOrder()));
            case "RECENT" -> Comparator.comparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.reverseOrder()));
            default -> Comparator.comparing(StudentMistake::getPriorityScore, Comparator.nullsLast(Comparator.reverseOrder()))
                    .thenComparing(StudentMistake::getLastOccurredAt, Comparator.nullsLast(Comparator.reverseOrder()));
        };

        List<StudentMistake> pool = singleMistakeId != null
                ? List.of(requireOwnedMistake(userId, singleMistakeId))
                : mistakeRepository.findByUserIdAndStatusInOrderByPriorityScoreDescLastOccurredAtDesc(
                        userId, List.of("UNRESOLVED", "REOPENED", "REVIEWING"));

        List<StudentMistake> candidates = pool.stream()
                .filter(m -> singleMistakeId != null || (!mobileOnly || ("THEORY".equalsIgnoreCase(m.getDomain()) || "THEORY_MCQ".equalsIgnoreCase(m.getMistakeType()))))
                .filter(m -> filterDomain == null || filterDomain.isBlank() || "ALL".equalsIgnoreCase(filterDomain) || filterDomain.equalsIgnoreCase(m.getDomain()))
                .filter(m -> filterSubject == null || filterSubject.isBlank() || "ALL".equalsIgnoreCase(filterSubject) || filterSubject.equalsIgnoreCase(m.getSubjectName()))
                .filter(m -> filterCompId == null || Objects.equals(m.getCompetencyId(), filterCompId))
                .sorted(order)
                .toList();

        if (candidates.isEmpty()) {
            throw new IllegalStateException("Hiện không có lỗi sai trắc nghiệm phù hợp để ôn tập theo bộ lọc đã chọn.");
        }

        MistakeReviewSession session = new MistakeReviewSession();
        session.setUserId(userId);
        session.setTitle(singleMistakeId != null
                ? "Làm lại câu hỏi: " + candidates.get(0).getTitle()
                : "Phiên ôn tập lỗi sai (" + candidates.size() + " nhóm lỗi)");
        session.setFilterDomain(filterDomain);
        session.setFilterCompetencyId(filterCompId);
        session.setTargetCount(targetCount);
        session.setEstimatedMinutes(Math.min(candidates.size(), targetCount) * 2);
        session.setStatus("IN_PROGRESS");
        session = sessionRepository.save(session);

        List<MistakeReviewItem> items = new ArrayList<>();
        List<BankQuestion> allQuestions = bankQuestionRepository.findAll();

        for (StudentMistake m : candidates) {
            if (items.size() >= targetCount) break;

            // Transition UNRESOLVED/REOPENED -> REVIEWING
            if (!"REVIEWING".equalsIgnoreCase(m.getStatus())) {
                String prev = m.getStatus();
                m.setStatus("REVIEWING");
                engineService.saveResolutionHistory(m.getId(), userId, prev, "REVIEWING",
                        "Bắt đầu phiên ôn tập #" + session.getId(), "SESSION:" + session.getId());
            }
            m.setReviewCount((m.getReviewCount() != null ? m.getReviewCount() : 0) + 1);
            mistakeRepository.save(m);

            // Pick direct evidence question first when retrying a specific mistake, or equivalent bank questions
            List<BankQuestion> matched = findEquivalentQuestions(m, allQuestions, singleMistakeId != null);
            for (BankQuestion q : matched) {
                if (items.size() >= targetCount) break;
                MistakeReviewItem ri = new MistakeReviewItem();
                ri.setSessionId(session.getId());
                ri.setMistakeId(m.getId());
                ri.setItemType("QUIZ");
                ri.setQuestionId(q.getId());
                ri.setTitle(m.getTitle());
                ri.setPromptSnapshot(q.getContent());
                ri.setOptionsJson(serializeOptions(q));
                items.add(reviewItemRepository.save(ri));
            }
        }

        if (items.isEmpty()) {
            // Fallback: use evidence question if bank had no other equivalent questions
            for (StudentMistake m : candidates) {
                if (items.size() >= targetCount) break;
                List<MistakeEvidence> evs = evidenceRepository.findByMistakeIdOrderByCreatedAtDesc(m.getId());
                MistakeReviewItem ri = new MistakeReviewItem();
                ri.setSessionId(session.getId());
                ri.setMistakeId(m.getId());
                ri.setItemType("THEORY".equals(m.getDomain()) ? "QUIZ" : ("CODING".equals(m.getDomain()) ? "CODING_PRACTICE" : "OFFICE_PRACTICE"));
                ri.setTitle(m.getTitle());
                ri.setPromptSnapshot(evs.isEmpty() ? m.getShortDescription() : nonBlank(evs.get(0).getQuestionContent(), m.getShortDescription()));
                items.add(reviewItemRepository.save(ri));
            }
        }

        session.setTotalItems(items.size());
        session = sessionRepository.save(session);
        return Map.of("session", session, "items", items);
    }

    @Transactional
    public Map<String, Object> submitReviewSession(Long userId, Long sessionId, Map<Long, String> answersByItemId) {
        MistakeReviewSession session = sessionRepository.findById(sessionId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy phiên ôn tập."));
        if (!Objects.equals(session.getUserId(), userId)) {
            throw new AccessDeniedException("Bạn không có quyền nộp phiên ôn tập của người khác.");
        }
        if ("COMPLETED".equalsIgnoreCase(session.getStatus())) {
            return Map.of("session", session, "items", reviewItemRepository.findBySessionIdOrderByIdAsc(sessionId));
        }

        List<MistakeReviewItem> items = reviewItemRepository.findBySessionIdOrderByIdAsc(sessionId);
        int correctCount = 0;
        int resolvedCount = 0;

        for (MistakeReviewItem item : items) {
            String ans = answersByItemId != null ? answersByItemId.get(item.getId()) : null;
            item.setSubmittedAnswer(ans);
            boolean ok = evaluateReviewAnswer(item, ans);
            item.setIsCorrect(ok);
            item.setScore(ok ? BigDecimal.TEN : BigDecimal.ZERO);
            item.setCompletedAt(LocalDateTime.now());
            reviewItemRepository.save(item);
            if (ok) correctCount++;

            StudentMistake m = mistakeRepository.findById(item.getMistakeId()).orElse(null);
            if (m != null) {
                boolean becameResolved = applyReviewOutcomeToMistake(m, ok, "SESSION:" + sessionId);
                if (becameResolved) resolvedCount++;
            }
        }

        session.setCorrectItems(correctCount);
        session.setResolvedMistakesCount(resolvedCount);
        session.setStatus("COMPLETED");
        session.setCompletedAt(LocalDateTime.now());
        sessionRepository.save(session);

        List<Map<String, Object>> itemFeedbacks = items.stream().map(it -> {
            Map<String, Object> fb = new LinkedHashMap<>();
            fb.put("itemId", it.getId());
            fb.put("mistakeId", it.getMistakeId());
            fb.put("isCorrect", it.getIsCorrect());
            fb.put("submittedAnswer", it.getSubmittedAnswer());
            if (it.getQuestionId() != null) {
                bankQuestionRepository.findById(it.getQuestionId()).ifPresent(q -> {
                    String corr = q.getCorrectTextAnswer() != null && !q.getCorrectTextAnswer().isBlank()
                            ? q.getCorrectTextAnswer()
                            : q.getOptions().stream()
                                    .filter(o -> Boolean.TRUE.equals(o.getIsCorrect()))
                                    .map(QuestionOption::getContent)
                                    .collect(Collectors.joining("; "));
                    fb.put("correctAnswer", corr);
                    fb.put("explanation", q.getExplanation());
                });
            }
            return fb;
        }).toList();

        return Map.of("session", session, "items", items, "itemFeedbacks", itemFeedbacks);
    }

    /**
     * Điều kiện xác nhận đã khắc phục: đạt streak tối thiểu (mặc định 2 bài đúng liên tiếp),
     * đồng thời cập nhật lịch ôn tập ngắt quãng (1, 3, 7, 14, 30 ngày).
     */
    @Transactional
    public boolean applyReviewOutcomeToMistake(StudentMistake m, boolean passed, String evidenceRef) {
        MistakeConfig cfg = engineService.getConfig(m.getDomain());
        int requiredStreak = cfg.getRequiredCorrectStreak() != null ? cfg.getRequiredCorrectStreak() : 2;
        List<Integer> intervals = engineService.parseIntervals(cfg.getSpacedIntervalsCsv());
        MistakeReviewSchedule sch = scheduleRepository.findByMistakeId(m.getId()).orElseGet(() -> {
            MistakeReviewSchedule s = new MistakeReviewSchedule();
            s.setMistakeId(m.getId());
            s.setUserId(m.getUserId());
            return s;
        });

        boolean becameResolved = false;
        String prevStatus = m.getStatus();

        if (passed) {
            int newStreak = (m.getCorrectReviewStreak() != null ? m.getCorrectReviewStreak() : 0) + 1;
            m.setCorrectReviewStreak(newStreak);
            if (newStreak >= requiredStreak && !"RESOLVED".equalsIgnoreCase(prevStatus)) {
                m.setStatus("RESOLVED");
                m.setResolvedAt(LocalDateTime.now());
                becameResolved = true;
                engineService.saveResolutionHistory(m.getId(), m.getUserId(), prevStatus, "RESOLVED",
                        "Đạt điều kiện kiểm tra lại (" + newStreak + "/" + requiredStreak + " lần đúng).", evidenceRef);
            }
            int nextStep = Math.min(intervals.size() - 1, (sch.getStepIndex() != null ? sch.getStepIndex() : 0) + 1);
            sch.setStepIndex(nextStep);
            sch.setIntervalDays(intervals.get(nextStep));
            sch.setNextReviewAt(LocalDateTime.now().plusDays(intervals.get(nextStep)));
        } else {
            m.setCorrectReviewStreak(0);
            m.setOccurrenceCount((m.getOccurrenceCount() != null ? m.getOccurrenceCount() : 0) + 1);
            m.setLastOccurredAt(LocalDateTime.now());
            engineService.updatePriority(m, cfg);
            if ("RESOLVED".equalsIgnoreCase(prevStatus)) {
                m.setStatus("REOPENED");
                engineService.saveResolutionHistory(m.getId(), m.getUserId(), prevStatus, "REOPENED",
                        "Trả lời sai trong phiên ôn tập.", evidenceRef);
            } else if (!"UNRESOLVED".equalsIgnoreCase(prevStatus)) {
                m.setStatus("UNRESOLVED");
            }
            sch.setStepIndex(0);
            sch.setIntervalDays(intervals.get(0));
            sch.setNextReviewAt(LocalDateTime.now().plusDays(intervals.get(0)));
        }

        sch.setUpdatedAt(LocalDateTime.now());
        scheduleRepository.save(sch);
        mistakeRepository.save(m);
        return becameResolved;
    }

    @Transactional
    public Map<String, Object> pushMistakeToLearningPath(Long userId, Long mistakeId) {
        StudentMistake m = requireOwnedMistake(userId, mistakeId);
        Optional<LearningPath> pathOpt = learningPathRepository.findFirstByUserIdOrderByUpdatedAtDesc(userId);
        if (pathOpt.isEmpty()) {
            return Map.of("success", false, "message", "Bạn chưa có lộ trình học tập. Hãy tạo lộ trình trước.");
        }
        LearningPathRecommendation rec = new LearningPathRecommendation();
        rec.setUserId(userId);
        rec.setPathId(pathOpt.get().getId());
        rec.setTriggerEvent("MISTAKE_NOTEBOOK");
        rec.setRecommendationType("REMEDIAL");
        rec.setTitle("Khắc phục lỗi: " + m.getTitle());
        rec.setReason("Lỗi '" + m.getTitle() + "' đã xuất hiện " + m.getOccurrenceCount() + " lần. Đề xuất ôn tập củng cố.");
        rec.setRequiresConfirmation(true);
        rec.setStatus("PENDING");
        lpRecommendationRepository.save(rec);
        return Map.of("success", true, "message", "Đã gửi đề xuất ôn tập lỗi sai vào Lộ trình học tập (chờ bạn xác nhận).");
    }

    // ==================== INSTRUCTOR (SCOPED) & ADMIN ====================

    public Map<String, Object> getInstructorOverview(Long instructorId, Long courseId, Long classroomId) {
        Set<Long> scopedStudentIds = resolveInstructorStudentIds(instructorId, courseId, classroomId);
        List<User> students = scopedStudentIds.isEmpty() ? List.of() : userRepository.findAllById(scopedStudentIds);

        long totalMistakeOccurrences = 0;
        long totalGroups = 0;
        long resolvedGroups = 0;
        long reopenedGroups = 0;
        long studentsWithMistakes = 0;
        Map<String, Integer> topConcepts = new LinkedHashMap<>();
        List<Map<String, Object>> studentRows = new ArrayList<>();

        for (User st : students) {
            List<StudentMistake> list = mistakeRepository.findByUserIdOrderByLastOccurredAtDesc(st.getId()).stream()
                    .filter(m -> !"INVALIDATED".equals(m.getStatus())).toList();
            if (!list.isEmpty()) studentsWithMistakes++;
            long unresolved = list.stream().filter(m -> "UNRESOLVED".equals(m.getStatus()) || "REOPENED".equals(m.getStatus())).count();
            long res = list.stream().filter(m -> "RESOLVED".equals(m.getStatus())).count();
            long reop = list.stream().filter(m -> "REOPENED".equals(m.getStatus())).count();
            long occSum = list.stream().mapToLong(m -> m.getOccurrenceCount() != null ? m.getOccurrenceCount() : 0).sum();

            totalGroups += list.size();
            resolvedGroups += res;
            reopenedGroups += reop;
            totalMistakeOccurrences += occSum;

            for (StudentMistake m : list) {
                topConcepts.merge(m.getTitle(), m.getOccurrenceCount() != null ? m.getOccurrenceCount() : 1, Integer::sum);
            }

            Map<String, Object> row = new LinkedHashMap<>();
            row.put("studentId", st.getId());
            row.put("fullName", st.getFullName());
            row.put("email", st.getEmail());
            row.put("totalMistakeGroups", list.size());
            row.put("unresolvedCount", unresolved);
            row.put("resolvedCount", res);
            studentRows.add(row);
        }

        double resolvedRate = totalGroups == 0 ? 0.0 : Math.round(resolvedGroups * 1000.0 / totalGroups) / 10.0;
        double reopenRate = totalGroups == 0 ? 0.0 : Math.round(reopenedGroups * 1000.0 / totalGroups) / 10.0;

        Map<String, Object> out = new LinkedHashMap<>();
        out.put("totalStudents", students.size());
        out.put("studentsWithData", studentsWithMistakes);
        out.put("totalMistakeOccurrences", totalMistakeOccurrences);
        out.put("resolvedRate", resolvedRate);
        out.put("reopenRate", reopenRate);
        out.put("topMistakes", topConcepts);
        out.put("students", studentRows);
        out.put("courses", courseRepository.findAll().stream().filter(c -> Objects.equals(c.getInstructorId(), instructorId)).toList());
        out.put("classrooms", classroomRepository.findAll().stream().filter(cl -> Objects.equals(cl.getCreatedByUserId(), instructorId)).toList());
        return out;
    }

    public Map<String, Object> getInstructorStudentMistakes(Long instructorId, Long studentId) {
        if (!resolveInstructorStudentIds(instructorId, null, null).contains(studentId)) {
            throw new AccessDeniedException("Học viên không thuộc lớp học hoặc khóa học bạn phụ trách.");
        }
        User st = userRepository.findById(studentId).orElseThrow(() -> new IllegalArgumentException("Không tìm thấy học viên."));
        return Map.of(
                "student", Map.of("id", st.getId(), "fullName", st.getFullName(), "email", st.getEmail()),
                "mistakes", mistakeRepository.findByUserIdOrderByLastOccurredAtDesc(studentId)
        );
    }

    @Transactional
    public MistakeRecommendation instructorRecommend(Long instructorId, Long studentId, Map<String, Object> req) {
        if (!resolveInstructorStudentIds(instructorId, null, null).contains(studentId)) {
            throw new AccessDeniedException("Học viên không thuộc phạm vi phụ trách.");
        }
        MistakeRecommendation rec = new MistakeRecommendation();
        rec.setUserId(studentId);
        rec.setMistakeId(toLongOrNull(req.get("mistakeId")));
        rec.setLessonId(toLongOrNull(req.get("lessonId")));
        rec.setPracticeTaskId(toLongOrNull(req.get("practiceTaskId")));
        rec.setTitle(nonBlank(str(req.get("title")), "Bài tập khắc phục lỗi từ giảng viên"));
        rec.setReason(nonBlank(str(req.get("reason")), "Giảng viên đề xuất ôn tập khắc phục lỗi."));
        rec.setSource("INSTRUCTOR");
        rec.setCreatedByInstructorId(instructorId);
        return recommendationRepository.save(rec);
    }

    public Map<String, Object> getAdminOverview() {
        List<StudentMistake> all = mistakeRepository.findAll();
        long unresolved = all.stream().filter(m -> "UNRESOLVED".equals(m.getStatus()) || "REOPENED".equals(m.getStatus())).count();
        long resolved = all.stream().filter(m -> "RESOLVED".equals(m.getStatus())).count();
        return Map.of(
                "totalMistakes", all.size(),
                "unresolvedCount", unresolved,
                "resolvedCount", resolved,
                "categories", categoryRepository.findAllByOrderByDisplayOrderAscIdAsc(),
                "configs", configRepository.findAll()
        );
    }

    @Transactional
    public MistakeConfig updateConfig(Long adminId, Map<String, Object> req) {
        String domain = nonBlank(str(req.get("domain")), "DEFAULT").toUpperCase(Locale.ROOT);
        MistakeConfig cfg = configRepository.findByDomain(domain).orElseGet(MistakeConfig::new);
        cfg.setDomain(domain);
        if (req.containsKey("requiredCorrectStreak")) cfg.setRequiredCorrectStreak(Math.max(1, toInt(req.get("requiredCorrectStreak"), 2)));
        if (req.containsKey("spacedIntervalsCsv")) cfg.setSpacedIntervalsCsv(nonBlank(str(req.get("spacedIntervalsCsv")), "1,3,7,14,30"));
        if (req.containsKey("highPriorityMinOccurrences")) cfg.setHighPriorityMinOccurrences(Math.max(2, toInt(req.get("highPriorityMinOccurrences"), 3)));
        if (req.containsKey("mediumPriorityMinOccurrences")) cfg.setMediumPriorityMinOccurrences(Math.max(1, toInt(req.get("mediumPriorityMinOccurrences"), 2)));
        if (req.containsKey("notificationsEnabled")) cfg.setNotificationsEnabled(Boolean.TRUE.equals(req.get("notificationsEnabled")));
        cfg.setUpdatedBy(adminId);
        cfg.setUpdatedAt(LocalDateTime.now());
        return configRepository.save(cfg);
    }

    // ==================== HELPERS ====================

    private StudentMistake requireOwnedMistake(Long userId, Long mistakeId) {
        StudentMistake m = mistakeRepository.findById(mistakeId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bản ghi lỗi sai."));
        if (!Objects.equals(m.getUserId(), userId)) {
            throw new AccessDeniedException("Bạn không có quyền truy cập lỗi sai của học viên khác.");
        }
        return m;
    }

    private MistakeEvidence sanitizeEvidenceForViewer(MistakeEvidence ev) {
        if (Boolean.FALSE.equals(ev.getAnswerDisclosed())) {
            MistakeEvidence copy = new MistakeEvidence();
            copy.setId(ev.getId());
            copy.setMistakeId(ev.getMistakeId());
            copy.setSourceType(ev.getSourceType());
            copy.setQuestionContent(ev.getQuestionContent());
            copy.setSelectedAnswer(ev.getSelectedAnswer());
            copy.setCorrectAnswer("[Chưa công bố đáp án]");
            copy.setAnswerDisclosed(false);
            copy.setCreatedAt(ev.getCreatedAt());
            return copy;
        }
        return ev;
    }

    private List<BankQuestion> findEquivalentQuestions(StudentMistake m, List<BankQuestion> allQuestions, boolean preferExact) {
        if (allQuestions.isEmpty()) return List.of();
        if (preferExact) {
            List<MistakeEvidence> evs = evidenceRepository.findByMistakeIdOrderByCreatedAtDesc(m.getId());
            for (MistakeEvidence ev : evs) {
                if (ev.getQuestionId() != null) {
                    Optional<BankQuestion> exact = allQuestions.stream().filter(q -> Objects.equals(q.getId(), ev.getQuestionId())).findFirst();
                    if (exact.isPresent()) return List.of(exact.get());
                }
            }
        }
        if (m.getCompetencyId() != null) {
            Set<Long> mappedQIds = competencyMappingRepository.findByCompetencyId(m.getCompetencyId()).stream()
                    .filter(mp -> "QUESTION".equalsIgnoreCase(mp.getTargetType()))
                    .map(CompetencyMapping::getTargetId)
                    .collect(Collectors.toSet());
            List<BankQuestion> matched = allQuestions.stream().filter(q -> mappedQIds.contains(q.getId())).limit(2).toList();
            if (!matched.isEmpty()) return matched;
        }
        // Fallback: match by evidence questionId or same subjectName
        List<MistakeEvidence> evs = evidenceRepository.findByMistakeIdOrderByCreatedAtDesc(m.getId());
        for (MistakeEvidence ev : evs) {
            if (ev.getQuestionId() != null) {
                Optional<BankQuestion> exact = allQuestions.stream().filter(q -> Objects.equals(q.getId(), ev.getQuestionId())).findFirst();
                if (exact.isPresent()) return List.of(exact.get());
            }
        }
        if (m.getSubjectName() != null && !m.getSubjectName().isBlank()) {
            List<BankQuestion> bySubj = allQuestions.stream()
                    .filter(q -> q.getSubject() != null && m.getSubjectName().equalsIgnoreCase(q.getSubject().getName()))
                    .limit(1).toList();
            if (!bySubj.isEmpty()) return bySubj;
        }
        return allQuestions.stream().limit(1).toList();
    }

    private boolean evaluateReviewAnswer(MistakeReviewItem item, String submitted) {
        if (submitted == null || submitted.isBlank()) return false;
        if (item.getQuestionId() != null) {
            Optional<BankQuestion> qOpt = bankQuestionRepository.findById(item.getQuestionId());
            if (qOpt.isPresent()) {
                BankQuestion q = qOpt.get();
                if (q.getCorrectTextAnswer() != null && !q.getCorrectTextAnswer().isBlank()) {
                    return q.getCorrectTextAnswer().trim().equalsIgnoreCase(submitted.trim());
                }
                List<String> correctIds = q.getOptions().stream()
                        .filter(o -> Boolean.TRUE.equals(o.getIsCorrect()))
                        .map(o -> String.valueOf(o.getId()))
                        .sorted().toList();
                List<String> pickedIds = Arrays.stream(submitted.split(","))
                        .map(String::trim).filter(s -> !s.isEmpty()).sorted().toList();
                return !correctIds.isEmpty() && correctIds.equals(pickedIds);
            }
        }
        return submitted.trim().equalsIgnoreCase("COMPLETED");
    }

    private String serializeOptions(BankQuestion q) {
        if (q.getOptions() == null) return "[]";
        List<Map<String, Object>> list = q.getOptions().stream()
                .map(o -> Map.<String, Object>of("id", o.getId(), "content", o.getContent()))
                .toList();
        return toJson(list);
    }

    private List<Map<String, Object>> filterValidLessons(Object raw, AccessibleCatalog catalog) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (!(raw instanceof List<?> list)) return out;
        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m)) continue;
            Long lid = toLongOrNull(m.get("lessonId"));
            if (lid != null && catalog.lessons().containsKey(lid)) {
                out.add(Map.of("lessonId", lid, "courseId", catalog.lessons().get(lid).getCourseId(), "title", catalog.lessons().get(lid).getTitle()));
            }
        }
        return out;
    }

    private List<Map<String, Object>> filterValidPractices(Object raw, AccessibleCatalog catalog) {
        List<Map<String, Object>> out = new ArrayList<>();
        if (!(raw instanceof List<?> list)) return out;
        for (Object o : list) {
            if (!(o instanceof Map<?, ?> m)) continue;
            Long tid = toLongOrNull(m.get("practiceTaskId"));
            Long cid = toLongOrNull(m.get("codingProblemId"));
            if (tid != null && catalog.practicalTasks().containsKey(tid)) {
                out.add(Map.of("practiceTaskId", tid, "title", catalog.practicalTasks().get(tid).getTitle()));
            } else if (cid != null && catalog.codingProblems().containsKey(cid)) {
                out.add(Map.of("codingProblemId", cid, "title", catalog.codingProblems().get(cid).getTitle()));
            }
        }
        return out;
    }

    private Set<Long> resolveInstructorStudentIds(Long instructorId, Long courseIdFilter, Long classroomIdFilter) {
        Set<Long> ids = new LinkedHashSet<>();
        courseRepository.findAll().stream()
                .filter(c -> Objects.equals(c.getInstructorId(), instructorId))
                .filter(c -> courseIdFilter == null || Objects.equals(c.getId(), courseIdFilter))
                .forEach(c -> enrollmentRepository.findByCourseId(c.getId()).forEach(e -> ids.add(e.getUserId())));
        List<Long> myClassrooms = classroomRepository.findAll().stream()
                .filter(cl -> Objects.equals(cl.getCreatedByUserId(), instructorId))
                .filter(cl -> classroomIdFilter == null || Objects.equals(cl.getId(), classroomIdFilter))
                .map(OnlineClassroom::getId).toList();
        if (!myClassrooms.isEmpty()) {
            classroomAttendanceRepository.findAll().stream()
                    .filter(att -> myClassrooms.contains(att.getClassroomId()))
                    .forEach(att -> ids.add(att.getUserId()));
        }
        if (courseIdFilter == null && classroomIdFilter == null) {
            examAttemptRepository.findAllByOrderByStartedAtDesc().stream()
                    .filter(a -> a.getExam() != null && Objects.equals(a.getExam().getCreatedBy(), instructorId))
                    .forEach(a -> ids.add(a.getStudentId()));
        }
        return ids;
    }

    private String toJson(Object obj) {
        try { return objectMapper.writeValueAsString(obj != null ? obj : List.of()); } catch (Exception e) { return "[]"; }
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
}
