package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_templates")
@Data
@NoArgsConstructor
public class LearningPathTemplate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    /**
     * TIN_HOC_CO_BAN, TIN_HOC_NANG_CAO, PYTHON, JAVA, SKILL_IMPROVEMENT
     */
    @Column(name = "goal_type", length = 40)
    private String goalType;

    @Column(name = "target_level", length = 30)
    private String targetLevel = "BEGINNER";

    @Column(name = "estimated_total_minutes")
    private Integer estimatedTotalMinutes = 0;

    @Column(name = "stages_json", columnDefinition = "TEXT")
    private String stagesJson;

    @Column(name = "is_active")
    private Boolean isActive = true;

    @Column(name = "is_default_fallback")
    private Boolean isDefaultFallback = false;

    @Column(name = "created_by")
    private Long createdBy;

    @Column(name = "created_by_name", length = 120)
    private String createdByName;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();
}
