package com.ngoquanghieu.itlearning.auth.controller;

import com.ngoquanghieu.itlearning.auth.dto.LoginRequest;
import com.ngoquanghieu.itlearning.auth.dto.RegisterRequest;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.common.service.MailService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.security.NoSuchAlgorithmException;
import java.util.Base64;
import java.util.Optional;
import java.util.UUID;

@Controller
@RequestMapping("/auth")
public class AuthController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private MailService mailService;

    @Autowired
    private com.ngoquanghieu.itlearning.auth.service.OAuth2LoginService oAuth2LoginService;

    @Value("${app.oauth2.sandbox-enabled:false}")
    private boolean oauth2SandboxEnabled;

    private boolean isSafeLocalRedirect(String redirect) {
        return redirect != null && !redirect.isBlank()
                && redirect.startsWith("/")
                && !redirect.startsWith("//")
                && !redirect.startsWith("/\\");
    }

    private String defaultDashboardForRole(String role) {
        if (role == null) return "/";
        String upper = role.trim().toUpperCase();
        if ("ADMIN".equals(upper)) return "/admin/dashboard";
        if ("INSTRUCTOR".equals(upper)) return "/instructor/dashboard";
        return "/";
    }

    // ==================== LOGIN ====================
    @GetMapping("/login")
    public String showLoginPage(@RequestParam(value = "redirect", required = false) String redirect,
                                HttpSession session,
                                Model model) {
        if (session.getAttribute("userId") != null) {
            String role = session.getAttribute("userRole") != null ? session.getAttribute("userRole").toString() : "STUDENT";
            if ("ADMIN".equalsIgnoreCase(role)) return "redirect:/admin/dashboard";
            if ("INSTRUCTOR".equalsIgnoreCase(role)) return "redirect:/instructor/dashboard";
            if (isSafeLocalRedirect(redirect)) {
                return "redirect:" + redirect;
            }
            return "redirect:/";
        }
        if (isSafeLocalRedirect(redirect)) {
            model.addAttribute("redirect", redirect);
        }
        return "auth/login";
    }

    @PostMapping("/login")
    public String login(LoginRequest request,
                        @RequestParam(value = "redirect", required = false) String redirect,
                        HttpSession session, Model model, RedirectAttributes redirectAttributes) {
        try {
            String email = request.getEmail() != null ? request.getEmail().trim() : "";
            String password = request.getPassword() != null ? request.getPassword() : "";

            if (email.isEmpty() || password.isEmpty()) {
                redirectAttributes.addFlashAttribute("error", "Email và mật khẩu không được để trống!");
                return isSafeLocalRedirect(redirect)
                        ? "redirect:/auth/login?redirect=" + redirect
                        : "redirect:/auth/login";
            }

            // Tìm user theo email (không phân biệt chữ hoa/thường)
            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
            if (userOpt.isEmpty()) {
                // Thử tìm theo username nếu người dùng nhập username
                userOpt = userRepository.findByUserName(email);
            }

            if (userOpt.isEmpty()) {
                redirectAttributes.addFlashAttribute("error", "Email hoặc mật khẩu không chính xác!");
                return isSafeLocalRedirect(redirect)
                        ? "redirect:/auth/login?redirect=" + redirect
                        : "redirect:/auth/login";
            }

            User user = userOpt.get();
            String hashedPassword = hashPassword(password);

            if (!hashedPassword.equals(user.getPasswordHash())) {
                redirectAttributes.addFlashAttribute("error", "Email hoặc mật khẩu không chính xác!");
                return isSafeLocalRedirect(redirect)
                        ? "redirect:/auth/login?redirect=" + redirect
                        : "redirect:/auth/login";
            }

            if (Boolean.FALSE.equals(user.getIsActive())) {
                redirectAttributes.addFlashAttribute("error", "Tài khoản của bạn đã bị khóa hoặc chưa được kích hoạt!");
                return isSafeLocalRedirect(redirect)
                        ? "redirect:/auth/login?redirect=" + redirect
                        : "redirect:/auth/login";
            }

            // Kiểm tra xem người dùng có bắt buộc đổi mật khẩu lần đầu không
            if (Boolean.TRUE.equals(user.getMustChangePassword())) {
                session.setAttribute("forceChangePwdUserId", user.getId());
                session.setAttribute("forceChangePwdUserEmail", user.getEmail());
                redirectAttributes.addFlashAttribute("info", "Đây là lần đầu đăng nhập. Vui lòng đổi mật khẩu mới để tiếp tục.");
                return "redirect:/?auth=force_change_pwd";
            }

            // Lưu thông tin người dùng vào Session
            session.setAttribute("userId", user.getId());
            session.setAttribute("userName", user.getUserName());
            session.setAttribute("userFullName", (user.getFullName() != null && !user.getFullName().trim().isEmpty())
                    ? user.getFullName() : user.getUserName());
            session.setAttribute("userEmail", user.getEmail());
            session.setAttribute("userRole", user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT");
            session.setAttribute("userAvatar", (user.getAvatarUrl() != null && !user.getAvatarUrl().trim().isEmpty()) ? user.getAvatarUrl().trim() : null);

            redirectAttributes.addFlashAttribute("success", "Đăng nhập thành công!");
            String role = user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT";
            if ("ADMIN".equals(role)) {
                return "redirect:" + (isSafeLocalRedirect(redirect) && redirect.startsWith("/admin") ? redirect : "/admin/dashboard");
            }
            if ("INSTRUCTOR".equals(role)) {
                return "redirect:" + (isSafeLocalRedirect(redirect) && redirect.startsWith("/instructor") ? redirect : "/instructor/dashboard");
            }
            if (isSafeLocalRedirect(redirect)) {
                return "redirect:" + redirect;
            }
            return "redirect:/";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi hệ thống: " + e.getMessage());
            return "redirect:/auth/login";
        }
    }

    // ==================== REGISTER ====================
    @GetMapping("/register")
    public String showRegisterPage(HttpSession session) {
        if (session.getAttribute("userId") != null) {
            return "redirect:/";
        }
        return "auth/register";
    }

    @PostMapping("/register")
    public String register(RegisterRequest request, HttpSession session, Model model, RedirectAttributes redirectAttributes) {
        try {
            if (session.getAttribute("userId") != null) {
                return "redirect:/";
            }

            String fullname = request.getFullname() != null ? request.getFullname().trim() : "";
            String email = request.getEmail() != null ? request.getEmail().trim().toLowerCase() : "";
            String password = request.getPassword() != null ? request.getPassword() : "";
            String confirmPassword = request.getConfirmPassword() != null ? request.getConfirmPassword() : "";
            Boolean agree = request.getAgree();

            // Validation
            if (fullname.isEmpty()) {
                redirectAttributes.addAttribute("error", "Vui lòng nhập họ và tên!");
                return "redirect:/?auth=register";
            }

            if (email.isEmpty() || !email.matches("^[A-Za-z0-9+_.-]+@(.+)$")) {
                redirectAttributes.addAttribute("error", "Địa chỉ email không hợp lệ!");
                return "redirect:/?auth=register";
            }

            if (password.length() < 8) {
                redirectAttributes.addAttribute("error", "Mật khẩu phải có ít nhất 8 ký tự!");
                return "redirect:/?auth=register";
            }

            if (!password.equals(confirmPassword)) {
                redirectAttributes.addAttribute("error", "Mật khẩu xác nhận không khớp!");
                return "redirect:/?auth=register";
            }

            if (agree == null || !agree) {
                redirectAttributes.addAttribute("error", "Bạn phải đồng ý với Điều khoản sử dụng và Chính sách bảo mật!");
                return "redirect:/?auth=register";
            }

            // Kiểm tra email đã tồn tại chưa
            if (userRepository.findByEmailIgnoreCase(email).isPresent()) {
                redirectAttributes.addAttribute("error", "Email này đã được sử dụng. Vui lòng chọn email khác hoặc đăng nhập!");
                return "redirect:/?auth=register";
            }

            // Tạo entity User mới
            User user = new User();
            user.setUserName(email);
            user.setEmail(email);
            user.setFullName(fullname);
            user.setPasswordHash(hashPassword(password));
            // Always assign STUDENT role on public registration to prevent privilege escalation
            user.setRole("STUDENT");
            user.setIsActive(true);

            userRepository.save(user);

            redirectAttributes.addAttribute("success", "Đăng ký tài khoản thành công! Vui lòng đăng nhập.");
            return "redirect:/?auth=login";
        } catch (Exception e) {
            redirectAttributes.addAttribute("error", "Lỗi đăng ký: " + e.getMessage());
            return "redirect:/?auth=register";
        }
    }

    private static final long OTP_RESEND_COOLDOWN_SECONDS = 180;
    private static final long OTP_VALIDITY_MINUTES = 5;

    // ==================== FORGOT PASSWORD (OTP FLOW) ====================
    @GetMapping("/forgot-password")
    public String showForgotPasswordPage(Model model) {
        model.addAttribute("pageTitle", "Khôi Phục Mật Khẩu");
        return "auth/forgot-password";
    }

    @PostMapping("/forgot-password/send-otp")
    public String sendOtp(@RequestParam(required = false) String email, HttpSession session, RedirectAttributes redirectAttributes) {
        try {
            if (email == null || email.trim().isEmpty()) {
                redirectAttributes.addFlashAttribute("error", "Vui lòng nhập địa chỉ email của bạn!");
                return "redirect:/auth/forgot-password";
            }

            String trimmedEmail = email.trim().toLowerCase();
            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(trimmedEmail);

            if (userOpt.isEmpty()) {
                redirectAttributes.addFlashAttribute("error", "Email không tồn tại trong hệ thống TechEdu!");
                return "redirect:/auth/forgot-password";
            }

            User user = userOpt.get();
            java.time.LocalDateTime now = java.time.LocalDateTime.now();

            // Kiểm tra thời gian chờ 180s trước khi cho phép gửi lại mã OTP
            if (user.getOtpExpiry() != null) {
                java.time.LocalDateTime sentAt = user.getOtpExpiry().minusMinutes(OTP_VALIDITY_MINUTES);
                java.time.LocalDateTime nextAllowedAt = sentAt.plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
                if (now.isBefore(nextAllowedAt)) {
                    long remainingSeconds = Math.min(OTP_RESEND_COOLDOWN_SECONDS,
                            Math.max(1, (long) Math.ceil(java.time.Duration.between(now, nextAllowedAt).toMillis() / 1000.0)));
                    session.setAttribute("RESET_OTP_EMAIL", user.getEmail());
                    redirectAttributes.addFlashAttribute("error",
                            "Vui lòng đợi " + remainingSeconds + " giây nữa trước khi gửi lại mã OTP!");
                    return "redirect:/auth/forgot-password/verify";
                }
            }

            // Sinh mã OTP 6 chữ số ngẫu nhiên an toàn
            String otp = String.format("%06d", new java.security.SecureRandom().nextInt(1_000_000));
            user.setOtpCode(otp);
            user.setOtpExpiry(now.plusMinutes(OTP_VALIDITY_MINUTES));
            userRepository.save(user);

            // Gửi email OTP qua EmailSender
            boolean emailSent = mailService.sendOtpEmail(user.getEmail(), otp);

            // Cập nhật lại mốc thời gian sau khi gửi email hoàn tất để đồng hồ đếm ngược bắt đầu đúng 180s
            user.setOtpExpiry(java.time.LocalDateTime.now().plusMinutes(OTP_VALIDITY_MINUTES));
            userRepository.save(user);

            session.setAttribute("RESET_OTP_EMAIL", user.getEmail());
            redirectAttributes.addFlashAttribute("success", emailSent
                    ? "Mã xác nhận (OTP) đã được gửi đến email " + user.getEmail() + ". Vui lòng kiểm tra hộp thư!"
                    : "Mã xác nhận (OTP) đã được tạo (chưa cấu hình SMTP nên mã được ghi tại console Backend).");
            return "redirect:/auth/forgot-password/verify";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi gửi mã OTP: " + e.getMessage());
            return "redirect:/auth/forgot-password";
        }
    }

    @GetMapping("/forgot-password/verify")
    public String showVerifyOtpPage(HttpSession session, Model model, RedirectAttributes redirectAttributes) {
        String email = (String) session.getAttribute("RESET_OTP_EMAIL");
        if (email == null) {
            redirectAttributes.addFlashAttribute("error", "Vui lòng nhập email trước để nhận mã OTP.");
            return "redirect:/auth/forgot-password";
        }

        long cooldownSeconds = 0;
        Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
        if (userOpt.isPresent() && userOpt.get().getOtpExpiry() != null) {
            java.time.LocalDateTime sentAt = userOpt.get().getOtpExpiry().minusMinutes(OTP_VALIDITY_MINUTES);
            java.time.LocalDateTime nextAllowedAt = sentAt.plusSeconds(OTP_RESEND_COOLDOWN_SECONDS);
            java.time.LocalDateTime now = java.time.LocalDateTime.now();
            if (now.isBefore(nextAllowedAt)) {
                cooldownSeconds = Math.min(OTP_RESEND_COOLDOWN_SECONDS,
                        Math.max(1, (long) Math.ceil(java.time.Duration.between(now, nextAllowedAt).toMillis() / 1000.0)));
            }
        }

        model.addAttribute("email", email);
        model.addAttribute("cooldownSeconds", cooldownSeconds);
        model.addAttribute("pageTitle", "Xác thực mã OTP");
        return "auth/verify-otp";
    }

    @PostMapping("/forgot-password/verify")
    public String verifyOtpAndResetPassword(@RequestParam("otp") String otp,
                                            @RequestParam("newPassword") String newPassword,
                                            @RequestParam("confirmPassword") String confirmPassword,
                                            HttpSession session,
                                            RedirectAttributes redirectAttributes) {
        try {
            String email = (String) session.getAttribute("RESET_OTP_EMAIL");
            if (email == null) {
                redirectAttributes.addFlashAttribute("error", "Phiên xác thực đã hết hạn, vui lòng gửi lại mã OTP.");
                return "redirect:/auth/forgot-password";
            }

            if (newPassword == null || newPassword.length() < 8) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu mới phải có tối thiểu 8 ký tự!");
                return "redirect:/auth/forgot-password/verify";
            }

            if (!newPassword.equals(confirmPassword)) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu xác nhận không khớp!");
                return "redirect:/auth/forgot-password/verify";
            }

            Optional<User> userOpt = userRepository.findByEmailIgnoreCase(email);
            if (userOpt.isEmpty()) {
                redirectAttributes.addFlashAttribute("error", "Tài khoản không tồn tại.");
                return "redirect:/auth/forgot-password";
            }

            User user = userOpt.get();
            if (user.getOtpCode() == null || !user.getOtpCode().equals(otp.trim())) {
                redirectAttributes.addFlashAttribute("error", "Mã OTP không chính xác. Vui lòng kiểm tra lại!");
                return "redirect:/auth/forgot-password/verify";
            }

            if (user.getOtpExpiry() == null || java.time.LocalDateTime.now().isAfter(user.getOtpExpiry())) {
                redirectAttributes.addFlashAttribute("error", "Mã OTP đã hết hiệu lực (quá 5 phút). Vui lòng yêu cầu mã mới!");
                return "redirect:/auth/forgot-password";
            }

            // Đổi mật khẩu thành công
            user.setPasswordHash(hashPassword(newPassword.trim()));
            user.setOtpCode(null);
            user.setOtpExpiry(null);
            userRepository.save(user);

            session.removeAttribute("RESET_OTP_EMAIL");
            redirectAttributes.addFlashAttribute("success", "Đặt lại mật khẩu thành công! Vui lòng đăng nhập với mật khẩu mới.");
            return "redirect:/auth/login";

        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xử lý: " + e.getMessage());
            return "redirect:/auth/forgot-password/verify";
        }
    }

    // ==================== FORCE CHANGE PASSWORD (FIRST LOGIN) ====================
    @PostMapping("/force-change-password")
    public String forceChangePassword(@RequestParam("newPassword") String newPassword,
                                      @RequestParam("confirmPassword") String confirmPassword,
                                      HttpSession session,
                                      RedirectAttributes redirectAttributes) {
        Long userId = (Long) session.getAttribute("forceChangePwdUserId");
        if (userId == null) {
            redirectAttributes.addAttribute("error", "Phiên làm việc hết hạn. Vui lòng đăng nhập lại!");
            return "redirect:/?auth=login";
        }

        try {
            if (newPassword == null || newPassword.trim().length() < 8) {
                redirectAttributes.addAttribute("error", "Mật khẩu mới phải có ít nhất 8 ký tự!");
                return "redirect:/?auth=force_change_pwd";
            }

            if (!newPassword.trim().equals(confirmPassword != null ? confirmPassword.trim() : "")) {
                redirectAttributes.addAttribute("error", "Mật khẩu xác nhận không khớp!");
                return "redirect:/?auth=force_change_pwd";
            }

            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isEmpty()) {
                redirectAttributes.addAttribute("error", "Không tìm thấy người dùng!");
                return "redirect:/?auth=login";
            }

            User user = userOpt.get();
            user.setPasswordHash(hashPassword(newPassword.trim()));
            user.setMustChangePassword(false);
            userRepository.save(user);

            session.invalidate();
            redirectAttributes.addFlashAttribute("success", "Đổi mật khẩu lần đầu thành công! Vui lòng đăng nhập lại với mật khẩu mới.");
            return "redirect:/?auth=login";
        } catch (Exception e) {
            redirectAttributes.addAttribute("error", "Lỗi đổi mật khẩu: " + e.getMessage());
            return "redirect:/?auth=force_change_pwd";
        }
    }

    // ==================== OAUTH2 SOCIAL LOGIN ====================
    @GetMapping("/oauth2/google")
    public String initiateGoogleLogin(HttpServletRequest request, HttpSession session) {
        if (!oAuth2LoginService.isGoogleConfigured()) {
            if (oauth2SandboxEnabled) {
                return "redirect:/auth/oauth2/sandbox?provider=Google";
            }
            return "redirect:" + appendQueryParam("/auth/login", "error",
                    "Đăng nhập Google chưa được cấu hình (thiếu GOOGLE_CLIENT_ID / GOOGLE_CLIENT_SECRET).");
        }

        String state = UUID.randomUUID().toString();
        session.setAttribute("OAUTH2_STATE", state);

        String redirectUri = resolveRedirectUri(request, "/auth/oauth2/callback/google", oAuth2LoginService.getGoogleRedirectUri());
        session.setAttribute("GOOGLE_REDIRECT_URI", redirectUri);

        return "redirect:" + oAuth2LoginService.getGoogleAuthUrl(state, redirectUri);
    }

    private boolean isValidOAuthState(String state, HttpSession session) {
        String expected = (String) session.getAttribute("OAUTH2_STATE");
        session.removeAttribute("OAUTH2_STATE");
        return expected != null && state != null && expected.equals(state);
    }

    private String appendQueryParam(String baseUrl, String key, String value) {
        String sep = baseUrl.contains("?") ? "&" : "?";
        return baseUrl + sep + key + "=" + java.net.URLEncoder.encode(value, java.nio.charset.StandardCharsets.UTF_8);
    }

    @GetMapping("/oauth2/callback/google")
    public String handleGoogleCallback(@RequestParam(value = "code", required = false) String code,
                                       @RequestParam(value = "state", required = false) String state,
                                       @RequestParam(value = "error", required = false) String error,
                                       HttpServletRequest request,
                                       HttpSession session, RedirectAttributes redirectAttributes) {
        var mobileState = oAuth2LoginService.consumeMobileState(state);
        if (mobileState != null) {
            if (error != null) {
                return "redirect:" + appendQueryParam(mobileState.appRedirect(), "error", "Đăng nhập Google bị hủy hoặc gặp lỗi: " + error);
            }
            try {
                User user = oAuth2LoginService.processGoogleCallback(code, mobileState.callbackUri());
                if (Boolean.FALSE.equals(user.getIsActive())) {
                    return "redirect:" + appendQueryParam(mobileState.appRedirect(), "error", "Tài khoản của bạn đã bị khóa.");
                }
                String ticket = oAuth2LoginService.createMobileTicket(user.getId());
                return "redirect:" + appendQueryParam(mobileState.appRedirect(), "ticket", ticket);
            } catch (Exception e) {
                return "redirect:" + appendQueryParam(mobileState.appRedirect(), "error", "Lỗi xác thực Google: " + e.getMessage());
            }
        }

        if (error != null) {
            return "redirect:" + appendQueryParam("/auth/login", "error", "Đăng nhập Google bị hủy hoặc gặp lỗi: " + error);
        }
        if (!isValidOAuthState(state, session)) {
            return "redirect:" + appendQueryParam("/auth/login", "error", "Phiên xác thực Google không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.");
        }
        try {
            String redirectUri = (String) session.getAttribute("GOOGLE_REDIRECT_URI");
            if (redirectUri == null || redirectUri.isBlank()) {
                redirectUri = resolveRedirectUri(request, "/auth/oauth2/callback/google", oAuth2LoginService.getGoogleRedirectUri());
            }
            User user = oAuth2LoginService.processGoogleCallback(code, redirectUri);
            establishUserSession(user, session);
            redirectAttributes.addFlashAttribute("success", "Đăng nhập bằng tài khoản Google thành công!");
            return "redirect:" + defaultDashboardForRole(user.getRole());
        } catch (Exception e) {
            return "redirect:" + appendQueryParam("/auth/login", "error", "Lỗi xác thực Google: " + e.getMessage());
        }
    }

    @GetMapping("/oauth2/facebook")
    public String initiateFacebookLogin(HttpServletRequest request, HttpSession session) {
        String state = UUID.randomUUID().toString();
        session.setAttribute("OAUTH2_STATE", state);

        String redirectUri = resolveRedirectUri(request, "/auth/oauth2/callback/facebook", oAuth2LoginService.getFacebookRedirectUri());
        session.setAttribute("FACEBOOK_REDIRECT_URI", redirectUri);

        return "redirect:" + oAuth2LoginService.getFacebookAuthUrl(state, redirectUri);
    }

    @GetMapping("/oauth2/callback/facebook")
    public String handleFacebookCallback(@RequestParam(value = "code", required = false) String code,
                                         @RequestParam(value = "state", required = false) String state,
                                         @RequestParam(value = "error", required = false) String error,
                                         HttpServletRequest request,
                                         HttpSession session, RedirectAttributes redirectAttributes) {
        var mobileState = oAuth2LoginService.consumeMobileState(state);
        if (mobileState != null) {
            if (error != null) {
                return "redirect:" + appendQueryParam(mobileState.appRedirect(), "error", "Đăng nhập Facebook bị hủy hoặc gặp lỗi: " + error);
            }
            try {
                User user = oAuth2LoginService.processFacebookCallback(code, mobileState.callbackUri());
                if (Boolean.FALSE.equals(user.getIsActive())) {
                    return "redirect:" + appendQueryParam(mobileState.appRedirect(), "error", "Tài khoản của bạn đã bị khóa.");
                }
                String ticket = oAuth2LoginService.createMobileTicket(user.getId());
                return "redirect:" + appendQueryParam(mobileState.appRedirect(), "ticket", ticket);
            } catch (Exception e) {
                return "redirect:" + appendQueryParam(mobileState.appRedirect(), "error", "Lỗi xác thực Facebook: " + e.getMessage());
            }
        }

        if (error != null) {
            redirectAttributes.addFlashAttribute("error", "Đăng nhập Facebook bị hủy hoặc gặp lỗi: " + error);
            return "redirect:/auth/login";
        }
        if (!isValidOAuthState(state, session)) {
            redirectAttributes.addFlashAttribute("error", "Phiên xác thực Facebook không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.");
            return "redirect:/auth/login";
        }
        try {
            String redirectUri = (String) session.getAttribute("FACEBOOK_REDIRECT_URI");
            if (redirectUri == null || redirectUri.isBlank()) {
                redirectUri = resolveRedirectUri(request, "/auth/oauth2/callback/facebook", oAuth2LoginService.getFacebookRedirectUri());
            }
            User user = oAuth2LoginService.processFacebookCallback(code, redirectUri);
            establishUserSession(user, session);
            redirectAttributes.addFlashAttribute("success", "Đăng nhập bằng tài khoản Facebook thành công!");
            return "redirect:" + defaultDashboardForRole(user.getRole());
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xác thực Facebook: " + e.getMessage());
            return "redirect:/auth/login";
        }
    }

    private String resolveRedirectUri(HttpServletRequest request, String path, String configuredDefault) {
        if (configuredDefault != null && !configuredDefault.isBlank()) {
            if (configuredDefault.contains("localhost:") || configuredDefault.contains("127.0.0.1:")) {
                int requestPort = request.getServerPort();
                return request.getScheme() + "://" + request.getServerName() + ":" + requestPort + path;
            }
            return configuredDefault;
        }
        int port = request.getServerPort();
        return request.getScheme() + "://" + request.getServerName() + ":" + port + path;
    }

    @GetMapping("/oauth2/microsoft")
    public String initiateMicrosoftLogin(HttpSession session, RedirectAttributes redirectAttributes) {
        String state = UUID.randomUUID().toString();
        session.setAttribute("OAUTH2_STATE", state);

        if (!oAuth2LoginService.isMicrosoftConfigured()) {
            if (oauth2SandboxEnabled) {
                return "redirect:/auth/oauth2/sandbox?provider=Microsoft";
            }
            redirectAttributes.addFlashAttribute("error", "Đăng nhập Microsoft chưa được cấu hình.");
            return "redirect:/auth/login";
        }
        return "redirect:" + oAuth2LoginService.getMicrosoftAuthUrl(state);
    }

    @GetMapping("/oauth2/callback/microsoft")
    public String handleMicrosoftCallback(@RequestParam(value = "code", required = false) String code,
                                          @RequestParam(value = "state", required = false) String state,
                                          @RequestParam(value = "error", required = false) String error,
                                          HttpSession session, RedirectAttributes redirectAttributes) {
        if (error != null) {
            redirectAttributes.addFlashAttribute("error", "Đăng nhập Microsoft bị hủy hoặc gặp lỗi: " + error);
            return "redirect:/auth/login";
        }
        if (!isValidOAuthState(state, session)) {
            redirectAttributes.addFlashAttribute("error", "Phiên xác thực Microsoft không hợp lệ hoặc đã hết hạn. Vui lòng thử lại.");
            return "redirect:/auth/login";
        }
        try {
            User user = oAuth2LoginService.processMicrosoftCallback(code);
            establishUserSession(user, session);
            redirectAttributes.addFlashAttribute("success", "Đăng nhập bằng tài khoản Microsoft thành công!");
            return "redirect:" + defaultDashboardForRole(user.getRole());
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xác thực Microsoft: " + e.getMessage());
            return "redirect:/auth/login";
        }
    }

    // Trang Sandbox thử nghiệm đăng nhập nhanh (chỉ bật khi cấu hình app.oauth2.sandbox-enabled=true)
    @GetMapping("/oauth2/sandbox")
    public String showOAuthSandbox(@RequestParam(defaultValue = "Google") String provider, Model model, RedirectAttributes redirectAttributes) {
        if (!oauth2SandboxEnabled) {
            redirectAttributes.addFlashAttribute("error", "Chế độ OAuth Sandbox đã bị tắt.");
            return "redirect:/auth/login";
        }
        model.addAttribute("provider", provider);
        return "auth/oauth-sandbox";
    }

    @PostMapping("/oauth2/sandbox/login")
    public String submitOAuthSandbox(@RequestParam String provider,
                                     @RequestParam String email,
                                     @RequestParam String fullName,
                                     HttpSession session, RedirectAttributes redirectAttributes) {
        if (!oauth2SandboxEnabled) {
            redirectAttributes.addFlashAttribute("error", "Chế độ OAuth Sandbox đã bị tắt.");
            return "redirect:/auth/login";
        }
        try {
            String providerId = "demo_" + Math.abs(email.hashCode());
            String avatar = provider.equalsIgnoreCase("Google")
                    ? "https://lh3.googleusercontent.com/a/default-user=s96-c"
                    : "https://graph.facebook.com/" + providerId + "/picture?type=large";

            User user = oAuth2LoginService.syncSocialUser(provider.toUpperCase(), providerId, email.trim(), fullName.trim(), avatar);
            establishUserSession(user, session);
            redirectAttributes.addFlashAttribute("success", "Đăng nhập thử nghiệm bằng " + provider + " thành công!");
            return "redirect:" + defaultDashboardForRole(user.getRole());
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi: " + e.getMessage());
            return "redirect:/auth/login";
        }
    }

    private void establishUserSession(User user, HttpSession session) {
        session.setAttribute("userId", user.getId());
        session.setAttribute("userName", user.getUserName());
        session.setAttribute("userFullName", (user.getFullName() != null && !user.getFullName().trim().isEmpty())
                ? user.getFullName() : user.getUserName());
        session.setAttribute("userEmail", user.getEmail());
        session.setAttribute("userRole", user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT");
        session.setAttribute("userAvatar", (user.getAvatarUrl() != null && !user.getAvatarUrl().trim().isEmpty()) ? user.getAvatarUrl().trim() : null);
    }

    // ==================== LOGOUT ====================
    @GetMapping("/logout")
    public String logout(HttpSession session, RedirectAttributes redirectAttributes) {
        session.invalidate();
        redirectAttributes.addFlashAttribute("success", "Bạn đã đăng xuất thành công!");
        return "redirect:/";
    }

    // ==================== HELPER METHODS ====================
    private String hashPassword(String password) throws NoSuchAlgorithmException {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hashedBytes = md.digest(password.getBytes(StandardCharsets.UTF_8));
        return Base64.getEncoder().encodeToString(hashedBytes);
    }
}

