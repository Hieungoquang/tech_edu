package com.ngoquanghieu.itlearning.codingpractice.entity;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "coding_submissions")
@Getter
@Setter
@NoArgsConstructor
public class CodingSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "problem_id", nullable = false)
    private CodingProblem problem;

    @Column(nullable = false)
    private Long userId;

    @Column(length = 120)
    private String userName;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "language_id", nullable = false)
    private CodingLanguage language;

    /** Lưu phiên bản môi trường thực thi tại thời điểm nộp bài */
    @Column(length = 80)
    private String environmentVersion;

    /** RUN, SUBMIT, VERIFY_REFERENCE */
    @Column(nullable = false, length = 24)
    private String runType = CodingPracticeConstants.RUN_TYPE_SUBMIT;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String sourceCode;

    /** Đầu vào tùy chỉnh (nếu Run với custom stdin) */
    @Column(columnDefinition = "TEXT")
    private String customInput;

    /** QUEUED, RUNNING, ACCEPTED, WRONG_ANSWER, COMPILATION_ERROR, RUNTIME_ERROR, TIME_LIMIT_EXCEEDED, MEMORY_LIMIT_EXCEEDED, INTERNAL_ERROR */
    @Column(nullable = false, length = 30)
    private String status = CodingPracticeConstants.STATUS_QUEUED;

    /** Điểm đạt được trên thang 10 */
    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal score = BigDecimal.ZERO;

    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal maxScore = CodingPracticeConstants.MAX_SCORE;

    @Column(nullable = false)
    private Integer passedTests = 0;

    @Column(nullable = false)
    private Integer totalTests = 0;

    /** Thời gian thực thi lớn nhất qua các test case (ms) */
    private Integer executionTimeMs;

    /** Bộ nhớ sử dụng lớn nhất (KB) */
    private Integer memoryUsedKb;

    @Column(columnDefinition = "TEXT")
    private String compileOutput;

    @Column(columnDefinition = "TEXT")
    private String errorMessage;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime startedAt;
    private LocalDateTime finishedAt;

    @OneToMany(mappedBy = "submission", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<CodingSubmissionResult> results = new ArrayList<>();
}
