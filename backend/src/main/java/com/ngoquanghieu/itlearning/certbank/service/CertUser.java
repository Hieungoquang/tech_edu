package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

/**
 * Thông tin người dùng hiện tại (hỗ trợ cả Web HttpSession và Mobile Bearer Token)
 * và các quy tắc phân quyền của module Đánh giá năng lực.
 */
public record CertUser(Long id, String name, String role) {

    public static CertUser from(HttpSession session) {
        if (session == null) return null;
        Object idObj = session.getAttribute("userId");
        if (idObj == null) return null;
        Long id = idObj instanceof Long l ? l : Long.valueOf(idObj.toString());
        String fullName = (String) session.getAttribute("userFullName");
        String userName = (String) session.getAttribute("userName");
        String role = (String) session.getAttribute("userRole");
        String name = fullName != null && !fullName.isBlank() ? fullName : (userName != null ? userName : "User " + id);
        return new CertUser(id, name, role != null ? role.toUpperCase() : "STUDENT");
    }

    public static CertUser resolve(HttpSession session,
                                   HttpServletRequest request,
                                   MobileTokenService mobileTokenService,
                                   UserRepository userRepository) {
        CertUser fromSession = from(session);
        if (fromSession != null) return fromSession;

        if (request != null && mobileTokenService != null && userRepository != null) {
            String auth = request.getHeader("Authorization");
            Long uid = mobileTokenService.verifyAndExtractUserId(auth);
            if (uid != null) {
                User u = userRepository.findById(uid).orElse(null);
                if (u != null && !Boolean.FALSE.equals(u.getIsActive())) {
                    String name = (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName() : u.getUserName();
                    String role = u.getRole() != null ? u.getRole().toUpperCase() : "STUDENT";
                    return new CertUser(u.getId(), name, role);
                }
            }
        }
        return null;
    }

    public boolean isAdmin() {
        return CertConstants.ROLE_ADMIN.equals(role);
    }

    public boolean isInstructor() {
        return CertConstants.ROLE_INSTRUCTOR.equals(role);
    }

    public boolean isStudent() {
        return !isAdmin() && !isInstructor();
    }

    public boolean isManager() {
        return isAdmin() || isInstructor();
    }

    public boolean isOwner(Long ownerId) {
        return ownerId != null && id != null && ownerId.equals(id);
    }

    /** Có quyền quản trị (xem/ẩn/khôi phục/xóa hệ thống). */
    public boolean canModify(Long ownerId) {
        return isAdmin() || (isInstructor() && isOwner(ownerId));
    }

    /**
     * Quyền chỉnh sửa trực tiếp nội dung bài đánh giá:
     * Giảng viên chỉ sửa bài của mình; Admin không chỉnh sửa trực tiếp nội dung bài do giảng viên tạo.
     */
    public boolean canEditAssessmentContent(Long ownerId) {
        if (isInstructor()) return isOwner(ownerId);
        if (isAdmin()) return isOwner(ownerId);
        return false;
    }

    /** Layout Thymeleaf tương ứng vai trò. */
    public String layout() {
        return isAdmin() ? "admin/layout/base" : "instructor/layout/base";
    }
}
