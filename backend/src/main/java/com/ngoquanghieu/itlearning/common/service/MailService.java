package com.ngoquanghieu.itlearning.common.service;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.stereotype.Service;

@Service
public class MailService {

    @Autowired
    private EmailSender emailSender;

    @Autowired(required = false)
    private Environment env;

    public String getLastError() {
        return emailSender != null ? emailSender.getLastError() : "EmailSender chưa được khởi tạo.";
    }

    public boolean isConfigured() {
        return emailSender != null && emailSender.isConfigured();
    }

    private String resolveAbsoluteUrl(String pathOrUrl) {
        if (pathOrUrl == null || pathOrUrl.isBlank()) return "";
        String trimmed = pathOrUrl.trim();
        if (trimmed.startsWith("http://") || trimmed.startsWith("https://")) {
            return trimmed;
        }
        String baseUrl = env != null
                ? env.getProperty("app.frontend-url", "http://localhost:5173").trim()
                : "http://localhost:5173";
        if (baseUrl.endsWith("/")) {
            baseUrl = baseUrl.substring(0, baseUrl.length() - 1);
        }
        return trimmed.startsWith("/") ? baseUrl + trimmed : baseUrl + "/" + trimmed;
    }

    private String escapeHtml(String input) {
        if (input == null) return "";
        return input
                .replace("&", "&amp;")
                .replace("<", "&lt;")
                .replace(">", "&gt;")
                .replace("\"", "&quot;")
                .replace("'", "&#39;");
    }

    public void sendResetLink(String toEmail, String resetLink) {
        String subject = "[TechEdu] Đặt lại mật khẩu";
        String body = "Bạn đã yêu cầu đặt lại mật khẩu. Vui lòng truy cập liên kết sau để đặt lại mật khẩu:\n\n"
                + resetLink + "\n\nNếu bạn không yêu cầu, hãy bỏ qua email này.";
        boolean sent = emailSender != null && emailSender.sendText(toEmail, subject, body);
        if (!sent) {
            System.out.println("[MailService] Fallback reset link for " + toEmail + ": " + resetLink);
        }
    }

    /**
     * Gửi email mã OTP 6 chữ số cho chức năng Quên mật khẩu thông qua {@link EmailSender}.
     *
     * @return true nếu đã gửi thành công qua SMTP, false nếu fallback ra console.
     */
    public boolean sendOtpEmail(String toEmail, String otpCode) {
        String safeOtp = escapeHtml(otpCode);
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
                safeOtp +
                "</div>" +
                "<div style=\"font-size:12px; color:#94a3b8; margin-top:8px;\">Mã có hiệu lực trong vòng <b>5 phút</b></div>" +
                "</div>" +
                "<p style=\"font-size:13px; color:#64748b; line-height:1.5;\">Nếu bạn không thực hiện yêu cầu này, vui lòng bỏ qua email. Mật khẩu của bạn vẫn an toàn.</p>" +
                "<hr style=\"border:none; border-top:1px solid #f1f5f9; margin:24px 0;\">" +
                "<div style=\"font-size:12px; color:#94a3b8; text-align:center;\">© 2026 TechEdu. All rights reserved.</div>" +
                "</div>";

        boolean sent = emailSender != null && emailSender.sendHtml(toEmail, subject, htmlContent);
        if (!sent) {
            System.out.println("=================================================");
            System.out.println(">> [OTP KHÔI PHỤC MẬT KHẨU CHO " + toEmail + "]: " + otpCode);
            System.out.println("=================================================");
        }
        return sent;
    }

    public boolean sendPlainEmail(String toEmail, String subject, String body) {
        if (emailSender == null) return false;
        boolean sent = emailSender.sendText(toEmail, subject, body);
        if (!sent) {
            System.out.println("[MailService] (Fallback) Email to " + toEmail + " | Subject: " + subject);
        }
        return sent;
    }

