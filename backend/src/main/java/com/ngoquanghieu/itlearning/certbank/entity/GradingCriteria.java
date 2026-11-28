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

    @Column(nullable = false)
    private Double score = 10.0;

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
