package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.grading.OfficeGradingDispatcherService;
import com.ngoquanghieu.itlearning.certbank.service.CertFileStorageService;
import com.ngoquanghieu.itlearning.certbank.service.CertScale10MigrationRunner;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import com.ngoquanghieu.itlearning.certbank.service.ExamRoomExecutionService;
import com.ngoquanghieu.itlearning.certbank.controller.WebCertBankApiController;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpSession;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CertExamScale10Test {

    @Mock private CertExamRepository examRepository;
    @Mock private SubjectRepository subjectRepository;
    @Mock private QuestionTopicRepository topicRepository;
    @Mock private BankQuestionRepository questionRepository;
    @Mock private PracticalTaskRepository practicalTaskRepository;
    @Mock private ExamQuestionRepository examQuestionRepository;
    @Mock private ExamPracticalTaskRepository examPracticalTaskRepository;
    @Mock private ExamAttemptRepository attemptRepository;
    @Mock private StudentAnswerRepository studentAnswerRepository;
    @Mock private TaskSubmissionRepository taskSubmissionRepository;
    @Mock private CertFileStorageService fileStorageService;
    @Mock private OfficeGradingDispatcherService gradingDispatcher;

    @InjectMocks private WebCertBankApiController controller;
    @InjectMocks private ExamRoomExecutionService roomService;

    private MockHttpSession adminSession;
    private MockHttpSession instructorASession;
    private MockHttpSession instructorBSession;
    private MockHttpSession studentSession;
    private Subject wordSubject;

    @BeforeEach
    void setUp() {
        adminSession = makeSession(1L, "admin", "Quản trị viên", "ADMIN");
        instructorASession = makeSession(201L, "gvA", "Giảng viên A", "INSTRUCTOR");
        instructorBSession = makeSession(202L, "gvB", "Giảng viên B", "INSTRUCTOR");
        studentSession = makeSession(301L, "sv1", "Học viên 1", "STUDENT");

        wordSubject = new Subject("WORD", "Microsoft Word", "fa-file-word", "Soạn thảo văn bản");
        wordSubject.setId(1L);
    }

    private MockHttpSession makeSession(Long id, String userName, String fullName, String role) {
        MockHttpSession s = new MockHttpSession();
        s.setAttribute("userId", id);
        s.setAttribute("userName", userName);
        s.setAttribute("userFullName", fullName);
        s.setAttribute("userRole", role);
        return s;
    }

    @Test
    void createMockExam_validScale10_succeeds() {
        when(subjectRepository.findById(1L)).thenReturn(Optional.of(wordSubject));
        when(examRepository.save(any(CertExam.class))).thenAnswer(inv -> {
            CertExam e = inv.getArgument(0);
            e.setId(10L);
            return e;
        });

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("title", "Tin học cơ bản - Thi thử Word 01");
        body.put("examType", "MOCK");
        body.put("subjectId", 1L);
        body.put("examFormat", "COMBINED");
        body.put("mcqTotalScore", 4.0);
        body.put("practicalTotalScoreConfig", 6.0);
        body.put("passScore", 5.0);
        body.put("durationMinutes", 45);

        ResponseEntity<Map<String, Object>> res = controller.createExam(body, instructorASession);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> examDto = (Map<String, Object>) res.getBody().get("exam");
        assertEquals(new BigDecimal("4.00"), examDto.get("mcqTotalScore"));
        assertEquals(new BigDecimal("6.00"), examDto.get("practicalTotalScoreConfig"));
        assertEquals(new BigDecimal("5.00"), examDto.get("passScore"));
        assertEquals("MOCK", examDto.get("examType"));
        assertNotNull(examDto.get("examCode"));
    }

    @Test
    void createExam_rejectsInvalidScale10TotalsAndNegativeAndPassScoreOver10() {
        when(subjectRepository.findById(1L)).thenReturn(Optional.of(wordSubject));

        // 1. Tổng lý thuyết + thực hành != 10
        Map<String, Object> badSum = Map.of(
                "title", "Đề sai tổng",
                "examType", "MOCK",
                "subjectId", 1L,
                "examFormat", "COMBINED",
                "mcqTotalScore", 5.0,
                "practicalTotalScoreConfig", 6.0,
                "passScore", 5.0
        );
        assertEquals(HttpStatus.BAD_REQUEST, controller.createExam(badSum, adminSession).getStatusCode());

        // 2. Điểm đạt vượt quá 10
        Map<String, Object> badPass = Map.of(
                "title", "Đề sai điểm đạt",
                "examType", "MOCK",
                "subjectId", 1L,
                "examFormat", "THEORY_ONLY",
                "passScore", 10.5
        );
        assertEquals(HttpStatus.BAD_REQUEST, controller.createExam(badPass, adminSession).getStatusCode());

        // 3. Thi thử thiếu điểm đạt
        Map<String, Object> missingPass = new LinkedHashMap<>();
        missingPass.put("title", "Đề thiếu điểm đạt");
        missingPass.put("examType", "MOCK");
        missingPass.put("subjectId", 1L);
        missingPass.put("examFormat", "THEORY_ONLY");
        missingPass.put("passScore", null);
        assertEquals(HttpStatus.BAD_REQUEST, controller.createExam(missingPass, adminSession).getStatusCode());
    }

    @Test
    void createPracticeExam_allowsNullPassScore() {
        when(subjectRepository.findById(1L)).thenReturn(Optional.of(wordSubject));
        when(examRepository.save(any(CertExam.class))).thenAnswer(inv -> {
            CertExam e = inv.getArgument(0);
            e.setId(11L);
            return e;
        });

        Map<String, Object> body = new LinkedHashMap<>();
        body.put("title", "Luyện tập Word cơ bản");
        body.put("examType", "PRACTICE");
        body.put("subjectId", 1L);
        body.put("examFormat", "THEORY_ONLY");
        body.put("passScore", null);
        body.put("enableTimeLimit", false);

        ResponseEntity<Map<String, Object>> res = controller.createExam(body, instructorASession);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> examDto = (Map<String, Object>) res.getBody().get("exam");
        assertNull(examDto.get("passScore"));
        assertEquals(new BigDecimal("10.00"), examDto.get("mcqTotalScore"));
    }

    @Test
    void ownershipAuthorization_blocksOtherInstructorAndStudent() {
        CertExam examOwnedByA = new CertExam();
        examOwnedByA.setId(50L);
        examOwnedByA.setTitle("Đề của GV A");
        examOwnedByA.setSubject(wordSubject);
        examOwnedByA.setCreatedBy(201L);

        when(examRepository.findById(50L)).thenReturn(Optional.of(examOwnedByA));

        // Giảng viên B không được xem quản trị / sửa / xóa đề của Giảng viên A
        assertEquals(HttpStatus.FORBIDDEN, controller.getExam(50L, instructorBSession).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, controller.updateExam(50L, Map.of("title", "Hack"), instructorBSession).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, controller.deleteExam(50L, instructorBSession).getStatusCode());

        // Học viên không được tạo / sửa / xóa đề
        assertEquals(HttpStatus.FORBIDDEN, controller.createExam(Map.of("title", "SV tạo"), studentSession).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, controller.getExam(50L, studentSession).getStatusCode());

        // Admin được phép xem chi tiết đề của Giảng viên A
        when(attemptRepository.countByExamId(50L)).thenReturn(0L);
        assertEquals(HttpStatus.OK, controller.getExam(50L, adminSession).getStatusCode());
    }

    @Test
    void bigDecimalGrading_noIntermediateRoundingDrift_threeQuestionsEqualTenExact() {
        CertExam exam = new CertExam();
        exam.setId(99L);
        exam.setTitle("Đề 3 câu 10 điểm");
        exam.setSubject(wordSubject);
        exam.setExamFormat(CertConstants.FORMAT_THEORY_ONLY);
        exam.setMcqTotalScore(new BigDecimal("10.00"));
        exam.setPassScore(new BigDecimal("5.00"));

        ExamAttempt attempt = new ExamAttempt();
        attempt.setId(100L);
        attempt.setExam(exam);
        attempt.setStudentId(301L);
        attempt.setStartedAt(LocalDateTime.now().minusMinutes(5));
        attempt.setDeadlineAt(LocalDateTime.now().plusMinutes(30));
        attempt.setStatus(CertConstants.ATTEMPT_IN_PROGRESS);

        BigDecimal exactThird = new BigDecimal("10.00").divide(BigDecimal.valueOf(3), 6, RoundingMode.HALF_UP);
        List<StudentAnswer> answers = new ArrayList<>();
        for (int i = 1; i <= 3; i++) {
            BankQuestion q = new BankQuestion();
            q.setId((long) i);
            QuestionOption opt = new QuestionOption("Đáp án đúng", true, 0);
            opt.setId((long) (i * 10));
            q.addOption(opt);

            StudentAnswer sa = new StudentAnswer();
            sa.setId((long) i);
            sa.setAttempt(attempt);
            sa.setQuestion(q);
            sa.setOrderIndex(i);
            sa.setExactWeight(exactThird);
            sa.setMaxScore(exactThird.setScale(2, RoundingMode.HALF_UP)); // 3.33
            sa.setSelectedOptionIds(String.valueOf(i * 10));
            answers.add(sa);
        }

        when(attemptRepository.findById(100L)).thenReturn(Optional.of(attempt));
        when(studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(100L)).thenReturn(answers);
        when(taskSubmissionRepository.findByAttemptIdOrderByIdAsc(100L)).thenReturn(List.of());
        when(attemptRepository.save(any(ExamAttempt.class))).thenAnswer(inv -> inv.getArgument(0));

        CertUser student = new CertUser(301L, "Học viên 1", "STUDENT");
        ExamAttempt graded = roomService.submitExam(100L, student, false);

        // Phải đúng bằng 10.00, KHÔNG bị lệch thành 9.99 do làm tròn từng câu 3.33 * 3
        assertEquals(new BigDecimal("10.00"), graded.getMcqScore());
        assertEquals(new BigDecimal("10.00"), graded.getTotalScore());
        assertTrue(graded.getPassed());
    }

    @Test
    void legacyScale1000Migration_scalesProportionallyToScale10() {
        assertEquals(new BigDecimal("4.00"), CertScale10MigrationRunner.scale(new BigDecimal("400"), new BigDecimal("1000")));
        assertEquals(new BigDecimal("6.00"), CertScale10MigrationRunner.scale(new BigDecimal("600"), new BigDecimal("1000")));
        assertEquals(new BigDecimal("7.00"), CertScale10MigrationRunner.scale(new BigDecimal("700"), new BigDecimal("1000")));
        assertEquals(new BigDecimal("8.75"), CertScale10MigrationRunner.scale(new BigDecimal("875"), new BigDecimal("1000")));
    }
}
