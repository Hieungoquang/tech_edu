package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_progress")
@Data
@NoArgsConstructor
public class LearningPathProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "path_id")
    private Long pathId;

    @Column(name = "stage_id")
    private Long stageId;

    @Column(name = "item_id")
    private Long itemId;

    /**
     * THEORY_LESSON, VIDEO, DOCUMENT, QUIZ, OFFICE_PRACTICE, CODING_PRACTICE, ASSESSMENT
     */
    @Column(name = "item_type", length = 30)
    private String itemType;

    @Column(name = "reference_id")
    private Long referenceId;

    private Boolean completed = false;

    @Column(precision = 5, scale = 2)
    private BigDecimal score;

    @Column(name = "source_event", length = 40)
    private String sourceEvent;

    @Column(name = "recorded_at")
    private LocalDateTime recordedAt = LocalDateTime.now();
}
