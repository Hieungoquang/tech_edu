package com.ngoquanghieu.itlearning.common.service;

/**
 * Abstraction for sending transactional emails (OTP, classroom notifications, etc.).
 * Default implementation uses Spring JavaMailSender (SMTP), while allowing future
 * providers (MailerSend, Resend, SendGrid...) to be plugged in without changing callers.
 */
public interface EmailSender {

    /**
     * Send a plain-text email synchronously.
     *
     * @return true if the email was accepted by the mail server, false otherwise.
     */
    boolean sendText(String to, String subject, String body);

    /**
     * Send an HTML email synchronously.
     *
     * @return true if the email was accepted by the mail server, false otherwise.
     */
    boolean sendHtml(String to, String subject, String htmlBody);

    /**
     * Send an HTML email asynchronously on the dedicated email executor.
     */
    void sendHtmlAsync(String to, String subject, String htmlBody);

    /**
     * Whether SMTP credentials are currently configured (either in DB SystemSetting or .env).
     */
    boolean isConfigured();

    /**
     * Last error message recorded by the most recent failed send attempt, or null if none.
     */
    String getLastError();
}
