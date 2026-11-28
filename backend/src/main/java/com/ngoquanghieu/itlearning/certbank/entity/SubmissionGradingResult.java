package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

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

    private Double scoreEarned = 0.0;
    private Double maxScore = 0.0;

    @Column(columnDefinition = "TEXT")
    private String feedback;

    private Integer orderIndex = 0;
}
