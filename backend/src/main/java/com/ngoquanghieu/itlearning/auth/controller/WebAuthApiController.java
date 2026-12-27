package com.ngoquanghieu.itlearning.auth.controller;

import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.common.service.MailService;
import com.ngoquanghieu.itlearning.auth.service.OAuth2LoginService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import java.util.*;

@RestController
@RequestMapping("/api/web/auth")
public class WebAuthApiController {

    private static final long OTP_RESEND_COOLDOWN_SECONDS = 180;
    private static final long OTP_VALIDITY_MINUTES = 5;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MailService mailService;

    @Autowired
    private OAuth2LoginService oAuth2LoginService;

    @Value("${app.oauth2.sandbox-enabled:false}")
    private boolean oauth2SandboxEnabled;

    @PostMapping("/login")
    public ResponseEntity<Map<String, Object>> login(@RequestBody Map<String, Object> body, HttpSession session) {
        try {
            String email = body.get("email") != null ? body.get("email").toString().trim() : "";
            String password = body.get("password") != null ? body.get("password").toString() : "";

            if (email.isEmpty() || password.isEmpty()) {
                return WebApiHelper.badRequest("Email và mật khẩu không được để trống!");
            }

            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
            if (userOpt.isEmpty()) {
                userOpt = userRepository.findByUserName(email);
            }
            if (userOpt.isEmpty()) {
                return WebApiHelper.badRequest("Email hoặc mật khẩu không chính xác!");
            }

            User user = userOpt.get();
            if (!WebApiHelper.hashPassword(password).equals(user.getPasswordHash())) {
                return WebApiHelper.badRequest("Email hoặc mật khẩu không chính xác!");
            }

            if (Boolean.FALSE.equals(user.getIsActive())) {
                return WebApiHelper.badRequest("Tài khoản của bạn đã bị khóa hoặc chưa được kích hoạt!");
            }

            if (Boolean.TRUE.equals(user.getMustChangePassword())) {
                session.setAttribute("forceChangePwdUserId", user.getId());
                session.setAttribute("forceChangePwdUserEmail", user.getEmail());
                return ResponseEntity.ok(Map.of(
                        "success", true,
                        "forceChangePassword", true,
                        "email", user.getEmail(),
                        "message", "Đây là lần đầu đăng nhập. Vui lòng đổi mật khẩu mới để tiếp tục."
                ));
            }

            WebApiHelper.establishUserSession(user, session);
            String role = user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT";
            String redirectUrl = "ADMIN".equals(role)
                    ? "/admin/dashboard"
                    : "INSTRUCTOR".equals(role) ? "/instructor/dashboard" : "/";
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đăng nhập thành công!",
                    "redirectUrl", redirectUrl,
                    "user", WebApiHelper.toUserDto(user)
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi hệ thống: " + e.getMessage());
        }
    }

