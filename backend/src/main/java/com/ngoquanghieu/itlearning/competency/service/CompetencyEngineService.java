package com.ngoquanghieu.itlearning.competency.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.learningpath.event.LearningActivityCompletedEvent;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.context.event.EventListener;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.competency.entity.Competency;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyCalculationLog;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyEvidence;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyMapping;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoreHistory;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoringConfig;
import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyProfile;
import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyScore;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyCalculationLogRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyEvidenceRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyGroupRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyMappingRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoreHistoryRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoringConfigRepository;
import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyProfileRepository;
import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyScoreRepository;

@Service
@RequiredArgsConstructor
@Slf4j
public class CompetencyEngineService {

    private final CompetencyGroupRepository groupRepository;
    private final CompetencyRepository competencyRepository;
    private final CompetencyMappingRepository mappingRepository;
    private final CompetencyScoringConfigRepository configRepository;
    private final StudentCompetencyProfileRepository profileRepository;
    private final StudentCompetencyScoreRepository scoreRepository;
    private final CompetencyEvidenceRepository evidenceRepository;
    private final CompetencyScoreHistoryRepository historyRepository;
    private final CompetencyCalculationLogRepository calcLogRepository;

    private final PracticeSubmissionRepository practiceSubmissionRepository;
    private final ExamAttemptRepository examAttemptRepository;
    private final TaskSubmissionRepository taskSubmissionRepository;
    private final StudentAnswerRepository studentAnswerRepository;
    private final CodingProgressRepository codingProgressRepository;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @EventListener
    @Transactional
    public void onLearningActivityCompleted(LearningActivityCompletedEvent event) {
        if (event.getUserId() == null) return;
        recalculateForStudent(event.getUserId(), event.getSourceEvent());
    }

    @Transactional
    public StudentCompetencyProfile recalculateForStudent(Long userId, String triggerEvent) {
        int affectedCount = 0;
        try {
            syncEvidencesFromRealSources(userId);

            CompetencyScoringConfig defaultCfg = getEffectiveConfig(null);
            List<Competency> activeSkills = competencyRepository.findAllByOrderByDisplayOrderAscIdAsc().stream()
                    .filter(c -> Boolean.TRUE.equals(c.getActive()))
                    .toList();

            Map<Long, List<CompetencyEvidence>> evidencesBySkill = evidenceRepository.findByUserIdOrderByRecordedAtDesc(userId)
                    .stream()
                    .collect(Collectors.groupingBy(CompetencyEvidence::getCompetencyId));

            int assessedCount = 0;
            int proficientOrAbove = 0;
            int needsImprovement = 0;
            int notAssessed = 0;
            List<BigDecimal> assessedSkillScores = new ArrayList<>();

            for (Competency skill : activeSkills) {
                CompetencyScoringConfig cfg = getEffectiveConfig(skill.getGroupId());
                if (cfg == null) cfg = defaultCfg;

                List<CompetencyEvidence> skillEvidences = evidencesBySkill.getOrDefault(skill.getId(), List.of());
                ScoreCalculationResult calc = computeSkillScore(skillEvidences, cfg);

                StudentCompetencyScore existing = scoreRepository.findByUserIdAndCompetencyId(userId, skill.getId())
                        .orElseGet(StudentCompetencyScore::new);
                BigDecimal prevScore = existing.getScore();
                String prevLevel = existing.getLevel();
                Integer prevEvCount = existing.getEvidenceCount();

                existing.setUserId(userId);
                existing.setCompetencyId(skill.getId());
                existing.setGroupId(skill.getGroupId());
                existing.setScore(calc.score());
                existing.setLevel(calc.level());
                existing.setEvidenceCount(skillEvidences.size());
                existing.setDataSufficiency(calc.dataSufficiency());
                existing.setProvisional(calc.provisional());
                existing.setSourceBreakdownJson(calc.breakdownJson());
                existing.setConfigVersion(cfg.getVersionNumber());
                existing.setUpdatedAt(LocalDateTime.now());
                scoreRepository.save(existing);

                if ("SKILL".equalsIgnoreCase(skill.getNodeType())) {
                    if ("NOT_ASSESSED".equals(calc.level())) {
                        notAssessed++;
                    } else {
                        assessedCount++;
                        assessedSkillScores.add(calc.score());
                        if ("PROFICIENT".equals(calc.level()) || "EXCELLENT".equals(calc.level())) {
                            proficientOrAbove++;
                        } else if ("NEEDS_IMPROVEMENT".equals(calc.level())) {
                            needsImprovement++;
                        }
                    }
                }

                // Only record history when assessed & score/level/evidence actually changed
                if (!"NOT_ASSESSED".equals(calc.level()) && (
                        prevScore == null || !Objects.equals(prevScore, calc.score())
                        || !Objects.equals(prevLevel, calc.level())
                        || !Objects.equals(prevEvCount, skillEvidences.size()))) {
                    CompetencyScoreHistory hist = new CompetencyScoreHistory();
                    hist.setUserId(userId);
                    hist.setCompetencyId(skill.getId());
                    hist.setScore(calc.score());
                    hist.setLevel(calc.level());
                    hist.setEvidenceCount(skillEvidences.size());
                    hist.setDataSufficiency(calc.dataSufficiency());
                    hist.setSourceSummary(calc.sourceSummary());
                    hist.setConfigVersion(cfg.getVersionNumber());
                    hist.setRecordedAt(LocalDateTime.now());
                    historyRepository.save(hist);
                    affectedCount++;
                }
            }

            BigDecimal overall = assessedSkillScores.isEmpty()
                    ? null
                    : assessedSkillScores.stream()
                        .reduce(BigDecimal.ZERO, BigDecimal::add)
                        .divide(BigDecimal.valueOf(assessedSkillScores.size()), 2, RoundingMode.HALF_UP);

            StudentCompetencyProfile profile = profileRepository.findByUserId(userId)
                    .orElseGet(StudentCompetencyProfile::new);
            profile.setUserId(userId);
            profile.setOverallScore(overall);
            profile.setAssessedSkillsCount(assessedCount);
            profile.setProficientOrAboveCount(proficientOrAbove);
            profile.setNeedsImprovementCount(needsImprovement);
            profile.setNotAssessedCount(notAssessed);
            profile.setConfigVersion(defaultCfg.getVersionNumber());
            profile.setLastCalculatedAt(LocalDateTime.now());
            profile = profileRepository.save(profile);

            logCalculation(userId, triggerEvent, "SUCCESS", affectedCount, null);
            return profile;
        } catch (Exception e) {
            log.error("Competency calculation failed for user {}: {}", userId, e.getMessage(), e);
            logCalculation(userId, triggerEvent, "ERROR", affectedCount, e.getMessage());
            throw e;
        }
    }

