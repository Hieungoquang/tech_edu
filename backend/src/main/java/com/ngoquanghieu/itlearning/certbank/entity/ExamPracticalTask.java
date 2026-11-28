package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Bài thực hành được đưa vào đề thi, kèm số điểm của bài trong đề. */
@Entity
@Table(name = "exam_practical_tasks",
        uniqueConstraints = @UniqueConstraint(columnNames = {"exam_id", "practical_task_id"}))
@Getter
@Setter
@NoArgsConstructor
public class ExamPracticalTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private CertExam exam;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "practical_task_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private PracticalTask task;

    @Column(nullable = false)
    private Integer orderIndex = 0;

    /** Điểm tối đa của bài này trong đề (vd: 600). Điểm tiêu chí được quy đổi theo tỉ lệ. */
    @Column(nullable = false)
    private Double examScore = 600.0;
}
