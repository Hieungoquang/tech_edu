package com.ngoquanghieu.itlearning.classroom.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "classroom_assignments", indexes = {
        @Index(name = "idx_cls_assign_classroom", columnList = "classroom_id")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassroomAssignment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(nullable = false, length = 300)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    /**
     * Phân loại: HOMEWORK (Bài tập về nhà), PRACTICE (Thực hành tại lớp), QUIZ (Trắc nghiệm ôn tập)
     */
    @Column(name = "assignment_type", length = 40)
    @Builder.Default
    private String assignmentType = "HOMEWORK";

    @Column(name = "attachment_url", length = 1000)
    private String attachmentUrl;

    @Column(name = "attachment_name", length = 500)
    private String attachmentName;

    @Column(name = "exam_id")
    private Long examId;

    @Column(name = "due_date")
    private LocalDateTime dueDate;

    @Column(name = "max_score")
    @Builder.Default
    private Double maxScore = 10.0;

    @Column(name = "created_by", length = 150)
    private String createdBy;

    @Column(name = "created_at", nullable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @Transient
    @Builder.Default
    private Long submissionCount = 0L;

    @Transient
    private ClassroomSubmission mySubmission;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.assignmentType == null || this.assignmentType.isBlank()) {
            this.assignmentType = "HOMEWORK";
        }
        if (this.maxScore == null || this.maxScore <= 0) {
            this.maxScore = 10.0;
        }
    }

    public boolean isOverdue() {
        return this.dueDate != null && LocalDateTime.now().isAfter(this.dueDate);
    }
}
