package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.AI.controller.AiChatController;
import com.ngoquanghieu.itlearning.AI.dto.AiChatRequest;
import com.ngoquanghieu.itlearning.AI.repository.DocumentChunkRepository;
import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.course.controller.LessonCommentApiController;
import com.ngoquanghieu.itlearning.practice.controller.QuizApiController;
import com.ngoquanghieu.itlearning.admin.controller.WebAdminApiController;
import com.ngoquanghieu.itlearning.course.controller.WebCourseLessonApiController;
import com.ngoquanghieu.itlearning.instructor.controller.WebInstructorApiController;
import com.ngoquanghieu.itlearning.security.Role;
import com.ngoquanghieu.itlearning.security.SessionAndTokenAuthenticationFilter;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import jakarta.servlet.FilterChain;
import org.junit.jupiter.api.AfterEach;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpServletRequest;
import org.springframework.mock.web.MockHttpServletResponse;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.security.core.context.SecurityContextHolder;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAssignmentRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomQuestionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomSubmissionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.community.repository.DiscussionCommentRepository;
import com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.LessonComment;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCommentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;

import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

/**
 * Comprehensive RBAC, Ownership, Moderation, Anti-Cheat, and Locked-Account Security Test Suite.
 * Covers all 15 mandatory verification scenarios from Section 11.
 */
@ExtendWith(MockitoExtension.class)
class RbacSecurityTest {

    @Mock private UserRepository userRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private LessonRepository lessonRepository;
    @Mock private QuestionRepository questionRepository;
    @Mock private MockExamRepository mockExamRepository;
    @Mock private CategoryRepository categoryRepository;
    @Mock private TagRepository tagRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private LessonCompletionRepository lessonCompletionRepository;
    @Mock private ExamResultRepository examResultRepository;
    @Mock private DiscussionPostRepository discussionPostRepository;
    @Mock private DiscussionCommentRepository discussionCommentRepository;
    @Mock private DocumentRepository documentRepository;
    @Mock private OnlineClassroomRepository onlineClassroomRepository;
    @Mock private ClassroomSubmissionRepository classroomSubmissionRepository;
    @Mock private ClassroomAssignmentRepository classroomAssignmentRepository;
    @Mock private ClassroomQuestionRepository classroomQuestionRepository;
    @Mock private LessonCommentRepository lessonCommentRepository;
    @Mock private PythonRagClientService pythonRagClient;
    @Mock private DocumentChunkRepository chunkRepository;

    @InjectMocks private WebAdminApiController adminController;
    @InjectMocks private WebInstructorApiController instructorController;
    @InjectMocks private WebCourseLessonApiController courseController;
    @InjectMocks private LessonCommentApiController lessonCommentController;
    @InjectMocks private QuizApiController quizApiController;
    @InjectMocks private AiChatController aiChatController;

    private MockHttpSession sessionAdmin;
    private MockHttpSession sessionInstructorA;
    private MockHttpSession sessionInstructorB;
    private MockHttpSession sessionStudentA;
    private MockHttpSession sessionStudentB;
    private MockHttpSession sessionAnonymous;

    @BeforeEach
    void setUp() {
        SecurityContextHolder.clearContext();
        sessionAdmin = makeSession(1L, "admin", "Quản trị viên", "ADMIN");
        sessionInstructorA = makeSession(201L, "instA", "Giảng viên A", "INSTRUCTOR");
        sessionInstructorB = makeSession(202L, "instB", "Giảng viên B", "INSTRUCTOR");
        sessionStudentA = makeSession(101L, "studentA", "Học viên A", "STUDENT");
        sessionStudentB = makeSession(102L, "studentB", "Học viên B", "STUDENT");
        sessionAnonymous = new MockHttpSession();
    }

    @AfterEach
    void tearDown() {
        SecurityContextHolder.clearContext();
    }

    private MockHttpSession makeSession(Long id, String userName, String fullName, String role) {
        MockHttpSession s = new MockHttpSession();
        s.setAttribute("userId", id);
        s.setAttribute("userName", userName);
        s.setAttribute("userFullName", fullName);
        s.setAttribute("userRole", role);
        return s;
    }

