package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;

/** Câu hỏi được chọn thủ công vào đề thi. */
@Entity
@Table(name = "exam_questions",
        uniqueConstraints = @UniqueConstraint(columnNames = {"exam_id", "question_id"}))
@Getter
@Setter
@NoArgsConstructor
public class ExamQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private CertExam exam;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private BankQuestion question;

    @Column(nullable = false)
    private Integer orderIndex = 0;

    /** Điểm riêng của câu hỏi trên thang 10 (null = tự động chia đều theo tổng điểm phần lý thuyết). */
    @Column(precision = 6, scale = 2)
    private BigDecimal questionScore;

    /** Tên phần thi (nếu đề chia nhiều phần). */
    @Column(length = 120)
    private String sectionName;
}
