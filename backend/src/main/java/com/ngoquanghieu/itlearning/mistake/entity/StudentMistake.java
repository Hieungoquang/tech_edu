package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "student_mistakes",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "group_key"})
)
@Data
@NoArgsConstructor
public class StudentMistake {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "group_key", nullable = false, length = 200)
    private String groupKey;

    @Column(nullable = false, length = 255)
    private String title;

    /** THEORY, OFFICE_WORD, OFFICE_EXCEL, OFFICE_POWERPOINT, CODING */
    @Column(nullable = false, length = 30)
    private String domain;

    @Column(name = "mistake_type", length = 60)
    private String mistakeType;

    @Column(name = "subject_name", length = 120)
    private String subjectName;

    @Column(name = "competency_id")
    private Long competencyId;

    @Column(name = "concept_key", length = 120)
    private String conceptKey;

    @Column(name = "short_description", columnDefinition = "TEXT")
    private String shortDescription;

    /** UNRESOLVED, REVIEWING, RESOLVED, REOPENED, INVALIDATED */
    @Column(nullable = false, length = 24)
    private String status = "UNRESOLVED";

    /** HIGH, MEDIUM, LOW */
    @Column(nullable = false, length = 16)
    private String priority = "MEDIUM";

    @Column(name = "priority_score")
    private Integer priorityScore = 1;

    @Column(name = "occurrence_count")
    private Integer occurrenceCount = 1;

    @Column(name = "review_count")
    private Integer reviewCount = 0;

    @Column(name = "correct_review_streak")
    private Integer correctReviewStreak = 0;

    @Column(name = "hidden_from_main")
    private Boolean hiddenFromMain = false;

    @Column(name = "pinned_for_review")
    private Boolean pinnedForReview = false;

    @Column(name = "first_occurred_at")
    private LocalDateTime firstOccurredAt = LocalDateTime.now();

    @Column(name = "last_occurred_at")
    private LocalDateTime lastOccurredAt = LocalDateTime.now();

    @Column(name = "resolved_at")
    private LocalDateTime resolvedAt;
}
