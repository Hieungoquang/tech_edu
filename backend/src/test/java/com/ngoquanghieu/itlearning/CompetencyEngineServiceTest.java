package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.competency.service.CompetencyEngineService;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.competency.entity.Competency;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyEvidence;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoringConfig;
import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyProfile;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyCalculationLogRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyEvidenceRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyGroupRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyMappingRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoreHistoryRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoringConfigRepository;
import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyProfileRepository;
import com.ngoquanghieu.itlearning.competency.repository.StudentCompetencyScoreRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CompetencyEngineServiceTest {

    @Mock private CompetencyGroupRepository groupRepository;
    @Mock private CompetencyRepository competencyRepository;
    @Mock private CompetencyMappingRepository mappingRepository;
    @Mock private CompetencyScoringConfigRepository configRepository;
    @Mock private StudentCompetencyProfileRepository profileRepository;
    @Mock private StudentCompetencyScoreRepository scoreRepository;
    @Mock private CompetencyEvidenceRepository evidenceRepository;
    @Mock private CompetencyScoreHistoryRepository historyRepository;
    @Mock private CompetencyCalculationLogRepository calcLogRepository;

    @Mock private PracticeSubmissionRepository practiceSubmissionRepository;
    @Mock private ExamAttemptRepository examAttemptRepository;
    @Mock private TaskSubmissionRepository taskSubmissionRepository;
    @Mock private StudentAnswerRepository studentAnswerRepository;
    @Mock private CodingProgressRepository codingProgressRepository;

    @InjectMocks
    private CompetencyEngineService engineService;

    private Competency excelSkill;
    private CompetencyScoringConfig defaultCfg;

    @BeforeEach
    void setup() {
        excelSkill = new Competency();
        excelSkill.setId(10L);
        excelSkill.setGroupId(1L);
        excelSkill.setCode("BASIC_EXCEL");
        excelSkill.setName("Microsoft Excel cơ bản");
        excelSkill.setNodeType("SKILL");
        excelSkill.setActive(true);

        defaultCfg = new CompetencyScoringConfig();
        defaultCfg.setVersionNumber(1);
        defaultCfg.setPracticeWeight(new BigDecimal("0.20"));
        defaultCfg.setPracticalWeight(new BigDecimal("0.30"));
        defaultCfg.setAssessmentWeight(new BigDecimal("0.50"));
        defaultCfg.setCodingWeight(new BigDecimal("1.00"));
        defaultCfg.setMinEvidences(2);
        defaultCfg.setAggregationPolicy("LATEST");

        lenient().when(configRepository.findFirstByGroupIdIsNullAndActiveTrueOrderByVersionNumberDesc())
                .thenReturn(Optional.of(defaultCfg));
        lenient().when(competencyRepository.findAllByOrderByDisplayOrderAscIdAsc())
                .thenReturn(List.of(excelSkill));
        lenient().when(profileRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        lenient().when(scoreRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
    }

    @Test
    void newStudentWithoutEvidence_isNotAssessedAndHasNullOverallScore() {
        when(evidenceRepository.findByUserIdOrderByRecordedAtDesc(1L)).thenReturn(List.of());

        StudentCompetencyProfile prof = engineService.recalculateForStudent(1L, "TEST");
        assertNull(prof.getOverallScore());
        assertEquals(0, prof.getAssessedSkillsCount());
        assertEquals(1, prof.getNotAssessedCount());
        verify(scoreRepository).save(argThat(s -> s.getScore() == null && "NOT_ASSESSED".equals(s.getLevel())));
        verify(historyRepository, never()).save(any());
    }

    @Test
    void studentWithOnlyPracticeEvidence_normalizesWeightAndMarksProvisional() {
        CompetencyEvidence ev = new CompetencyEvidence();
        ev.setId(100L);
        ev.setUserId(2L);
        ev.setCompetencyId(10L);
        ev.setSourceType("OFFICE_PRACTICAL");
        ev.setSourceRefId(501L);
        ev.setNormalizedScore(new BigDecimal("7.50"));
        ev.setRecordedAt(LocalDateTime.now());

        when(evidenceRepository.findByUserIdOrderByRecordedAtDesc(2L)).thenReturn(List.of(ev));

        StudentCompetencyProfile prof = engineService.recalculateForStudent(2L, "PRACTICE_ONLY");
        assertEquals(new BigDecimal("7.50"), prof.getOverallScore());
        verify(scoreRepository).save(argThat(s ->
                new BigDecimal("7.50").equals(s.getScore())
                        && "INTERMEDIATE".equals(s.getLevel())
                        && Boolean.TRUE.equals(s.getProvisional())
                        && "PARTIAL".equals(s.getDataSufficiency())
        ));
    }

    @Test
    void duplicateSubmissionSync_isIdempotentViaUniqueSourceKey() {
        PracticeSubmission ps = new PracticeSubmission();
        ps.setId(99L);
        ps.setUserId(3L);
        ps.setLessonId(55L);
        ps.setOriginalFileName("bai_excel.xlsx");
        ps.setFileType("EXCEL");
        ps.setTotalScore(8.5);
        ps.setSubmittedAt(LocalDateTime.now());

        CompetencyEvidence existingEv = new CompetencyEvidence();
        existingEv.setId(777L);

        when(practiceSubmissionRepository.findByUserIdOrderBySubmittedAtDesc(3L)).thenReturn(List.of(ps));
        when(evidenceRepository.findByUserIdAndCompetencyIdAndSourceTypeAndSourceRefId(3L, 10L, "OFFICE_PRACTICAL", 99L))
                .thenReturn(Optional.of(existingEv));

        engineService.recalculateForStudent(3L, "REGRADE");

        verify(evidenceRepository).save(argThat(e -> Objects.equals(e.getId(), 777L)));
    }

    @Test
    void classifyLevel_matchesConfiguredThresholds() {
        assertEquals("NEEDS_IMPROVEMENT", engineService.classifyLevel(new BigDecimal("4.99"), defaultCfg));
        assertEquals("BASIC", engineService.classifyLevel(new BigDecimal("5.00"), defaultCfg));
        assertEquals("INTERMEDIATE", engineService.classifyLevel(new BigDecimal("6.50"), defaultCfg));
        assertEquals("PROFICIENT", engineService.classifyLevel(new BigDecimal("8.00"), defaultCfg));
        assertEquals("EXCELLENT", engineService.classifyLevel(new BigDecimal("9.00"), defaultCfg));
    }
}
