package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "competency_scoring_configs")
@Data
@NoArgsConstructor
public class CompetencyScoringConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** null = cấu hình mặc định toàn hệ thống */
    @Column(name = "group_id")
    private Long groupId;

    @Column(name = "version_number")
    private Integer versionNumber = 1;

    @Column(name = "practice_weight", precision = 5, scale = 2)
    private BigDecimal practiceWeight = new BigDecimal("0.20");

    @Column(name = "practical_weight", precision = 5, scale = 2)
    private BigDecimal practicalWeight = new BigDecimal("0.30");

    @Column(name = "assessment_weight", precision = 5, scale = 2)
    private BigDecimal assessmentWeight = new BigDecimal("0.50");

    @Column(name = "coding_weight", precision = 5, scale = 2)
    private BigDecimal codingWeight = new BigDecimal("1.00");

    @Column(name = "min_evidences")
    private Integer minEvidences = 2;

    /** LATEST, AVERAGE, BEST_CAPPED */
    @Column(name = "aggregation_policy", length = 24)
    private String aggregationPolicy = "LATEST";

    @Column(name = "needs_improvement_max", precision = 4, scale = 2)
    private BigDecimal needsImprovementMax = new BigDecimal("5.00");

    @Column(name = "basic_max", precision = 4, scale = 2)
    private BigDecimal basicMax = new BigDecimal("6.50");

    @Column(name = "intermediate_max", precision = 4, scale = 2)
    private BigDecimal intermediateMax = new BigDecimal("8.00");

    @Column(name = "proficient_max", precision = 4, scale = 2)
    private BigDecimal proficientMax = new BigDecimal("9.00");

    private Boolean active = true;

    @Column(name = "change_note", columnDefinition = "TEXT")
    private String changeNote;

    @Column(name = "updated_by")
    private Long updatedBy;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
