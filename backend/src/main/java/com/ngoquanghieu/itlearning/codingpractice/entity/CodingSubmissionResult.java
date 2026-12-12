package com.ngoquanghieu.itlearning.codingpractice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "coding_submission_results")
@Getter
@Setter
@NoArgsConstructor
public class CodingSubmissionResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "submission_id", nullable = false)
    private CodingSubmission submission;

    /** ID test case gốc (null nếu là custom input) */
    private Long testCaseId;

    @Column(length = 120)
    private String testCaseName;

    @Column(nullable = false)
    private Boolean isPublic = true;

    @Column(nullable = false)
    private Boolean isRequired = true;

    @Column(nullable = false)
    private Integer orderIndex = 0;

    @Column(nullable = false, length = 30)
    private String status;

    @Column(nullable = false)
    private Boolean passed = false;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal scoreEarned = BigDecimal.ZERO;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal scoreWeight = BigDecimal.ZERO;

    private Integer executionTimeMs;
    private Integer memoryUsedKb;

    @Column(columnDefinition = "TEXT")
    private String inputSnapshot;

    @Column(columnDefinition = "TEXT")
    private String expectedOutputSnapshot;

    @Column(columnDefinition = "TEXT")
    private String actualOutput;

    @Column(columnDefinition = "TEXT")
    private String stderrOutput;
}
