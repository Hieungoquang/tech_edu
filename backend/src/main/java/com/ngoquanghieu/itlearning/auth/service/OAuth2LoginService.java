package com.ngoquanghieu.itlearning.auth.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.*;
import org.springframework.stereotype.Service;
import org.springframework.util.LinkedMultiValueMap;
import org.springframework.util.MultiValueMap;
import org.springframework.web.client.RestTemplate;

import java.net.URLEncoder;
import java.nio.charset.StandardCharsets;
import java.util.Map;
import java.util.Optional;
import java.util.UUID;
import java.util.concurrent.ConcurrentHashMap;

@Service
public class OAuth2LoginService {

    @Value("${oauth2.google.client-id:${spring.security.oauth2.client.registration.google.client-id:}}")
    private String googleClientId;

    @Value("${oauth2.google.client-secret:${spring.security.oauth2.client.registration.google.client-secret:}}")
    private String googleClientSecret;

    @Value("${oauth2.google.redirect-uri:http://localhost:8080/auth/oauth2/callback/google}")
    private String googleRedirectUri;

    @Value("${oauth2.facebook.client-id:}")
    private String facebookClientId;

    @Value("${oauth2.facebook.client-secret:}")
    private String facebookClientSecret;

    @Value("${oauth2.facebook.redirect-uri:http://localhost:8080/auth/oauth2/callback/facebook}")
    private String facebookRedirectUri;

    @Value("${oauth2.microsoft.client-id:}")
    private String microsoftClientId;

    @Value("${oauth2.microsoft.client-secret:}")
    private String microsoftClientSecret;

    @Value("${oauth2.microsoft.redirect-uri:http://localhost:8080/auth/oauth2/callback/microsoft}")
    private String microsoftRedirectUri;

    @Autowired
    private UserRepository userRepository;

    private final RestTemplate restTemplate = new RestTemplate();
    private final ObjectMapper objectMapper = new ObjectMapper();

    // ==================== MOBILE OAUTH2 STATE & ONE-TIME TICKET ====================
    public record MobileOAuthState(String appRedirect, String callbackUri, long createdAtMs) {}
    private record MobileAuthTicket(Long userId, long createdAtMs) {}

    private static final long MOBILE_STATE_TTL_MS = 10 * 60 * 1000L; // 10 phút
    private static final long MOBILE_TICKET_TTL_MS = 2 * 60 * 1000L; // 2 phút

    private final Map<String, MobileOAuthState> mobileStates = new ConcurrentHashMap<>();
    private final Map<String, MobileAuthTicket> mobileTickets = new ConcurrentHashMap<>();

    public String createMobileState(String appRedirect, String callbackUri) {
        long now = System.currentTimeMillis();
        mobileStates.entrySet().removeIf(e -> now - e.getValue().createdAtMs() > MOBILE_STATE_TTL_MS);
        String state = "mob_" + UUID.randomUUID();
        mobileStates.put(state, new MobileOAuthState(appRedirect, callbackUri, now));
        return state;
    }

    public MobileOAuthState consumeMobileState(String state) {
        if (state == null || !state.startsWith("mob_")) return null;
        MobileOAuthState entry = mobileStates.remove(state);
        if (entry == null) return null;
        if (System.currentTimeMillis() - entry.createdAtMs() > MOBILE_STATE_TTL_MS) return null;
        return entry;
    }

    public String createMobileTicket(Long userId) {
        long now = System.currentTimeMillis();
        mobileTickets.entrySet().removeIf(e -> now - e.getValue().createdAtMs() > MOBILE_TICKET_TTL_MS);
        String ticket = UUID.randomUUID().toString();
        mobileTickets.put(ticket, new MobileAuthTicket(userId, now));
        return ticket;
    }

    public Long consumeMobileTicket(String ticket) {
        if (ticket == null || ticket.isBlank()) return null;
        MobileAuthTicket entry = mobileTickets.remove(ticket);
        if (entry == null) return null;
        if (System.currentTimeMillis() - entry.createdAtMs() > MOBILE_TICKET_TTL_MS) return null;
        return entry.userId();
    }

    public boolean isGoogleConfigured() {
        return googleClientId != null && !googleClientId.isBlank() && !googleClientId.contains("YOUR_");
    }

    public boolean isFacebookConfigured() {
        return facebookClientId != null && !facebookClientId.isBlank() && !facebookClientId.contains("YOUR_");
    }

    public boolean isMicrosoftConfigured() {
        return microsoftClientId != null && !microsoftClientId.isBlank() && !microsoftClientId.contains("YOUR_");
    }

    public String getGoogleRedirectUri() {
        return googleRedirectUri;
    }

    public String getFacebookRedirectUri() {
        return facebookRedirectUri;
    }

    // ==================== GOOGLE ====================
    public String getGoogleAuthUrl(String state) {
        return getGoogleAuthUrl(state, this.googleRedirectUri);
    }

