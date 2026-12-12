package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "mistake_configs")
@Data
@NoArgsConstructor
public class MistakeConfig {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** DEFAULT, THEORY, OFFICE_WORD, OFFICE_EXCEL, OFFICE_POWERPOINT, CODING */
    @Column(nullable = false, unique = true, length = 40)
    private String domain = "DEFAULT";

    @Column(name = "required_correct_streak")
    private Integer requiredCorrectStreak = 2;

    @Column(name = "spaced_intervals_csv", length = 80)
    private String spacedIntervalsCsv = "1,3,7,14,30";

    @Column(name = "high_priority_min_occurrences")
    private Integer highPriorityMinOccurrences = 3;

    @Column(name = "medium_priority_min_occurrences")
    private Integer mediumPriorityMinOccurrences = 2;

    @Column(name = "notifications_enabled")
    private Boolean notificationsEnabled = true;

    private Boolean active = true;

    @Column(name = "updated_by")
    private Long updatedBy;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt = LocalDateTime.now();
}
