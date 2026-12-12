package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "mistake_review_schedules")
@Data
@NoArgsConstructor
public class MistakeReviewSchedule {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mistake_id", nullable = false, unique = true)
    private Long mistakeId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "interval_days")
    private Integer intervalDays = 1;

    @Column(name = "step_index")
    private Integer stepIndex = 0;

    @Column(name = "next_review_at")
    private LocalDateTime nextReviewAt = LocalDateTime.now().plusDays(1);

    @Column(name = "notifications_enabled")
    private Boolean notificationsEnabled = true;

    @Column(name = "last_notified_at")
    private LocalDateTime lastNotifiedAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();
}
