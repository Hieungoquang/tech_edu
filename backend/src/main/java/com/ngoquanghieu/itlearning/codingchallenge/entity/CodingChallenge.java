package com.ngoquanghieu.itlearning.codingchallenge.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

/**
 * Bài tập lập trình (Coding Challenge) kiểu CodeLearn.
 * Học viên viết code đọc dữ liệu từ stdin và in kết quả ra stdout,
 * hệ thống chạy code với từng test case và so sánh output.
 */
@Entity
@Table(name = "coding_challenges")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CodingChallenge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    /** Mô tả đề bài (Markdown / HTML đơn giản) */
    @Column(columnDefinition = "TEXT")
    private String description;

    /** Mô tả định dạng input */
    @Column(columnDefinition = "TEXT")
    private String inputFormat;

    /** Mô tả định dạng output */
    @Column(columnDefinition = "TEXT")
    private String outputFormat;

    /** Ràng buộc (constraints) */
    @Column(columnDefinition = "TEXT")
    private String constraintsText;

    /** EASY | MEDIUM | HARD */
    @Column(nullable = false)
    private String difficulty = "EASY";

    /** Danh sách ngôn ngữ cho phép, phân tách dấu phẩy: PYTHON,JAVA,JAVASCRIPT,CPP */
    @Column(nullable = false)
    private String allowedLanguages = "PYTHON,JAVA,JAVASCRIPT,CPP";

    /** Mã khởi tạo theo từng ngôn ngữ, lưu dạng JSON {"PYTHON":"...","JAVA":"..."} */
    @Column(columnDefinition = "TEXT")
    private String starterCodes;

    /** Gắn với khóa học (tùy chọn) */
    @Column(nullable = true)
    private Long courseId;

    /** Gắn với bài học (tùy chọn) - AC sẽ tự đánh dấu hoàn thành bài học */
    @Column(nullable = true)
    private Long lessonId;

    /** Giới hạn thời gian mỗi test (ms) */
    @Column(nullable = false)
    private Integer timeLimitMs = 2000;

    /** Điểm tối đa */
    @Column(nullable = false)
    private Integer points = 100;

    /** Tags, phân tách dấu phẩy: array,string,dp... */
    @Column(nullable = true)
    private String tags;

    @Column(nullable = false)
    private Boolean isPublished = false;

    @Column(nullable = true)
    private Long createdById;

    @Column(nullable = true)
    private String createdByName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
