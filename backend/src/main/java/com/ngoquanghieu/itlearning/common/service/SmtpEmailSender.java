package com.ngoquanghieu.itlearning.common.service;

import com.ngoquanghieu.itlearning.admin.entity.SystemSetting;
import com.ngoquanghieu.itlearning.admin.repository.SystemSettingRepository;
import jakarta.mail.internet.MimeMessage;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.env.Environment;
import org.springframework.mail.SimpleMailMessage;
import org.springframework.mail.javamail.JavaMailSender;
import org.springframework.mail.javamail.JavaMailSenderImpl;
import org.springframework.mail.javamail.MimeMessageHelper;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Component;

import java.util.Properties;

/**
 * SMTP implementation of {@link EmailSender} backed by Spring's {@link JavaMailSenderImpl}.
 * Resolves credentials dynamically in priority order:
 * 1) Admin SystemSetting table in DB (smtp.host, smtp.port, smtp.from, smtp.password)
 * 2) Spring application.properties / .env (MAIL_USERNAME, MAIL_PASSWORD)
 */
@Component
public class SmtpEmailSender implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(SmtpEmailSender.class);
    private static final String DEFAULT_PLACEHOLDER_FROM = "no-reply@officelab.edu.vn";
    private static final String FALLBACK_FROM = "noreply@techedu.vn";

    @Autowired(required = false)
    private Environment env;

    @Autowired(required = false)
    private SystemSettingRepository systemSettingRepository;

    private volatile String lastError;

    @Override
    public String getLastError() {
        return lastError;
    }

    @Override
    public boolean isConfigured() {
        return resolveConfig() != null;
    }

    @Override
    public boolean sendText(String to, String subject, String body) {
        if (to == null || to.isBlank()) {
            lastError = "Địa chỉ email người nhận không hợp lệ.";
            return false;
        }
        SmtpConfig config = resolveConfig();
        if (config == null) {
            log.warn("[EmailSender] SMTP chưa cấu hình. Bỏ qua gửi text email tới {} (Subject: {})", to, subject);
            return false;
        }
        try {
            JavaMailSender sender = buildJavaMailSender(config);
            SimpleMailMessage message = new SimpleMailMessage();
            message.setFrom(config.fromAddress());
            message.setTo(to.trim());
            message.setSubject(subject);
            message.setText(body);
            sender.send(message);
            lastError = null;
            log.info("[EmailSender] Đã gửi text email tới: {}", to.trim());
            return true;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            log.error("[EmailSender] Gửi text email tới {} thất bại: {}", to, ex.getMessage());
            return false;
        }
    }

    @Override
    public boolean sendHtml(String to, String subject, String htmlBody) {
        if (to == null || to.isBlank()) {
            lastError = "Địa chỉ email người nhận không hợp lệ.";
            return false;
        }
        SmtpConfig config = resolveConfig();
        if (config == null) {
            log.warn("[EmailSender] SMTP chưa cấu hình. Bỏ qua gửi HTML email tới {} (Subject: {})", to, subject);
            return false;
        }
        try {
            JavaMailSender sender = buildJavaMailSender(config);
            MimeMessage mimeMessage = sender.createMimeMessage();
            MimeMessageHelper helper = new MimeMessageHelper(mimeMessage, true, "UTF-8");
            helper.setFrom(config.fromAddress());
            helper.setTo(to.trim());
            helper.setSubject(subject);
            helper.setText(htmlBody, true);
            sender.send(mimeMessage);
            lastError = null;
            log.info("[EmailSender] Đã gửi HTML email tới: {}", to.trim());
            return true;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            log.error("[EmailSender] Gửi HTML email tới {} thất bại: {}", to, ex.getMessage());
            return false;
        }
    }

    @Override
    @Async("emailTaskExecutor")
    public void sendHtmlAsync(String to, String subject, String htmlBody) {
        sendHtml(to, subject, htmlBody);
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

    private SmtpConfig resolveConfig() {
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
        String username = (dbUser != null && !dbUser.equalsIgnoreCase(DEFAULT_PLACEHOLDER_FROM))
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

        String fromAddress = !username.isBlank() ? username.trim() : FALLBACK_FROM;
        return new SmtpConfig(host, port, username.trim(), password, fromAddress);
    }

    private JavaMailSender buildJavaMailSender(SmtpConfig config) {
        JavaMailSenderImpl sender = new JavaMailSenderImpl();
        sender.setHost(config.host());
        sender.setPort(config.port());
        sender.setUsername(config.username());
        sender.setPassword(config.password());
        sender.setDefaultEncoding("UTF-8");

        Properties props = sender.getJavaMailProperties();
        props.put("mail.transport.protocol", "smtp");
        props.put("mail.smtp.auth", "true");
        props.put("mail.smtp.connectiontimeout", "10000");
        props.put("mail.smtp.timeout", "10000");
        props.put("mail.smtp.writetimeout", "10000");
        if (config.port() == 465) {
            props.put("mail.smtp.ssl.enable", "true");
            props.put("mail.smtp.starttls.enable", "false");
        } else {
            props.put("mail.smtp.starttls.enable", "true");
            props.put("mail.smtp.starttls.required", "true");
        }
        return sender;
    }

    private record SmtpConfig(String host, int port, String username, String password, String fromAddress) {}
}
