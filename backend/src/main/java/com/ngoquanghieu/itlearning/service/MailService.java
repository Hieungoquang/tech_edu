package com.ngoquanghieu.itlearning.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.stereotype.Service;

@Service
public class MailService {

    @Autowired(required = false)
    private JavaMailSender mailSender;

    @Autowired
    private Environment env;

    public void sendResetLink(String toEmail, String resetLink) {
        // Nếu JavaMailSender chưa được cấu hình, in ra console (fallback)
        if (mailSender == null) {
            System.out.println("[MailService] No JavaMailSender configured. Reset link for " + toEmail + ": " + resetLink);
            return;
        }

        try {
            String from = env.getProperty("spring.mail.username", "noreply@example.com");
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(toEmail);
            message.setSubject("[IT Learning] Đặt lại mật khẩu");
            message.setText("Bạn đã yêu cầu đặt lại mật khẩu. Vui lòng truy cập liên kết sau để đặt lại mật khẩu:\n\n" + resetLink + "\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.");
            mailSender.send(message);
            System.out.println("[MailService] Sent reset link to " + toEmail);
        } catch (Exception ex) {
            System.err.println("[MailService] Failed to send email: " + ex.getMessage());
            System.out.println("[MailService] Reset link for " + toEmail + ": " + resetLink);
        }
    }

    public void sendOtpEmail(String toEmail, String otpCode) {
        String subject = "[TechEdu] Mã xác nhận (OTP) đặt lại mật khẩu";
        String htmlContent = "<div style=\"font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width:520px; margin:0 auto; padding:24px; border:1px solid #e2e8f0; border-radius:12px; background:#ffffff;\">" +
                "<div style=\"text-align:center; margin-bottom:20px;\">" +
                "<h2 style=\"color:#059669; margin:0 0 6px 0;\">TechEdu Learning Hub</h2>" +
                "<p style=\"color:#64748b; font-size:14px; margin:0;\">Yêu cầu khôi phục mật khẩu tài khoản</p>" +
                "</div>" +
                "<p style=\"font-size:15px; color:#1e293b; line-height:1.6;\">Xin chào,</p>" +
                "<p style=\"font-size:14px; color:#475569; line-height:1.6;\">Chúng tôi nhận được yêu cầu đặt lại mật khẩu cho tài khoản của bạn. Vui lòng sử dụng mã xác nhận (OTP) 6 chữ số dưới đây để tiếp tục:</p>" +
                "<div style=\"text-align:center; margin:28px 0;\">" +
                "<div style=\"display:inline-block; font-size:32px; font-weight:800; letter-spacing:8px; color:#059669; background:#ecfdf5; padding:12px 28px; border-radius:10px; border:1px dashed #10b981;\">" +
                otpCode +
                "</div>" +
                "<div style=\"font-size:12px; color:#94a3b8; margin-top:8px;\">Mã có hiệu lực trong vòng <b>5 phút</b></div>" +
                "</div>" +
                "<p style=\"font-size:13px; color:#64748b; line-height:1.5;\">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email. Mật khẩu của bạn vẫn an toàn.</p>" +
                "<hr style=\"border:none; border-top:1px solid #f1f5f9; margin:24px 0;\">" +
                "<div style=\"font-size:12px; color:#94a3b8; text-align:center;\">© 2026 TechEdu. All rights reserved.</div>" +
                "</div>";

        if (mailSender == null) {
            System.out.println("=================================================");
            System.out.println(">> [OTP KHÔI PHỤC MẬT KHẨU CHO " + toEmail + "]: " + otpCode);
            System.out.println("=================================================");
            return;
        }

        try {
            jakarta.mail.internet.MimeMessage mimeMessage = mailSender.createMimeMessage();
            org.springframework.mail.javamail.MimeMessageHelper helper = new org.springframework.mail.javamail.MimeMessageHelper(mimeMessage, true, "UTF-8");
            String from = env.getProperty("spring.mail.username", "noreply@officelab.vn");
            helper.setFrom(from);
            helper.setTo(toEmail);
            helper.setSubject(subject);
            helper.setText(htmlContent, true);
            mailSender.send(mimeMessage);
            System.out.println("[MailService] Đã gửi mã OTP đến: " + toEmail);
        } catch (Exception ex) {
            System.err.println("[MailService] Gửi email thất bại: " + ex.getMessage());
            System.out.println("=================================================");
            System.out.println(">> [OTP FALLBACK CHO " + toEmail + "]: " + otpCode);
            System.out.println("=================================================");
        }
    }

    public boolean sendPlainEmail(String toEmail, String subject, String body) {
        if (mailSender == null || toEmail == null || toEmail.isBlank()) {
            System.out.println("[MailService] (Fallback) Email to " + toEmail + " | Subject: " + subject);
            return false;
        }
        try {
            String from = env.getProperty("spring.mail.username", "noreply@techedu.vn");
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(from);
            message.setTo(toEmail.trim());
            message.setSubject(subject);
            message.setText(body);
            mailSender.send(message);
            return true;
        } catch (Exception ex) {
            System.err.println("[MailService] Failed to send email to " + toEmail + ": " + ex.getMessage());
            return false;
        }
    }
}
