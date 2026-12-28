package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.common.service.EmailSender;
import com.ngoquanghieu.itlearning.common.service.MailService;
import com.ngoquanghieu.itlearning.common.service.SmtpEmailSender;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.mockito.ArgumentCaptor;
import org.springframework.mock.env.MockEnvironment;
import org.springframework.test.util.ReflectionTestUtils;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.anyString;
import static org.mockito.Mockito.*;

class MailServiceEmailSenderTest {

    private EmailSender emailSender;
    private MailService mailService;

    @BeforeEach
    void setUp() {
        emailSender = mock(EmailSender.class);
        mailService = new MailService();
        MockEnvironment env = new MockEnvironment()
                .withProperty("app.frontend-url", "https://techedu.example.com");
        ReflectionTestUtils.setField(mailService, "emailSender", emailSender);
        ReflectionTestUtils.setField(mailService, "env", env);
    }

    @Test
    void sendOtpEmailDelegatesToEmailSenderWithOtpInHtml() {
        when(emailSender.sendHtml(anyString(), anyString(), anyString())).thenReturn(true);

        boolean result = mailService.sendOtpEmail("student@example.com", "654321");

        assertTrue(result);
        ArgumentCaptor<String> htmlCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailSender).sendHtml(
                eq("student@example.com"),
                contains("OTP"),
                htmlCaptor.capture()
        );
        assertTrue(htmlCaptor.getValue().contains("654321"));
    }

    @Test
    void sendClassroomInviteEmailIncludesMeetingCodeAndAbsoluteUrl() {
        when(emailSender.sendHtml(anyString(), anyString(), anyString())).thenReturn(true);

        boolean result = mailService.sendClassroomInviteEmail(
                "student@example.com",
                "Nguyễn Văn A",
                "Lập trình Java Spring Boot",
                "Thầy Hiếu",
                "Thứ 2, 19:00",
                "ROOM-9988",
                "/classrooms/42"
        );

        assertTrue(result);
        ArgumentCaptor<String> htmlCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailSender).sendHtml(
                eq("student@example.com"),
                contains("Lập trình Java Spring Boot"),
                htmlCaptor.capture()
        );
        String html = htmlCaptor.getValue();
        assertTrue(html.contains("ROOM-9988"));
        assertTrue(html.contains("https://techedu.example.com/classrooms/42"));
    }

    @Test
    void sendClassroomAnnouncementEmailAsyncDelegatesToAsyncSender() {
        mailService.sendClassroomAnnouncementEmailAsync(
                "student@example.com",
                "Nguyễn Văn A",
                "Lập trình Web",
                "Thầy Hiếu",
                "Tối nay lớp bắt đầu lúc 20:00.\nNhớ làm bài tập trước nhé!",
                "/classrooms/7"
        );

        ArgumentCaptor<String> htmlCaptor = ArgumentCaptor.forClass(String.class);
        verify(emailSender).sendHtmlAsync(
                eq("student@example.com"),
                contains("Lập trình Web"),
                htmlCaptor.capture()
        );
        String html = htmlCaptor.getValue();
        assertTrue(html.contains("Tối nay lớp bắt đầu lúc 20:00."));
        assertTrue(html.contains("<br/>"));
        assertTrue(html.contains("https://techedu.example.com/classrooms/7"));
    }

    @Test
    void smtpEmailSenderReportsUnconfiguredWhenCredentialsMissing() {
        SmtpEmailSender smtpSender = new SmtpEmailSender();
        ReflectionTestUtils.setField(smtpSender, "env", new MockEnvironment());

        assertFalse(smtpSender.isConfigured());
        assertFalse(smtpSender.sendText("a@b.com", "Test", "Hello"));
        assertNotNull(smtpSender.getLastError());
        assertTrue(smtpSender.getLastError().contains("Chưa cấu hình"));
    }

    @Test
    void smtpEmailSenderReportsConfiguredWhenBrevoApiKeyAndSenderPresent() {
        SmtpEmailSender smtpSender = new SmtpEmailSender();
        MockEnvironment env = new MockEnvironment()
                .withProperty("brevo.api-key", "xkeysib-test-key")
                .withProperty("brevo.sender-email", "sender@gmail.com");
        ReflectionTestUtils.setField(smtpSender, "env", env);

        assertTrue(smtpSender.isConfigured());
    }

    @Test
    void smtpEmailSenderReportsConfiguredWhenWebhookUrlPresent() {
        SmtpEmailSender smtpSender = new SmtpEmailSender();
        MockEnvironment env = new MockEnvironment()
                .withProperty("mail.webhook.url", "https://script.google.com/macros/s/test/exec");
        ReflectionTestUtils.setField(smtpSender, "env", env);

        assertTrue(smtpSender.isConfigured());
    }
}
