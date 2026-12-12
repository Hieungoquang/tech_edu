package com.ngoquanghieu.itlearning.mistake;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingSubmissionRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyMappingRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRecommendationRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRepository;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService;
import com.ngoquanghieu.itlearning.mistake.service.MistakeAiClientService;
import com.ngoquanghieu.itlearning.mistake.service.MistakeAnalysisEngineService;
import com.ngoquanghieu.itlearning.mistake.service.MistakeService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmission;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmissionResult;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeConfig;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeOccurrence;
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
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class MistakeAnalysisEngineTest {

    @Mock private StudentMistakeRepository mistakeRepository;
    @Mock private MistakeOccurrenceRepository occurrenceRepository;
    @Mock private MistakeEvidenceRepository evidenceRepository;
    @Mock private MistakeResolutionHistoryRepository resolutionHistoryRepository;
    @Mock private MistakeReviewScheduleRepository scheduleRepository;
    @Mock private MistakeConfigRepository configRepository;
    @Mock private CompetencyMappingRepository competencyMappingRepository;
    @Mock private CompetencyRepository competencyRepository;
    @Mock private ExamAttemptRepository examAttemptRepository;
    @Mock private StudentAnswerRepository studentAnswerRepository;
    @Mock private TaskSubmissionRepository taskSubmissionRepository;
    @Mock private CodingSubmissionRepository codingSubmissionRepository;

    @InjectMocks
    private MistakeAnalysisEngineService engineService;

    private MistakeConfig defaultCfg;

    @BeforeEach
    void setup() {
        defaultCfg = new MistakeConfig();
        defaultCfg.setDomain("DEFAULT");
        defaultCfg.setRequiredCorrectStreak(2);
        defaultCfg.setSpacedIntervalsCsv("1,3,7,14,30");
        defaultCfg.setHighPriorityMinOccurrences(3);
        defaultCfg.setMediumPriorityMinOccurrences(2);

        lenient().when(configRepository.findByDomain(any())).thenReturn(Optional.of(defaultCfg));
        lenient().when(mistakeRepository.save(any())).thenAnswer(inv -> {
            StudentMistake m = inv.getArgument(0);
            if (m.getId() == null) m.setId(100L);
            return m;
        });
        lenient().when(occurrenceRepository.save(any())).thenAnswer(inv -> {
            MistakeOccurrence o = inv.getArgument(0);
            if (o.getId() == null) o.setId(200L);
            return o;
        });
    }

    @Test
    void ignoresCodingInternalError_andDoesNotExposeHiddenTestCases() {
        CodingProblem prob = new CodingProblem();
        prob.setId(1L);
        prob.setTitle("Tính tổng mảng");

        CodingLanguage lang = new CodingLanguage();
        lang.setCode("python");

        CodingSubmission internalErr = new CodingSubmission();
        internalErr.setId(10L);
        internalErr.setRunType(CodingPracticeConstants.RUN_TYPE_SUBMIT);
        internalErr.setStatus(CodingPracticeConstants.STATUS_INTERNAL_ERROR);
        internalErr.setProblem(prob);
        internalErr.setLanguage(lang);

        CodingSubmissionResult hiddenFail = new CodingSubmissionResult();
        hiddenFail.setIsPublic(false);
        hiddenFail.setPassed(false);
        hiddenFail.setTestCaseName("Hidden #1");
        hiddenFail.setExpectedOutputSnapshot("SECRET_42");

        CodingSubmission wrongAns = new CodingSubmission();
        wrongAns.setId(11L);
        wrongAns.setRunType(CodingPracticeConstants.RUN_TYPE_SUBMIT);
        wrongAns.setStatus(CodingPracticeConstants.STATUS_WRONG_ANSWER);
        wrongAns.setProblem(prob);
        wrongAns.setLanguage(lang);
        wrongAns.setResults(List.of(hiddenFail));

        when(codingSubmissionRepository.findByUserIdOrderByCreatedAtDesc(1L)).thenReturn(List.of(internalErr, wrongAns));
        when(mistakeRepository.findByUserIdAndGroupKey(any(), any())).thenReturn(Optional.empty());

        engineService.syncMistakesForUser(1L);

        // Chỉ ghi nhận wrongAns (id=11), bỏ qua internalErr (id=10), và không lộ SECRET_42
        verify(occurrenceRepository, times(1)).save(argThat(o -> Objects.equals(o.getSourceRefId(), 11L)));
        verify(evidenceRepository).save(argThat(ev -> ev.getFailedPublicTestCase() == null));
    }

    @Test
    void ignoresNeedsReviewAndUnsupportedOfficeCriteria() {
        Subject excelSubj = new Subject();
        excelSubj.setName("Microsoft Excel");
        PracticalTask task = new PracticalTask();
        task.setId(5L);
        task.setTitle("Bài Excel 1");
        task.setSubject(excelSubj);

        SubmissionGradingResult needsReview = new SubmissionGradingResult();
        needsReview.setId(1L);
        needsReview.setStatus("NEEDS_REVIEW");
        needsReview.setPassed(false);
        needsReview.setCriteriaName("Biểu đồ");

        SubmissionGradingResult failedFormula = new SubmissionGradingResult();
        failedFormula.setId(2L);
        failedFormula.setStatus("FAILED");
        failedFormula.setPassed(false);
        failedFormula.setCriteriaId(20L);
        failedFormula.setCriteriaName("Hàm IF");
        failedFormula.setMaxScore(new BigDecimal("2.00"));
        failedFormula.setScoreEarned(BigDecimal.ZERO);

        TaskSubmission ts = new TaskSubmission();
        ts.setId(50L);
        ts.setGraded(true);
        ts.setTask(task);
        ts.setResults(List.of(needsReview, failedFormula));

        ExamAttempt attempt = new ExamAttempt();
        attempt.setId(77L);
        attempt.setStatus("COMPLETED");

        when(examAttemptRepository.findByStudentIdOrderByStartedAtDesc(2L)).thenReturn(List.of(attempt));
        when(taskSubmissionRepository.findByAttemptIdOrderByIdAsc(77L)).thenReturn(List.of(ts));
        when(mistakeRepository.findByUserIdAndGroupKey(any(), any())).thenReturn(Optional.empty());

        engineService.syncMistakesForUser(2L);

        verify(occurrenceRepository, times(1)).save(argThat(o -> Objects.equals(o.getSourceRefId(), 2L)));
    }

    @Test
    void undisclosedExam_hidesCorrectAnswerInEvidence() {
        CertExam exam = new CertExam();
        exam.setId(9L);
        exam.setTitle("Đề thi chưa mở đáp án");
        exam.setResultVisibility("SCORE_ONLY");

        BankQuestion q = new BankQuestion();
        q.setId(30L);
        q.setContent("2 + 2 = ?");
        q.setCorrectTextAnswer("4");

        StudentAnswer sa = new StudentAnswer();
        sa.setId(40L);
        sa.setQuestion(q);
        sa.setIsCorrect(false);
        sa.setAnswerText("5");

        ExamAttempt attempt = new ExamAttempt();
        attempt.setId(88L);
        attempt.setStatus("COMPLETED");
        attempt.setExam(exam);

        when(examAttemptRepository.findByStudentIdOrderByStartedAtDesc(3L)).thenReturn(List.of(attempt));
        when(studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(88L)).thenReturn(List.of(sa));
        when(mistakeRepository.findByUserIdAndGroupKey(any(), any())).thenReturn(Optional.empty());

        engineService.syncMistakesForUser(3L);

        verify(evidenceRepository).save(argThat(ev ->
                Boolean.FALSE.equals(ev.getAnswerDisclosed())
                        && "[Chưa công bố đáp án]".equals(ev.getCorrectAnswer())
        ));
    }

    @Test
    void duplicateOccurrenceEvent_isIdempotentAndDoesNotIncrementCount() {
        StudentMistake existing = new StudentMistake();
        existing.setId(100L);
        existing.setUserId(4L);
        existing.setOccurrenceCount(1);
        existing.setStatus("UNRESOLVED");

        MistakeOccurrence occ = new MistakeOccurrence();
        occ.setId(200L);

        when(mistakeRepository.findByUserIdAndGroupKey(4L, "G1")).thenReturn(Optional.of(existing));
        when(occurrenceRepository.findByUserIdAndSourceTypeAndSourceRefIdAndMistakeId(4L, "CODING", 99L, 100L))
                .thenReturn(Optional.of(occ));

        engineService.recordOccurrence(4L, "G1", "Lỗi", "CODING", "WRONG_ANSWER", "Python",
                null, "K1", "Desc", "CODING", 99L, "Bài 1", LocalDateTime.now(), null);

        assertEquals(1, existing.getOccurrenceCount());
        verify(occurrenceRepository, never()).save(any());
    }

    @Test
    void resolutionRequiresTwoCorrectReviews_andReopensIfRepeated() {
        StudentMistake m = new StudentMistake();
        m.setId(100L);
        m.setUserId(5L);
        m.setDomain("THEORY");
        m.setStatus("REVIEWING");
        m.setCorrectReviewStreak(0);

        MistakeService svc = new MistakeService(
                engineService, mock(MistakeAiClientService.class), mock(StudentAnalyticsCollectorService.class),
                mock(MistakeCategoryRepository.class), mistakeRepository, occurrenceRepository, evidenceRepository,
                mock(MistakeAiExplanationRepository.class), mock(MistakeNoteRepository.class),
                mock(MistakeRecommendationRepository.class), mock(MistakeReviewSessionRepository.class),
                mock(MistakeReviewItemRepository.class), resolutionHistoryRepository, scheduleRepository,
                configRepository, mock(BankQuestionRepository.class), competencyMappingRepository,
                competencyRepository, mock(LearningPathRepository.class), mock(LearningPathRecommendationRepository.class),
                mock(UserRepository.class), mock(CourseRepository.class), mock(EnrollmentRepository.class),
                mock(OnlineClassroomRepository.class), mock(ClassroomAttendanceRepository.class), examAttemptRepository
        );

        // Lần 1 đúng -> chưa RESOLVED
        boolean firstResolved = svc.applyReviewOutcomeToMistake(m, true, "SESSION:1");
        assertFalse(firstResolved);
        assertEquals("REVIEWING", m.getStatus());

        // Lần 2 đúng -> RESOLVED
        boolean secondResolved = svc.applyReviewOutcomeToMistake(m, true, "SESSION:2");
        assertTrue(secondResolved);
        assertEquals("RESOLVED", m.getStatus());

        // Truy cập trái phép bởi user khác -> AccessDeniedException
        when(mistakeRepository.findById(100L)).thenReturn(Optional.of(m));
        assertThrows(AccessDeniedException.class, () -> svc.getMistakeDetail(999L, 100L));
    }
}
