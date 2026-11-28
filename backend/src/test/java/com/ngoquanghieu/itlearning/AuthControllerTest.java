package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.controller.AuthController;
import com.ngoquanghieu.itlearning.entity.User;
import com.ngoquanghieu.itlearning.repository.UserRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;

@SpringBootTest
public class AuthControllerTest {

    @Autowired
    private AuthController authController;

    @Autowired
    private UserRepository userRepository;

    private MockMvc mockMvc;

    @BeforeEach
    void setUp() {
        mockMvc = MockMvcBuilders.standaloneSetup(authController).build();
        userRepository.findByEmailIgnoreCase("testuser@example.com").ifPresent(userRepository::delete);
    }

    @Test
    void testShowLoginPage() throws Exception {
        mockMvc.perform(get("/auth/login"))
                .andExpect(status().isOk())
                .andExpect(view().name("auth/login"));
    }

    @Test
    void testShowRegisterPage() throws Exception {
        mockMvc.perform(get("/auth/register"))
                .andExpect(status().isOk())
                .andExpect(view().name("auth/register"));
    }

    @Test
    void testRegisterSuccessAndLoginSuccess() throws Exception {
        // 1. Register new user
        mockMvc.perform(post("/auth/register")
                        .param("fullname", "Nguyễn Văn Test")
                        .param("email", "testuser@example.com")
                        .param("password", "Test@123456")
                        .param("confirmPassword", "Test@123456")
                        .param("role", "student")
                        .param("agree", "true"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/auth/login"))
                .andExpect(flash().attributeExists("success"));

        // Verify user in DB
        assertTrue(userRepository.findByEmailIgnoreCase("testuser@example.com").isPresent());

        // 2. Login with correct credentials
        MockHttpSession session = new MockHttpSession();
        mockMvc.perform(post("/auth/login")
                        .session(session)
                        .param("email", "testuser@example.com")
                        .param("password", "Test@123456"))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/"))
                .andExpect(flash().attributeExists("success"));

        // Verify session attributes
        assertNotNull(session.getAttribute("userId"));
        assertEquals("testuser@example.com", session.getAttribute("userEmail"));
        assertEquals("Nguyễn Văn Test", session.getAttribute("userFullName"));

        // 3. Logout
        mockMvc.perform(get("/auth/logout").session(session))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/auth/login"));

        assertTrue(session.isInvalid());
    }

    @Test
    void testRegisterPasswordMismatch() throws Exception {
        mockMvc.perform(post("/auth/register")
                        .param("fullname", "Test User")
                        .param("email", "testmismatch@example.com")
                        .param("password", "Password123")
                        .param("confirmPassword", "PasswordMismatch")
                        .param("role", "student")
                        .param("agree", "true"))
                .andExpect(status().isOk())
                .andExpect(view().name("auth/register"))
                .andExpect(model().attributeExists("error"));
    }

    @Test
    void testLoginInvalidCredentials() throws Exception {
        mockMvc.perform(post("/auth/login")
                        .param("email", "nonexistent@example.com")
                        .param("password", "WrongPassword123"))
                .andExpect(status().isOk())
                .andExpect(view().name("auth/login"))
                .andExpect(model().attributeExists("error"));
    }
}