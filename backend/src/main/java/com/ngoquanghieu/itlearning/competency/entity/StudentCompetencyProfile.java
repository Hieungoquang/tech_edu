package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "student_competency_profiles")
@Data
@NoArgsConstructor
public class StudentCompetencyProfile {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false, unique = true)
    private Long userId;

    @Column(name = "overall_score", precision = 5, scale = 2)
    private BigDecimal overallScore;

    @Column(name = "assessed_skills_count")
    private Integer assessedSkillsCount = 0;

    @Column(name = "proficient_or_above_count")
    private Integer proficientOrAboveCount = 0;

    @Column(name = "needs_improvement_count")
    private Integer needsImprovementCount = 0;

    @Column(name = "not_assessed_count")
    private Integer notAssessedCount = 0;

    @Column(name = "config_version")
    private Integer configVersion = 1;

    @Column(name = "last_calculated_at")
    private LocalDateTime lastCalculatedAt = LocalDateTime.now();
}
