package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/**
 * Kết quả phân tích năng lực bằng AI (LLM + RAG) sau khi học viên hoàn thành bài đánh giá.
 */
@Entity
@Table(name = "exam_ai_analysis")
@Getter
@Setter
@NoArgsConstructor
public class ExamAiAnalysis {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true)
    private Long attemptId;

    @Column(nullable = false)
    private Long examId;

    @Column(nullable = false)
    private Long studentId;

    /** COMPLETED / FALLBACK / FAILED */
    @Column(nullable = false, length = 30)
    private String status = "COMPLETED";

    /** Nhận xét tổng quan. */
    @Column(columnDefinition = "TEXT")
    private String overallFeedback;

    /** Kiến thức đã nắm vững (JSON array of strings). */
    @Column(columnDefinition = "TEXT")
    private String strengthsJson;

    /** Kiến thức cần cải thiện (JSON array of strings). */
    @Column(columnDefinition = "TEXT")
    private String weaknessesJson;

    /** Giải thích nguyên nhân trả lời sai (JSON array of objects). */
    @Column(columnDefinition = "TEXT")
    private String mistakeExplanationsJson;

    /** Đề xuất bài giảng có thực trong hệ thống (JSON array of {lessonId, courseId, title, courseTitle, url, reason}). */
    @Column(columnDefinition = "TEXT")
    private String recommendedLessonsJson;

    /** Đề xuất bài luyện tập phù hợp (JSON array of {title, topic, url, reason}). */
    @Column(columnDefinition = "TEXT")
    private String recommendedPracticesJson;

    /** Gợi ý lộ trình ôn tập cá nhân hóa (JSON array of {step, title, description, duration}). */
    @Column(columnDefinition = "TEXT")
    private String studyPlanJson;

    /** Nguồn tài liệu truy xuất từ RAG/Qdrant (JSON array). */
    @Column(columnDefinition = "TEXT")
    private String ragSourcesJson;

    @Column(length = 120)
    private String modelUsed;

    @Column(columnDefinition = "TEXT")
    private String errorMessage;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;
}
