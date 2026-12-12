package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(
    name = "student_competency_scores",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "competency_id"})
)
@Data
@NoArgsConstructor
public class StudentCompetencyScore {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "competency_id", nullable = false)
    private Long competencyId;

    @Column(name = "group_id")
    private Long groupId;

    /** null khi NOT_ASSESSED */
    @Column(precision = 5, scale = 2)
    private BigDecimal score;

    /** NOT_ASSESSED, NEEDS_IMPROVEMENT, BASIC, INTERMEDIATE, PROFICIENT, EXCELLENT */
    @Column(length = 30)
    private String level = "NOT_ASSESSED";

    @Column(name = "evidence_count")
    private Integer evidenceCount = 0;

    /** INSUFFICIENT, PARTIAL, SUFFICIENT */
    @Column(name = "data_sufficiency", length = 24)
    private String dataSufficiency = "INSUFFICIENT";

    private Boolean provisional = true;

    @Column(name = "source_breakdown_json", columnDefinition = "TEXT")
    private String sourceBreakdownJson;

    @Column(name = "config_version")
    private Integer configVersion = 1;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();
}
