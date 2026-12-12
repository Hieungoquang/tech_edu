package com.ngoquanghieu.itlearning.auth.entity;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.PrePersist;
import jakarta.persistence.PreUpdate;
import jakarta.persistence.Table;
import lombok.*;

@Entity
@Table(name = "users")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class User {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "username", unique = true, nullable = false)
    private String userName;

    @Column(name = "user_name", nullable = true)
    private String legacyUserName;

    @Column(unique = true, nullable = false)
    private String email;

    @Column(name = "full_name", nullable = true)
    private String fullName;

    @Column(name = "phone", nullable = true)
    private String phone;

    @Column(name = "avatar_url", nullable = true)
    private String avatarUrl;

    @Column(name = "password_hash", nullable = false)
    private String passwordHash;

    @Column(nullable = false)
    private String role;

    @Column(name = "is_active", nullable = false)
    private Boolean isActive = true;

    @Column(name = "reset_token", nullable = true)
    private String resetToken;

    @Column(name = "must_change_password", nullable = false, columnDefinition = "BOOLEAN DEFAULT FALSE")
    private Boolean mustChangePassword = false;

    @Column(name = "auth_provider", nullable = true, length = 50)
    private String authProvider = "LOCAL"; // LOCAL, GOOGLE, FACEBOOK

    @Column(name = "provider_id", nullable = true)
    private String providerId;

    @Column(name = "otp_code", nullable = true, length = 10)
    private String otpCode;

    @Column(name = "otp_expiry", nullable = true)
    private java.time.LocalDateTime otpExpiry;

    @PrePersist
    public void prePersist() {
        if (this.userName == null || this.userName.trim().isEmpty()) {
            if (this.email != null && !this.email.trim().isEmpty()) {
                this.userName = this.email;
            } else {
                this.userName = "user_" + System.currentTimeMillis();
            }
        }
        this.legacyUserName = this.userName;
        if (this.isActive == null) {
            this.isActive = true;
        }
        if (this.mustChangePassword == null) {
            this.mustChangePassword = false;
        }
    }

    @PreUpdate
    public void preUpdate() {
        if (this.userName == null || this.userName.trim().isEmpty()) {
            if (this.email != null && !this.email.trim().isEmpty()) {
                this.userName = this.email;
            }
        }
        this.legacyUserName = this.userName;
        if (this.isActive == null) {
            this.isActive = true;
        }
        if (this.mustChangePassword == null) {
            this.mustChangePassword = false;
        }
    }
}

