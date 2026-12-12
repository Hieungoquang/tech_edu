package com.ngoquanghieu.itlearning.common.service;

import com.ngoquanghieu.itlearning.admin.entity.SystemSetting;
import com.ngoquanghieu.itlearning.admin.repository.SystemSettingRepository;
import jakarta.mail.internet.MimeMessage;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.stereotype.Service;

import java.util.Properties;

@Service
public class MailService {

    @Autowired(required = false)
    private JavaMailSender fallbackMailSender;

    @Autowired
    private Environment env;

    @Autowired(required = false)
    private SystemSettingRepository systemSettingRepository;

    private volatile String lastError;

    public String getLastError() {
        return lastError;
    }

    private String getDbSetting(String key) {
        if (systemSettingRepository == null) return null;
        try {
            return systemSettingRepository.findById(key)
                    .map(SystemSetting::getSettingValue)
                    .map(String::trim)
                    .filter(s -> !s.isEmpty())
                    .orElse(null);
        } catch (Exception ignored) {
            return null;
        }
    }

    private String resolveFromAddress() {
        String dbFrom = getDbSetting("smtp.from");
        if (dbFrom != null) return dbFrom;
        String envUser = env != null ? env.getProperty("spring.mail.username", "").trim() : "";
        return !envUser.isEmpty() ? envUser : "noreply@techedu.vn";
    }