    /**
     * Gửi email thông báo mời / duyệt tham gia lớp học trực tuyến qua {@link EmailSender}.
     */
    public boolean sendClassroomInviteEmail(
            String toEmail,
            String studentName,
            String classroomTitle,
            String instructorName,
            String scheduleText,
            String meetingCode,
            String classroomUrl) {
        if (toEmail == null || toEmail.isBlank()) return false;
        String safeName = escapeHtml((studentName != null && !studentName.isBlank()) ? studentName.trim() : "Học viên");
        String safeTitle = escapeHtml(classroomTitle != null ? classroomTitle : "Lớp học trực tuyến");
        String safeInstructor = escapeHtml((instructorName != null && !instructorName.isBlank()) ? instructorName.trim() : "TechEdu");
        String safeSchedule = escapeHtml(scheduleText);
        String safeCode = escapeHtml(meetingCode != null ? meetingCode.trim() : "");
        String fullUrl = resolveAbsoluteUrl(classroomUrl);

        String subject = "[TechEdu] Thông báo lớp học trực tuyến: " + (classroomTitle != null ? classroomTitle : "Lớp học");
        String htmlContent = "<div style=\"font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width:540px; margin:0 auto; padding:24px; border:1px solid #e5e7eb; border-radius:14px; background:#ffffff;\">" +
                "<div style=\"text-align:center; margin-bottom:18px;\">" +
                "<h2 style=\"color:#111111; margin:0 0 4px 0;\">Tech<span style=\"color:#f97316;\">Edu</span> Learning Hub</h2>" +
                "<p style=\"color:#64748b; font-size:13.5px; margin:0;\">Thông báo tham gia lớp học trực tuyến</p>" +
                "</div>" +
                "<p style=\"font-size:14.5px; color:#111827;\">Xin chào <strong>" + safeName + "</strong>,</p>" +
                "<p style=\"font-size:14px; color:#334155; line-height:1.6;\">Bạn đã được thêm/duyệt vào lớp học trực tuyến <strong>" + safeTitle + "</strong> do giảng viên <strong>" + safeInstructor + "</strong> phụ trách.</p>" +
                (!safeSchedule.isBlank()
                        ? "<p style=\"font-size:13.5px; color:#475569; margin:8px 0;\"><strong>Lịch học:</strong> " + safeSchedule + "</p>"
                        : "") +
                (!safeCode.isBlank()
                        ? "<div style=\"text-align:center; margin:18px 0;\">" +
                          "<div style=\"font-size:12px; color:#64748b; margin-bottom:6px;\">Mã phòng học</div>" +
                          "<div style=\"display:inline-block; font-size:22px; font-weight:800; letter-spacing:4px; color:#f97316; background:#fff7ed; padding:10px 22px; border-radius:10px; border:1px dashed #fb923c;\">" +
                          safeCode +
                          "</div></div>"
                        : "") +
                (!fullUrl.isBlank()
                        ? "<div style=\"text-align:center; margin:20px 0;\"><a href=\"" + escapeHtml(fullUrl) + "\" style=\"display:inline-block; background:#f97316; color:#ffffff; text-decoration:none; font-weight:700; padding:11px 24px; border-radius:10px;\">Mở trang lớp học</a></div>"
                        : "") +
                "<hr style=\"border:none; border-top:1px solid #f1f5f9; margin:22px 0;\">" +
                "<div style=\"font-size:12px; color:#94a3b8; text-align:center;\">© 2026 TechEdu Learning Hub</div>" +
                "</div>";

        boolean sent = emailSender != null && emailSender.sendHtml(toEmail, subject, htmlContent);
        if (!sent) {
            System.out.println("=================================================");
            System.out.println(">> [EMAIL LỚP HỌC -> " + toEmail + "] Lớp: " + classroomTitle + (!safeCode.isBlank() ? " | Mã phòng: " + meetingCode : ""));
            System.out.println("=================================================");
        }
        return sent;
    }

