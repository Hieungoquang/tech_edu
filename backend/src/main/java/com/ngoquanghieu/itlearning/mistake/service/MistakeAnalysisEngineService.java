package com.ngoquanghieu.itlearning.mistake.service;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmission;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmissionResult;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingSubmissionRepository;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyMapping;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyMappingRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.learningpath.event.LearningActivityCompletedEvent;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeConfig;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeEvidence;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeOccurrence;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeResolutionHistory;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewSchedule;
import com.ngoquanghieu.itlearning.mistake.entity.StudentMistake;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeConfigRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeEvidenceRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeOccurrenceRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeResolutionHistoryRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeReviewScheduleRepository;
import com.ngoquanghieu.itlearning.mistake.repository.StudentMistakeRepository;
import java.util.*;

@Service
@RequiredArgsConstructor
@Slf4j
public class MistakeAnalysisEngineService {

    private static final Set<String> IGNORED_GRADING_STATUSES = Set.of(
            "NEEDS_REVIEW", "UNSUPPORTED", "ERROR", "SYSTEM_ERROR"
    );

    private final StudentMistakeRepository mistakeRepository;
    private final MistakeOccurrenceRepository occurrenceRepository;
    private final MistakeEvidenceRepository evidenceRepository;
    private final MistakeResolutionHistoryRepository resolutionHistoryRepository;
    private final MistakeReviewScheduleRepository scheduleRepository;
    private final MistakeConfigRepository configRepository;

    private final CompetencyMappingRepository competencyMappingRepository;
    private final CompetencyRepository competencyRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final StudentAnswerRepository studentAnswerRepository;
    private final TaskSubmissionRepository taskSubmissionRepository;
    private final CodingSubmissionRepository codingSubmissionRepository;

    @EventListener
    @Transactional
    public void onLearningActivityCompleted(LearningActivityCompletedEvent event) {
        if (event.getUserId() == null) return;
        syncMistakesForUser(event.getUserId());
    }

    @Transactional
    public void syncMistakesForUser(Long userId) {
        syncFromExamAttempts(userId);
        syncFromCodingSubmissions(userId);
    }

