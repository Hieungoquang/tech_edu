package com.ngoquanghieu.itlearning.codingpractice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

@Entity
@Table(name = "coding_problem_languages",
        uniqueConstraints = @UniqueConstraint(columnNames = {"problem_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class CodingProblemLanguage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "problem_id", nullable = false)
    private CodingProblem problem;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "language_id", nullable = false)
    private CodingLanguage language;

    @Column(nullable = false)
    private Boolean isEnabled = true;

    /** Giới hạn thời gian riêng cho ngôn ngữ (ms), null = dùng mặc định của bài */
    private Integer timeLimitOverrideMs;

    /** Giới hạn bộ nhớ riêng cho ngôn ngữ (KB), null = dùng mặc định của bài */
    private Integer memoryLimitOverrideKb;
}