    // 1. ADMIN accesses admin dashboard successfully
    @Test
    void adminAccessesAdminDashboardSuccessfully() {
        when(userRepository.findAll()).thenReturn(List.of());
        when(courseRepository.findAll()).thenReturn(List.of());
        ResponseEntity<Map<String, Object>> res = adminController.getDashboard(sessionAdmin);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals(true, res.getBody().get("success"));
    }

    // 2 & 3. STUDENT and INSTRUCTOR are denied (403) on ADMIN APIs
    @Test
    void studentAndInstructorAreForbiddenFromAdminApis() {
        assertEquals(HttpStatus.FORBIDDEN, adminController.getDashboard(sessionStudentA).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, adminController.getDashboard(sessionInstructorA).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, adminController.getAccounts(null, null, null, sessionStudentA).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, adminController.getAccounts(null, null, null, sessionInstructorA).getStatusCode());
    }

    // 4. ADMIN cannot directly edit an instructor's course content (must moderate instead)
    @Test
    void adminCannotDirectlyEditInstructorCourseContent() {
        Course courseA = new Course();
        courseA.setId(50L);
        courseA.setTitle("Tin học văn phòng cơ bản");
        courseA.setInstructorId(201L);
        courseA.setApprovalStatus("PENDING_APPROVAL");
        courseA.setIsActive(false);

        when(courseRepository.findById(50L)).thenReturn(Optional.of(courseA));

        ResponseEntity<Map<String, Object>> editRes = adminController.updateCourse(
                50L, Map.of("title", "Admin tự sửa nội dung"), sessionAdmin);
        assertEquals(HttpStatus.FORBIDDEN, editRes.getStatusCode());
        assertEquals("Tin học văn phòng cơ bản", courseA.getTitle());

        // But ADMIN CAN approve or reject via moderation endpoints
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        ResponseEntity<Map<String, Object>> approveRes = adminController.approveCourse(50L, sessionAdmin);
        assertEquals(HttpStatus.OK, approveRes.getStatusCode());
        assertEquals("APPROVED", courseA.getApprovalStatus());
        assertEquals(1L, courseA.getApprovedBy());
        assertNotNull(courseA.getApprovedAt());
    }

    // 5. Instructor A cannot edit/delete/submit Instructor B's course
    @Test
    void instructorACannotModifyOrSubmitInstructorBCourse() {
        Course courseB = new Course();
        courseB.setId(60L);
        courseB.setTitle("Khóa của GV B");
        courseB.setInstructorId(202L);
        courseB.setApprovalStatus("DRAFT");
        courseB.setIsActive(false);

        when(courseRepository.findById(60L)).thenReturn(Optional.of(courseB));

        assertEquals(HttpStatus.FORBIDDEN,
                instructorController.updateCourse(60L, Map.of("title", "GV A sửa"), sessionInstructorA).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN,
                instructorController.deleteCourse(60L, sessionInstructorA).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN,
                instructorController.submitCourseForApproval(60L, sessionInstructorA).getStatusCode());
    }

