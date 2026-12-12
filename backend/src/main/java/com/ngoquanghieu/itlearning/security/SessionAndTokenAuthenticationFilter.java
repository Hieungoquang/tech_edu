package com.ngoquanghieu.itlearning.security;

import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import jakarta.servlet.FilterChain;
import jakarta.servlet.ServletException;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpServletResponse;
import jakarta.servlet.http.HttpSession;
import org.springframework.http.MediaType;
import org.springframework.security.authentication.UsernamePasswordAuthenticationToken;
import org.springframework.security.core.authority.SimpleGrantedAuthority;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;
import org.springframework.web.filter.OncePerRequestFilter;

import java.io.IOException;
import java.nio.charset.StandardCharsets;
import java.util.List;
import java.util.Optional;

/**
 * Bridges Web HttpSession and Mobile HMAC-SHA256 Bearer tokens into Spring SecurityContext.
 * Also enforces authoritative DB checks:
 * - Always resolves role from the database (never trusts spoofed client parameters).
 * - Immediately blocks locked/inactive accounts (isActive = false) with HTTP 403 and invalidates their session.
 */
@Component
public class SessionAndTokenAuthenticationFilter extends OncePerRequestFilter {

    private final UserRepository userRepository;
    private final MobileTokenService mobileTokenService;

    public SessionAndTokenAuthenticationFilter(UserRepository userRepository,
                                               MobileTokenService mobileTokenService) {
        this.userRepository = userRepository;
        this.mobileTokenService = mobileTokenService;
    }

    @Override
    protected void doFilterInternal(HttpServletRequest request,
                                    HttpServletResponse response,
                                    FilterChain filterChain) throws ServletException, IOException {
        if (SecurityContextHolder.getContext().getAuthentication() != null
                && SecurityContextHolder.getContext().getAuthentication().isAuthenticated()) {
            filterChain.doFilter(request, response);
            return;
        }

        Long resolvedUserId = null;
        HttpSession session = request.getSession(false);
        if (session != null && session.getAttribute("userId") instanceof Long sid) {
            resolvedUserId = sid;
        }
        if (resolvedUserId == null) {
            String authHeader = request.getHeader("Authorization");
            if (authHeader != null && !authHeader.isBlank()) {
                resolvedUserId = mobileTokenService.verifyAndExtractUserId(authHeader);
            }
        }

        if (resolvedUserId != null) {
            Optional<User> userOpt = userRepository.findById(resolvedUserId);
            if (userOpt.isEmpty()) {
                if (session != null) {
                    session.invalidate();
                }
                SecurityContextHolder.clearContext();
                filterChain.doFilter(request, response);
                return;
            }

            User user = userOpt.get();
            if (Boolean.FALSE.equals(user.getIsActive())) {
                if (session != null) {
                    session.invalidate();
                }
                SecurityContextHolder.clearContext();
                String uri = request.getRequestURI();
                if (uri != null && uri.startsWith("/api/") && !uri.startsWith("/api/web/auth/") && !uri.startsWith("/api/mobile/auth/")) {
                    response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                    response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                    response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                    response.getWriter().write("{\"success\":false,\"error\":\"Tài khoản của bạn đã bị khóa hoặc vô hiệu hóa.\",\"accountLocked\":true}");
                    return;
                }
                filterChain.doFilter(request, response);
                return;
            }

            Role role = Role.normalize(user.getRole());
            // Keep session role synchronized with authoritative DB role
            if (session != null) {
                session.setAttribute("userRole", role.name());
            }

            AuthenticatedUser principal = new AuthenticatedUser(
                    user.getId(),
                    user.getUserName(),
                    (user.getFullName() != null && !user.getFullName().isBlank()) ? user.getFullName() : user.getUserName(),
                    user.getEmail(),
                    role,
                    true
            );

            UsernamePasswordAuthenticationToken auth = new UsernamePasswordAuthenticationToken(
                    principal,
                    null,
                    List.of(new SimpleGrantedAuthority(role.asAuthority()))
            );
            SecurityContextHolder.getContext().setAuthentication(auth);
        }

        filterChain.doFilter(request, response);
    }
}
