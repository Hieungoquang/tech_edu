package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(
    name = "mistake_occurrences",
    uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "source_type", "source_ref_id", "mistake_id"})
)
@Data
@NoArgsConstructor
public class MistakeOccurrence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mistake_id", nullable = false)
    private Long mistakeId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    /** ASSESSMENT_MCQ, PRACTICE_OFFICE, ASSESSMENT_OFFICE, CODING */
    @Column(name = "source_type", nullable = false, length = 40)
    private String sourceType;

    @Column(name = "source_ref_id", nullable = false)
    private Long sourceRefId;

    @Column(name = "source_title", length = 255)
    private String sourceTitle;

    @Column(name = "occurred_at")
    private LocalDateTime occurredAt = LocalDateTime.now();

    private Boolean invalidated = false;
}
