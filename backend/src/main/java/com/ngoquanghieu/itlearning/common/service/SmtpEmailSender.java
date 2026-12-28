package com.ngoquanghieu.itlearning.common.service;

import com.fasterxml.jackson.databind.ObjectMapper;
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

import java.net.URI;
import java.net.http.HttpClient;
import java.net.http.HttpRequest;
import java.net.http.HttpResponse;
import java.time.Duration;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import java.util.Properties;

/**
 * Transactional {@link EmailSender} implementation supporting (in priority order):
 * 1) HTTP Email Webhook / Google Apps Script Web App (HTTPS port 443 — free, works on Render Free)
 *    when MAIL_WEBHOOK_URL (or DB setting mail.webhook.url) is configured.
 * 2) Brevo HTTP API (HTTPS port 443) when BREVO_API_KEY (or DB setting brevo.apiKey) is configured.
 * 3) SMTP fallback via Spring's {@link JavaMailSenderImpl}:
 *    a) Admin SystemSetting table in DB (smtp.host, smtp.port, smtp.from, smtp.password)
 *    b) Spring application.properties / .env (MAIL_USERNAME, MAIL_PASSWORD)
 */
@Component
public class SmtpEmailSender implements EmailSender {

    private static final Logger log = LoggerFactory.getLogger(SmtpEmailSender.class);
    private static final String DEFAULT_PLACEHOLDER_FROM = "no-reply@officelab.edu.vn";
    private static final String FALLBACK_FROM = "noreply@techedu.vn";
    private static final String DEFAULT_SENDER_NAME = "TechEdu Learning Hub";
    private static final URI BREVO_SEND_ENDPOINT = URI.create("https://api.brevo.com/v3/smtp/email");

