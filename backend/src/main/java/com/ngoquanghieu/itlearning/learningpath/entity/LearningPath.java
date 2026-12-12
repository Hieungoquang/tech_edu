package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "learning_paths")
@Data
@NoArgsConstructor
public class LearningPath {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "goal_id")
    private Long goalId;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String summary;

    @Column(name = "goal_type", length = 40)
    private String goalType;

    /**
     * NOT_STARTED, IN_PROGRESS, COMPLETED, PAUSED
     */
    @Column(length = 24)
    private String status = "NOT_STARTED";

    /**
     * AI_RAG, TEMPLATE_FALLBACK, TEMPLATE
     */
    @Column(name = "source_type", length = 30)
    private String sourceType = "AI_RAG";

    @Column(name = "is_template_fallback")
    private Boolean isTemplateFallback = false;

    @Column(name = "fallback_notice", columnDefinition = "TEXT")
    private String fallbackNotice;

    @Column(name = "progress_percent", precision = 5, scale = 2)
    private BigDecimal progressPercent = BigDecimal.ZERO;

    @Column(name = "total_stages")
    private Integer totalStages = 0;

    @Column(name = "completed_stages")
    private Integer completedStages = 0;

    @Column(name = "current_stage_order")
    private Integer currentStageOrder = 1;

    @Column(name = "estimated_total_minutes")
    private Integer estimatedTotalMinutes = 0;

    @Column(name = "active_version_number")
    private Integer activeVersionNumber = 1;

    @Column(name = "ai_prompt_context", columnDefinition = "TEXT")
    private String aiPromptContext;

    @Column(name = "rag_source_count")
    private Integer ragSourceCount = 0;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();

    @Column(name = "paused_at")
    private LocalDateTime pausedAt;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
