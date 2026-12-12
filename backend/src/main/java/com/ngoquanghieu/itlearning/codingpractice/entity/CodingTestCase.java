package com.ngoquanghieu.itlearning.codingpractice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

@Entity
@Table(name = "coding_test_cases")
@Getter
@Setter
@NoArgsConstructor
public class CodingTestCase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "problem_id", nullable = false)
    private CodingProblem problem;

    @Column(length = 120)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String inputData;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String expectedOutput;

    /** true = test case công khai (chạy ở cả Run & Submit), false = test case ẩn (chỉ Submit) */
    @Column(nullable = false)
    private Boolean isPublic = true;

    /** true = bắt buộc phải vượt qua để đánh dấu hoàn thành bài tập */
    @Column(nullable = false)
    private Boolean isRequired = true;

    /** Trọng số điểm trên thang 10. Tổng tất cả test case bắt buộc của bài luôn bằng 10.00 */
    @Column(nullable = false, precision = 5, scale = 2)
    private BigDecimal scoreWeight = new BigDecimal("2.00");

    @Column(nullable = false)
    private Integer orderIndex = 0;

    @Column(columnDefinition = "TEXT")
    private String explanation;
}
