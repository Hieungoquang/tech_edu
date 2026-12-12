package com.ngoquanghieu.itlearning.auth.service;

import org.springframework.beans.factory.annotation.Value;
import org.springframework.stereotype.Service;

import javax.crypto.Mac;
import javax.crypto.spec.SecretKeySpec;
import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.Instant;
import java.util.Base64;

/**
 * Cryptographically signed HMAC-SHA256 bearer token service for Mobile API authentication.
 * Replaces spoofable plain headers (such as X-User-Id).
 */
@Service
public class MobileTokenService {

    private static final String HMAC_ALGO = "HmacSHA256";
    private static final long DEFAULT_TTL_SECONDS = 30L * 24 * 60 * 60; // 30 days

    private final byte[] secretBytes;

    public MobileTokenService(
            @Value("${app.mobile.token-secret:TechEdu-ITLearning-Mobile-HMAC-Secret-Key-2026-ChangeInProd}") String secret) {
        this.secretBytes = secret.getBytes(StandardCharsets.UTF_8);
    }

    public String issueToken(Long userId, String role) {
        if (userId == null) return null;
        long exp = Instant.now().getEpochSecond() + DEFAULT_TTL_SECONDS;
        String safeRole = role != null ? role.toUpperCase() : "STUDENT";
        String payload = userId + ":" + safeRole + ":" + exp;
        String encodedPayload = Base64.getUrlEncoder().withoutPadding()
                .encodeToString(payload.getBytes(StandardCharsets.UTF_8));
        String signature = sign(encodedPayload);
        return encodedPayload + "." + signature;
    }

    public Long verifyAndExtractUserId(String bearerHeader) {
        if (bearerHeader == null || bearerHeader.isBlank()) return null;
        String token = bearerHeader.trim();
        if (token.regionMatches(true, 0, "Bearer ", 0, 7)) {
            token = token.substring(7).trim();
        }
        int dot = token.indexOf('.');
        if (dot <= 0 || dot == token.length() - 1) return null;

        String encodedPayload = token.substring(0, dot);
        String providedSig = token.substring(dot + 1);
        String expectedSig = sign(encodedPayload);

        if (!MessageDigest.isEqual(
                providedSig.getBytes(StandardCharsets.UTF_8),
                expectedSig.getBytes(StandardCharsets.UTF_8))) {
            return null;
        }

        try {
            String payload = new String(Base64.getUrlDecoder().decode(encodedPayload), StandardCharsets.UTF_8);
            String[] parts = payload.split(":");
            if (parts.length < 3) return null;
            Long userId = Long.parseLong(parts[0]);
            long exp = Long.parseLong(parts[2]);
            if (Instant.now().getEpochSecond() > exp) {
                return null;
            }
            return userId;
        } catch (Exception e) {
            return null;
        }
    }

    private String sign(String data) {
        try {
            Mac mac = Mac.getInstance(HMAC_ALGO);
            mac.init(new SecretKeySpec(secretBytes, HMAC_ALGO));
            byte[] raw = mac.doFinal(data.getBytes(StandardCharsets.UTF_8));
            return Base64.getUrlEncoder().withoutPadding().encodeToString(raw);
        } catch (Exception e) {
            throw new IllegalStateException("Failed to sign mobile token", e);
        }
    }
}
