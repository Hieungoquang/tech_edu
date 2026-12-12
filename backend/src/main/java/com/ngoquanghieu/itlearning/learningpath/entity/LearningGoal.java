package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDate;
import java.time.LocalDateTime;

@Entity
@Table(name = "learning_goals")
@Data
@NoArgsConstructor
public class LearningGoal {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /**
     * TIN_HOC_CO_BAN, TIN_HOC_NANG_CAO, PYTHON, JAVA, SKILL_IMPROVEMENT
     */
    @Column(name = "goal_type", length = 40)
    private String goalType;

    @Column(name = "target_skill", length = 160)
    private String targetSkill;

    /**
     * BEGINNER, BASIC, INTERMEDIATE, ADVANCED
     */
    @Column(name = "current_level", length = 30)
    private String currentLevel = "BEGINNER";

    @Column(name = "daily_study_minutes")
    private Integer dailyStudyMinutes = 45;

    @Column(name = "target_date")
    private LocalDate targetDate;

    @Column(name = "target_description", columnDefinition = "TEXT")
    private String targetDescription;

    private Boolean active = true;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();
}
