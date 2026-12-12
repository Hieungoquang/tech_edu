package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.grading.OfficeGradingDispatcherService;
import com.ngoquanghieu.itlearning.competency.controller.CompetencyAssessmentApiController;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.util.ReflectionTestUtils;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAiAnalysis;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAiAnalysisRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.certbank.service.AssessmentExcelExportService;
import com.ngoquanghieu.itlearning.certbank.service.CertFileStorageService;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import com.ngoquanghieu.itlearning.certbank.service.CompetencyAiAnalysisService;
import com.ngoquanghieu.itlearning.certbank.service.ExamRoomExecutionService;
import com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CompetencyAssessmentTest {

    @Mock private CertExamRepository examRepository;
    @Mock private SubjectRepository subjectRepository;
    @Mock private QuestionTopicRepository topicRepository;
    @Mock private BankQuestionRepository questionRepository;
    @Mock private ExamQuestionRepository examQuestionRepository;
    @Mock private ExamAttemptRepository attemptRepository;
    @Mock private StudentAnswerRepository studentAnswerRepository;
    @Mock private TaskSubmissionRepository submissionRepository;
    @Mock private ExamAiAnalysisRepository aiAnalysisRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private LessonRepository lessonRepository;
    @Mock private UserRepository userRepository;
    @Mock private MobileTokenService mobileTokenService;
    @Mock private CertFileStorageService fileStorageService;
    @Mock private OfficeGradingDispatcherService gradingDispatcher;
    @Mock private AssessmentExcelExportService excelExportService;
    @Mock private ExcelQuestionImportService excelImportService;

    @InjectMocks private ExamRoomExecutionService roomService;
    @InjectMocks private CompetencyAiAnalysisService aiService;
    @InjectMocks private CompetencyAssessmentApiController controller;

    private MockHttpSession adminSession;
    private MockHttpSession instructorASession;
    private MockHttpSession instructorBSession;
    private MockHttpSession studentASession;
    private MockHttpSession studentBSession;
    private MockHttpServletRequest httpReq;
    private Subject excelSubject;

    @BeforeEach
    void setUp() {
        ReflectionTestUtils.setField(controller, "examRoomService", roomService);
        ReflectionTestUtils.setField(controller, "aiAnalysisService", aiService);
        ReflectionTestUtils.setField(aiService, "pythonBaseUrl", "http://127.0.0.1:59999"); // simulate unreachable AI service

        adminSession = makeSession(1L, "admin", "Admin Root", "ADMIN");
        instructorASession = makeSession(101L, "gvA", "Giảng viên A", "INSTRUCTOR");
        instructorBSession = makeSession(102L, "gvB", "Giảng viên B", "INSTRUCTOR");
        studentASession = makeSession(201L, "svA", "Học viên A", "STUDENT");
        studentBSession = makeSession(202L, "svB", "Học viên B", "STUDENT");
        httpReq = new MockHttpServletRequest();

        excelSubject = new Subject("EXCEL", "Microsoft Excel", "fa-file-excel", "Bảng tính");
        excelSubject.setId(2L);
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
    void rbac_adminCannotEditInstructorContent_butCanHideAndRestore() {
        CertExam exam = new CertExam();
        exam.setId(50L);
        exam.setTitle("Đánh giá năng lực Excel");
        exam.setSubject(excelSubject);
        exam.setCreatedBy(101L); // Giảng viên A tạo
        exam.setStatus(CertConstants.EXAM_PUBLISHED);

        when(examRepository.findById(50L)).thenReturn(Optional.of(exam));
        when(examRepository.save(any(CertExam.class))).thenAnswer(i -> i.getArgument(0));

        // 1. Admin cố chỉnh sửa nội dung bài của Giảng viên A -> 403 FORBIDDEN
        ResponseEntity<Map<String, Object>> adminEdit = controller.instructorUpdate(
                50L, Map.of("title", "Admin sửa nội dung", "subjectId", 2L), adminSession, httpReq);
        assertEquals(HttpStatus.FORBIDDEN, adminEdit.getStatusCode());

        // 2. Giảng viên B cố chỉnh sửa bài của Giảng viên A -> 403 FORBIDDEN
        ResponseEntity<Map<String, Object>> gvBEdit = controller.instructorUpdate(
                50L, Map.of("title", "GV B sửa nội dung", "subjectId", 2L), instructorBSession, httpReq);
        assertEquals(HttpStatus.FORBIDDEN, gvBEdit.getStatusCode());

        // 3. Admin ẩn bài vi phạm -> 200 OK & học viên không thể bắt đầu làm bài
        ResponseEntity<Map<String, Object>> hideRes = controller.adminToggleVisibility(
                50L, Map.of("action", "HIDE", "reason", "Nội dung trùng lặp"), adminSession, httpReq);
        assertEquals(HttpStatus.OK, hideRes.getStatusCode());
        assertTrue(Boolean.TRUE.equals(exam.getHiddenByAdmin()));

        CertUser studentA = CertUser.from(studentASession);
        assertThrows(IllegalStateException.class, () -> roomService.startExam(50L, studentA));

        // 4. Admin khôi phục bài đánh giá -> 200 OK
        ResponseEntity<Map<String, Object>> restoreRes = controller.adminToggleVisibility(
                50L, Map.of("action", "RESTORE"), adminSession, httpReq);
        assertEquals(HttpStatus.OK, restoreRes.getStatusCode());
        assertFalse(Boolean.TRUE.equals(exam.getHiddenByAdmin()));
    }

    @Test
    void publish_blocksUnverifiedAiQuestions_untilInstructorVerifies() {
        CertExam exam = new CertExam();
        exam.setId(60L);
        exam.setTitle("Bài đánh giá có câu hỏi AI");
        exam.setSubject(excelSubject);
        exam.setDurationMinutes(30);
        exam.setCreatedBy(101L);

        BankQuestion aiQ = new BankQuestion();
        aiQ.setId(900L);
        aiQ.setSubject(excelSubject);
        aiQ.setContent("Hàm SUM dùng để làm gì?");
        aiQ.setAiGenerated(true);
        aiQ.setAiVerified(false); // Chưa xác nhận!

        ExamQuestion eq = new ExamQuestion();
        eq.setExam(exam);
        eq.setQuestion(aiQ);
        exam.getExamQuestions().add(eq);

        when(examRepository.findById(60L)).thenReturn(Optional.of(exam));
        when(questionRepository.findById(900L)).thenReturn(Optional.of(aiQ));
        when(examRepository.save(any(CertExam.class))).thenAnswer(i -> i.getArgument(0));

        // Chưa xác nhận AI -> từ chối xuất bản
        ResponseEntity<Map<String, Object>> failPub = controller.instructorPublish(60L, instructorASession, httpReq);
        assertEquals(HttpStatus.BAD_REQUEST, failPub.getStatusCode());

        // Giảng viên xác nhận câu hỏi AI -> xuất bản thành công
        ResponseEntity<Map<String, Object>> verifyRes = controller.verifyAiQuestion(60L, 900L, instructorASession, httpReq);
        assertEquals(HttpStatus.OK, verifyRes.getStatusCode());
        assertTrue(aiQ.getAiVerified());

        ResponseEntity<Map<String, Object>> okPub = controller.instructorPublish(60L, instructorASession, httpReq);
        assertEquals(HttpStatus.OK, okPub.getStatusCode());
        assertEquals(CertConstants.EXAM_PUBLISHED, exam.getStatus());
    }

    @Test
    void scale10Grading_allFiveQuestionTypes_snapshotImmutability_andSecurityChecks() {
        CertExam exam = new CertExam();
        exam.setId(70L);
        exam.setTitle("Đánh giá tổng hợp 5 dạng câu hỏi");
        exam.setSubject(excelSubject);
        exam.setExamFormat(CertConstants.FORMAT_THEORY_ONLY);
        exam.setMcqTotalScore(CertConstants.MAX_SCORE_SCALE_10);
        exam.setPassScore(new BigDecimal("6.00"));
        exam.setDurationMinutes(30);
        exam.setMaxAttempts(1);
        exam.setStatus(CertConstants.EXAM_PUBLISHED);

        // Q1: SINGLE_CHOICE (Đúng)
        BankQuestion q1 = new BankQuestion();
        q1.setId(1L); q1.setSubject(excelSubject); q1.setType(CertConstants.SINGLE_CHOICE); q1.setContent("Q1");
        QuestionOption q1o1 = new QuestionOption("A", true, 0); q1o1.setId(11L);
        QuestionOption q1o2 = new QuestionOption("B", false, 1); q1o2.setId(12L);
        q1.addOption(q1o1); q1.addOption(q1o2);

        // Q2: MULTIPLE_CHOICE (Đúng)
        BankQuestion q2 = new BankQuestion();
        q2.setId(2L); q2.setSubject(excelSubject); q2.setType(CertConstants.MULTIPLE_CHOICE); q2.setContent("Q2");
        QuestionOption q2o1 = new QuestionOption("A", true, 0); q2o1.setId(21L);
        QuestionOption q2o2 = new QuestionOption("B", true, 1); q2o2.setId(22L);
        QuestionOption q2o3 = new QuestionOption("C", false, 2); q2o3.setId(23L);
        q2.addOption(q2o1); q2.addOption(q2o2); q2.addOption(q2o3);

        // Q3: FILL_IN_BLANK (Đúng - không phân biệt hoa thường)
        BankQuestion q3 = new BankQuestion();
        q3.setId(3L); q3.setSubject(excelSubject); q3.setType(CertConstants.FILL_IN_BLANK); q3.setContent("Q3");
        q3.setCorrectTextAnswer("VLOOKUP|xlookup");

        // Q4: MATCHING (Đúng)
        BankQuestion q4 = new BankQuestion();
        q4.setId(4L); q4.setSubject(excelSubject); q4.setType(CertConstants.MATCHING); q4.setContent("Q4");
        q4.setMatchingPairsJson("[{\"left\":\"Ctrl+C\",\"right\":\"Copy\"},{\"left\":\"Ctrl+V\",\"right\":\"Paste\"}]");

        // Q5: TRUE_FALSE (Bỏ trống -> 0 điểm)
        BankQuestion q5 = new BankQuestion();
        q5.setId(5L); q5.setSubject(excelSubject); q5.setType(CertConstants.TRUE_FALSE); q5.setContent("Q5");
        QuestionOption q5o1 = new QuestionOption("Đúng", true, 0); q5o1.setId(51L);
        QuestionOption q5o2 = new QuestionOption("Sai", false, 1); q5o2.setId(52L);
        q5.addOption(q5o1); q5.addOption(q5o2);

        int idx = 1;
        for (BankQuestion q : List.of(q1, q2, q3, q4, q5)) {
            ExamQuestion eq = new ExamQuestion();
            eq.setExam(exam); eq.setQuestion(q); eq.setOrderIndex(idx++);
            exam.getExamQuestions().add(eq);
        }

        List<StudentAnswer> savedAnswers = new ArrayList<>();
        List<ExamAttempt> savedAttempts = new ArrayList<>();

        when(examRepository.findById(70L)).thenReturn(Optional.of(exam));
        when(attemptRepository.findFirstByExamIdAndStudentIdAndStatusOrderByStartedAtDesc(eq(70L), eq(201L), any()))
                .thenAnswer(inv -> savedAttempts.stream().filter(ExamAttempt::isInProgress).findFirst());
        when(attemptRepository.findByStudentIdOrderByStartedAtDesc(201L)).thenAnswer(inv -> new ArrayList<>(savedAttempts));
        when(attemptRepository.save(any(ExamAttempt.class))).thenAnswer(inv -> {
            ExamAttempt a = inv.getArgument(0);
            if (a.getId() == null) { a.setId(500L); savedAttempts.add(a); }
            return a;
        });
        when(attemptRepository.findById(500L)).thenAnswer(inv -> savedAttempts.stream().findFirst());
        when(studentAnswerRepository.save(any(StudentAnswer.class))).thenAnswer(inv -> {
            StudentAnswer sa = inv.getArgument(0);
            if (sa.getId() == null) { sa.setId((long) (savedAnswers.size() + 1)); savedAnswers.add(sa); }
            return sa;
        });
        when(studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(500L)).thenReturn(savedAnswers);
        when(submissionRepository.findByAttemptIdOrderByIdAsc(500L)).thenReturn(List.of());

        CertUser studentA = CertUser.from(studentASession);
        CertUser studentB = CertUser.from(studentBSession);

        // 1. Bắt đầu làm bài
        ExamAttempt att = roomService.startExam(70L, studentA);
        assertEquals(5, savedAnswers.size());
        LocalDateTime originalDeadline = att.getDeadlineAt();

        // 2. Reload trang / gọi lại startExam -> khôi phục đúng attempt cũ, không đặt lại thời gian
        ExamAttempt resumed = roomService.startExam(70L, studentA);
        assertEquals(att.getId(), resumed.getId());
        assertEquals(originalDeadline, resumed.getDeadlineAt());

        // 3. Kiểm tra API phòng thi KHÔNG lộ đáp án đúng & chặn truy cập trái quyền từ Student B
        ResponseEntity<Map<String, Object>> forbiddenRoom = controller.studentRoom(500L, studentBSession, httpReq);
        assertEquals(HttpStatus.FORBIDDEN, forbiddenRoom.getStatusCode());

        ResponseEntity<Map<String, Object>> okRoom = controller.studentRoom(500L, studentASession, httpReq);
        assertEquals(HttpStatus.OK, okRoom.getStatusCode());
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> roomQs = (List<Map<String, Object>>) okRoom.getBody().get("questions");
        assertFalse(roomQs.get(0).containsKey("correctTextAnswer"));
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> q1Opts = (List<Map<String, Object>>) roomQs.get(0).get("options");
        assertFalse(q1Opts.get(0).containsKey("isCorrect"));

        // 4. Lưu đáp án 4 câu đầu, bỏ trống câu 5
        roomService.saveAnswerFull(500L, 1L, List.of(11L), null, false, studentA);
        roomService.saveAnswerFull(500L, 2L, List.of(21L, 22L), null, true, studentA);
        roomService.saveAnswerFull(500L, 3L, null, "  vlookup ", false, studentA);
        roomService.saveAnswerFull(500L, 4L, null, "{\"Ctrl+C\":\"Copy\",\"Ctrl+V\":\"Paste\"}", false, studentA);

        // 5. Giảng viên sửa đáp án gốc của câu 3 sau khi học viên đã bắt đầu làm bài -> Snapshot phải bảo toàn kết quả!
        q3.setCorrectTextAnswer("CHANGED_AFTER_START");

        // 6. Nộp bài & kiểm tra điểm: 4/5 câu đúng = 8.00/10 -> Đạt (>= 6.00)
        ExamAttempt graded = roomService.submitExam(500L, studentA, false);
        assertEquals(new BigDecimal("8.00"), graded.getTotalScore());
        assertTrue(graded.getPassed());
        assertEquals(4, graded.getCorrectCount());

        // 7. Nộp bài trùng lặp (Idempotent) -> không lỗi, giữ nguyên điểm
        ExamAttempt duplicateSubmit = roomService.submitExam(500L, studentA, false);
        assertEquals(new BigDecimal("8.00"), duplicateSubmit.getTotalScore());

        // 8. Giới hạn số lần làm bài (maxAttempts = 1) -> chặn làm lần 2
        assertThrows(IllegalStateException.class, () -> roomService.startExam(70L, studentA));
    }

    @Test
    void aiAnalysis_whenAiServiceOffline_returnsGracefulFallbackWithRealSystemLessons() {
        CertExam exam = new CertExam();
        exam.setId(80L);
        exam.setTitle("Đánh giá Excel cơ bản");
        exam.setSubject(excelSubject);
        exam.setCourseId(10L);
        exam.setAllowAiExplanation(true);

        ExamAttempt attempt = new ExamAttempt();
        attempt.setId(800L);
        attempt.setExam(exam);
        attempt.setStudentId(201L);
        attempt.setStatus(CertConstants.ATTEMPT_GRADED);
        attempt.setTotalScore(new BigDecimal("4.00"));
        attempt.setMaxScore(new BigDecimal("10.00"));
        attempt.setPassScore(new BigDecimal("5.00"));
        attempt.setPassed(false);
        attempt.setCorrectCount(2);
        attempt.setQuestionCount(5);

        Course realCourse = new Course();
        realCourse.setId(10L);
        realCourse.setTitle("Khóa học Excel toàn diện");

        Lesson realLesson = new Lesson();
        realLesson.setId(99L);
        realLesson.setCourseId(10L);
        realLesson.setTitle("Bài 3: Hàm VLOOKUP và tham chiếu ô");
        realLesson.setIsPublished(true);

        when(aiAnalysisRepository.findByAttemptId(800L)).thenReturn(Optional.empty());
        when(studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(800L)).thenReturn(List.of());
        when(courseRepository.findAll()).thenReturn(List.of(realCourse));
        when(lessonRepository.findByCourseIdOrderByOrderIndex(10L)).thenReturn(List.of(realLesson));
        when(lessonRepository.findByIsPublishedTrue()).thenReturn(List.of(realLesson));
        when(aiAnalysisRepository.save(any(ExamAiAnalysis.class))).thenAnswer(i -> i.getArgument(0));

        ExamAiAnalysis analysis = aiService.analyzeOrGet(attempt, false);
        assertEquals("FALLBACK", analysis.getStatus());
        assertNotNull(analysis.getOverallFeedback());
        assertTrue(analysis.getRecommendedLessonsJson().contains("/courses/10/lessons/99"));
    }
}
