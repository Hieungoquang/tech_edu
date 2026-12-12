package com.ngoquanghieu.itlearning.practice.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "grading_results")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GradingResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long submissionId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long lessonId;

    @Column(nullable = false)
    private Double score = 0.0;

    @Column(nullable = false)
    private Double maxPossibleScore = 10.0;

    @Column(nullable = false)
    private Boolean isPassed = false;

    @Column(columnDefinition = "TEXT", nullable = true)
    private String summary;

    @Column(nullable = false)
    private LocalDateTime gradedAt = LocalDateTime.now();
}