    /**
     * Dynamically resolves a configured JavaMailSender using:
     * 1) Admin System Settings in DB (smtp.host, smtp.port, smtp.from, smtp.password)
     * 2) Spring application.properties / environment variables (MAIL_USERNAME, MAIL_PASSWORD)
     */
    private JavaMailSender resolveMailSender() {
        String dbHost = getDbSetting("smtp.host");
        String dbPort = getDbSetting("smtp.port");
        String dbUser = getDbSetting("smtp.from");
        String dbPass = getDbSetting("smtp.password");

        String envHost = env != null ? env.getProperty("spring.mail.host", "smtp.gmail.com").trim() : "smtp.gmail.com";
        String envPort = env != null ? env.getProperty("spring.mail.port", "587").trim() : "587";
        String envUser = env != null ? env.getProperty("spring.mail.username", "").trim() : "";
        String envPass = env != null ? env.getProperty("spring.mail.password", "").trim() : "";

        String host = dbHost != null ? dbHost : envHost;
        String portStr = dbPort != null ? dbPort : envPort;
        String username = (dbUser != null && !dbUser.equalsIgnoreCase("no-reply@officelab.edu.vn"))
                ? dbUser
                : (!envUser.isEmpty() ? envUser : dbUser);
        String rawPassword = dbPass != null ? dbPass : envPass;

        if (username == null || username.isBlank() || rawPassword == null || rawPassword.isBlank()) {
            lastError = "Chưa cấu hình tài khoản Email (SMTP From/Username) hoặc Mật khẩu ứng dụng (App Password) trong Cấu hình Hệ thống hoặc biến môi trường MAIL_USERNAME / MAIL_PASSWORD.";
            return null;
        }

        // Gmail App Passwords are often pasted with spaces (e.g. "abcd efgh ijkl mnop")
        String password = host.toLowerCase().contains("gmail")
                ? rawPassword.replaceAll("\\s+", "")
                : rawPassword.trim();

        int port = 587;
        try {
            port = Integer.parseInt(portStr);
        } catch (NumberFormatException ignored) {}

        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(host);
        sender.setPort(port);
        sender.setUsername(username.trim());
        sender.setPassword(password);
        sender.setDefaultEncoding("UTF-8");

        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "10000");
        props.put("mail.smtp.writetimeout", "10000");
        if (port == 465) {
            props.put("mail.smtp.ssl.enable", "true");
            props.put("mail.smtp.starttls.enable", "false");
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
        }
        return sender;
    }

    public void sendResetLink(String toEmail, String resetLink) {
        JavaMailSender sender = resolveMailSender();
        if (sender == null) {
            System.out.println("[MailService] SMTP chưa cấu hình. Reset link for " + toEmail + ": " + resetLink);
            return;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(resolveFromAddress());
            message.setTo(toEmail);
            message.setSubject("[TechEdu] Đặt lại mật khẩu");
            message.setText("Bạn đã yêu cầu đặt lại mật khẩu. Vui lòng truy cập liên kết sau để đặt lại mật khẩu:\n\n"
                    + resetLink + "\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.");
            sender.send(message);
            lastError = null;
            System.out.println("[MailService] Sent reset link to " + toEmail);
        } catch (Exception ex) {
            lastError = ex.getMessage();
            System.err.println("[MailService] Failed to send email: " + ex.getMessage());
            System.out.println("[MailService] Reset link for " + toEmail + ": " + resetLink);
        }
    }

    public void sendOtpEmail(String toEmail, String otpCode) {
        String subject = "[TechEdu] Mã xác nhận (OTP) đặt lại mật khẩu";
        String htmlContent = "<div style=\"font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width:520px; margin:0 auto; padding:24px; border:1px solid #e2e8f0; border-radius:12px; background:#ffffff;\">" +
                "<div style=\"text-align:center; margin-bottom:20px;\">" +
                "<h2 style=\"color:#f97316; margin:0 0 6px 0;\">TechEdu Learning Hub</h2>" +
                "<p style=\"color:#64748b; font-size:14px; margin:0;\">Yêu cầu khôi phục mật khẩu tài khoản</p>" +
                "</div>" +
                "<p style=\"font-size:15px; color:#1e293b; line-height:1.6;\">Xin chào,</p>" +
                "<p style=\"font-size:14px; color:#475569; line-height:1.6;\">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng sử dụng mã xác nhận (OTP) 6 chữ số dưới đây để tiếp tục:</p>" +
                "<div style=\"text-align:center; margin:28px 0;\">" +
                "<div style=\"display:inline-block; font-size:32px; font-weight:800; letter-spacing:8px; color:#f97316; background:#fff7ed; padding:12px 28px; border-radius:10px; border:1px dashed #fb923c;\">" +
                otpCode +
                "</div>" +
                "<div style=\"font-size:12px; color:#94a3b8; margin-top:8px;\">Mã có hiệu lực trong vòng <b>5 phút</b></div>" +
                "</div>" +
                "<p style=\"font-size:13px; color:#64748b; line-height:1.5;\">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email. Mật khẩu của bạn vẫn an toàn.</p>" +
                "<hr style=\"border:none; border-top:1px solid #f1f5f9; margin:24px 0;\">" +
                "<div style=\"font-size:12px; color:#94a3b8; text-align:center;\">© 2026 TechEdu. All rights reserved.</div>" +
                "</div>";

        JavaMailSender sender = resolveMailSender();
        if (sender == null) {
            System.out.println("=================================================");
            System.out.println(">> [OTP KHÔI PHỤC MẬT KHẨU CHO " + toEmail + "]: " + otpCode);
            System.out.println("=================================================");
            return;
        }

        try {
            MimeMessage mimeMessage = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            helper.setFrom(resolveFromAddress());
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlContent, true);
            sender.send(mimeMessage);
            lastError = null;
            System.out.println("[MailService] Đã gửi mã OTP đến: " + toEmail);
        } catch (Exception ex) {
            lastError = ex.getMessage();
            System.err.println("[MailService] Gửi email thất bại: " + ex.getMessage());
            System.out.println("=================================================");
            System.out.println(">> [OTP FALLBACK CHO " + toEmail + "]: " + otpCode);
            System.out.println("=================================================");
        }
    }

    public boolean sendPlainEmail(String toEmail, String subject, String body) {
        if (toEmail == null || toEmail.isBlank()) {
            lastError = "Địa chỉ email người nhận không hợp lệ.";
            return false;
        }
        JavaMailSender sender = resolveMailSender();
        if (sender == null) {
            System.out.println("[MailService] (Fallback) Email to " + toEmail + " | Subject: " + subject);
            return false;
        }
        try {
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(resolveFromAddress());
            message.setTo(toEmail.trim());
            message.setSubject(subject);
            message.setText(body);
            sender.send(message);
            lastError = null;
            return true;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            System.err.println("[MailService] Failed to send email to " + toEmail + ": " + ex.getMessage());
            return false;
        }
    }

    public boolean sendClassroomInviteEmail(
            String toEmail,
            String studentName,
            String classroomTitle,
            String instructorName,
            String scheduleText,
            String meetingCode,
            String classroomUrl) {
        if (toEmail == null || toEmail.isBlank()) return false;
        String safeName = (studentName != null && !studentName.isBlank()) ? studentName.trim() : "Học viên";
        String subject = "[TechEdu] Thông báo lớp học trực tuyến: " + classroomTitle;
        String htmlContent = "<div style=\"font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width:540px; margin:0 auto; padding:24px; border:1px solid #e5e7eb; border-radius:14px; background:#ffffff;\">" +
                "<div style=\"text-align:center; margin-bottom:18px;\">" +
                "<h2 style=\"color:#111111; margin:0 0 4px 0;\">Tech<span style=\"color:#f97316;\">Edu</span> Learning Hub</h2>" +
                "<p style=\"color:#64748b; font-size:13.5px; margin:0;\">Thông báo tham gia lớp học trực tuyến</p>" +
                "</div>" +
                "<p style=\"font-size:14.5px; color:#111827;\">Xin chào <strong>" + safeName + "</strong>,</p>" +
                "<p style=\"font-size:14px; color:#334155; line-height:1.6;\">Bạn đã được thêm/duyệt vào lớp học trực tuyến <strong>" + classroomTitle + "</strong> do giảng viên <strong>" + (instructorName != null ? instructorName : "TechEdu") + "</strong> phụ trách.</p>" +
                (scheduleText != null && !scheduleText.isBlank()
                        ? "<p style=\"font-size:13.5px; color:#475569; margin:8px 0;\"><strong>Lịch học:</strong> " + scheduleText + "</p>"
                        : "") +
                (classroomUrl != null && !classroomUrl.isBlank()
                        ? "<div style=\"text-align:center; margin:20px 0;\"><a href=\"" + classroomUrl + "\" style=\"display:inline-block; background:#f97316; color:#ffffff; text-decoration:none; font-weight:700; padding:11px 24px; border-radius:10px;\">Mở trang lớp học</a></div>"
                        : "") +
                "<hr style=\"border:none; border-top:1px solid #f1f5f9; margin:22px 0;\">" +
                "<div style=\"font-size:12px; color:#94a3b8; text-align:center;\">© 2026 TechEdu Learning Hub</div>" +
                "</div>";

        JavaMailSender sender = resolveMailSender();
        if (sender == null) {
            System.out.println("=================================================");
            System.out.println(">> [EMAIL LỚP HỌC -> " + toEmail + "] Lớp: " + classroomTitle);
            System.out.println("=================================================");
            return false;
        }
        try {
            MimeMessage mimeMessage = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            helper.setFrom(resolveFromAddress());
            helper.setTo(toEmail.trim());
            helper.setSubject(subject);
            helper.setText(htmlContent, true);
            sender.send(mimeMessage);
            lastError = null;
            System.out.println("[MailService] Đã gửi email thông báo lớp học đến: " + toEmail);
            return true;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            System.err.println("[MailService] Gửi email lớp học thất bại: " + ex.getMessage());
            return false;
        }
    }
}
