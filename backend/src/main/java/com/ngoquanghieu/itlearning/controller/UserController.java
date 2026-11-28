package com.ngoquanghieu.itlearning.controller;

import com.ngoquanghieu.itlearning.entity.User;
import com.ngoquanghieu.itlearning.repository.UserRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import org.springframework.web.multipart.MultipartFile;

import java.io.File;
import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.HashMap;
import java.util.Map;
import java.util.Optional;

@Controller
@RequestMapping("/user")
public class UserController {

    @Autowired
    private UserRepository userRepository;

    // GET - Hồ sơ người dùng
    @GetMapping("/profile")
    public String getProfile(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        Optional<User> user = userRepository.findById(userId);

        if (user.isEmpty()) {
            return "redirect:/auth/logout";
        }

        model.addAttribute("user", user.get());
        model.addAttribute("pageTitle", "Hồ sơ cá nhân");
        return "profile/index";
    }

    // POST - Cập nhật hồ sơ
    @PostMapping("/profile/update")
    public String updateProfile(@RequestParam(required = false) String fullName,
                               @RequestParam(required = false) String email,
                               @RequestParam(required = false) String phone,
                               @RequestParam(required = false) String avatarUrl,
                               @RequestParam(required = false) MultipartFile avatarFile,
                               @RequestParam(required = false) String newPassword,
                               @RequestParam(required = false) String confirmPassword,
                               @RequestHeader(value = "Referer", required = false) String referer,
                               HttpSession session,
                               RedirectAttributes redirectAttributes) {
        if (session == null || session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        // Xác định trang trước đó người dùng đang truy cập để quay lại đúng trang đó
        String redirectTarget = "redirect:/";
        if (referer != null && !referer.trim().isEmpty()) {
            redirectTarget = "redirect:" + referer;
        }

        try {
            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty()) {
                return "redirect:/auth/logout";
            }

            User user = userOpt.get();
            String cleanFullName = (fullName != null && !fullName.trim().isEmpty()) ? fullName.trim() : user.getUserName();
            String cleanPhone = (phone != null) ? phone.trim() : "";
            String finalAvatarUrl = (user.getAvatarUrl() != null) ? user.getAvatarUrl() : "";

            // Nếu người dùng tải ảnh từ máy tính
            if (avatarFile != null && !avatarFile.isEmpty()) {
                String originalName = avatarFile.getOriginalFilename();
                String ext = ".jpg";
                if (originalName != null && originalName.contains(".")) {
                    ext = originalName.substring(originalName.lastIndexOf(".")).toLowerCase();
                }
                if (!java.util.Set.of(".jpg", ".jpeg", ".png", ".gif", ".webp").contains(ext)) {
                    redirectAttributes.addFlashAttribute("error", "Ảnh đại diện chỉ hỗ trợ định dạng JPG, PNG, GIF hoặc WEBP!");
                    return redirectTarget;
                }

                String filename = "avatar_" + userId + "_" + System.currentTimeMillis() + ext;
                
                Path uploadPath = Paths.get("uploads", "avatars");
                if (!Files.exists(uploadPath)) {
                    Files.createDirectories(uploadPath);
                }
                Path targetPath = uploadPath.resolve(filename);
                Files.copy(avatarFile.getInputStream(), targetPath, StandardCopyOption.REPLACE_EXISTING);

                finalAvatarUrl = "/uploads/avatars/" + filename;
            } else if (avatarUrl != null && !avatarUrl.trim().isEmpty()) {
                finalAvatarUrl = avatarUrl.trim();
            }

            boolean isPasswordChanged = false;
            if (newPassword != null && !newPassword.trim().isEmpty()) {
                if (newPassword.trim().length() < 8) {
                    redirectAttributes.addFlashAttribute("error", "Mật khẩu mới phải có ít nhất 8 ký tự!");
                    return redirectTarget;
                }
                if (confirmPassword == null || !newPassword.trim().equals(confirmPassword.trim())) {
                    redirectAttributes.addFlashAttribute("error", "Mật khẩu xác nhận không khớp!");
                    return redirectTarget;
                }
                user.setPasswordHash(hashPassword(newPassword.trim()));
                isPasswordChanged = true;
            }

            user.setFullName(cleanFullName);
            user.setPhone(cleanPhone);
            user.setAvatarUrl(finalAvatarUrl.isEmpty() ? null : finalAvatarUrl);

            userRepository.save(user);

            if (isPasswordChanged) {
                session.invalidate();
                redirectAttributes.addFlashAttribute("success", "Đổi mật khẩu thành công! Vui lòng đăng nhập lại.");
                return "redirect:/auth/login";
            }

            // Cập nhật ngay lập tức vào Session nếu chỉ đổi thông tin cá nhân
            session.setAttribute("userName", user.getUserName());
            session.setAttribute("userFullName", cleanFullName);
            session.setAttribute("userEmail", user.getEmail());
            session.setAttribute("userPhone", cleanPhone);
            session.setAttribute("userAvatar", user.getAvatarUrl());

            redirectAttributes.addFlashAttribute("success", "Cập nhật thông tin thành công!");
            return redirectTarget;
        } catch (Exception e) {
            e.printStackTrace();
            redirectAttributes.addFlashAttribute("error", "Lỗi cập nhật: " + e.getMessage());
            return redirectTarget;
        }
    }

