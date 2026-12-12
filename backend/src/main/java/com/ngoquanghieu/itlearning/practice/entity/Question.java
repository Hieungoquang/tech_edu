package com.ngoquanghieu.itlearning.practice.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "questions")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Question {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = true)
    private Long quizId; // Quiz hoặc Exam ID (null = Ngân hàng câu hỏi tự do)

    @Column(columnDefinition = "TEXT", nullable = false)
    private String questionText;

    @Column(columnDefinition = "TEXT")
    private String optionA;

    @Column(columnDefinition = "TEXT")
    private String optionB;

    @Column(columnDefinition = "TEXT")
    private String optionC;

    @Column(columnDefinition = "TEXT")
    private String optionD;

    @Column(nullable = false)
    private String correctAnswer; // A, B, C, D (is_correct = true)

    @Column(columnDefinition = "TEXT")
    private String explanation; // Giải thích đáp án

    @Column(nullable = false)
    private String type = "MULTIPLE_CHOICE"; // MULTIPLE_CHOICE, TRUE_FALSE, SHORT_ANSWER

    @Column(nullable = true)
    private String category = "Microsoft Word"; // Phân loại theo danh mục / môn học

    @Column(nullable = false)
    private Integer difficulty = 1; // 1 = dễ, 2 = trung bình, 3 = khó

    @Column(nullable = false)
    private Integer points = 1; // Điểm cho câu hỏi này

    public String getCategory() {
        return category != null && !category.trim().isEmpty() ? category : "Microsoft Word";
    }

    public String getDifficultyLabel() {
        if (difficulty == null || difficulty == 1) return "Dễ";
        if (difficulty == 2) return "Trung bình";
        return "Khó";
    }
}