    private static final ObjectMapper OBJECT_MAPPER = new ObjectMapper();
    private static final HttpClient HTTP_CLIENT = HttpClient.newBuilder()
            .connectTimeout(Duration.ofSeconds(10))
            .followRedirects(HttpClient.Redirect.NORMAL)
            .build();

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
        return resolveWebhookConfig() != null || resolveBrevoConfig() != null || resolveConfig() != null;
    }

    @Override
    public boolean sendText(String to, String subject, String body) {
        if (to == null || to.isBlank()) {
            lastError = "Địa chỉ email người nhận không hợp lệ.";
            return false;
        }
        WebhookConfig webhook = resolveWebhookConfig();
        if (webhook != null) {
            return sendViaWebhook(webhook, to.trim(), subject, body, false);
        }
        BrevoConfig brevo = resolveBrevoConfig();
        if (brevo != null) {
            return sendViaBrevo(brevo, to.trim(), subject, body, false);
        }
        SmtpConfig config = resolveConfig();
        if (config == null) {
            log.warn("[EmailSender] Email chưa cấu hình (Webhook/Brevo/SMTP). Bỏ qua gửi text email tới {} (Subject: {})", to, subject);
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
            log.info("[EmailSender] Đã gửi text email (SMTP) tới: {}", to.trim());
            return true;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            log.error("[EmailSender] Gửi text email (SMTP) tới {} thất bại: {}", to, ex.getMessage());
            return false;
        }
    }

    @Override
    public boolean sendHtml(String to, String subject, String htmlBody) {
        if (to == null || to.isBlank()) {
            lastError = "Địa chỉ email người nhận không hợp lệ.";
            return false;
        }
        WebhookConfig webhook = resolveWebhookConfig();
        if (webhook != null) {
            return sendViaWebhook(webhook, to.trim(), subject, htmlBody, true);
        }
        BrevoConfig brevo = resolveBrevoConfig();
        if (brevo != null) {
            return sendViaBrevo(brevo, to.trim(), subject, htmlBody, true);
        }
        SmtpConfig config = resolveConfig();
        if (config == null) {
            log.warn("[EmailSender] Email chưa cấu hình (Webhook/Brevo/SMTP). Bỏ qua gửi HTML email tới {} (Subject: {})", to, subject);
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
            log.info("[EmailSender] Đã gửi HTML email (SMTP) tới: {}", to.trim());
            return true;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            log.error("[EmailSender] Gửi HTML email (SMTP) tới {} thất bại: {}", to, ex.getMessage());
            return false;
        }
    }

    @Override
    @Async("emailTaskExecutor")
    public void sendHtmlAsync(String to, String subject, String htmlBody) {
        sendHtml(to, subject, htmlBody);
    }

    private boolean sendViaWebhook(WebhookConfig webhook, String to, String subject, String content, boolean isHtml) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            if (webhook.secret() != null && !webhook.secret().isBlank()) {
                payload.put("secret", webhook.secret());
            }
            payload.put("to", to);
            payload.put("subject", subject != null ? subject : "");
            payload.put("senderName", webhook.senderName());
            if (isHtml) {
                payload.put("htmlBody", content != null ? content : "");
            } else {
                payload.put("textBody", content != null ? content : "");
            }

            String jsonBody = OBJECT_MAPPER.writeValueAsString(payload);
            HttpRequest request = HttpRequest.newBuilder(URI.create(webhook.url()))
                    .timeout(Duration.ofSeconds(20))
                    .header("accept", "application/json")
                    .header("content-type", "application/json; charset=UTF-8")
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = HTTP_CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();
            String respBody = response.body() != null ? response.body().trim() : "";

            if (status >= 200 && status < 300) {
                if (respBody.startsWith("{")) {
                    @SuppressWarnings("unchecked")
                    Map<String, Object> parsed = OBJECT_MAPPER.readValue(respBody, Map.class);
                    if (Boolean.TRUE.equals(parsed.get("ok"))) {
                        lastError = null;
                        log.info("[EmailSender] Đã gửi {} email (Google Apps Script Webhook) tới: {}", isHtml ? "HTML" : "text", to);
                        return true;
                    }
                    lastError = "Webhook trả về lỗi: " + respBody;
                    log.error("[EmailSender] Webhook gửi email tới {} thất bại: {}", to, respBody);
                    return false;
                }
                lastError = "Webhook không trả về JSON hợp lệ (hãy kiểm tra lại quyền Deploy Web App = Anyone).";
                log.error("[EmailSender] Webhook trả về nội dung không phải JSON (HTTP {}): {}",
                        status, respBody.length() > 200 ? respBody.substring(0, 200) : respBody);
                return false;
            }
            lastError = "Webhook trả về HTTP " + status;
            log.error("[EmailSender] Webhook gửi email tới {} thất bại (HTTP {}): {}",
                    to, status, respBody.length() > 200 ? respBody.substring(0, 200) : respBody);
            return false;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            log.error("[EmailSender] Gửi email (Webhook) tới {} thất bại: {}", to, ex.getMessage());
            return false;
        }
    }

    private WebhookConfig resolveWebhookConfig() {
        String dbUrl = getDbSetting("mail.webhook.url");
        String envUrl = env != null ? env.getProperty("mail.webhook.url", "").trim() : "";
        String url = dbUrl != null ? dbUrl : (!envUrl.isEmpty() ? envUrl : null);
        if (url == null || url.isBlank()) {
            return null;
        }
        String dbSecret = getDbSetting("mail.webhook.secret");
        String envSecret = env != null ? env.getProperty("mail.webhook.secret", "").trim() : "";
        String secret = dbSecret != null ? dbSecret : envSecret;

        String senderName = env != null ? env.getProperty("brevo.sender-name", DEFAULT_SENDER_NAME).trim() : DEFAULT_SENDER_NAME;
        if (senderName.isEmpty()) {
            senderName = DEFAULT_SENDER_NAME;
        }
        return new WebhookConfig(url.trim(), secret, senderName);
    }

    private boolean sendViaBrevo(BrevoConfig brevo, String to, String subject, String content, boolean isHtml) {
        try {
            Map<String, Object> payload = new LinkedHashMap<>();
            payload.put("sender", Map.of(
                    "name", brevo.senderName(),
                    "email", brevo.senderEmail()
            ));
            payload.put("to", List.of(Map.of("email", to)));
            payload.put("subject", subject != null ? subject : "");
            if (isHtml) {
                payload.put("htmlContent", content != null ? content : "");
            } else {
                payload.put("textContent", content != null ? content : "");
            }

            String jsonBody = OBJECT_MAPPER.writeValueAsString(payload);
            HttpRequest request = HttpRequest.newBuilder(BREVO_SEND_ENDPOINT)
                    .timeout(Duration.ofSeconds(15))
                    .header("accept", "application/json")
                    .header("content-type", "application/json")
                    .header("api-key", brevo.apiKey())
                    .POST(HttpRequest.BodyPublishers.ofString(jsonBody))
                    .build();

            HttpResponse<String> response = HTTP_CLIENT.send(request, HttpResponse.BodyHandlers.ofString());
            int status = response.statusCode();
            if (status >= 200 && status < 300) {
                lastError = null;
                log.info("[EmailSender] Đã gửi {} email (Brevo API) tới: {}", isHtml ? "HTML" : "text", to);
                return true;
            }
            lastError = "Brevo API trả về HTTP " + status + ": " + response.body();
            log.error("[EmailSender] Gửi email (Brevo API) tới {} thất bại (HTTP {}): {}", to, status, response.body());
            return false;
        } catch (Exception ex) {
            lastError = ex.getMessage();
            log.error("[EmailSender] Gửi email (Brevo API) tới {} thất bại: {}", to, ex.getMessage());
            return false;
        }
    }

    private BrevoConfig resolveBrevoConfig() {
        String dbApiKey = getDbSetting("brevo.apiKey");
        String envApiKey = env != null ? env.getProperty("brevo.api-key", "").trim() : "";
        String apiKey = dbApiKey != null ? dbApiKey : (!envApiKey.isEmpty() ? envApiKey : null);
        if (apiKey == null || apiKey.isBlank()) {
            return null;
        }

        String envBrevoSender = env != null ? env.getProperty("brevo.sender-email", "").trim() : "";
        String dbFrom = getDbSetting("smtp.from");
        String envMailUser = env != null ? env.getProperty("spring.mail.username", "").trim() : "";

        String senderEmail = !envBrevoSender.isEmpty() ? envBrevoSender
                : (dbFrom != null && !dbFrom.equalsIgnoreCase(DEFAULT_PLACEHOLDER_FROM) ? dbFrom
                : (!envMailUser.isEmpty() ? envMailUser : null));

        if (senderEmail == null || senderEmail.isBlank()) {
            lastError = "Đã cấu hình BREVO_API_KEY nhưng thiếu email người gửi (BREVO_SENDER_EMAIL hoặc MAIL_USERNAME).";
            return null;
        }

        String senderName = env != null ? env.getProperty("brevo.sender-name", DEFAULT_SENDER_NAME).trim() : DEFAULT_SENDER_NAME;
        if (senderName.isEmpty()) {
            senderName = DEFAULT_SENDER_NAME;
        }
        return new BrevoConfig(apiKey.trim(), senderEmail.trim(), senderName);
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
            lastError = "Chưa cấu hình Brevo API (BREVO_API_KEY) hoặc tài khoản SMTP (MAIL_USERNAME / MAIL_PASSWORD).";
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

    private record WebhookConfig(String url, String secret, String senderName) {}

    private record BrevoConfig(String apiKey, String senderEmail, String senderName) {}

    private record SmtpConfig(String host, int port, String username, String password, String fromAddress) {}
}
