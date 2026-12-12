package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "competency_mappings",
    uniqueConstraints = @UniqueConstraint(columnNames = {"competency_id", "target_type", "target_id"})
)
@Data
@NoArgsConstructor
public class CompetencyMapping {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "competency_id", nullable = false)
    private Long competencyId;

    /** COURSE, LESSON, QUESTION, PRACTICE_LESSON, PRACTICAL_TASK, GRADING_CRITERIA, CERT_EXAM, CODING_PROBLEM */
    @Column(name = "target_type", nullable = false, length = 40)
    private String targetType;

    @Column(name = "target_id", nullable = false)
    private Long targetId;

    @Column(precision = 5, scale = 2)
    private BigDecimal weight = BigDecimal.ONE;

    @Column(name = "ai_suggested")
    private Boolean aiSuggested = false;

    @Column(name = "verified_by_instructor")
    private Boolean verifiedByInstructor = true;

    @Column(name = "verified_by")
    private Long verifiedBy;

    @Column(name = "verified_at")
    private LocalDateTime verifiedAt;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
