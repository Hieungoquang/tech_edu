package com.ngoquanghieu.itlearning.classroom.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "classroom_submissions", indexes = {
        @Index(name = "idx_cls_sub_assignment", columnList = "assignment_id"),
        @Index(name = "idx_cls_sub_classroom", columnList = "classroom_id")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassroomSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "assignment_id", nullable = false)
    private Long assignmentId;

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "user_name", length = 150)
    private String userName;

    @Column(name = "user_full_name", length = 200)
    private String userFullName;

    @Column(name = "submission_url", length = 1000)
    private String submissionUrl;

    @Column(name = "file_name", length = 500)
    private String fileName;

    @Column(columnDefinition = "TEXT")
    private String note;

    @Column(name = "score")
    private Double score;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    @Column(name = "graded_by", length = 150)
    private String gradedBy;

    /**
     * Trạng thái: SUBMITTED (Đã nộp), GRADED (Đã chấm điểm)
     */
    @Column(name = "status", length = 30)
    @Builder.Default
    private String status = "SUBMITTED";

    @Column(name = "submitted_at", nullable = false)
    @Builder.Default
    private LocalDateTime submittedAt = LocalDateTime.now();

    @Column(name = "graded_at")
    private LocalDateTime gradedAt;

    @PrePersist
    public void prePersist() {
        if (this.submittedAt == null) {
            this.submittedAt = LocalDateTime.now();
        }
        if (this.status == null || this.status.isBlank()) {
            this.status = "SUBMITTED";
        }
    }
}
