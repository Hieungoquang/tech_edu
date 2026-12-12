package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_recommendations")
@Data
@NoArgsConstructor
public class LearningPathRecommendation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "path_id")
    private Long pathId;

    /**
     * ASSESSMENT_RESULT, PRACTICE_RESULT, CODING_RESULT, INSTRUCTOR_SUGGESTION, AI_ADAPTATION
     */
    @Column(name = "trigger_event", length = 40)
    private String triggerEvent;

    /**
     * REMEDIAL, ADVANCE, SKIP_OPTIONAL, TEMPLATE_SUGGESTION, ENTRY_ASSESSMENT
     */
    @Column(name = "recommendation_type", length = 40)
    private String recommendationType;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String reason;

    @Column(name = "suggested_course_id")
    private Long suggestedCourseId;

    @Column(name = "suggested_lesson_id")
    private Long suggestedLessonId;

    @Column(name = "suggested_practice_task_id")
    private Long suggestedPracticeTaskId;

    @Column(name = "suggested_coding_problem_id")
    private Long suggestedCodingProblemId;

    @Column(name = "suggested_assessment_id")
    private Long suggestedAssessmentId;

    @Column(name = "target_stage_id")
    private Long targetStageId;

    /**
     * PENDING, ACCEPTED, DISMISSED
     */
    @Column(length = 24)
    private String status = "PENDING";

    @Column(name = "requires_confirmation")
    private Boolean requiresConfirmation = true;

    @Column(name = "created_by_instructor_id")
    private Long createdByInstructorId;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "responded_at")
    private LocalDateTime respondedAt;
}
