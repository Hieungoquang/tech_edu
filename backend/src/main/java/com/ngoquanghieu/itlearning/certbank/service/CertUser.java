package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.servlet.http.HttpSession;

/**
 * Thông tin người dùng hiện tại (lấy từ session) và các quy tắc phân quyền của module.
 *
 * <ul>
 *   <li>ADMIN: toàn quyền trên mọi câu hỏi, bài thực hành, đề thi; duyệt / xuất bản / đóng đề.</li>
 *   <li>INSTRUCTOR: xem toàn bộ ngân hàng (để tạo đề), nhưng chỉ sửa / xóa nội dung do mình tạo;
 *       chỉ quản lý đề thi của mình và gửi đề sang trạng thái chờ duyệt.</li>
 *   <li>Học viên: chỉ xem đề đã xuất bản, làm bài và xem kết quả của mình.</li>
 * </ul>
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

    public boolean isAdmin() {
        return CertConstants.ROLE_ADMIN.equals(role);
    }

    public boolean isInstructor() {
        return CertConstants.ROLE_INSTRUCTOR.equals(role);
    }

    public boolean isManager() {
        return isAdmin() || isInstructor();
    }

    /** Có quyền sửa / xóa nội dung do người dùng ownerId tạo hay không. */
    public boolean canModify(Long ownerId) {
        return isAdmin() || (isInstructor() && ownerId != null && ownerId.equals(id));
    }

    /** Layout Thymeleaf tương ứng vai trò. */
    public String layout() {
        return isAdmin() ? "admin/layout/base" : "instructor/layout/base";
    }
}
