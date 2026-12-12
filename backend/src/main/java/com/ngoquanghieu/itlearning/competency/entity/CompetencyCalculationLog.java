package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "competency_calculation_logs")
@Data
@NoArgsConstructor
public class CompetencyCalculationLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id")
    private Long userId;

    @Column(name = "trigger_event", length = 50)
    private String triggerEvent;

    /** SUCCESS | ERROR */
    @Column(length = 20)
    private String status = "SUCCESS";

    @Column(name = "affected_skills_count")
    private Integer affectedSkillsCount = 0;

    @Column(name = "error_message", columnDefinition = "TEXT")
    private String errorMessage;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
