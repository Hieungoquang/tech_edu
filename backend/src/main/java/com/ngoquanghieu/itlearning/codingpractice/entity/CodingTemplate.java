package com.ngoquanghieu.itlearning.codingpractice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "coding_templates",
        uniqueConstraints = @UniqueConstraint(columnNames = {"problem_id", "language_id"}))
@Getter
@Setter
@NoArgsConstructor
public class CodingTemplate {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "problem_id", nullable = false)
    private CodingProblem problem;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "language_id", nullable = false)
    private CodingLanguage language;

    /** Code mẫu hiển thị sẵn trong Monaco Editor */
    @Column(columnDefinition = "TEXT", nullable = false)
    private String starterCode;

    /**
     * Khung driver / test harness dùng cho chế độ FUNCTION_BASED.
     * Chứa placeholder `{{STUDENT_CODE}}` để ghép mã nguồn học viên trước khi gửi Judge0.
     */
    @Column(columnDefinition = "TEXT")
    private String testHarnessCode;

    /** Lời giải tham chiếu (KHÔNG BAO GIỜ trả về cho học viên) */
    @Column(columnDefinition = "TEXT")
    private String referenceSolution;

    private LocalDateTime updatedAt = LocalDateTime.now();
}
