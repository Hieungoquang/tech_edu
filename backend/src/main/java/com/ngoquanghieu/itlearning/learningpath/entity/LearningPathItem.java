package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_items")
@Data
@NoArgsConstructor
public class LearningPathItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "stage_id", nullable = false)
    private Long stageId;

    @Column(name = "path_id", nullable = false)
    private Long pathId;

    @Column(name = "item_order")
    private Integer itemOrder = 1;

    /**
     * THEORY_LESSON, VIDEO, DOCUMENT, QUIZ, OFFICE_PRACTICE, CODING_PRACTICE, ASSESSMENT
     */
    @Column(name = "item_type", length = 30)
    private String itemType = "THEORY_LESSON";

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "course_id")
    private Long courseId;

    @Column(name = "lesson_id")
    private Long lessonId;

    @Column(name = "practice_task_id")
    private Long practiceTaskId;

    @Column(name = "coding_problem_id")
    private Long codingProblemId;

    @Column(name = "assessment_exam_id")
    private Long assessmentExamId;

    @Column(name = "document_id")
    private Long documentId;

    @Column(name = "estimated_minutes")
    private Integer estimatedMinutes = 20;

    @Column(name = "completion_rule", columnDefinition = "TEXT")
    private String completionRule;

    /**
     * NOT_STARTED, IN_PROGRESS, COMPLETED, SKIPPED
     */
    @Column(length = 24)
    private String status = "NOT_STARTED";

    @Column(name = "required_item")
    private Boolean requiredItem = true;

    @Column(name = "last_score", precision = 5, scale = 2)
    private BigDecimal lastScore;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