    // POST - Đổi mật khẩu
    @PostMapping("/change-password")
    public String changePassword(@RequestParam("oldPassword") String oldPassword,
                               @RequestParam("newPassword") String newPassword,
                               @RequestParam("confirmPassword") String confirmPassword,
                               HttpSession session, Model model, RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        try {
            // Validation
            if (newPassword == null || newPassword.length() < 8) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu mới phải có ít nhất 8 ký tự!");
                return "redirect:/user/profile";
            }

            if (!newPassword.equals(confirmPassword)) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu xác nhận không khớp!");
                return "redirect:/user/profile";
            }

            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty()) {
                return "redirect:/auth/logout";
            }

            User user = userOpt.get();
            String hashedOldPassword = hashPassword(oldPassword);

            // Kiểm tra mật khẩu cũ
            if (!user.getPasswordHash().equals(hashedOldPassword)) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu cũ không chính xác!");
                return "redirect:/user/profile";
            }

            user.setPasswordHash(hashPassword(newPassword));
            userRepository.save(user);

            redirectAttributes.addFlashAttribute("success", "Đã thay đổi mật khẩu thành công!");
            return "redirect:/user/profile";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi hệ thống: " + e.getMessage());
            return "redirect:/user/profile";
        }
    }

    // GET - Cài đặt (chuyển về trang hồ sơ người dùng)
    @GetMapping("/settings")
    public String settings(HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/user/profile";
    }

    // POST - Cập nhật cài đặt
    @PostMapping("/settings/update")
    public String updateSettings(@RequestParam(name = "emailNotifications", required = false) Boolean emailNotifications,
                                @RequestParam(name = "pushNotifications", required = false) Boolean pushNotifications,
                                @RequestParam(name = "language", required = false) String language,
                                @RequestParam(name = "theme", required = false) String theme,
                                HttpSession session, RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        redirectAttributes.addFlashAttribute("success", "Cập nhật cài đặt thành công!");
        return "redirect:/user/profile";
    }

    // POST - Xóa tài khoản
    @PostMapping("/delete-account")
    public String deleteAccount(@RequestParam("password") String password, HttpSession session, RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        try {
            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty()) {
                return "redirect:/auth/logout";
            }

            User user = userOpt.get();
            String hashedPassword = hashPassword(password);

            if (!user.getPasswordHash().equals(hashedPassword)) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu không chính xác!");
                return "redirect:/user/profile";
            }

            userRepository.delete(user);

            session.invalidate();
            redirectAttributes.addFlashAttribute("info", "Tài khoản đã bị xóa.");
            return "redirect:/auth/login";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xóa tài khoản: " + e.getMessage());
            return "redirect:/user/profile";
        }
    }

    // GET - API: Lấy thông tin người dùng (JSON)
    @GetMapping("/api/info")
    @ResponseBody
    public Map<String, Object> getUserInfo(HttpSession session) {
        Map<String, Object> response = new HashMap<>();

        if (session == null || session.getAttribute("userId") == null) {
            response.put("success", false);
            response.put("message", "Người dùng chưa đăng nhập");
            return response;
        }

        Long userId = (Long) session.getAttribute("userId");
        Optional<User> user = userRepository.findById(userId);

        if (user.isEmpty()) {
            response.put("success", false);
            response.put("message", "Người dùng không tồn tại");
            return response;
        }

        User u = user.get();
        response.put("success", true);
        response.put("id", u.getId());
        response.put("userName", u.getUserName());
        response.put("email", u.getEmail());
        response.put("fullName", u.getFullName());
        response.put("phone", u.getPhone() != null ? u.getPhone() : "");
        response.put("avatarUrl", u.getAvatarUrl() != null ? u.getAvatarUrl() : "");
        response.put("role", u.getRole());
        response.put("isActive", u.getIsActive());

        return response;
    }

    // POST - Kích hoạt/Vô hiệu hóa tài khoản
    @PostMapping("/toggle-active")
    public String toggleAccountActive(HttpSession session, RedirectAttributes redirectAttributes) {
        if (session == null || session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        try {
            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty()) {
                return "redirect:/auth/logout";
            }

            User user = userOpt.get();
            user.setIsActive(!user.getIsActive());
            userRepository.save(user);

            redirectAttributes.addFlashAttribute("success", "Đã cập nhật trạng thái tài khoản!");
            return "redirect:/user/profile";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi cập nhật: " + e.getMessage());
            return "redirect:/user/profile";
        }
    }

    // POST - Đăng xuất khỏi tất cả thiết bị
    @PostMapping("/logout-all-devices")
    public String logoutAllDevices(HttpSession session, RedirectAttributes redirectAttributes) {
        if (session != null) {
            session.invalidate();
        }
        redirectAttributes.addFlashAttribute("info", "Đã đăng xuất khỏi tất cả thiết bị.");
        return "redirect:/auth/login";
    }

    // ==================== HELPER METHODS ====================
    private String hashPassword(String password) throws NoSuchAlgorithmException {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hashedBytes = md.digest(password.getBytes(java.nio.charset.StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(hashedBytes);
    }
}
