package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "mistake_review_items")
@Data
@NoArgsConstructor
public class MistakeReviewItem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "session_id", nullable = false)
    private Long sessionId;

    @Column(name = "mistake_id", nullable = false)
    private Long mistakeId;

    /** QUIZ, OFFICE_PRACTICE, CODING_PRACTICE */
    @Column(name = "item_type", length = 30)
    private String itemType = "QUIZ";

    @Column(name = "question_id")
    private Long questionId;

    @Column(name = "practice_task_id")
    private Long practiceTaskId;

    @Column(name = "coding_problem_id")
    private Long codingProblemId;

    @Column(length = 255)
    private String title;

    @Column(name = "prompt_snapshot", columnDefinition = "TEXT")
    private String promptSnapshot;

    @Column(name = "options_json", columnDefinition = "TEXT")
    private String optionsJson;

    @Column(name = "submitted_answer", columnDefinition = "TEXT")
    private String submittedAnswer;

    @Column(name = "is_correct")
    private Boolean isCorrect;

    @Column(precision = 5, scale = 2)
    private BigDecimal score;

    @Column(name = "completed_at")
    private LocalDateTime completedAt;
}
