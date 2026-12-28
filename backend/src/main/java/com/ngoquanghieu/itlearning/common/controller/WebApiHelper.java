package com.ngoquanghieu.itlearning.common.controller;

import com.ngoquanghieu.itlearning.security.AuthenticatedUser;
import com.ngoquanghieu.itlearning.security.Role;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.course.entity.Category;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.Tag;
import com.ngoquanghieu.itlearning.notification.entity.Notification;
import java.util.*;

public final class WebApiHelper {

    private WebApiHelper() {}

    public static AuthenticatedUser getAuthenticatedUser() {
        Authentication auth = SecurityContextHolder.getContext().getAuthentication();
        if (auth != null && auth.isAuthenticated() && auth.getPrincipal() instanceof AuthenticatedUser au) {
            return au;
        }
        return null;
    }

    public static Long getUserId(HttpSession session) {
        AuthenticatedUser au = getAuthenticatedUser();
        if (au != null && au.id() != null) return au.id();
        if (session == null) return null;
        Object val = session.getAttribute("userId");
        return val instanceof Long ? (Long) val : null;
    }

    public static String getUserRole(HttpSession session) {
        AuthenticatedUser au = getAuthenticatedUser();
        if (au != null && au.role() != null) return au.role().name();
        if (session == null) return null;
        Object val = session.getAttribute("userRole");
        return val != null ? Role.normalize(val.toString()).name() : null;
    }

    public static boolean isAdmin(HttpSession session) {
        return "ADMIN".equalsIgnoreCase(getUserRole(session));
    }

    public static boolean isInstructorOnly(HttpSession session) {
        return "INSTRUCTOR".equalsIgnoreCase(getUserRole(session));
    }

    public static boolean isInstructorOrAdmin(HttpSession session) {
        String r = getUserRole(session);
        return "INSTRUCTOR".equalsIgnoreCase(r) || "ADMIN".equalsIgnoreCase(r);
    }

    /**
     * Checks strict ID-based ownership. Never returns true when either ID is null.
     */
    public static boolean isOwner(Long currentUserId, Long ownerId) {
        return currentUserId != null && ownerId != null && currentUserId.equals(ownerId);
    }

    public static boolean isOwner(HttpSession session, Long ownerId) {
        return isOwner(getUserId(session), ownerId);
    }

    /**
     * Strict ownership-based authorization for user-created content (posts, comments, notes).
     * Only the resource author may edit/delete via standard endpoints.
     * ADMIN uses dedicated moderation endpoints to hide/remove violating content without editing author text.
     */
    public static boolean canModifyOwned(HttpSession session, Long ownerId) {
        Long uid = getUserId(session);
        if (uid == null) return false;
        return isOwner(uid, ownerId);
    }

    /**
     * Strict ownership-based authorization for instructor-managed resources (courses, classrooms, exams, challenges).
     * Only the owning INSTRUCTOR may edit/delete professional teaching content.
     * ADMIN uses dedicated moderation endpoints (approve, reject, suspend/hide) and never edits instructor content directly.
     */
    public static boolean canModifyInstructorResource(HttpSession session, Long ownerId) {
        Long uid = getUserId(session);
        if (uid == null) return false;
        return isInstructorOnly(session) && isOwner(uid, ownerId);
    }

    /**
     * Course & Lesson authorization: ADMIN may manage/edit courses and lessons;
     * INSTRUCTOR may only edit/delete their own courses and lessons.
     */
    public static boolean canModifyCourse(HttpSession session, Long ownerId) {
        Long uid = getUserId(session);
        if (uid == null) return false;
        if (isAdmin(session)) {
            return true;
        }
        return isInstructorOnly(session) && isOwner(uid, ownerId);
    }

    public static boolean isCoursePubliclyAccessible(Course course) {
        if (course == null || !Boolean.TRUE.equals(course.getIsActive())) {
            return false;
        }
        String st = course.getApprovalStatus();
        if (st == null || st.isBlank()) return true; // legacy approved records
        return "APPROVED".equalsIgnoreCase(st) || "PUBLISHED".equalsIgnoreCase(st);
    }

