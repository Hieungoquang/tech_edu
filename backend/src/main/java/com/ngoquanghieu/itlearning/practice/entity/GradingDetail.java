package com.ngoquanghieu.itlearning.practice.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "grading_details")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class GradingDetail {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long resultId;

    @Column(nullable = false)
    private String criteriaName;

    @Column(nullable = true)
    private String expectedValue;

    @Column(nullable = true)
    private String actualValue;

    @Column(nullable = false)
    private Boolean isPassed = false;

    @Column(nullable = false)
    private Double scoreEarned = 0.0;

    @Column(nullable = false)
    private Double maxScore = 1.0;

    @Column(columnDefinition = "TEXT", nullable = true)
    private String feedbackMessage;
}
