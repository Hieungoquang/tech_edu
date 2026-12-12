package com.ngoquanghieu.itlearning.gamification.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "certificates", indexes = {
    @Index(name = "idx_cert_code", columnList = "certificate_code", unique = true),
    @Index(name = "idx_cert_user_course", columnList = "user_id, course_id")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Certificate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "certificate_code", unique = true, nullable = false, length = 64)
    private String certificateCode; // e.g., OL-CERT-2026-K9M2P1

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "student_name", nullable = false)
    private String studentName;

    @Column(name = "student_email", nullable = true)
    private String studentEmail;

    @Column(name = "course_id", nullable = false)
    private Long courseId;

    @Column(name = "course_title", nullable = false)
    private String courseTitle;

    @Column(name = "course_category", nullable = true)
    private String courseCategory;

    @Column(name = "course_level", nullable = true)
    private String courseLevel;

    @Column(name = "completed_lessons_count", nullable = false)
    private Integer completedLessonsCount = 0;

    @Column(name = "total_lessons_count", nullable = false)
    private Integer totalLessonsCount = 0;

    @Column(name = "grade", nullable = false)
    private String grade = "Đạt chuẩn"; // Xuất sắc, Giỏi, Đạt chuẩn

    @Column(name = "issue_date", nullable = false)
    private LocalDateTime issueDate = LocalDateTime.now();

    @Column(name = "verification_url", nullable = false, length = 512)
    private String verificationUrl;

    @Column(name = "qr_code_base64", columnDefinition = "TEXT", nullable = true)
    private String qrCodeBase64;

    @Column(name = "issuer_name", nullable = false)
    private String issuerName = "TechEdu Certification Authority";

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
