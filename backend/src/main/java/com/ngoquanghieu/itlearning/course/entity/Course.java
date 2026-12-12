package com.ngoquanghieu.itlearning.course.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "courses")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String level; // Cơ bản, Nâng cao, Chuyên sâu

    @Column(nullable = false)
    private String category;

    @Column(nullable = true)
    private String instructor;

    @Column(name = "instructor_id", nullable = true)
    private Long instructorId;

    @Column(nullable = false)
    private Integer totalLessons = 0;

    @Column(nullable = false)
    private Double rating = 0.0;

    @Column(nullable = false)
    private Integer enrolledCount = 0;

    @Column(nullable = false)
    private Boolean isActive = true;

    @Column(name = "approval_status", length = 30)
    private String approvalStatus = "APPROVED"; // DRAFT, PENDING_APPROVAL, PENDING, APPROVED, REJECTED, PUBLISHED, HIDDEN, ARCHIVED

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(name = "approved_by", nullable = true)
    private Long approvedBy;

    @Column(name = "approved_at", nullable = true)
    private java.time.LocalDateTime approvedAt;

    @Column(name = "created_at", nullable = true)
    private java.time.LocalDateTime createdAt;

    @Column(name = "updated_at", nullable = true)
    private java.time.LocalDateTime updatedAt;

    @Column(name = "password", nullable = true)
    private String password;
}
