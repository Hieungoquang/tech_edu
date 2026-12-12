package com.ngoquanghieu.itlearning.typing.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "typing_test_results", indexes = {
    @Index(name = "idx_typing_user", columnList = "user_id"),
    @Index(name = "idx_typing_wpm", columnList = "wpm")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class TypingTestResult {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Integer wpm = 0; // Words Per Minute

    @Column(name = "raw_wpm", nullable = false)
    private Integer rawWpm = 0;

    @Column(nullable = false)
    private Double accuracy = 0.0; // Percentage e.g. 98.5

    @Column(nullable = false)
    private Integer cpm = 0; // Characters Per Minute

    @Column(name = "correct_chars", nullable = false)
    private Integer correctChars = 0;

    @Column(name = "error_chars", nullable = false)
    private Integer errorChars = 0;

    @Column(name = "total_chars", nullable = false)
    private Integer totalChars = 0;

    @Column(name = "time_spent_seconds", nullable = false)
    private Integer timeSpentSeconds = 60; // 60, 180, 300

    @Column(name = "document_category", nullable = true, length = 100)
    private String documentCategory; // HÀNH CHÍNH, HỢP ĐỒNG, EMAIL, CÔNG THỨC

    @Column(name = "document_title", nullable = true, length = 255)
    private String documentTitle;

    @Column(name = "rank_title", nullable = true, length = 100)
    private String rankTitle; // Bậc thầy soạn thảo, Chuyên viên thành thạo...

    @Column(name = "xp_earned", nullable = false)
    private Integer xpEarned = 0;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
