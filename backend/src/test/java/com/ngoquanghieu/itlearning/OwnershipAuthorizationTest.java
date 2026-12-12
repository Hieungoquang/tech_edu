package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.classroom.controller.WebClassroomCommunityApiController;
import com.ngoquanghieu.itlearning.course.controller.WebCourseLessonApiController;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.mock.web.MockHttpSession;

import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.community.entity.DiscussionComment;
import com.ngoquanghieu.itlearning.community.entity.DiscussionPost;
import com.ngoquanghieu.itlearning.community.repository.DiscussionCommentRepository;
import com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCommentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class OwnershipAuthorizationTest {

    @Mock private DiscussionPostRepository discussionPostRepository;
    @Mock private DiscussionCommentRepository discussionCommentRepository;
    @Mock private OnlineClassroomRepository onlineClassroomRepository;
    @Mock private ClassroomAttendanceRepository classroomAttendanceRepository;
    @Mock private NotificationService notificationService;
    @Mock private UserRepository userRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private LessonRepository lessonRepository;
    @Mock private LessonCommentRepository lessonCommentRepository;

    @InjectMocks private WebClassroomCommunityApiController communityController;
    @InjectMocks private WebCourseLessonApiController courseController;

    private MockHttpSession sessionA;
    private MockHttpSession sessionB;
    private MockHttpSession sessionInstructorA;
    private MockHttpSession sessionInstructorB;
    private MockHttpSession sessionAdmin;
    private MockHttpSession sessionAnonymous;

    @BeforeEach
    void setUp() {
        sessionA = makeSession(101L, "userA", "Người dùng A", "STUDENT");
        sessionB = makeSession(102L, "userB", "Người dùng B", "STUDENT");
        sessionInstructorA = makeSession(201L, "instA", "Giảng viên A", "INSTRUCTOR");
        sessionInstructorB = makeSession(202L, "instB", "Giảng viên B", "INSTRUCTOR");
        sessionAdmin = makeSession(1L, "admin", "Quản trị viên", "ADMIN");
        sessionAnonymous = new MockHttpSession();
    }

    private MockHttpSession makeSession(Long id, String userName, String fullName, String role) {
        MockHttpSession s = new MockHttpSession();
        s.setAttribute("userId", id);
        s.setAttribute("userName", userName);
        s.setAttribute("userFullName", fullName);
        s.setAttribute("userRole", role);
        return s;
    }

    private DiscussionPost postOwnedByA(Long postId) {
        DiscussionPost p = new DiscussionPost();
        p.setId(postId);
        p.setUserId(101L);
        p.setAuthorName("Người dùng A");
        p.setAuthorRole("STUDENT");
        p.setTitle("Bài viết của A");
        p.setContent("Nội dung ban đầu của A");
        p.setCategory("Microsoft Excel");
        p.setIsHidden(false);
        p.setIsPinned(false);
        p.setCreatedAt(LocalDateTime.now());
        return p;
    }

    private DiscussionComment commentOwnedByB(Long commentId, Long postId, Long parentId) {
        DiscussionComment c = new DiscussionComment();
        c.setId(commentId);
        c.setPostId(postId);
        c.setParentId(parentId);
        c.setUserId(102L);
        c.setAuthorName("Người dùng B");
        c.setAuthorRole("STUDENT");
        c.setContent("Bình luận của B");
        c.setCreatedAt(LocalDateTime.now());
        return c;
    }

    // ==================== 1. UNAUTHENTICATED (401) ====================

    @Test
    void unauthenticatedUserCannotCreateEditDeletePostOrCommentOrPin() {
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.createCommunityPost(Map.of("title", "Test", "content", "Body"), sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.updateCommunityPost(1L, Map.of("title", "Hack", "content", "Hack"), sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.deleteCommunityPost(1L, sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.addCommunityComment(1L, Map.of("content", "Hi"), sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.updateCommunityComment(1L, Map.of("content", "Hi"), sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.deleteCommunityComment(1L, sessionAnonymous).getStatusCode());
        assertEquals(HttpStatus.UNAUTHORIZED,
                communityController.togglePinPost(1L, sessionAnonymous).getStatusCode());
    }

    // ==================== 2. ACCOUNT A CREATES, EDITS, DELETES OWN POST ====================

    @Test
    void userACreatesPostIgnoringSpoofedUserIdAndCanEditAndDeleteOwnPost() {
        when(discussionPostRepository.save(any(DiscussionPost.class))).thenAnswer(inv -> {
            DiscussionPost p = inv.getArgument(0);
            if (p.getId() == null) p.setId(10L);
            return p;
        });

        // Attempt to spoof userId=999 in request body -> must be ignored, owner must be 101L
        Map<String, Object> createBody = Map.of(
                "title", "Hỏi về hàm VLOOKUP",
                "content", "Cách dùng VLOOKUP?",
                "category", "Microsoft Excel",
                "userId", 999L
        );
        ResponseEntity<Map<String, Object>> createRes = communityController.createCommunityPost(createBody, sessionA);
        assertEquals(HttpStatus.OK, createRes.getStatusCode());
        @SuppressWarnings("unchecked")
        Map<String, Object> createdPost = (Map<String, Object>) createRes.getBody().get("post");
        assertEquals(101L, createdPost.get("userId"));
        assertEquals(101L, createdPost.get("authorId"));
        assertEquals(true, createdPost.get("canEdit"));
        assertEquals(true, createdPost.get("canDelete"));

        // User A edits own post
        DiscussionPost post = postOwnedByA(10L);
        when(discussionPostRepository.findById(10L)).thenReturn(Optional.of(post));
        ResponseEntity<Map<String, Object>> editRes = communityController.updateCommunityPost(
                10L, Map.of("title", "Tiêu đề mới của A", "content", "Nội dung mới", "category", "Microsoft Word"), sessionA);
        assertEquals(HttpStatus.OK, editRes.getStatusCode());
        assertEquals("Tiêu đề mới của A", post.getTitle());
        assertEquals("Microsoft Word", post.getCategory());
        assertEquals(101L, post.getUserId());

        // User A deletes own post
        when(discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(10L)).thenReturn(Collections.emptyList());
        ResponseEntity<Map<String, Object>> deleteRes = communityController.deleteCommunityPost(10L, sessionA);
        assertEquals(HttpStatus.OK, deleteRes.getStatusCode());
        verify(discussionPostRepository, times(1)).delete(post);
    }

    // ==================== 3. ACCOUNT B VIEWS A'S POST & CANNOT EDIT/DELETE IT ====================

    @Test
    void userBCanViewAndCommentOnPostAButGets403OnEditOrDelete() {
        DiscussionPost post = postOwnedByA(10L);
        when(discussionPostRepository.findById(10L)).thenReturn(Optional.of(post));
        when(discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(10L)).thenReturn(Collections.emptyList());
        when(discussionPostRepository.findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc()).thenReturn(List.of(post));

        // B views A's post -> 200 OK, canEdit=false, canDelete=false
        ResponseEntity<Map<String, Object>> detailRes = communityController.getCommunityPostDetail(10L, sessionB);
        assertEquals(HttpStatus.OK, detailRes.getStatusCode());
        assertEquals(false, detailRes.getBody().get("canEdit"));
        assertEquals(false, detailRes.getBody().get("canDelete"));

        // B comments on A's post -> 200 OK
        when(discussionCommentRepository.save(any(DiscussionComment.class))).thenAnswer(inv -> {
            DiscussionComment c = inv.getArgument(0);
            c.setId(50L);
            return c;
        });
        when(discussionCommentRepository.countByPostId(10L)).thenReturn(1L);
        ResponseEntity<Map<String, Object>> commentRes = communityController.addCommunityComment(
                10L, Map.of("content", "Mình góp ý thêm nhé!"), sessionB);
        assertEquals(HttpStatus.OK, commentRes.getStatusCode());

        // B calls direct API to edit A's post -> 403 Forbidden
        ResponseEntity<Map<String, Object>> hackEdit = communityController.updateCommunityPost(
                10L, Map.of("title", "B hack tiêu đề", "content", "B hack nội dung"), sessionB);
        assertEquals(HttpStatus.FORBIDDEN, hackEdit.getStatusCode());
        assertEquals("Bài viết của A", post.getTitle());

        // B calls direct API to delete A's post -> 403 Forbidden
        ResponseEntity<Map<String, Object>> hackDelete = communityController.deleteCommunityPost(10L, sessionB);
        assertEquals(HttpStatus.FORBIDDEN, hackDelete.getStatusCode());
        verify(discussionPostRepository, never()).delete(any());
    }

    // ==================== 4. POST OWNER A CANNOT EDIT/DELETE B'S COMMENT; B CAN ====================

    @Test
    void postOwnerACannotEditOrDeleteBCommentWhileBCanEditAndDeleteOwnComment() {
        DiscussionComment commentB = commentOwnedByB(50L, 10L, null);
        when(discussionCommentRepository.findById(50L)).thenReturn(Optional.of(commentB));

        // A (post owner!) tries to edit B's comment -> 403 Forbidden
        ResponseEntity<Map<String, Object>> aEditB = communityController.updateCommunityComment(
                50L, Map.of("content", "A sửa bình luận của B"), sessionA);
        assertEquals(HttpStatus.FORBIDDEN, aEditB.getStatusCode());
        assertEquals("Bình luận của B", commentB.getContent());

        // A (post owner!) tries to delete B's comment -> 403 Forbidden
        ResponseEntity<Map<String, Object>> aDeleteB = communityController.deleteCommunityComment(50L, sessionA);
        assertEquals(HttpStatus.FORBIDDEN, aDeleteB.getStatusCode());
        verify(discussionCommentRepository, never()).delete(any());

        // B edits B's own comment -> 200 OK
        ResponseEntity<Map<String, Object>> bEditOwn = communityController.updateCommunityComment(
                50L, Map.of("content", "B tự sửa bình luận của mình"), sessionB);
        assertEquals(HttpStatus.OK, bEditOwn.getStatusCode());
        assertEquals("B tự sửa bình luận của mình", commentB.getContent());

        // B deletes B's own comment -> 200 OK
        DiscussionPost post = postOwnedByA(10L);
        when(discussionPostRepository.findById(10L)).thenReturn(Optional.of(post));
        when(discussionCommentRepository.countByPostId(10L)).thenReturn(0L);
        ResponseEntity<Map<String, Object>> bDeleteOwn = communityController.deleteCommunityComment(50L, sessionB);
        assertEquals(HttpStatus.OK, bDeleteOwn.getStatusCode());
        verify(discussionCommentRepository, times(1)).deleteByParentId(50L);
        verify(discussionCommentRepository, times(1)).delete(commentB);
    }

    // ==================== 5. NOT FOUND (404) ====================

    @Test
    void nonExistentPostOrCommentReturns404() {
        when(discussionPostRepository.findById(999L)).thenReturn(Optional.empty());
        when(discussionCommentRepository.findById(999L)).thenReturn(Optional.empty());

        assertEquals(HttpStatus.NOT_FOUND,
                communityController.updateCommunityPost(999L, Map.of("title", "abc", "content", "def"), sessionA).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND,
                communityController.deleteCommunityPost(999L, sessionA).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND,
                communityController.updateCommunityComment(999L, Map.of("content", "abc"), sessionA).getStatusCode());
        assertEquals(HttpStatus.NOT_FOUND,
                communityController.deleteCommunityComment(999L, sessionA).getStatusCode());
    }

    // ==================== 6. CROSS-INSTRUCTOR COURSE & CLASSROOM IDOR ====================

    @Test
    void instructorBCannotEditOrDeleteInstructorACourseButAdminCan() {
        Course courseA = new Course();
        courseA.setId(77L);
        courseA.setTitle("Khóa học của GV A");
        courseA.setInstructor("Giảng viên A");
        courseA.setInstructorId(201L);
        courseA.setApprovalStatus("APPROVED");
        courseA.setIsActive(true);

        when(courseRepository.findById(77L)).thenReturn(Optional.of(courseA));

        // Instructor B tries to edit Instructor A's course -> 403 Forbidden
        ResponseEntity<Map<String, Object>> instBEdit = courseController.updateCourse(
                77L, Map.of("title", "GV B chiếm khóa học"), sessionInstructorB);
        assertEquals(HttpStatus.FORBIDDEN, instBEdit.getStatusCode());
        assertEquals("Khóa học của GV A", courseA.getTitle());

        // Instructor B tries to delete Instructor A's course -> 403 Forbidden
        ResponseEntity<Map<String, Object>> instBDelete = courseController.deleteCourse(77L, sessionInstructorB);
        assertEquals(HttpStatus.FORBIDDEN, instBDelete.getStatusCode());

        // Admin CANNOT directly edit instructor's professional course content -> 403 Forbidden
        // (Admin uses moderation endpoints: approve / reject / toggle-active instead)
        ResponseEntity<Map<String, Object>> adminEdit = courseController.updateCourse(
                77L, Map.of("title", "Admin cập nhật"), sessionAdmin);
        assertEquals(HttpStatus.FORBIDDEN, adminEdit.getStatusCode());
        assertEquals("Khóa học của GV A", courseA.getTitle());

        // Owning Instructor A CAN edit their own course -> 200 OK
        when(courseRepository.save(any(Course.class))).thenAnswer(inv -> inv.getArgument(0));
        ResponseEntity<Map<String, Object>> instAEdit = courseController.updateCourse(
                77L, Map.of("title", "GV A cập nhật khóa học"), sessionInstructorA);
        assertEquals(HttpStatus.OK, instAEdit.getStatusCode());
        assertEquals("GV A cập nhật khóa học", courseA.getTitle());
    }

    @Test
    void instructorBCannotBroadcastOrLockInstructorAClassroom() {
        OnlineClassroom clsA = new OnlineClassroom();
        clsA.setId(88L);
        clsA.setTitle("Lớp của GV A");
        clsA.setCreatedByUserId(201L);
        clsA.setInstructorName("Giảng viên A");

        when(onlineClassroomRepository.findById(88L)).thenReturn(Optional.of(clsA));

        // Even if Instructor B changed their fullName to "Giảng viên A", strict ID check blocks them!
        sessionInstructorB.setAttribute("userFullName", "Giảng viên A");
        assertEquals(HttpStatus.FORBIDDEN,
                communityController.toggleLock(88L, sessionInstructorB).getStatusCode());
        assertEquals(HttpStatus.FORBIDDEN,
                communityController.broadcastMessage(88L, Map.of("message", "Spam"), sessionInstructorB).getStatusCode());
    }

    // ==================== 7. MOBILE SIGNED TOKEN SECURITY ====================

    @Test
    void mobileTokenServiceIssuesVerifiesAndRejectsTamperedTokens() {
        MobileTokenService tokenService = new MobileTokenService("test-secret-key-for-unit-tests-123456");

        String token = tokenService.issueToken(101L, "STUDENT");
        assertNotNull(token);
        assertEquals(101L, tokenService.verifyAndExtractUserId("Bearer " + token));
        assertEquals(101L, tokenService.verifyAndExtractUserId(token));

        // Tampered signature must be rejected
        assertNull(tokenService.verifyAndExtractUserId("Bearer " + token + "tampered"));
        // Plain user ID (old X-User-Id style) must be rejected
        assertNull(tokenService.verifyAndExtractUserId("101"));
        assertNull(tokenService.verifyAndExtractUserId("Bearer 101"));
        assertNull(tokenService.verifyAndExtractUserId(null));
    }
}
