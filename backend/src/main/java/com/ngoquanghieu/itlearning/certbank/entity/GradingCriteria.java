package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Tiêu chí chấm của một bài thực hành (dùng cho module chấm tự động). */
@Entity
@Table(name = "grading_criteria")
@Getter
@Setter
@NoArgsConstructor
public class GradingCriteria {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "practical_task_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private PracticalTask practicalTask;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Loại kiểm tra: PAGE_SIZE, FONT, MARGIN, CELL_FORMULA, SLIDE_COUNT ... (xem CriterionType). */
    @Column(nullable = false, length = 50)
    private String criterionType;

    @Column(columnDefinition = "TEXT")
    private String expectedValue;

    /** Đối tượng cần kiểm tra (VD: Tiêu đề chính, Sheet1!F2:F10, Slide 1). */
    @Column(length = 160)
    private String targetObject;

    /** Thuộc tính cần kiểm tra (VD: font_name, font_size, bold, formula). */
    @Column(length = 120)
    private String propertyName;

    /** Đơn vị đo lường (pt, cm, %, count...). */
    @Column(length = 40)
    private String unit;

    /** Điều kiện so sánh (EQUALS, MIN, MAX, CONTAINS, EQUIVALENT_FORMULA...). */
    @Column(length = 40)
    private String conditionType;

    /** Phương thức chấm: AUTO, MANUAL, AI_ASSISTED. */
    @Column(length = 24)
    private String gradingMode = "AUTO";

    /** Mức độ hỗ trợ tự động: FULL, PARTIAL, MANUAL. */
    @Column(length = 24)
    private String automationSupport = "FULL";

    /** Trạng thái kiểm chứng của giảng viên: VERIFIED, NEEDS_CONFIRMATION. */
    @Column(length = 30)
    private String verificationStatus = "VERIFIED";

    /** Phiên bản tiêu chí. */
    private Integer criteriaVersion = 1;

    @Column(nullable = false)
    private Double score = 1.0;

    @Column(nullable = false)
    private Integer orderIndex = 0;

    public GradingCriteria(String name, String criterionType, String expectedValue, double score, int orderIndex) {
        this.name = name;
        this.criterionType = criterionType;
        this.expectedValue = expectedValue;
        this.score = score;
        this.orderIndex = orderIndex;
    }
}
