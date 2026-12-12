package com.ngoquanghieu.itlearning.codingpractice.service;

import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;

/**
 * Xác thực thống nhất cho cả Web (HttpSession) và Mobile (Bearer Token).
 */
public record CodingAuthUser(Long id, String name, String role) {

    public boolean isAdmin() {
        return "ADMIN".equalsIgnoreCase(role);
    }

    public boolean isInstructor() {
        return "INSTRUCTOR".equalsIgnoreCase(role);
    }

    public boolean isManager() {
        return isAdmin() || isInstructor();
    }

    public boolean canModify(Long ownerId) {
        if (isAdmin()) return true;
        return isInstructor() && ownerId != null && id != null && id.equals(ownerId);
    }

    public static CodingAuthUser resolve(HttpSession session,
                                         HttpServletRequest request,
                                         MobileTokenService mobileTokenService,
                                         UserRepository userRepository) {
        if (session != null) {
            Object uidObj = session.getAttribute("userId");
            if (uidObj instanceof Long uid) {
                Object fn = session.getAttribute("userFullName");
                Object un = session.getAttribute("userName");
                Object r = session.getAttribute("userRole");
                String name = (fn != null && !fn.toString().isBlank()) ? fn.toString() : (un != null ? un.toString() : ("User #" + uid));
                String role = r != null ? r.toString().toUpperCase() : "STUDENT";
                return new CodingAuthUser(uid, name, role);
            }
        }
        if (request != null && mobileTokenService != null && userRepository != null) {
            String auth = request.getHeader("Authorization");
            Long uid = mobileTokenService.verifyAndExtractUserId(auth);
            if (uid != null) {
                User u = userRepository.findById(uid).orElse(null);
                if (u != null && !Boolean.FALSE.equals(u.getIsActive())) {
                    String name = (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName() : u.getUserName();
                    String role = u.getRole() != null ? u.getRole().toUpperCase() : "STUDENT";
                    return new CodingAuthUser(u.getId(), name, role);
                }
            }
        }
        return null;
    }
}