    /**
     * Thu thập bằng chứng từ các nguồn thực tế một cách idempotent (không tính trùng, không dùng tiến độ xem bài/video).
     */
    private void syncEvidencesFromRealSources(Long userId) {
        Map<String, Competency> skillByCode = competencyRepository.findAllByOrderByDisplayOrderAscIdAsc().stream()
                .collect(Collectors.toMap(Competency::getCode, c -> c, (a, b) -> a));

        // 1. PracticeSubmission (Thực hành Office trên bài giảng)
        for (PracticeSubmission ps : practiceSubmissionRepository.findByUserIdOrderBySubmittedAtDesc(userId)) {
            double score10 = clamp10(ps.getTotalScore() != null ? ps.getTotalScore() : 0.0);
            List<Long> skillIds = resolveMappedSkillIds("PRACTICE_LESSON", ps.getLessonId());
            if (skillIds.isEmpty()) skillIds = resolveMappedSkillIds("LESSON", ps.getLessonId());
            if (skillIds.isEmpty() && ps.getFileType() != null) {
                String ft = ps.getFileType().toUpperCase(Locale.ROOT);
                if (ft.contains("WORD") && skillByCode.containsKey("BASIC_WORD")) skillIds = List.of(skillByCode.get("BASIC_WORD").getId());
                else if (ft.contains("EXCEL") && skillByCode.containsKey("BASIC_EXCEL")) skillIds = List.of(skillByCode.get("BASIC_EXCEL").getId());
                else if ((ft.contains("POWERPOINT") || ft.contains("PPT")) && skillByCode.containsKey("BASIC_POWERPOINT")) skillIds = List.of(skillByCode.get("BASIC_POWERPOINT").getId());
            }
            for (Long sid : skillIds) {
                upsertEvidence(userId, sid, "OFFICE_PRACTICAL", ps.getId(),
                        "Thực hành: " + ps.getOriginalFileName(), score10, score10, 10.0, ps.getSubmittedAt());
            }
        }

        // 2. ExamAttempt (Đánh giá năng lực - chỉ lấy bài đã hoàn thành/chấm điểm)
        for (ExamAttempt attempt : examAttemptRepository.findByStudentIdOrderByStartedAtDesc(userId)) {
            if ("IN_PROGRESS".equalsIgnoreCase(attempt.getStatus())) continue;
            String examTitle = attempt.getExam() != null ? attempt.getExam().getTitle() : "Đánh giá năng lực";

            // 2a. Câu hỏi trắc nghiệm (từng câu hỏi nếu có mapping QUESTION)
            List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attempt.getId());
            Map<Long, List<Double>> mcqBySkill = new HashMap<>();
            for (StudentAnswer sa : answers) {
                if (sa.getQuestion() == null) continue;
                List<Long> qSkills = resolveMappedSkillIds("QUESTION", sa.getQuestion().getId());
                if (qSkills.isEmpty()) continue;
                double val = Boolean.TRUE.equals(sa.getIsCorrect()) ? 10.0 : 0.0;
                for (Long sid : qSkills) {
                    mcqBySkill.computeIfAbsent(sid, k -> new ArrayList<>()).add(val);
                }
            }
            for (Map.Entry<Long, List<Double>> entry : mcqBySkill.entrySet()) {
                double avg10 = entry.getValue().stream().mapToDouble(Double::doubleValue).average().orElse(0.0);
                upsertEvidence(userId, entry.getKey(), "ASSESSMENT_THEORY", attempt.getId(),
                        "Lý thuyết: " + examTitle, avg10, avg10, 10.0, attempt.getSubmittedAt());
            }

            // 2b. Bài thực hành trong kỳ thi (TaskSubmission & từng tiêu chí GRADING_CRITERIA)
            List<TaskSubmission> taskSubs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(attempt.getId());
            for (TaskSubmission ts : taskSubs) {
                if (!Boolean.TRUE.equals(ts.getGraded()) || ts.getTask() == null) continue;
                double taskScore10 = ts.getScaledScore() != null ? clamp10(ts.getScaledScore().doubleValue()) : 0.0;

                List<Long> taskSkills = resolveMappedSkillIds("PRACTICAL_TASK", ts.getTask().getId());
                if (taskSkills.isEmpty() && ts.getTask().getSubject() != null) {
                    String sName = ts.getTask().getSubject().getName().toUpperCase(Locale.ROOT);
                    boolean isAdv = attempt.getExam() != null && "ADVANCED".equalsIgnoreCase(attempt.getExam().getAssessmentLevel());
                    if (sName.contains("WORD")) {
                        Competency c = skillByCode.get(isAdv ? "ADV_WORD" : "BASIC_WORD");
                        if (c != null) taskSkills = List.of(c.getId());
                    } else if (sName.contains("EXCEL")) {
                        Competency c = skillByCode.get(isAdv ? "ADV_EXCEL" : "BASIC_EXCEL");
                        if (c != null) taskSkills = List.of(c.getId());
                    } else if (sName.contains("POWERPOINT") || sName.contains("PPT")) {
                        Competency c = skillByCode.get(isAdv ? "ADV_POWERPOINT" : "BASIC_POWERPOINT");
                        if (c != null) taskSkills = List.of(c.getId());
                    }
                }
                for (Long sid : taskSkills) {
                    upsertEvidence(userId, sid, "ASSESSMENT_PRACTICAL", ts.getId(),
                            "Thực hành đề: " + ts.getTask().getTitle(), taskScore10, taskScore10, 10.0, ts.getUploadedAt());
                }

                // Từng tiêu chí chấm điểm liên kết với kiến thức thành phần (GRADING_CRITERIA)
                List<SubmissionGradingResult> critResults = ts.getResults() != null ? ts.getResults() : List.of();
                for (SubmissionGradingResult gr : critResults) {
                    if (gr.getCriteriaId() == null || gr.getMaxScore() == null || gr.getMaxScore().doubleValue() <= 0) continue;
                    List<Long> critSkills = resolveMappedSkillIds("GRADING_CRITERIA", gr.getCriteriaId());
                    if (critSkills.isEmpty()) continue;
                    double earned = gr.getScoreEarned() != null ? gr.getScoreEarned().doubleValue() : 0.0;
                    double ratio10 = clamp10(earned * 10.0 / gr.getMaxScore().doubleValue());
                    for (Long sid : critSkills) {
                        upsertEvidence(userId, sid, "OFFICE_PRACTICAL", gr.getId() + 1_000_000L,
                                "Tiêu chí: " + gr.getCriteriaName(), ratio10,
                                earned, gr.getMaxScore().doubleValue(), ts.getUploadedAt());
                    }
                }
            }
        }

