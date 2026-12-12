package com.ngoquanghieu.itlearning.exam.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "exam_results")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ExamResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "exam_id", nullable = false)
    private Long examId;

    @Column(nullable = false)
    private Integer score = 0; // % Điểm số đạt được (0 - 100)

    @Column(name = "correct_answers", nullable = false)
    private Integer correctAnswers = 0;

    @Column(name = "total_questions", nullable = false)
    private Integer totalQuestions = 0;

    @Column(name = "exam_title")
    private String examTitle;

    @Column(name = "pass_mark", nullable = true)
    private Integer passMark = 70; // Điểm đạt %, mặc định 70%

    @Column(name = "is_passed", nullable = true)
    private Boolean isPassed = false; // true = ĐẠT, false = KHÔNG ĐẠT

    @Column(nullable = true)
    private String status = "COMPLETED"; // IN_PROGRESS, COMPLETED, EXPIRED

    @Column(name = "user_answers_json", columnDefinition = "TEXT")
    private String userAnswersJson; // Chuỗi JSON lưu đáp án thí sinh đã chọn: {"0":"A", "1":"C", ...}

    @Column(name = "started_at", nullable = true)
    private LocalDateTime startedAt = LocalDateTime.now();

    @Column(name = "completed_at", nullable = true)
    private LocalDateTime completedAt = LocalDateTime.now();

    public Integer getPassMark() {
        return passMark != null ? passMark : 70;
    }

    public Boolean getIsPassed() {
        return Boolean.TRUE.equals(isPassed);
    }
}