    public String getGoogleAuthUrl(String state, String redirectUri) {
        String effectiveUri = (redirectUri != null && !redirectUri.isBlank()) ? redirectUri : this.googleRedirectUri;
        return "https://accounts.google.com/o/oauth2/v2/auth?" +
                "client_id=" + URLEncoder.encode(googleClientId != null ? googleClientId : "", StandardCharsets.UTF_8) +
                "&redirect_uri=" + URLEncoder.encode(effectiveUri, StandardCharsets.UTF_8) +
                "&response_type=code" +
                "&scope=" + URLEncoder.encode("openid email profile", StandardCharsets.UTF_8) +
                "&state=" + URLEncoder.encode(state, StandardCharsets.UTF_8) +
                "&access_type=online" +
                "&prompt=select_account";
    }

    public User processGoogleCallback(String code) throws Exception {
        return processGoogleCallback(code, this.googleRedirectUri);
    }

    public User processGoogleCallback(String code, String redirectUri) throws Exception {
        String effectiveUri = (redirectUri != null && !redirectUri.isBlank()) ? redirectUri : this.googleRedirectUri;
        // 1. Trao đổi Code lấy Access Token
        String tokenUrl = "https://oauth2.googleapis.com/token";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("code", code);
        body.add("client_id", googleClientId != null ? googleClientId : "");
        body.add("client_secret", googleClientSecret != null ? googleClientSecret : "");
        body.add("redirect_uri", effectiveUri);
        body.add("grant_type", "authorization_code");

        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(body, headers);
        ResponseEntity<String> tokenResponse = restTemplate.postForEntity(tokenUrl, request, String.class);

        JsonNode tokenJson = objectMapper.readTree(tokenResponse.getBody());
        String accessToken = tokenJson.path("access_token").asText();

        // 2. Lấy User Profile từ Google Userinfo Endpoint
        String userInfoUrl = "https://www.googleapis.com/oauth2/v3/userinfo";
        HttpHeaders userHeaders = new HttpHeaders();
        userHeaders.setBearerAuth(accessToken);

        HttpEntity<?> userRequest = new HttpEntity<>(userHeaders);
        ResponseEntity<String> userResponse = restTemplate.exchange(userInfoUrl, HttpMethod.GET, userRequest, String.class);

        JsonNode userJson = objectMapper.readTree(userResponse.getBody());
        String googleId = userJson.path("sub").asText();
        String email = userJson.path("email").asText();
        String name = userJson.path("name").asText();
        String picture = userJson.path("picture").asText();

        return syncSocialUser("GOOGLE", googleId, email, name, picture);
    }

    // ==================== FACEBOOK ====================
    public String getFacebookAuthUrl(String state) {
        return getFacebookAuthUrl(state, this.facebookRedirectUri);
    }

    public String getFacebookAuthUrl(String state, String redirectUri) {
        String effectiveUri = (redirectUri != null && !redirectUri.isBlank()) ? redirectUri : this.facebookRedirectUri;
        return "https://www.facebook.com/v19.0/dialog/oauth?" +
                "client_id=" + URLEncoder.encode(facebookClientId != null ? facebookClientId : "", StandardCharsets.UTF_8) +
                "&redirect_uri=" + URLEncoder.encode(effectiveUri, StandardCharsets.UTF_8) +
                "&state=" + URLEncoder.encode(state, StandardCharsets.UTF_8) +
                "&scope=" + URLEncoder.encode("email,public_profile", StandardCharsets.UTF_8);
    }

    public User processFacebookCallback(String code) throws Exception {
        return processFacebookCallback(code, this.facebookRedirectUri);
    }

    public User processFacebookCallback(String code, String redirectUri) throws Exception {
        String effectiveUri = (redirectUri != null && !redirectUri.isBlank()) ? redirectUri : this.facebookRedirectUri;
        // 1. Trao đổi Code lấy Access Token
        String tokenUrl = "https://graph.facebook.com/v19.0/oauth/access_token?" +
                "client_id=" + URLEncoder.encode(facebookClientId != null ? facebookClientId : "", StandardCharsets.UTF_8) +
                "&redirect_uri=" + URLEncoder.encode(effectiveUri, StandardCharsets.UTF_8) +
                "&client_secret=" + URLEncoder.encode(facebookClientSecret != null ? facebookClientSecret : "", StandardCharsets.UTF_8) +
                "&code=" + URLEncoder.encode(code, StandardCharsets.UTF_8);

        ResponseEntity<String> tokenResponse = restTemplate.getForEntity(tokenUrl, String.class);
        JsonNode tokenJson = objectMapper.readTree(tokenResponse.getBody());
        String accessToken = tokenJson.path("access_token").asText();

        // 2. Lấy User Profile từ Graph API
        String userInfoUrl = "https://graph.facebook.com/me?fields=id,name,email,picture.type(large)&access_token=" + accessToken;
        ResponseEntity<String> userResponse = restTemplate.getForEntity(userInfoUrl, String.class);

        JsonNode userJson = objectMapper.readTree(userResponse.getBody());
        String facebookId = userJson.path("id").asText();
        String name = userJson.path("name").asText();
        String email = userJson.has("email") ? userJson.path("email").asText() : facebookId + "@facebook.com";
        String picture = userJson.path("picture").path("data").path("url").asText();

        return syncSocialUser("FACEBOOK", facebookId, email, name, picture);
    }

