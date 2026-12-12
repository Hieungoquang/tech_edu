package com.ngoquanghieu.itlearning.codingpractice.entity;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "coding_progress",
        uniqueConstraints = @UniqueConstraint(columnNames = {"user_id", "problem_id", "language_code"}))
@Getter
@Setter
@NoArgsConstructor
public class CodingProgress {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "problem_id", nullable = false)
    private CodingProblem problem;

    @Column(name = "language_code", nullable = false, length = 30)
    private String languageCode = "python";

    /** UNSOLVED, ATTEMPTED, SOLVED */
    @Column(nullable = false, length = 20)
    private String status = CodingPracticeConstants.PROGRESS_ATTEMPTED;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal bestScore = BigDecimal.ZERO;

    @Column(nullable = false)
    private Integer totalSubmissions = 0;

    private Long bestSubmissionId;

    @Column(length = 30)
    private String solvedLanguageCode;

    private LocalDateTime firstSolvedAt;
    private LocalDateTime lastSubmittedAt = LocalDateTime.now();
}
