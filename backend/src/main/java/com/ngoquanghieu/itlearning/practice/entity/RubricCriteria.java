package com.ngoquanghieu.itlearning.practice.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "rubric_criteria")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class RubricCriteria {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long rubricId;

    @Column(nullable = false)
    private String criteriaName; // e.g., "Font nội dung", "Cỡ chữ", "Công thức Excel SUM", "Tiêu đề In đậm", "Số Bảng biểu"

    @Column(nullable = false)
    private String targetAttribute; // FONT_NAME, FONT_SIZE, TEXT_BOLD, ALIGNMENT, LINE_SPACING, EXCEL_FORMULA, TABLE_COUNT, IMAGE_COUNT, SLIDE_COUNT

    @Column(nullable = true)
    private String expectedValue; // e.g., "Times New Roman", "13", "SUM", "Center", "1"

    @Column(nullable = false)
    private Double maxScore = 1.0;

    @Column(nullable = false)
    private Integer orderIndex = 0;
}
