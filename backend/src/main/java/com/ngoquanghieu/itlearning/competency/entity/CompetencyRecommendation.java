package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "competency_recommendations")
@Data
@NoArgsConstructor
public class CompetencyRecommendation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "competency_id")
    private Long competencyId;

    @Column(name = "course_id")
    private Long courseId;

    @Column(name = "lesson_id")
    private Long lessonId;

    @Column(name = "practice_task_id")
    private Long practiceTaskId;

    @Column(name = "coding_problem_id")
    private Long codingProblemId;

    @Column(length = 255)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String reason;

    /** AI_RAG | INSTRUCTOR */
    @Column(length = 24)
    private String source = "AI_RAG";

    @Column(name = "created_by_instructor_id")
    private Long createdByInstructorId;

    /** PENDING, APPLIED_TO_PATH, DISMISSED */
    @Column(length = 24)
    private String status = "PENDING";

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
