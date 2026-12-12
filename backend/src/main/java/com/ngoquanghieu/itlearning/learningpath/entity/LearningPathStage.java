package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_stages")
@Data
@NoArgsConstructor
public class LearningPathStage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "path_id", nullable = false)
    private Long pathId;

    @Column(name = "stage_order")
    private Integer stageOrder = 1;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "skill_group", length = 120)
    private String skillGroup;

    @Column(columnDefinition = "TEXT")
    private String reason;

    /**
     * NOT_STARTED, IN_PROGRESS, COMPLETED, PAUSED, SKIPPED
     */
    @Column(length = 24)
    private String status = "NOT_STARTED";

    @Column(name = "progress_percent", precision = 5, scale = 2)
    private BigDecimal progressPercent = BigDecimal.ZERO;

    @Column(name = "estimated_minutes")
    private Integer estimatedMinutes = 0;

    @Column(name = "completion_criteria", columnDefinition = "TEXT")
    private String completionCriteria;

    @Column(name = "optional_stage")
    private Boolean optionalStage = false;

    @Column(name = "started_at")
    private LocalDateTime startedAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
