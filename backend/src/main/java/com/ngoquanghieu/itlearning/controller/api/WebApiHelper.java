package com.ngoquanghieu.itlearning.controller.api;

import com.ngoquanghieu.itlearning.entity.*;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.*;

public final class WebApiHelper {

    private WebApiHelper() {}

    public static Long getUserId(HttpSession session) {
        if (session == null) return null;
        Object val = session.getAttribute("userId");
        return val instanceof Long ? (Long) val : null;
    }

    public static String getUserRole(HttpSession session) {
        if (session == null) return null;
        Object val = session.getAttribute("userRole");
        return val != null ? val.toString().toUpperCase() : null;
    }

    public static boolean isAdmin(HttpSession session) {
        return "ADMIN".equalsIgnoreCase(getUserRole(session));
    }

    public static boolean isInstructorOrAdmin(HttpSession session) {
        String r = getUserRole(session);
        return "INSTRUCTOR".equalsIgnoreCase(r) || "ADMIN".equalsIgnoreCase(r);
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
        if (c == null) return null;
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("description", c.getDescription());
        m.put("level", c.getLevel());
        m.put("category", c.getCategory());
        m.put("instructor", c.getInstructor());
        m.put("totalLessons", c.getTotalLessons());
        m.put("rating", c.getRating());
        m.put("enrolledCount", c.getEnrolledCount());
        m.put("isActive", c.getIsActive());
        m.put("hasPassword", c.getPassword() != null && !c.getPassword().isBlank());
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