    private void syncFromExamAttempts(Long userId) {
        for (ExamAttempt attempt : examAttemptRepository.findByStudentIdOrderByStartedAtDesc(userId)) {
            if ("IN_PROGRESS".equalsIgnoreCase(attempt.getStatus())) continue;

            CertExam exam = attempt.getExam();
            String examTitle = exam != null ? exam.getTitle() : "Bài đánh giá";
            boolean discloseAnswers = isAnswerDisclosed(exam);

            // 1. Trắc nghiệm sai
            for (StudentAnswer sa : studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attempt.getId())) {
                if (!Boolean.FALSE.equals(sa.getIsCorrect()) || sa.getQuestion() == null) continue;
                BankQuestion q = sa.getQuestion();
                Long compId = resolveFirstCompetencyId("QUESTION", q.getId(), null);
                String conceptKey = compId != null ? "Q_TOPIC_" + (q.getTopic() != null ? q.getTopic().getId() : q.getId()) : "QUESTION_" + q.getId();
                String groupKey = buildGroupKey(userId, compId, "THEORY_MCQ", conceptKey);

                String selected = sa.getSelectedOptionIds() != null ? sa.getSelectedOptionIds() : sa.getAnswerText();
                String correct = discloseAnswers ? resolveCorrectAnswerText(q) : "[Chưa công bố đáp án]";
                String resolvedSubject = resolveMcqSubjectName(q, exam);
                String resolvedTitle = resolveMcqTitle(q);

                MistakeEvidence ev = new MistakeEvidence();
                ev.setSourceType("ASSESSMENT_MCQ");
                ev.setSourceRefId(sa.getId());
                ev.setQuestionId(q.getId());
                ev.setQuestionVersion(1);
                ev.setQuestionContent(q.getContent());
                ev.setSelectedAnswer(selected);
                ev.setCorrectAnswer(correct);
                ev.setAnswerDisclosed(discloseAnswers);

                recordOccurrence(
                        userId, groupKey,
                        resolvedTitle,
                        "THEORY", "THEORY_MCQ",
                        resolvedSubject,
                        compId, conceptKey,
                        truncate(stripHtml(q.getContent()), 160),
                        "ASSESSMENT_MCQ", sa.getId(), examTitle, attempt.getSubmittedAt(), ev
                );
            }

            // 2. Thực hành Office (Word, Excel, PowerPoint)
            for (TaskSubmission ts : taskSubmissionRepository.findByAttemptIdOrderByIdAsc(attempt.getId())) {
                if (!Boolean.TRUE.equals(ts.getGraded()) || ts.getTask() == null) continue;
                String subj = ts.getTask().getSubject() != null && ts.getTask().getSubject().getName() != null
                        ? ts.getTask().getSubject().getName().trim()
                        : "Chưa phân loại";
                String domain = detectOfficeDomain(subj);

                List<SubmissionGradingResult> results = ts.getResults() != null ? ts.getResults() : List.of();
                Set<Long> stillFailedOccurrenceIds = new HashSet<>();

                for (SubmissionGradingResult gr : results) {
                    String st = gr.getStatus() != null ? gr.getStatus().toUpperCase(Locale.ROOT) : "FAILED";
                    if (IGNORED_GRADING_STATUSES.contains(st)) continue;
                    if (Boolean.TRUE.equals(gr.getPassed())) continue;
                    // Bỏ qua các lỗi kỹ thuật khi đọc file XML/POI (không phải lỗi kiến thức của học viên)
                    String actRaw = gr.getActualValue() != null ? gr.getActualValue() : "";
                    if (actRaw.contains("XmlException") || actRaw.contains("org.apache.xmlbeans") || actRaw.startsWith("Lỗi đọc tài liệu:")) {
                        continue;
                    }

                    Long compId = resolveFirstCompetencyId("GRADING_CRITERIA", gr.getCriteriaId(), domain);
                    String conceptKey = gr.getCriteriaId() != null ? "CRIT_" + gr.getCriteriaId() : "CRIT_NAME_" + safeSlug(gr.getCriteriaName());
                    String mistakeType = domain.equals("OFFICE_EXCEL") ? "EXCEL_FORMULA"
                            : (domain.equals("OFFICE_WORD") ? "WORD_FORMAT" : "PPT_DESIGN");
                    String groupKey = buildGroupKey(userId, compId, mistakeType, conceptKey);

                    BigDecimal maxSc = gr.getMaxScore() != null ? gr.getMaxScore() : BigDecimal.ZERO;
                    BigDecimal earned = gr.getScoreEarned() != null ? gr.getScoreEarned() : BigDecimal.ZERO;

                    MistakeEvidence ev = new MistakeEvidence();
                    ev.setSourceType("ASSESSMENT_OFFICE");
                    ev.setSourceRefId(gr.getId());
                    ev.setCriterionName(gr.getCriteriaName());
                    ev.setExpectedValue(gr.getExpectedValue());
                    ev.setActualValue(gr.getActualValue());
                    ev.setScoreLost(maxSc.subtract(earned).max(BigDecimal.ZERO));
                    ev.setAnswerDisclosed(discloseAnswers);

                    MistakeOccurrence occ = recordOccurrence(
                            userId, groupKey,
                            "Lỗi " + subj + ": " + gr.getCriteriaName(),
                            domain, mistakeType, subj, compId, conceptKey,
                            "Chưa đạt tiêu chí: " + gr.getCriteriaName(),
                            "ASSESSMENT_OFFICE", gr.getId(), ts.getTask().getTitle(), ts.getUploadedAt(), ev
                    );
                    if (occ != null) stillFailedOccurrenceIds.add(occ.getId());
                }

                // Nếu bài nộp được chấm lại / điều chỉnh điểm -> vô hiệu hóa các lỗi đã trở thành đạt
                invalidateRecoveredOccurrences(userId, "ASSESSMENT_OFFICE", results, stillFailedOccurrenceIds);
            }
        }
    }

    private void syncFromCodingSubmissions(Long userId) {
        for (CodingSubmission sub : codingSubmissionRepository.findByUserIdOrderByCreatedAtDesc(userId)) {
            if (!CodingPracticeConstants.RUN_TYPE_SUBMIT.equalsIgnoreCase(sub.getRunType())) continue;
            String st = sub.getStatus() != null ? sub.getStatus().toUpperCase(Locale.ROOT) : "";
            if (st.isEmpty() || "QUEUED".equals(st) || "RUNNING".equals(st)
                    || "ACCEPTED".equals(st) || CodingPracticeConstants.STATUS_INTERNAL_ERROR.equals(st)) {
                continue;
            }
            if (sub.getProblem() == null) continue;

            String lang = sub.getLanguage() != null ? sub.getLanguage().getCode() : "python";
            String defaultCode = "java".equalsIgnoreCase(lang) ? "PROG_JAVA" : "PROG_PYTHON";
            Long compId = resolveFirstCompetencyId("CODING_PROBLEM", sub.getProblem().getId(), defaultCode);
            String conceptKey = "PROBLEM_" + sub.getProblem().getId() + "_" + st;
            String groupKey = buildGroupKey(userId, compId, st, conceptKey);

            // Chỉ lấy test case công khai chưa đạt (KHÔNG bao giờ lộ hidden test case)
            String failedPublicTc = null;
            if (sub.getResults() != null) {
                for (CodingSubmissionResult r : sub.getResults()) {
                    if (Boolean.TRUE.equals(r.getIsPublic()) && !Boolean.TRUE.equals(r.getPassed())) {
                        failedPublicTc = "Test công khai '" + r.getTestCaseName() + "' (" + r.getStatus() + "): "
                                + "Mong đợi [" + truncate(r.getExpectedOutputSnapshot(), 80) + "], "
                                + "Thực tế [" + truncate(r.getActualOutput(), 80) + "]";
                        break;
                    }
                }
            }

            String rawErr = sub.getCompileOutput() != null && !sub.getCompileOutput().isBlank()
                    ? sub.getCompileOutput() : sub.getErrorMessage();

            MistakeEvidence ev = new MistakeEvidence();
            ev.setSourceType("CODING");
            ev.setSourceRefId(sub.getId());
            ev.setCodeLanguage(lang);
            ev.setSubmittedCode(sub.getSourceCode());
            ev.setSanitizedErrorMessage(sanitizeErrorMessage(rawErr));
            ev.setFailedPublicTestCase(failedPublicTc);
            ev.setAnswerDisclosed(true);

            recordOccurrence(
                    userId, groupKey,
                    "Lỗi " + lang.toUpperCase(Locale.ROOT) + " (" + st + "): " + sub.getProblem().getTitle(),
                    "CODING", st,
                    "Lập trình " + lang.toUpperCase(Locale.ROOT),
                    compId, conceptKey,
                    sanitizeErrorMessage(rawErr != null ? rawErr : "Chưa vượt qua test case bài " + sub.getProblem().getTitle()),
                    "CODING", sub.getId(), sub.getProblem().getTitle(), sub.getFinishedAt(), ev
            );
        }
    }

    @Transactional
    public MistakeOccurrence recordOccurrence(Long userId, String groupKey, String title, String domain,
                                              String mistakeType, String subjectName, Long competencyId,
                                              String conceptKey, String shortDesc, String sourceType,
                                              Long sourceRefId, String sourceTitle, LocalDateTime occurredAt,
                                              MistakeEvidence evTemplate) {
        MistakeConfig cfg = getConfig(domain);
        StudentMistake mistake = mistakeRepository.findByUserIdAndGroupKey(userId, groupKey)
                .orElseGet(() -> {
                    StudentMistake m = new StudentMistake();
                    m.setUserId(userId);
                    m.setGroupKey(groupKey);
                    m.setTitle(truncate(title, 250));
                    m.setDomain(domain);
                    m.setMistakeType(mistakeType);
                    m.setSubjectName(subjectName);
                    m.setCompetencyId(competencyId);
                    m.setConceptKey(conceptKey);
                    m.setShortDescription(shortDesc);
                    m.setStatus("UNRESOLVED");
                    m.setOccurrenceCount(0);
                    m.setFirstOccurredAt(occurredAt != null ? occurredAt : LocalDateTime.now());
                    return mistakeRepository.save(m);
                });

        // Idempotent check: cùng một sự kiện/nguồn lỗi sẽ không ghi nhận trùng.
        // Nếu bản ghi cũ bị gắn sai môn học hoặc tiêu đề kỹ thuật, cập nhật lại khi có metadata chính thức.
        boolean metadataUpdated = false;
        if (subjectName != null && !subjectName.isBlank() && !"Chưa phân loại".equalsIgnoreCase(subjectName)
                && !subjectName.equals(mistake.getSubjectName())) {
            mistake.setSubjectName(subjectName);
            metadataUpdated = true;
        }
        if (title != null && !title.isBlank() && mistake.getTitle() != null
                && (mistake.getTitle().startsWith("Lỗi câu hỏi trắc nghiệm #")
                || "Lỗi kiến thức: Tổng hợp".equalsIgnoreCase(mistake.getTitle()))) {
            mistake.setTitle(truncate(title, 250));
            metadataUpdated = true;
        }
        if (metadataUpdated) {
            mistakeRepository.save(mistake);
        }

        Optional<MistakeOccurrence> existingOcc = occurrenceRepository
                .findByUserIdAndSourceTypeAndSourceRefIdAndMistakeId(userId, sourceType, sourceRefId, mistake.getId());
        if (existingOcc.isPresent()) {
            return existingOcc.get();
        }

        MistakeOccurrence occ = new MistakeOccurrence();
        occ.setMistakeId(mistake.getId());
        occ.setUserId(userId);
        occ.setSourceType(sourceType);
        occ.setSourceRefId(sourceRefId);
        occ.setSourceTitle(truncate(sourceTitle, 250));
        occ.setOccurredAt(occurredAt != null ? occurredAt : LocalDateTime.now());
        occ.setInvalidated(false);
        occ = occurrenceRepository.save(occ);

        if (evTemplate != null) {
            evTemplate.setMistakeId(mistake.getId());
            evTemplate.setOccurrenceId(occ.getId());
            evTemplate.setUserId(userId);
            evidenceRepository.save(evTemplate);
        }

        int newCount = (mistake.getOccurrenceCount() != null ? mistake.getOccurrenceCount() : 0) + 1;
        mistake.setOccurrenceCount(newCount);
        mistake.setLastOccurredAt(occ.getOccurredAt());

        String oldStatus = mistake.getStatus();
        if ("RESOLVED".equalsIgnoreCase(oldStatus) || "INVALIDATED".equalsIgnoreCase(oldStatus)) {
            mistake.setStatus("REOPENED");
            mistake.setCorrectReviewStreak(0);
            saveResolutionHistory(mistake.getId(), userId, oldStatus, "REOPENED",
                    "Lỗi xuất hiện trở lại từ " + sourceTitle, sourceType + ":" + sourceRefId);
        }

        updatePriority(mistake, cfg);
        mistakeRepository.save(mistake);
        ensureReviewSchedule(mistake, cfg);
        return occ;
    }

    private void invalidateRecoveredOccurrences(Long userId, String sourceType,
                                                List<SubmissionGradingResult> results, Set<Long> stillFailedOccurrenceIds) {
        for (SubmissionGradingResult gr : results) {
            if (!Boolean.TRUE.equals(gr.getPassed())) continue;
            List<MistakeOccurrence> oldOccs = occurrenceRepository.findByUserIdAndSourceTypeAndSourceRefId(userId, sourceType, gr.getId());
            for (MistakeOccurrence occ : oldOccs) {
                if (Boolean.TRUE.equals(occ.getInvalidated()) || stillFailedOccurrenceIds.contains(occ.getId())) continue;
                occ.setInvalidated(true);
                occurrenceRepository.save(occ);

                mistakeRepository.findById(occ.getMistakeId()).ifPresent(m -> {
                    long validCount = occurrenceRepository.findByMistakeIdOrderByOccurredAtDesc(m.getId()).stream()
                            .filter(o -> !Boolean.TRUE.equals(o.getInvalidated()))
                            .count();
                    m.setOccurrenceCount((int) validCount);
                    if (validCount == 0 && !"INVALIDATED".equals(m.getStatus())) {
                        String prev = m.getStatus();
                        m.setStatus("INVALIDATED");
                        saveResolutionHistory(m.getId(), userId, prev, "INVALIDATED",
                                "Kết quả bài nộp nguồn đã được chấm lại / điều chỉnh thành đạt.", sourceType + ":" + gr.getId());
                    }
                    mistakeRepository.save(m);
                });
            }
        }
    }

    public void updatePriority(StudentMistake m, MistakeConfig cfg) {
        int occ = m.getOccurrenceCount() != null ? m.getOccurrenceCount() : 1;
        int highMin = cfg.getHighPriorityMinOccurrences() != null ? cfg.getHighPriorityMinOccurrences() : 3;
        int medMin = cfg.getMediumPriorityMinOccurrences() != null ? cfg.getMediumPriorityMinOccurrences() : 2;
        if (occ >= highMin || "REOPENED".equalsIgnoreCase(m.getStatus())) {
            m.setPriority("HIGH");
            m.setPriorityScore(100 + occ);
        } else if (occ >= medMin) {
            m.setPriority("MEDIUM");
            m.setPriorityScore(50 + occ);
        } else {
            m.setPriority("LOW");
            m.setPriorityScore(10 + occ);
        }
    }

    private void ensureReviewSchedule(StudentMistake m, MistakeConfig cfg) {
        MistakeReviewSchedule sch = scheduleRepository.findByMistakeId(m.getId()).orElseGet(MistakeReviewSchedule::new);
        sch.setMistakeId(m.getId());
        sch.setUserId(m.getUserId());
        if (sch.getId() == null || "REOPENED".equalsIgnoreCase(m.getStatus())) {
            int firstInterval = parseIntervals(cfg.getSpacedIntervalsCsv()).get(0);
            sch.setStepIndex(0);
            sch.setIntervalDays(firstInterval);
            sch.setNextReviewAt(LocalDateTime.now().plusDays(firstInterval));
            sch.setNotificationsEnabled(Boolean.TRUE.equals(cfg.getNotificationsEnabled()));
        }
        sch.setUpdatedAt(LocalDateTime.now());
        scheduleRepository.save(sch);
    }

    public void saveResolutionHistory(Long mistakeId, Long userId, String fromStatus, String toStatus, String reason, String ref) {
        MistakeResolutionHistory h = new MistakeResolutionHistory();
        h.setMistakeId(mistakeId);
        h.setUserId(userId);
        h.setFromStatus(fromStatus);
        h.setToStatus(toStatus);
        h.setReason(reason);
        h.setEvidenceRef(ref);
        resolutionHistoryRepository.save(h);
    }

    public MistakeConfig getConfig(String domain) {
        if (domain != null) {
            Optional<MistakeConfig> spec = configRepository.findByDomain(domain);
            if (spec.isPresent()) return spec.get();
        }
        return configRepository.findByDomain("DEFAULT").orElseGet(MistakeConfig::new);
    }

    public List<Integer> parseIntervals(String csv) {
        if (csv == null || csv.isBlank()) return List.of(1, 3, 7, 14, 30);
        List<Integer> out = new ArrayList<>();
        for (String p : csv.split(",")) {
            try {
                int v = Integer.parseInt(p.trim());
                if (v > 0) out.add(v);
            } catch (Exception ignored) {}
        }
        return out.isEmpty() ? List.of(1, 3, 7, 14, 30) : out;
    }

    private boolean isAnswerDisclosed(CertExam exam) {
        if (exam == null) return true;
        String vis = exam.getResultVisibility();
        if ("SCORE_ONLY".equalsIgnoreCase(vis)) return false;
        if ("AFTER_CLOSE".equalsIgnoreCase(vis) && exam.getCloseAt() != null && LocalDateTime.now().isBefore(exam.getCloseAt())) {
            return false;
        }
        return true;
    }

    private String resolveCorrectAnswerText(BankQuestion q) {
        if (q.getCorrectTextAnswer() != null && !q.getCorrectTextAnswer().isBlank()) return q.getCorrectTextAnswer();
        if (q.getOptions() == null || q.getOptions().isEmpty()) return "";
        return q.getOptions().stream()
                .filter(o -> Boolean.TRUE.equals(o.getIsCorrect()))
                .map(QuestionOption::getContent)
                .reduce((a, b) -> a + "; " + b)
                .orElse("");
    }

    private Long resolveFirstCompetencyId(String targetType, Long targetId, String fallbackCodeOrDomain) {
        if (targetId != null) {
            List<CompetencyMapping> maps = competencyMappingRepository.findByTargetTypeAndTargetId(targetType, targetId);
            if (!maps.isEmpty()) return maps.get(0).getCompetencyId();
        }
        if (fallbackCodeOrDomain != null) {
            String code = switch (fallbackCodeOrDomain) {
                case "OFFICE_WORD" -> "BASIC_WORD";
                case "OFFICE_EXCEL" -> "BASIC_EXCEL";
                case "OFFICE_POWERPOINT" -> "BASIC_POWERPOINT";
                default -> fallbackCodeOrDomain;
            };
            return competencyRepository.findByCode(code).map(c -> c.getId()).orElse(null);
        }
        return null;
    }

    private String resolveMcqSubjectName(BankQuestion q, CertExam exam) {
        if (q != null) {
            if (q.getSubject() != null && q.getSubject().getName() != null && !q.getSubject().getName().isBlank()) {
                return q.getSubject().getName().trim();
            }
            if (q.getTopic() != null && q.getTopic().getSubject() != null
                    && q.getTopic().getSubject().getName() != null && !q.getTopic().getSubject().getName().isBlank()) {
                return q.getTopic().getSubject().getName().trim();
            }
        }
        if (exam != null && exam.getSubject() != null && exam.getSubject().getName() != null
                && !exam.getSubject().getName().isBlank()) {
            return exam.getSubject().getName().trim();
        }
        return "Chưa phân loại";
    }

    private String resolveMcqTitle(BankQuestion q) {
        if (q == null) return "Câu hỏi ôn tập";
        if (q.getTopic() != null && q.getTopic().getName() != null) {
            String t = q.getTopic().getName().trim();
            String low = t.toLowerCase(Locale.ROOT);
            if (!t.isBlank() && !low.equals("tổng hợp") && !low.equals("chung")
                    && !low.equals("general") && !low.equals("all") && !low.equals("khác")) {
                return t;
            }
        }
        String clean = stripHtml(q.getContent());
        return clean.isBlank() ? "Câu hỏi kiến thức" : truncate(clean, 70);
    }

    private String stripHtml(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("<[^>]*>", " ").replaceAll("\\s+", " ").trim();
    }

    private String detectOfficeDomain(String subjName) {
        if (subjName == null || subjName.isBlank() || "Chưa phân loại".equalsIgnoreCase(subjName)) {
            return "UNCLASSIFIED";
        }
        String up = subjName.toUpperCase(Locale.ROOT);
        if (up.contains("EXCEL")) return "OFFICE_EXCEL";
        if (up.contains("POWERPOINT") || up.contains("PPT")) return "OFFICE_POWERPOINT";
        if (up.contains("WORD")) return "OFFICE_WORD";
        return "UNCLASSIFIED";
    }

    public String buildGroupKey(Long userId, Long compId, String mistakeType, String conceptKey) {
        return userId + ":" + (compId != null ? compId : 0L) + ":" + mistakeType + ":" + conceptKey;
    }

    public String sanitizeErrorMessage(String raw) {
        if (raw == null) return null;
        return raw.replaceAll("(/[\\w./-]+)+", "[path]")
                .replaceAll("([A-Za-z]:\\\\[\\w.\\\\-]+)+", "[path]");
    }

    private String safeSlug(String s) {
        if (s == null) return "UNKNOWN";
        return s.trim().toUpperCase(Locale.ROOT).replaceAll("[^A-Z0-9]+", "_");
    }

    private String truncate(String s, int max) {
        if (s == null) return "";
        return s.length() <= max ? s : s.substring(0, max) + "...";
    }
}