    /**
     * Gửi email thông báo chung / thông báo khẩn của lớp học tới học viên (đồng bộ).
     */
    public boolean sendClassroomAnnouncementEmail(
            String toEmail,
            String studentName,
            String classroomTitle,
            String instructorName,
            String message,
            String classroomUrl) {
        if (toEmail == null || toEmail.isBlank() || emailSender == null) return false;
        String subject = "[TechEdu] Thông báo mới từ lớp: " + (classroomTitle != null ? classroomTitle : "Lớp học trực tuyến");
        String htmlContent = buildClassroomAnnouncementHtml(studentName, classroomTitle, instructorName, message, classroomUrl);
        return emailSender.sendHtml(toEmail, subject, htmlContent);
    }

    /**
     * Gửi email thông báo lớp học bất đồng bộ qua {@link EmailSender#sendHtmlAsync}
     * để không làm chậm API khi phát thông báo tới nhiều học viên.
     */
    public void sendClassroomAnnouncementEmailAsync(
            String toEmail,
            String studentName,
            String classroomTitle,
            String instructorName,
            String message,
            String classroomUrl) {
        if (toEmail == null || toEmail.isBlank() || emailSender == null) return;
        String subject = "[TechEdu] Thông báo mới từ lớp: " + (classroomTitle != null ? classroomTitle : "Lớp học trực tuyến");
        String htmlContent = buildClassroomAnnouncementHtml(studentName, classroomTitle, instructorName, message, classroomUrl);
        emailSender.sendHtmlAsync(toEmail, subject, htmlContent);
    }

    private String buildClassroomAnnouncementHtml(
            String studentName,
            String classroomTitle,
            String instructorName,
            String message,
            String classroomUrl) {
        String safeName = escapeHtml((studentName != null && !studentName.isBlank()) ? studentName.trim() : "Học viên");
        String safeTitle = escapeHtml(classroomTitle != null ? classroomTitle : "Lớp học trực tuyến");
        String safeInstructor = escapeHtml((instructorName != null && !instructorName.isBlank()) ? instructorName.trim() : "Giảng viên TechEdu");
        String safeMessage = escapeHtml(message != null ? message.trim() : "").replace("\n", "<br/>");
        String fullUrl = resolveAbsoluteUrl(classroomUrl);

        return "<div style=\"font-family:'Segoe UI', Tahoma, Geneva, Verdana, sans-serif; max-width:540px; margin:0 auto; padding:24px; border:1px solid #e5e7eb; border-radius:14px; background:#ffffff;\">" +
                "<div style=\"text-align:center; margin-bottom:18px;\">" +
                "<h2 style=\"color:#111111; margin:0 0 4px 0;\">Tech<span style=\"color:#f97316;\">Edu</span> Learning Hub</h2>" +
                "<p style=\"color:#64748b; font-size:13.5px; margin:0;\">Thông báo mới từ lớp học trực tuyến</p>" +
                "</div>" +
                "<p style=\"font-size:14.5px; color:#111827;\">Xin chào <strong>" + safeName + "</strong>,</p>" +
                "<p style=\"font-size:14px; color:#334155; line-height:1.6;\">Giảng viên <strong>" + safeInstructor + "</strong> vừa gửi một thông báo mới trong lớp <strong>" + safeTitle + "</strong>:</p>" +
                "<div style=\"background:#f8fafc; border-left:4px solid #f97316; padding:14px 16px; border-radius:8px; margin:16px 0; font-size:14px; color:#1e293b; line-height:1.6;\">" +
                safeMessage +
                "</div>" +
                (!fullUrl.isBlank()
                        ? "<div style=\"text-align:center; margin:20px 0;\"><a href=\"" + escapeHtml(fullUrl) + "\" style=\"display:inline-block; background:#f97316; color:#ffffff; text-decoration:none; font-weight:700; padding:11px 24px; border-radius:10px;\">Xem trong lớp học</a></div>"
                        : "") +
                "<hr style=\"border:none; border-top:1px solid #f1f5f9; margin:22px 0;\">" +
                "<div style=\"font-size:12px; color:#94a3b8; text-align:center;\">© 2026 TechEdu Learning Hub</div>" +
                "</div>";
    }
}