    public static boolean isLessonPubliclyAccessible(Lesson lesson) {
        if (lesson == null || !Boolean.TRUE.equals(lesson.getIsPublished())) {
            return false;
        }
        String st = lesson.getApprovalStatus();
        if (st == null || st.isBlank()) return true;
        return "APPROVED".equalsIgnoreCase(st) || "PUBLISHED".equalsIgnoreCase(st);
    }

    public static ResponseEntity<Map<String, Object>> requireAuthenticated(HttpSession session) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> requireAdmin(HttpSession session) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        if (!isAdmin(session)) {
            return forbidden("Chỉ quản trị viên mới có quyền thực hiện thao tác này.");
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> requireInstructorOnly(HttpSession session) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        if (!isInstructorOnly(session)) {
            return forbidden("Chỉ giảng viên mới có quyền thực hiện thao tác giảng dạy này.");
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> requireInstructorOrAdmin(HttpSession session) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        if (!isInstructorOrAdmin(session)) {
            return forbidden("Chỉ giảng viên hoặc quản trị viên mới có quyền thực hiện thao tác này.");
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> requireOwnerOrAdmin(HttpSession session, Long ownerId, String forbiddenMsg) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        if (!canModifyOwned(session, ownerId)) {
            return forbidden(forbiddenMsg != null ? forbiddenMsg : "Bạn không có quyền chỉnh sửa hoặc xóa nội dung này.");
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> requireInstructorOwnerOrAdmin(HttpSession session, Long ownerId, String forbiddenMsg) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        if (!canModifyInstructorResource(session, ownerId)) {
            return forbidden(forbiddenMsg != null ? forbiddenMsg : "Bạn chỉ có quyền thao tác với nội dung do chính mình tạo.");
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> requireCourseOwnerOrAdmin(HttpSession session, Long ownerId, String forbiddenMsg) {
        if (getUserId(session) == null) {
            return unauthorized();
        }
        if (!canModifyCourse(session, ownerId)) {
            return forbidden(forbiddenMsg != null ? forbiddenMsg : "Bạn chỉ có quyền thao tác với khóa học do chính mình tạo.");
        }
        return null;
    }

    public static ResponseEntity<Map<String, Object>> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED)
                .body(Map.of("success", false, "error", "Vui lòng đăng nhập để tiếp tục.", "redirect", "/auth/login"));
    }

    public static ResponseEntity<Map<String, Object>> forbidden(String msg) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN)
                .body(Map.of("success", false, "error", msg != null ? msg : "Bạn không có quyền truy cập chức năng này."));
    }

    public static ResponseEntity<Map<String, Object>> badRequest(String msg) {
        return ResponseEntity.badRequest()
                .body(Map.of("success", false, "error", msg != null ? msg : "Yêu cầu không hợp lệ."));
    }

    public static ResponseEntity<Map<String, Object>> notFound(String msg) {
        return ResponseEntity.status(HttpStatus.NOT_FOUND)
                .body(Map.of("success", false, "error", msg != null ? msg : "Không tìm thấy dữ liệu."));
    }

    public static String hashPassword(String password) throws NoSuchAlgorithmException {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hashedBytes = md.digest(password.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(hashedBytes);
    }

    public static void establishUserSession(User user, HttpSession session) {
        session.setAttribute("userId", user.getId());
        session.setAttribute("userName", user.getUserName());
        session.setAttribute("userFullName", (user.getFullName() != null && !user.getFullName().trim().isEmpty())
                ? user.getFullName().trim() : user.getUserName());
        session.setAttribute("userEmail", user.getEmail());
        session.setAttribute("userRole", user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT");
        session.setAttribute("userAvatar", (user.getAvatarUrl() != null && !user.getAvatarUrl().trim().isEmpty()) ? user.getAvatarUrl().trim() : null);
    }

    public static Map<String, Object> toUserDto(User u) {
        if (u == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", u.getId());
        m.put("userName", u.getUserName());
        m.put("fullName", (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName() : u.getUserName());
        m.put("email", u.getEmail());
        m.put("phone", u.getPhone());
        m.put("role", u.getRole() != null ? u.getRole().toUpperCase() : "STUDENT");
        m.put("avatarUrl", u.getAvatarUrl());
        m.put("isActive", u.getIsActive());
        m.put("authProvider", u.getAuthProvider());
        m.put("mustChangePassword", u.getMustChangePassword());
        return m;
    }

    public static Map<String, Object> toCategoryDto(Category c) {
        if (c == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("name", c.getName());
        m.put("slug", c.getSlug());
        m.put("description", c.getDescription());
        m.put("icon", c.getIcon());
        m.put("displayOrder", c.getDisplayOrder());
        m.put("isActive", c.getIsActive());
        return m;
    }

    public static Map<String, Object> toTagDto(Tag t) {
        if (t == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("name", t.getName());
        m.put("slug", t.getSlug());
        return m;
    }

    public static Map<String, Object> toCourseDto(Course c) {
        return toCourseDto(c, null);
    }

    public static Map<String, Object> toCourseDto(Course c, HttpSession session) {
        if (c == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("description", c.getDescription());
        m.put("level", c.getLevel());
        m.put("category", c.getCategory());
        m.put("instructor", c.getInstructor());
        m.put("instructorId", c.getInstructorId());
        m.put("totalLessons", c.getTotalLessons());
        m.put("rating", c.getRating());
        m.put("enrolledCount", c.getEnrolledCount());
        m.put("isActive", c.getIsActive());
        m.put("approvalStatus", c.getApprovalStatus() != null && !c.getApprovalStatus().isBlank() ? c.getApprovalStatus() : "APPROVED");
        m.put("rejectionReason", c.getRejectionReason());
        m.put("hasPassword", c.getPassword() != null && !c.getPassword().isBlank());
        if (session != null) {
            boolean canMod = canModifyCourse(session, c.getInstructorId());
            m.put("canEdit", canMod);
            m.put("canDelete", canMod);
            m.put("canModify", canMod);
        }
        return m;
    }

    public static Map<String, Object> toLessonDto(Lesson l) {
        if (l == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId());
        m.put("courseId", l.getCourseId());
        m.put("title", l.getTitle());
        m.put("content", l.getContent());
        m.put("description", l.getDescription());
        m.put("orderIndex", l.getOrderIndex());
        m.put("videoUrl", l.getVideoUrl());
        m.put("pdfUrl", l.getPdfUrl());
        m.put("duration", l.getDuration());
        m.put("examId", l.getExamId());
        m.put("practiceCompiler", l.getPracticeCompiler());
        m.put("practiceInstructions", l.getPracticeInstructions());
        m.put("practiceFileUrl", l.getPracticeFileUrl());
        m.put("isPublished", l.getIsPublished());
        m.put("approvalStatus", l.getApprovalStatus() != null && !l.getApprovalStatus().isBlank() ? l.getApprovalStatus() : "APPROVED");
        m.put("rejectionReason", l.getRejectionReason());
        m.put("chapterTitle", l.getChapterTitle());
        m.put("lessonType", l.getLessonType());
        m.put("allowPreview", l.getAllowPreview());
        m.put("isRequired", l.getIsRequired());
        m.put("allowNotesComments", l.getAllowNotesComments());
        m.put("useForRag", l.getUseForRag());
        m.put("requireCheckpoint", Boolean.TRUE.equals(l.getRequireCheckpoint()));
        m.put("checkpointPassPercent", l.getCheckpointPassPercent() != null ? l.getCheckpointPassPercent() : 70);
        m.put("checkpointQuestionsJson", l.getCheckpointQuestionsJson());
        m.put("createdAt", l.getCreatedAt());
        m.put("updatedAt", l.getUpdatedAt());
        return m;
    }

    public static Map<String, Object> toNotificationDto(Notification n) {
        if (n == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", n.getId());
        m.put("title", n.getTitle());
        m.put("message", n.getMessage());
        m.put("type", n.getType());
        m.put("link", n.getLinkUrl());
        m.put("linkUrl", n.getLinkUrl());
        m.put("isRead", n.getIsRead());
        m.put("createdAt", n.getCreatedAt());
        return m;
    }
}
