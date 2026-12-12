package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;

/** Kết quả chấm của từng tiêu chí cho một bài nộp thực hành (bảng grading_results theo đặc tả). */
@Entity
@Table(name = "submission_grading_results")
@Getter
@Setter
@NoArgsConstructor
public class SubmissionGradingResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "submission_id", nullable = false)
    private TaskSubmission submission;

    /** Id tiêu chí gốc (lưu dạng số để không bị ảnh hưởng khi tiêu chí bị sửa/xóa). */
    private Long criteriaId;

    @Column(nullable = false)
    private String criteriaName;

    private String criterionType;

    @Column(columnDefinition = "TEXT")
    private String expectedValue;

    @Column(columnDefinition = "TEXT")
    private String actualValue;

    @Column(nullable = false)
    private Boolean passed = false;

    /** Trạng thái chi tiết: PASSED, PARTIAL, FAILED, NEEDS_REVIEW, UNSUPPORTED, ERROR. */
    @Column(length = 24)
    private String status = "FAILED";

    @Column(precision = 8, scale = 2)
    private BigDecimal scoreEarned = BigDecimal.ZERO;

    @Column(precision = 8, scale = 2)
    private BigDecimal maxScore = BigDecimal.ZERO;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    /** Hướng dẫn khắc phục sinh từ AI + RAG giáo trình. */
    @Column(columnDefinition = "TEXT")
    private String remediationGuide;

    private Boolean manualAdjusted = false;

    @Column(columnDefinition = "TEXT")
    private String adjustmentReason;

    private Long adjustedBy;
    private String adjustedByName;
    private LocalDateTime adjustedAt;

    private Integer criteriaVersion;

    private Integer orderIndex = 0;
}