    // ==================== MICROSOFT ====================
    public String getMicrosoftAuthUrl(String state) {
        return "https://login.microsoftonline.com/common/oauth2/v2.0/authorize?" +
                "client_id=" + URLEncoder.encode(microsoftClientId, StandardCharsets.UTF_8) +
                "&response_type=code" +
                "&redirect_uri=" + URLEncoder.encode(microsoftRedirectUri, StandardCharsets.UTF_8) +
                "&response_mode=query" +
                "&scope=" + URLEncoder.encode("openid profile email User.Read", StandardCharsets.UTF_8) +
                "&state=" + URLEncoder.encode(state, StandardCharsets.UTF_8) +
                "&prompt=select_account";
    }

    public User processMicrosoftCallback(String code) throws Exception {
        String tokenUrl = "https://login.microsoftonline.com/common/oauth2/v2.0/token";
        HttpHeaders headers = new HttpHeaders();
        headers.setContentType(MediaType.APPLICATION_FORM_URLENCODED);

        MultiValueMap<String, String> body = new LinkedMultiValueMap<>();
        body.add("client_id", microsoftClientId);
        body.add("client_secret", microsoftClientSecret);
        body.add("code", code);
        body.add("redirect_uri", microsoftRedirectUri);
        body.add("grant_type", "authorization_code");

        HttpEntity<MultiValueMap<String, String>> request = new HttpEntity<>(body, headers);
        ResponseEntity<String> tokenResponse = restTemplate.postForEntity(tokenUrl, request, String.class);

        JsonNode tokenJson = objectMapper.readTree(tokenResponse.getBody());
        String accessToken = tokenJson.path("access_token").asText();

        String userInfoUrl = "https://graph.microsoft.com/v1.0/me";
        HttpHeaders userHeaders = new HttpHeaders();
        userHeaders.setBearerAuth(accessToken);

        HttpEntity<?> userRequest = new HttpEntity<>(userHeaders);
        ResponseEntity<String> userResponse = restTemplate.exchange(userInfoUrl, HttpMethod.GET, userRequest, String.class);

        JsonNode userJson = objectMapper.readTree(userResponse.getBody());
        String msId = userJson.path("id").asText();
        String name = userJson.path("displayName").asText();
        String email = userJson.hasNonNull("mail") && !userJson.path("mail").asText().isBlank()
                ? userJson.path("mail").asText()
                : userJson.path("userPrincipalName").asText();

        return syncSocialUser("MICROSOFT", msId, email, name, null);
    }

    // ==================== COMMON SYNC ====================
    public User syncSocialUser(String provider, String providerId, String email, String fullName, String avatarUrl) {
        // Tìm theo provider + providerId trước
        Optional<User> existing = userRepository.findByAuthProviderAndProviderId(provider, providerId);
        if (existing.isPresent()) {
            User u = existing.get();
            if (avatarUrl != null && !avatarUrl.isBlank() && (u.getAvatarUrl() == null || u.getAvatarUrl().isBlank())) {
                u.setAvatarUrl(avatarUrl);
                userRepository.save(u);
            }
            return u;
        }

        // Tìm theo email nếu đã có tài khoản trước đó
        if (email != null && !email.isBlank()) {
            Optional<User> byEmail = userRepository.findByEmailIgnoreCase(email);
            if (byEmail.isPresent()) {
                User u = byEmail.get();
                u.setAuthProvider(provider);
                u.setProviderId(providerId);
                if (avatarUrl != null && !avatarUrl.isBlank() && (u.getAvatarUrl() == null || u.getAvatarUrl().isBlank())) {
                    u.setAvatarUrl(avatarUrl);
                }
                return userRepository.save(u);
            }
        }

        // Tạo tài khoản mới từ OAuth
        User newUser = new User();
        String baseUsername = (email != null && email.contains("@")) 
                ? email.split("@")[0].replaceAll("[^a-zA-Z0-9_]", "") 
                : provider.toLowerCase() + "_" + providerId;
        
        String username = baseUsername;
        int count = 1;
        while (userRepository.findByUserName(username).isPresent()) {
            username = baseUsername + count++;
        }

        newUser.setUserName(username);
        newUser.setEmail(email != null && !email.isBlank() ? email : username + "@social.local");
        newUser.setFullName(fullName != null && !fullName.isBlank() ? fullName : username);
        newUser.setAvatarUrl(avatarUrl);
        newUser.setPasswordHash(UUID.randomUUID().toString()); // Mật khẩu ngẫu nhiên an toàn cho tài khoản OAuth
        newUser.setRole("STUDENT");
        newUser.setIsActive(true);
        newUser.setMustChangePassword(false);
        newUser.setAuthProvider(provider);
        newUser.setProviderId(providerId);

        return userRepository.save(newUser);
    }
}
