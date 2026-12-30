package com.ngoquanghieu.itlearning.config;

import com.ngoquanghieu.itlearning.security.SessionAndTokenAuthenticationFilter;
import jakarta.servlet.http.HttpServletResponse;
import org.springframework.context.annotation.Bean;
import org.springframework.context.annotation.Configuration;
import org.springframework.http.HttpMethod;
import org.springframework.http.MediaType;
import org.springframework.security.config.Customizer;
import org.springframework.security.config.annotation.method.configuration.EnableMethodSecurity;
import org.springframework.security.config.annotation.web.builders.HttpSecurity;
import org.springframework.security.config.annotation.web.configuration.EnableWebSecurity;
import org.springframework.security.web.SecurityFilterChain;
import org.springframework.security.web.authentication.UsernamePasswordAuthenticationFilter;
import org.springframework.web.cors.CorsConfiguration;
import org.springframework.web.cors.CorsConfigurationSource;
import org.springframework.web.cors.UrlBasedCorsConfigurationSource;

import java.nio.charset.StandardCharsets;
import java.util.List;

@Configuration
@EnableWebSecurity
@EnableMethodSecurity
public class SecurityConfig {

    private final SessionAndTokenAuthenticationFilter sessionAndTokenAuthenticationFilter;

    public SecurityConfig(SessionAndTokenAuthenticationFilter sessionAndTokenAuthenticationFilter) {
        this.sessionAndTokenAuthenticationFilter = sessionAndTokenAuthenticationFilter;
    }

    @Bean
    public SecurityFilterChain securityFilterChain(HttpSecurity http) throws Exception {
        http
                .cors(Customizer.withDefaults())
                .csrf(csrf -> csrf.disable())
                .addFilterBefore(sessionAndTokenAuthenticationFilter, UsernamePasswordAuthenticationFilter.class)
                .authorizeHttpRequests(auth -> auth
                        // 0. Allow CORS preflight requests
                        .requestMatchers(HttpMethod.OPTIONS, "/**").permitAll()

                        // 1. Static resources, SPA shell & error page
                        .requestMatchers(
                                "/", "/index.html", "/favicon.ico", "/error",
                                "/css/**", "/js/**", "/images/**", "/assets/**", "/uploads/**", "/static/**"
                        ).permitAll()

                        // 2. Authentication endpoints (Web, Mobile, Legacy)
                        .requestMatchers("/api/web/auth/**", "/api/mobile/auth/**", "/auth/**").permitAll()

                        // 3. Strictly read-only public discovery endpoints
                        .requestMatchers(HttpMethod.GET,
                                "/api/web/me",
                                "/api/web/home",
                                "/api/web/search",
                                "/api/web/courses",
                                "/api/web/courses/{id}",
                                "/api/web/community",
                                "/api/web/community/posts/{id}",
                                "/api/web/certificates/verify/**",
                                "/api/coding-practice/meta",
                                "/api/coding-practice/problems",
                                "/api/coding-practice/problems/{id}",
                                "/api/assessments/meta",
                                "/api/assessments/public/**",
                                "/api/ai/status",
                                "/api/quizzes",
                                "/api/lesson-comments/lesson/**",
                                "/api/mobile/courses",
                                "/api/mobile/courses/{id}",
                                "/api/mobile/exams"
                        ).permitAll()

                        // 4. Role-restricted Admin APIs
                        .requestMatchers("/api/web/admin/**", "/api/assessments/admin/**").hasRole("ADMIN")

                        // 5. Role-restricted Instructor APIs
                        .requestMatchers("/api/web/instructor/**", "/api/assessments/instructor/**").hasRole("INSTRUCTOR")

                        // 6. All other REST APIs require authentication
                        .requestMatchers("/api/**").authenticated()

                        // 7. Legacy Thymeleaf / SPA client-side routes
                        .requestMatchers("/admin/**").hasRole("ADMIN")
                        .requestMatchers("/instructor/**").hasRole("INSTRUCTOR")
                        .anyRequest().permitAll()
                )
                .exceptionHandling(ex -> ex
                        .authenticationEntryPoint((request, response, authException) -> {
                            String uri = request.getRequestURI();
                            if (uri != null && uri.startsWith("/api/")) {
                                response.setStatus(HttpServletResponse.SC_UNAUTHORIZED);
                                response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                                response.getWriter().write("{\"success\":false,\"error\":\"Vui lòng đăng nhập để tiếp tục.\",\"redirect\":\"/auth/login\"}");
                            } else {
                                response.sendRedirect("/auth/login");
                            }
                        })
                        .accessDeniedHandler((request, response, accessDeniedException) -> {
                            String uri = request.getRequestURI();
                            if (uri != null && uri.startsWith("/api/")) {
                                response.setStatus(HttpServletResponse.SC_FORBIDDEN);
                                response.setCharacterEncoding(StandardCharsets.UTF_8.name());
                                response.setContentType(MediaType.APPLICATION_JSON_VALUE);
                                response.getWriter().write("{\"success\":false,\"error\":\"Bạn không có quyền truy cập chức năng này.\"}");
                            } else {
                                response.sendError(HttpServletResponse.SC_FORBIDDEN, "Bạn không có quyền truy cập trang này.");
                            }
                        })
                )
                .headers(headers -> headers
                        .frameOptions(frame -> frame.disable())
                );

        return http.build();
    }

    @Bean
    public CorsConfigurationSource corsConfigurationSource() {
        CorsConfiguration config = new CorsConfiguration();
        config.setAllowedOriginPatterns(List.of("*"));
        config.setAllowedMethods(List.of("GET", "POST", "PUT", "PATCH", "DELETE", "OPTIONS"));
        config.setAllowedHeaders(List.of("*"));
        config.setExposedHeaders(List.of("Authorization", "Content-Disposition"));
        config.setAllowCredentials(true);
        config.setMaxAge(3600L);

        UrlBasedCorsConfigurationSource source = new UrlBasedCorsConfigurationSource();
        source.registerCorsConfiguration("/**", config);
        return source;
    }
}