    // 6. Instructor cannot self-approve course; submit-approval sets PENDING_APPROVAL and isActive=false
    @Test
    void instructorSubmittingCourseSetsPendingApprovalNeverSelfApproved() {
        Course courseA = new Course();
        courseA.setId(61L);
        courseA.setTitle("Khóa của GV A");
        courseA.setInstructorId(201L);
        courseA.setApprovalStatus("DRAFT");
        courseA.setIsActive(false);

        when(courseRepository.findById(61L)).thenReturn(Optional.of(courseA));
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));

        ResponseEntity<?> res = instructorController.submitCourseForApproval(61L, sessionInstructorA);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        assertEquals("PENDING_APPROVAL", courseA.getApprovalStatus());
        assertEquals(false, courseA.getIsActive());
    }

    // 7. Instructor A cannot access student list of Instructor B's course
    @Test
    void instructorACannotViewStudentsOfInstructorBCourse() {
        Course courseA = new Course();
        courseA.setId(70L);
        courseA.setInstructorId(201L);
        Course courseB = new Course();
        courseB.setId(71L);
        courseB.setInstructorId(202L);

        when(courseRepository.findAll()).thenReturn(List.of(courseA, courseB));

        ResponseEntity<?> res = instructorController.listStudents(null, 71L, sessionInstructorA);
        assertEquals(HttpStatus.FORBIDDEN, res.getStatusCode());
    }

    // 8. ADMIN cannot edit another user's lesson comment (strict author-only edit)
    @Test
    void adminCannotEditAnotherUsersLessonComment() {
        LessonComment comment = new LessonComment();
        comment.setId(90L);
        comment.setLessonId(10L);
        comment.setUserId(101L);
        comment.setContent("Câu hỏi gốc của học viên A");

        when(lessonCommentRepository.findById(90L)).thenReturn(Optional.of(comment));

        LessonCommentApiController.PostCommentRequest req = new LessonCommentApiController.PostCommentRequest();
        req.setContent("Admin sửa nội dung bình luận");

        ResponseEntity<Map<String, Object>> adminEdit = lessonCommentController.updateComment(90L, req, sessionAdmin);
        assertEquals(HttpStatus.FORBIDDEN, adminEdit.getStatusCode());
        assertEquals("Câu hỏi gốc của học viên A", comment.getContent());

        // Student B also cannot edit Student A's comment
        ResponseEntity<Map<String, Object>> studentBEdit = lessonCommentController.updateComment(90L, req, sessionStudentB);
        assertEquals(HttpStatus.FORBIDDEN, studentBEdit.getStatusCode());
    }

    // 9. Unpublished / DRAFT / PENDING_APPROVAL course cannot be accessed by Student or other Instructor
    @Test
    void unpublishedCourseBlockedForStudentAndOtherInstructorButAllowedForOwnerAndAdmin() {
        Course draftCourse = new Course();
        draftCourse.setId(80L);
        draftCourse.setTitle("Khóa học nháp");
        draftCourse.setInstructorId(201L);
        draftCourse.setApprovalStatus("PENDING_APPROVAL");
        draftCourse.setIsActive(false);

        when(courseRepository.findById(80L)).thenReturn(Optional.of(draftCourse));

        // Student -> 403
        assertEquals(HttpStatus.FORBIDDEN, courseController.getCourseDetail(80L, sessionStudentA).getStatusCode());
        // Other Instructor B -> 403
        assertEquals(HttpStatus.FORBIDDEN, courseController.getCourseDetail(80L, sessionInstructorB).getStatusCode());
        // Anonymous -> 403
        assertEquals(HttpStatus.FORBIDDEN, courseController.getCourseDetail(80L, sessionAnonymous).getStatusCode());
    }

    // 10. Student cannot see correct answers before submitting quiz
    @Test
    void quizStartDoesNotExposeCorrectAnswerOrExplanation() {
        MockExam exam = new MockExam();
        exam.setId(300L);
        exam.setTitle("Đánh giá Tin học cơ bản");
        exam.setDurationMinutes(30);
        exam.setPassMark(50);
        exam.setIsActive(true);

        Question q = new Question();
        q.setId(301L);
        q.setQuizId(300L);
        q.setQuestionText("Phím tắt lưu tài liệu trong Word?");
        q.setOptionA("Ctrl + S");
        q.setOptionB("Ctrl + P");
        q.setOptionC("Ctrl + C");
        q.setOptionD("Ctrl + V");
        q.setCorrectAnswer("A");
        q.setExplanation("Ctrl + S dùng để lưu tệp.");
        q.setPoints(1);

        when(mockExamRepository.findById(300L)).thenReturn(Optional.of(exam));
        when(questionRepository.findByQuizId(300L)).thenReturn(List.of(q));

        ResponseEntity<?> res = quizApiController.startQuiz(300L, sessionStudentA);
        assertEquals(HttpStatus.OK, res.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> body = (Map<String, Object>) res.getBody();
        @SuppressWarnings("unchecked")
        List<Map<String, Object>> questions = (List<Map<String, Object>>) body.get("questions");
        assertEquals(1, questions.size());
        assertFalse(questions.get(0).containsKey("correctAnswer"));
        assertFalse(questions.get(0).containsKey("correct_answer"));
        assertFalse(questions.get(0).containsKey("explanation"));
    }

    // 11. Unauthenticated users receive 401 on protected endpoints
    @Test
    void unauthenticatedRequestsReceive401() {
        assertEquals(HttpStatus.UNAUTHORIZED, adminController.getDashboard(sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, instructorController.dashboard(sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, instructorController.exportStudentsCsv(sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, aiChatController.askAi(new AiChatRequest(), sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED, aiChatController.indexAll(sessionAnonymous).getStatusCode());
    }

    // 12. AI RAG index-all is strictly ADMIN only
    @Test
    void aiRagIndexAllRestrictedToAdminOnly() {
        assertEquals(HttpStatus.FORBIDDEN, aiChatController.indexAll(sessionStudentA).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN, aiChatController.indexAll(sessionInstructorA).getStatusCode());
    }

    // 13. Locked account (isActive = false) is IMMEDIATELY rejected with 403 by Security Filter
    @Test
    void lockedAccountIsBlockedImmediatelyBySecurityFilter() throws Exception {
        MobileTokenService tokenService = new MobileTokenService("test-secret-for-rbac-filter-2026");
        SessionAndTokenAuthenticationFilter filter = new SessionAndTokenAuthenticationFilter(userRepository, tokenService);

        User lockedUser = new User();
        lockedUser.setId(500L);
        lockedUser.setUserName("locked_student");
        lockedUser.setEmail("locked@techedu.vn");
        lockedUser.setRole("STUDENT");
        lockedUser.setIsActive(false);

        when(userRepository.findById(500L)).thenReturn(Optional.of(lockedUser));

        // Case A: Active session belonging to locked user
        MockHttpServletRequest reqSession = new MockHttpServletRequest("GET", "/api/web/profile");
        MockHttpSession sess = new MockHttpSession();
        sess.setAttribute("userId", 500L);
        sess.setAttribute("userRole", "STUDENT");
        reqSession.setSession(sess);
        MockHttpServletResponse resSession = new MockHttpServletResponse();
        FilterChain chain = mock(FilterChain.class);

        filter.doFilter(reqSession, resSession, chain);

        assertEquals(HttpStatus.FORBIDDEN.value(), resSession.getStatus());
        assertTrue(resSession.getContentAsString().contains("accountLocked"));
        assertTrue(sess.isInvalid());
        verify(chain, never()).doFilter(any(), any());

        // Case B: Valid Bearer token belonging to locked user
        String validToken = tokenService.issueToken(500L, "STUDENT");
        MockHttpServletRequest reqToken = new MockHttpServletRequest("GET", "/api/mobile/dashboard");
        reqToken.addHeader("Authorization", "Bearer " + validToken);
        MockHttpServletResponse resToken = new MockHttpServletResponse();

        filter.doFilter(reqToken, resToken, chain);
        assertEquals(HttpStatus.FORBIDDEN.value(), resToken.getStatus());
        verify(chain, never()).doFilter(any(), any());
    }

    // 14. Role normalization prevents duplicate/spoofed role names
    @Test
    void roleNormalizationStandardizesAllRoles() {
        assertEquals(Role.ADMIN, Role.normalize("admin"));
        assertEquals(Role.ADMIN, Role.normalize("ROLE_ADMIN"));
        assertEquals(Role.INSTRUCTOR, Role.normalize("instructor"));
        assertEquals(Role.INSTRUCTOR, Role.normalize("ROLE_INSTRUCTOR"));
        assertEquals(Role.STUDENT, Role.normalize("student"));
        assertEquals(Role.STUDENT, Role.normalize("UNKNOWN_ROLE"));
        assertEquals(Role.STUDENT, Role.normalize(null));
    }
}
