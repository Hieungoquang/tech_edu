package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_ai_logs")
@Data
@NoArgsConstructor
public class LearningPathAiLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "path_id")
    private Long pathId;

    @Column(name = "action_type", length = 30)
    private String actionType = "GENERATE";

    /**
     * SUCCESS, RAG_EMPTY, AI_ERROR, SCHEMA_INVALID, FALLBACK_USED
     */
    @Column(length = 30)
    private String status = "SUCCESS";

    @Column(name = "rag_hits_count")
    private Integer ragHitsCount = 0;

    @Column(name = "validated_items_count")
    private Integer validatedItemsCount = 0;

    @Column(name = "rejected_items_count")
    private Integer rejectedItemsCount = 0;

    @Column(name = "latency_ms")
    private Long latencyMs = 0L;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
