package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "competency_evidences",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "competency_id", "source_type", "source_ref_id"})
)
@Data
@NoArgsConstructor
public class CompetencyEvidence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "competency_id", nullable = false)
    private Long competencyId;

    /** QUIZ_PRACTICE, OFFICE_PRACTICAL, ASSESSMENT_THEORY, ASSESSMENT_PRACTICAL, CODING, INSTRUCTOR_ADJUST */
    @Column(name = "source_type", nullable = false, length = 40)
    private String sourceType;

    @Column(name = "source_ref_id", nullable = false)
    private Long sourceRefId;

    @Column(name = "source_title", length = 255)
    private String sourceTitle;

    @Column(name = "normalized_score", precision = 5, scale = 2)
    private BigDecimal normalizedScore;

    @Column(name = "raw_score", precision = 8, scale = 2)
    private BigDecimal rawScore;

    @Column(name = "raw_max_score", precision = 8, scale = 2)
    private BigDecimal rawMaxScore;

    @Column(name = "recorded_at")
    private LocalDateTime recordedAt = LocalDateTime.now();
}