    @PostMapping("/register")
    public ResponseEntity<Map<String, Object>> register(@RequestBody Map<String, Object> body) {
        try {
            String fullname = body.get("fullname") != null ? body.get("fullname").toString().trim() : "";
            String email = body.get("email") != null ? body.get("email").toString().trim().toLowerCase() : "";
            String password = body.get("password") != null ? body.get("password").toString() : "";
            String confirmPassword = body.get("confirmPassword") != null ? body.get("confirmPassword").toString() : "";
            boolean agree = Boolean.TRUE.equals(body.get("agree"));

            if (fullname.isEmpty()) return WebApiHelper.badRequest("Vui lòng nhập họ và tên!");
            if (email.isEmpty() || !email.matches("^[A-Za-z0-9+_.-]+@(.+)$")) {
                return WebApiHelper.badRequest("Địa chỉ email không hợp lệ!");
            }
            if (password.length() < 8) return WebApiHelper.badRequest("Mật khẩu phải có ít nhất 8 ký tự!");
            if (!password.equals(confirmPassword)) return WebApiHelper.badRequest("Mật khẩu xác nhận không khớp!");
            if (!agree) return WebApiHelper.badRequest("Bạn phải đồng ý với Điều khoản sử dụng và Chính sách bảo mật!");
            if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
                return WebApiHelper.badRequest("Email này đã được sử dụng. Vui lòng chọn email khác hoặc đăng nhập!");
            }

            User user = new User();
            user.setUserName(email);
            user.setEmail(email);
            user.setFullName(fullname);
            user.setPasswordHash(WebApiHelper.hashPassword(password));
            user.setRole("STUDENT");
            user.setIsActive(true);
            userRepository.save(user);

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "message", "Đăng ký tài khoản thành công! Vui lòng đăng nhập."
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi đăng ký: " + e.getMessage());
        }
    }

    @PostMapping("/logout")
    public ResponseEntity<Map<String, Object>> logout(HttpSession session) {
        session.invalidate();
        return ResponseEntity.ok(Map.of("success", true, "message", "Bạn đã đăng xuất thành công!"));
    }

    @PostMapping("/forgot-password/send-otp")
    public ResponseEntity<Map<String, Object>> sendOtp(@RequestBody Map<String, Object> body, HttpSession session) {
        try {
            String email = body.get("email") != null ? body.get("email").toString().trim().toLowerCase() : "";
            if (email.isEmpty()) return WebApiHelper.badRequest("Vui lòng nhập địa chỉ email của bạn!");

            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
            if (userOpt.isEmpty()) return WebApiHelper.badRequest("Email không tồn tại trong hệ thống TechEdu!");

            User user = userOpt.get();
            LocalDateTime now = LocalDateTime.now();

            if (user.getOtpExpiry() != null) {
                LocalDateTime sentAt = user.getOtpExpiry().minusMinutes(OTP_VALIDITY_MINUTES);
                LocalDateTime nextAllowedAt = sentAt.plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
                if (now.isBefore(nextAllowedAt)) {
                    long remainingSeconds = Math.min(OTP_RESEND_COOLDOWN_SECONDS,
                            Math.max(1, (long) Math.ceil(Duration.between(now, nextAllowedAt).toMillis() / 1000.0)));
                    session.setAttribute("RESET_OTP_EMAIL", user.getEmail());
                    return ResponseEntity.ok(Map.of(
                            "success", false,
                            "cooldownSeconds", remainingSeconds,
                            "email", user.getEmail(),
                            "error", "Vui lòng đợi " + remainingSeconds + " giây nữa trước khi gửi lại mã OTP!"
                    ));
                }
            }

            String otp = String.format("%06d", new java.security.SecureRandom().nextInt(1_000_000));
            user.setOtpCode(otp);
            user.setOtpExpiry(now.plusMinutes(OTP_VALIDITY_MINUTES));
            userRepository.save(user);

            boolean emailSent = mailService.sendOtpEmail(user.getEmail(), otp);

            user.setOtpExpiry(LocalDateTime.now().plusMinutes(OTP_VALIDITY_MINUTES));
            userRepository.save(user);

            session.setAttribute("RESET_OTP_EMAIL", user.getEmail());
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "email", user.getEmail(),
                    "emailSent", emailSent,
                    "cooldownSeconds", OTP_RESEND_COOLDOWN_SECONDS,
                    "message", emailSent
                            ? "Mã xác nhận (OTP) đã được gửi đến email " + user.getEmail() + ". Vui lòng kiểm tra hộp thư!"
                            : "Mã xác nhận (OTP) đã được tạo (chưa cấu hình SMTP nên mã được ghi tại console Backend)."
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi gửi mã OTP: " + e.getMessage());
        }
    }

    @GetMapping("/forgot-password/status")
    public ResponseEntity<Map<String, Object>> verifyOtpStatus(HttpSession session) {
        String email = (String) session.getAttribute("RESET_OTP_EMAIL");
        if (email == null) {
            return ResponseEntity.ok(Map.of("hasSession", false));
        }
        long cooldownSeconds = 0;
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isPresent() && userOpt.get().getOtpExpiry() != null) {
            LocalDateTime sentAt = userOpt.get().getOtpExpiry().minusMinutes(OTP_VALIDITY_MINUTES);
            LocalDateTime nextAllowedAt = sentAt.plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
            LocalDateTime now = LocalDateTime.now();
            if (now.isBefore(nextAllowedAt)) {
                cooldownSeconds = Math.min(OTP_RESEND_COOLDOWN_SECONDS,
                        Math.max(1, (long) Math.ceil(Duration.between(now, nextAllowedAt).toMillis() / 1000.0)));
            }
        }
        return ResponseEntity.ok(Map.of("hasSession", true, "email", email, "cooldownSeconds", cooldownSeconds));
    }

    @PostMapping("/forgot-password/verify")
    public ResponseEntity<Map<String, Object>> verifyOtp(@RequestBody Map<String, Object> body, HttpSession session) {
        try {
            String email = (String) session.getAttribute("RESET_OTP_EMAIL");
            if (email == null && body.get("email") != null) {
                email = body.get("email").toString().trim().toLowerCase();
            }
            if (email == null || email.isEmpty()) {
                return WebApiHelper.badRequest("Phiên xác thực đã hết hạn, vui lòng gửi lại mã OTP.");
            }
            String otp = body.get("otp") != null ? body.get("otp").toString().trim() : "";
            String newPassword = body.get("newPassword") != null ? body.get("newPassword").toString() : "";
            String confirmPassword = body.get("confirmPassword") != null ? body.get("confirmPassword").toString() : "";

            if (newPassword.length() < 8) return WebApiHelper.badRequest("Mật khẩu mới phải có tối thiểu 8 ký tự!");
            if (!newPassword.equals(confirmPassword)) return WebApiHelper.badRequest("Mật khẩu xác nhận không khớp!");

            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
            if (userOpt.isEmpty()) return WebApiHelper.badRequest("Tài khoản không tồn tại.");

            User user = userOpt.get();
            if (user.getOtpCode() == null || !user.getOtpCode().equals(otp)) {
                return WebApiHelper.badRequest("Mã OTP không chính xác. Vui lòng kiểm tra lại!");
            }
            if (user.getOtpExpiry() == null || LocalDateTime.now().isAfter(user.getOtpExpiry())) {
                return WebApiHelper.badRequest("Mã OTP đã hết hiệu lực (quá 5 phút). Vui lòng yêu cầu mã mới!");
            }

            user.setPasswordHash(WebApiHelper.hashPassword(newPassword.trim()));
            user.setOtpCode(null);
            user.setOtpExpiry(null);
            userRepository.save(user);
            session.removeAttribute("RESET_OTP_EMAIL");

            return ResponseEntity.ok(Map.of("success", true, "message", "Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới."));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi xử lý: " + e.getMessage());
        }
    }

    @PostMapping("/force-change-password")
    public ResponseEntity<Map<String, Object>> forceChangePassword(@RequestBody Map<String, Object> body, HttpSession session) {
        Long userId = (Long) session.getAttribute("forceChangePwdUserId");
        if (userId == null) return WebApiHelper.badRequest("Phiên làm việc hết hạn. Vui lòng đăng nhập lại!");

        try {
            String newPassword = body.get("newPassword") != null ? body.get("newPassword").toString().trim() : "";
            String confirmPassword = body.get("confirmPassword") != null ? body.get("confirmPassword").toString().trim() : "";
            if (newPassword.length() < 8) return WebApiHelper.badRequest("Mật khẩu mới phải có ít nhất 8 ký tự!");
            if (!newPassword.equals(confirmPassword)) return WebApiHelper.badRequest("Mật khẩu xác nhận không khớp!");

            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty()) return WebApiHelper.badRequest("Không tìm thấy người dùng!");

            User user = userOpt.get();
            user.setPasswordHash(WebApiHelper.hashPassword(newPassword));
            user.setMustChangePassword(false);
            userRepository.save(user);
            session.invalidate();

            return ResponseEntity.ok(Map.of("success", true, "message", "Đổi mật khẩu lần đầu thành công! Vui lòng đăng nhập lại với mật khẩu mới."));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi đổi mật khẩu: " + e.getMessage());
        }
    }

    @PostMapping("/oauth2/sandbox/login")
    public ResponseEntity<Map<String, Object>> oauthSandbox(@RequestBody Map<String, Object> body, HttpSession session) {
        if (!oauth2SandboxEnabled) return WebApiHelper.badRequest("Chế độ OAuth Sandbox đã bị tắt.");
        try {
            String provider = body.getOrDefault("provider", "Google").toString();
            String email = body.get("email").toString().trim();
            String fullName = body.get("fullName").toString().trim();
            String providerId = "demo_" + Math.abs(email.hashCode());
            String avatar = provider.equalsIgnoreCase("Google")
                    ? "https://lh3.googleusercontent.com/a/default-user=s96-c"
                    : "https://graph.facebook.com/" + providerId + "/picture?type=large";

            User user = oAuth2LoginService.syncSocialUser(provider.toUpperCase(), providerId, email, fullName, avatar);
            WebApiHelper.establishUserSession(user, session);
            return ResponseEntity.ok(Map.of("success", true, "user", WebApiHelper.toUserDto(user)));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi: " + e.getMessage());
        }
    }
}
