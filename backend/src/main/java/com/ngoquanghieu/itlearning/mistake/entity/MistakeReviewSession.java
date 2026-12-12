package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "mistake_review_sessions")
@Data
@NoArgsConstructor
public class MistakeReviewSession {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(length = 255)
    private String title;

    @Column(name = "filter_domain", length = 40)
    private String filterDomain;

    @Column(name = "filter_competency_id")
    private Long filterCompetencyId;

    @Column(name = "target_count")
    private Integer targetCount = 5;

    @Column(name = "estimated_minutes")
    private Integer estimatedMinutes = 15;

    /** IN_PROGRESS, COMPLETED */
    @Column(length = 24)
    private String status = "IN_PROGRESS";

    @Column(name = "total_items")
    private Integer totalItems = 0;

    @Column(name = "correct_items")
    private Integer correctItems = 0;

    @Column(name = "resolved_mistakes_count")
    private Integer resolvedMistakesCount = 0;

    @Column(name = "started_at")
    private LocalDateTime startedAt = LocalDateTime.now();

    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
