package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import com.ngoquanghieu.itlearning.codingpractice.controller.CodingPracticeApiController;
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

import java.math.BigDecimal;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblemLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmission;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTemplate;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTestCase;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingDraftRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingLanguageRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemLanguageRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTemplateRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTestCaseRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTopicRepository;
import com.ngoquanghieu.itlearning.codingpractice.service.CodingRateLimitService;
import com.ngoquanghieu.itlearning.codingpractice.service.CodingSubmissionJudgeService;
import com.ngoquanghieu.itlearning.codingpractice.service.Judge0ClientService;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.*;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class CodingPracticeModuleTest {

    @Mock private CodingLanguageRepository languageRepository;
    @Mock private CodingTopicRepository topicRepository;
    @Mock private CodingProblemRepository problemRepository;
    @Mock private CodingTemplateRepository templateRepository;
    @Mock private CodingTestCaseRepository testCaseRepository;
    @Mock private CodingProblemLanguageRepository problemLanguageRepository;
    @Mock private CodingSubmissionRepository submissionRepository;
    @Mock private CodingProgressRepository progressRepository;
    @Mock private CodingDraftRepository draftRepository;
    @Mock private Judge0ClientService judge0Client;
    @Mock private CodingRateLimitService rateLimitService;
    @Mock private PythonRagClientService pythonRagClient;
    @Mock private MobileTokenService mobileTokenService;
    @Mock private UserRepository userRepository;
    @Mock private CodingSubmissionJudgeService mockJudgeService;

    @InjectMocks private CodingPracticeApiController controller;
    @InjectMocks private CodingSubmissionJudgeService realJudgeService;

    private MockHttpSession adminSession;
    private MockHttpSession instructorASession;
    private MockHttpSession instructorBSession;
    private MockHttpSession studentSession;
    private CodingLanguage pythonLang;

    @BeforeEach
    void setUp() {
        adminSession = makeSession(1L, "admin", "Admin", "ADMIN");
        instructorASession = makeSession(201L, "gvA", "Giảng viên A", "INSTRUCTOR");
        instructorBSession = makeSession(202L, "gvB", "Giảng viên B", "INSTRUCTOR");
        studentSession = makeSession(301L, "sv1", "Học viên 1", "STUDENT");

        pythonLang = new CodingLanguage();
        pythonLang.setId(1L);
        pythonLang.setCode("python");
        pythonLang.setName("Python 3");
        pythonLang.setVersionLabel("Python 3.8.1");
        pythonLang.setJudge0LanguageId(71);
        pythonLang.setMonacoLanguage("python");
        pythonLang.setIsActive(true);
    }

    private MockHttpSession makeSession(Long id, String un, String fn, String role) {
        MockHttpSession s = new MockHttpSession();
        s.setAttribute("userId", id);
        s.setAttribute("userName", un);
        s.setAttribute("userFullName", fn);
        s.setAttribute("userRole", role);
        return s;
    }

    @Test
    void judgeService_partialPass_doesNotMarkSolvedAndSumsWeightsOnScale10() {
        CodingProblem p = new CodingProblem();
        p.setId(10L);
        p.setCode("CP-001");
        p.setGradingMode(CodingPracticeConstants.MODE_STDIN_STDOUT);
        p.setTimeLimitMs(2000);
        p.setMemoryLimitKb(262144);

        CodingTestCase tc1 = new CodingTestCase();
        tc1.setId(1L); tc1.setName("Public 1"); tc1.setInputData("3 5"); tc1.setExpectedOutput("8");
        tc1.setIsPublic(true); tc1.setIsRequired(true); tc1.setScoreWeight(new BigDecimal("4.00"));

        CodingTestCase tc2 = new CodingTestCase();
        tc2.setId(2L); tc2.setName("Hidden 1"); tc2.setInputData("10 20"); tc2.setExpectedOutput("30");
        tc2.setIsPublic(false); tc2.setIsRequired(true); tc2.setScoreWeight(new BigDecimal("6.00"));

        CodingSubmission sub = new CodingSubmission();
        sub.setId(100L);
        sub.setProblem(p);
        sub.setUserId(301L);
        sub.setLanguage(pythonLang);
        sub.setRunType(CodingPracticeConstants.RUN_TYPE_SUBMIT);
        sub.setSourceCode("print(8)");

        when(submissionRepository.findById(100L)).thenReturn(Optional.of(sub));
        when(templateRepository.findByProblemIdAndLanguageId(10L, 1L)).thenReturn(Optional.empty());
        when(problemLanguageRepository.findByProblemIdAndLanguageId(10L, 1L)).thenReturn(Optional.empty());
        when(testCaseRepository.findByProblemIdOrderByOrderIndexAscIdAsc(10L)).thenReturn(List.of(tc1, tc2));
        when(judge0Client.execute(eq(71), anyString(), eq("3 5"), anyInt(), anyInt()))
                .thenReturn(new Judge0ClientService.ExecutionResult(CodingPracticeConstants.STATUS_ACCEPTED, "8\n", "", "", 20, 4096, "Accepted"));
        when(judge0Client.execute(eq(71), anyString(), eq("10 20"), anyInt(), anyInt()))
                .thenReturn(new Judge0ClientService.ExecutionResult(CodingPracticeConstants.STATUS_ACCEPTED, "8\n", "", "", 25, 4096, "Accepted"));
        when(submissionRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(progressRepository.findByUserIdAndProblemIdAndLanguageCode(301L, 10L, "python")).thenReturn(Optional.empty());

        List<CodingProgress> savedProgress = new ArrayList<>();
        when(progressRepository.save(any())).thenAnswer(inv -> {
            CodingProgress pr = inv.getArgument(0);
            savedProgress.add(pr);
            return pr;
        });

        CodingSubmission graded = realJudgeService.judgeSubmissionSync(100L);

        assertEquals(CodingPracticeConstants.STATUS_WRONG_ANSWER, graded.getStatus());
        assertEquals(new BigDecimal("4.00"), graded.getScore());
        assertEquals(1, graded.getPassedTests());
        assertEquals(2, graded.getTotalTests());
        assertFalse(savedProgress.isEmpty());
        // Không được đánh dấu SOLVED khi còn test case bắt buộc chưa qua
        assertEquals(CodingPracticeConstants.PROGRESS_ATTEMPTED, savedProgress.get(0).getStatus());
        assertEquals("python", savedProgress.get(0).getLanguageCode());
        assertEquals(new BigDecimal("4.00"), savedProgress.get(0).getBestScore());
    }

    @Test
    void functionBasedAssembly_injectsStudentCodeIntoHarness() {
        CodingProblem p = new CodingProblem();
        p.setGradingMode(CodingPracticeConstants.MODE_FUNCTION_BASED);
        CodingTemplate tpl = new CodingTemplate();
        tpl.setTestHarnessCode("{{STUDENT_CODE}}\nprint(is_prime(7))");

        String assembled = CodingSubmissionJudgeService.assembleSourceCode(p, tpl, "def is_prime(n): return True");
        assertTrue(assembled.contains("def is_prime(n): return True"));
        assertTrue(assembled.contains("print(is_prime(7))"));
        assertFalse(assembled.contains("{{STUDENT_CODE}}"));
    }

    @Test
    void judge0StatusMapping_handlesAllRequiredVerdicts() {
        assertEquals(CodingPracticeConstants.STATUS_ACCEPTED, Judge0ClientService.mapJudge0Status(3, 1024, 262144, "", ""));
        assertEquals(CodingPracticeConstants.STATUS_WRONG_ANSWER, Judge0ClientService.mapJudge0Status(4, 1024, 262144, "", ""));
        assertEquals(CodingPracticeConstants.STATUS_TIME_LIMIT_EXCEEDED, Judge0ClientService.mapJudge0Status(5, 1024, 262144, "", ""));
        assertEquals(CodingPracticeConstants.STATUS_COMPILATION_ERROR, Judge0ClientService.mapJudge0Status(6, 1024, 262144, "", ""));
        assertEquals(CodingPracticeConstants.STATUS_RUNTIME_ERROR, Judge0ClientService.mapJudge0Status(11, 1024, 262144, "ZeroDivisionError", ""));
        assertEquals(CodingPracticeConstants.STATUS_MEMORY_LIMIT_EXCEEDED, Judge0ClientService.mapJudge0Status(9, 262144, 262144, "MemoryError", ""));
        assertEquals(CodingPracticeConstants.STATUS_INTERNAL_ERROR, Judge0ClientService.mapJudge0Status(13, null, 262144, "", ""));
    }

    @Test
    void publishValidation_rejectsNonTenTotalOrUnverifiedReference() {
        CodingProblem p = new CodingProblem();
        p.setTitle("Bài test");
        p.setDescription("Mô tả");
        CodingProblemLanguage pl = new CodingProblemLanguage();
        pl.setLanguage(pythonLang);
        p.getProblemLanguages().add(pl);

        CodingTestCase tc = new CodingTestCase();
        tc.setIsRequired(true);
        tc.setScoreWeight(new BigDecimal("8.00"));
        p.getTestCases().add(tc);

        // Tổng = 8 != 10
        assertNotNull(CodingPracticeApiController.validateProblemForPublish(p));

        // Tổng = 10 nhưng chưa verify reference
        tc.setScoreWeight(new BigDecimal("10.00"));
        p.setReferenceVerified(false);
        assertNotNull(CodingPracticeApiController.validateProblemForPublish(p));

        // Tổng = 10 và đã verify reference -> hợp lệ
        p.setReferenceVerified(true);
        assertNull(CodingPracticeApiController.validateProblemForPublish(p));
    }

    @Test
    void security_hidesHiddenTestsAndReferenceSolutionFromStudents_andEnforcesOwnership() {
        CodingProblem p = new CodingProblem();
        p.setId(20L);
        p.setCode("CP-020");
        p.setTitle("Bài kiểm tra bảo mật");
        p.setDescription("Mô tả");
        p.setStatus(CodingPracticeConstants.PROBLEM_PUBLISHED);
        p.setCreatedBy(201L);

        CodingProblemLanguage pl = new CodingProblemLanguage();
        pl.setLanguage(pythonLang);
        pl.setIsEnabled(true);
        p.getProblemLanguages().add(pl);

        CodingTemplate tpl = new CodingTemplate();
        tpl.setLanguage(pythonLang);
        tpl.setStarterCode("# starter");
        tpl.setReferenceSolution("SECRET_REFERENCE_SOLUTION");
        tpl.setTestHarnessCode("SECRET_HARNESS");
        p.getTemplates().add(tpl);

        CodingTestCase pub = new CodingTestCase();
        pub.setId(1L); pub.setName("Public"); pub.setInputData("1"); pub.setExpectedOutput("2"); pub.setIsPublic(true);
        CodingTestCase hid = new CodingTestCase();
        hid.setId(2L); hid.setName("Hidden"); hid.setInputData("SECRET_IN"); hid.setExpectedOutput("SECRET_OUT"); hid.setIsPublic(false);
        p.getTestCases().add(pub);
        p.getTestCases().add(hid);

        when(problemRepository.findById(20L)).thenReturn(Optional.of(p));
        when(problemRepository.findByStatusOrderByDisplayOrderAscIdAsc(CodingPracticeConstants.PROBLEM_PUBLISHED)).thenReturn(List.of(p));
        when(draftRepository.findByUserIdAndProblemId(301L, 20L)).thenReturn(List.of());
        when(progressRepository.findByUserIdAndProblemId(301L, 20L)).thenReturn(Optional.empty());

        ResponseEntity<Map<String, Object>> studentRes = controller.getStudentProblemDetail(20L, null, studentSession, new MockHttpServletRequest());
        assertEquals(HttpStatus.OK, studentRes.getStatusCode());
        String bodyStr = studentRes.getBody().toString();
        assertFalse(bodyStr.contains("SECRET_REFERENCE_SOLUTION"));
        assertFalse(bodyStr.contains("SECRET_HARNESS"));
        assertFalse(bodyStr.contains("SECRET_IN"));
        assertFalse(bodyStr.contains("SECRET_OUT"));

        // Giảng viên B không thể sửa/xóa bài của Giảng viên A
        assertEquals(HttpStatus.FORBIDDEN, controller.manageGetProblem(20L, instructorBSession, new MockHttpServletRequest()).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, controller.manageDeleteProblem(20L, instructorBSession, new MockHttpServletRequest()).getStatusCode());

        // Admin được phép quản lý bài của Giảng viên A
        assertEquals(HttpStatus.OK, controller.manageGetProblem(20L, adminSession, new MockHttpServletRequest()).getStatusCode());
    }

    @Test
    void rateLimiter_blocksWhenThresholdExceeded() {
        CodingRateLimitService limiter = new CodingRateLimitService();
        for (int i = 0; i < 10; i++) {
            assertTrue(limiter.allowSubmit(999L));
        }
        assertFalse(limiter.allowSubmit(999L));
    }
}