        // 3. CodingProgress (Python & Java)
        for (CodingProgress cp : codingProgressRepository.findByUserId(userId)) {
            if (cp.getProblem() == null) continue;
            double score10 = cp.getBestScore() != null ? clamp10(cp.getBestScore().doubleValue()) : 0.0;
            List<Long> codingSkills = new ArrayList<>(resolveMappedSkillIds("CODING_PROBLEM", cp.getProblem().getId()));
            String lang = cp.getLanguageCode() != null ? cp.getLanguageCode().toLowerCase(Locale.ROOT) : "";
            if ("python".equals(lang) && skillByCode.containsKey("PROG_PYTHON")) {
                codingSkills.add(skillByCode.get("PROG_PYTHON").getId());
            } else if ("java".equals(lang) && skillByCode.containsKey("PROG_JAVA")) {
                codingSkills.add(skillByCode.get("PROG_JAVA").getId());
            }
            for (Long sid : new LinkedHashSet<>(codingSkills)) {
                upsertEvidence(userId, sid, "CODING", cp.getId(),
                        "Lập trình (" + lang + "): " + cp.getProblem().getTitle(),
                        score10, score10, 10.0, cp.getLastSubmittedAt());
            }
        }
    }

    private List<Long> resolveMappedSkillIds(String targetType, Long targetId) {
        if (targetId == null) return List.of();
        return mappingRepository.findByTargetTypeAndTargetId(targetType, targetId).stream()
                .map(CompetencyMapping::getCompetencyId)
                .distinct()
                .toList();
    }

    private void upsertEvidence(Long userId, Long competencyId, String sourceType, Long sourceRefId,
                                String title, double score10, double raw, double rawMax, LocalDateTime recordedAt) {
        if (sourceRefId == null) return;
        CompetencyEvidence ev = evidenceRepository
                .findByUserIdAndCompetencyIdAndSourceTypeAndSourceRefId(userId, competencyId, sourceType, sourceRefId)
                .orElseGet(CompetencyEvidence::new);
        ev.setUserId(userId);
        ev.setCompetencyId(competencyId);
        ev.setSourceType(sourceType);
        ev.setSourceRefId(sourceRefId);
        ev.setSourceTitle(title);
        ev.setNormalizedScore(BigDecimal.valueOf(clamp10(score10)).setScale(2, RoundingMode.HALF_UP));
        ev.setRawScore(BigDecimal.valueOf(raw).setScale(2, RoundingMode.HALF_UP));
        ev.setRawMaxScore(BigDecimal.valueOf(rawMax).setScale(2, RoundingMode.HALF_UP));
        ev.setRecordedAt(recordedAt != null ? recordedAt : LocalDateTime.now());
        evidenceRepository.save(ev);
    }

    private record ScoreCalculationResult(
            BigDecimal score, String level, String dataSufficiency,
            boolean provisional, String breakdownJson, String sourceSummary
    ) {}

    private ScoreCalculationResult computeSkillScore(List<CompetencyEvidence> evidences, CompetencyScoringConfig cfg) {
        if (evidences == null || evidences.isEmpty()) {
            return new ScoreCalculationResult(null, "NOT_ASSESSED", "INSUFFICIENT", true, "{}", "Chưa có bằng chứng");
        }

        Map<String, List<CompetencyEvidence>> buckets = new LinkedHashMap<>();
        for (CompetencyEvidence ev : evidences) {
            String bucket = switch (ev.getSourceType()) {
                case "QUIZ_PRACTICE" -> "PRACTICE";
                case "OFFICE_PRACTICAL" -> "PRACTICAL";
                case "ASSESSMENT_THEORY", "ASSESSMENT_PRACTICAL" -> "ASSESSMENT";
                case "CODING" -> "CODING";
                default -> "ASSESSMENT";
            };
            buckets.computeIfAbsent(bucket, k -> new ArrayList<>()).add(ev);
        }

        Map<String, Double> bucketWeights = Map.of(
                "PRACTICE", cfg.getPracticeWeight().doubleValue(),
                "PRACTICAL", cfg.getPracticalWeight().doubleValue(),
                "ASSESSMENT", cfg.getAssessmentWeight().doubleValue(),
                "CODING", cfg.getCodingWeight().doubleValue()
        );

        double weightedSum = 0.0;
        double activeWeightSum = 0.0;
        Map<String, Double> breakdown = new LinkedHashMap<>();

        for (Map.Entry<String, List<CompetencyEvidence>> entry : buckets.entrySet()) {
            double bucketScore = aggregateBucket(entry.getValue(), cfg.getAggregationPolicy());
            double w = bucketWeights.getOrDefault(entry.getKey(), 0.25);
            if (w <= 0) w = 0.25;
            weightedSum += bucketScore * w;
            activeWeightSum += w;
            breakdown.put(entry.getKey(), Math.round(bucketScore * 100.0) / 100.0);
        }

        double finalVal = activeWeightSum > 0 ? clamp10(weightedSum / activeWeightSum) : 0.0;
        BigDecimal finalScore = BigDecimal.valueOf(finalVal).setScale(2, RoundingMode.HALF_UP);
        String level = classifyLevel(finalScore, cfg);

        int minEv = cfg.getMinEvidences() != null ? cfg.getMinEvidences() : 2;
        boolean missingPrimarySources = buckets.size() < 2 && !buckets.containsKey("CODING");
        boolean provisional = evidences.size() < minEv || missingPrimarySources;
        String sufficiency = evidences.size() >= minEv && !missingPrimarySources
                ? "SUFFICIENT"
                : (evidences.size() >= 1 ? "PARTIAL" : "INSUFFICIENT");

        String json = "{}";
        try {
            json = objectMapper.writeValueAsString(breakdown);
        } catch (Exception ignored) {}

        return new ScoreCalculationResult(
                finalScore, level, sufficiency, provisional, json,
                String.join(", ", buckets.keySet())
        );
    }

    private double aggregateBucket(List<CompetencyEvidence> list, String policy) {
        if (list.isEmpty()) return 0.0;
        if ("AVERAGE".equalsIgnoreCase(policy)) {
            return list.stream()
                    .mapToDouble(e -> e.getNormalizedScore() != null ? e.getNormalizedScore().doubleValue() : 0.0)
                    .average().orElse(0.0);
        }
        if ("BEST_CAPPED".equalsIgnoreCase(policy)) {
            return list.stream()
                    .mapToDouble(e -> e.getNormalizedScore() != null ? e.getNormalizedScore().doubleValue() : 0.0)
                    .max().orElse(0.0);
        }
        // LATEST (default): list is ordered by recordedAt desc
        CompetencyEvidence latest = list.get(0);
        return latest.getNormalizedScore() != null ? latest.getNormalizedScore().doubleValue() : 0.0;
    }

    public String classifyLevel(BigDecimal score, CompetencyScoringConfig cfg) {
        if (score == null) return "NOT_ASSESSED";
        double v = score.doubleValue();
        if (v < cfg.getNeedsImprovementMax().doubleValue()) return "NEEDS_IMPROVEMENT";
        if (v < cfg.getBasicMax().doubleValue()) return "BASIC";
        if (v < cfg.getIntermediateMax().doubleValue()) return "INTERMEDIATE";
        if (v < cfg.getProficientMax().doubleValue()) return "PROFICIENT";
        return "EXCELLENT";
    }

    public CompetencyScoringConfig getEffectiveConfig(Long groupId) {
        if (groupId != null) {
            Optional<CompetencyScoringConfig> specific = configRepository
                    .findFirstByGroupIdAndActiveTrueOrderByVersionNumberDesc(groupId);
            if (specific.isPresent()) return specific.get();
        }
        return configRepository.findFirstByGroupIdIsNullAndActiveTrueOrderByVersionNumberDesc()
                .orElseGet(CompetencyScoringConfig::new);
    }

    private void logCalculation(Long userId, String triggerEvent, String status, int affectedCount, String errorMessage) {
        try {
            CompetencyCalculationLog l = new CompetencyCalculationLog();
            l.setUserId(userId);
            l.setTriggerEvent(triggerEvent != null ? triggerEvent : "MANUAL_RECALC");
            l.setStatus(status);
            l.setAffectedSkillsCount(affectedCount);
            l.setErrorMessage(errorMessage);
            calcLogRepository.save(l);
        } catch (Exception ignored) {}
    }

    private double clamp10(double val) {
        return Math.max(0.0, Math.min(10.0, val));
    }
}
