package com.ngoquanghieu.itlearning.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "lessons")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Lesson {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long courseId;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String content;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private Integer orderIndex = 0; // Thứ tự bài học trong khóa

    @Column(nullable = true)
    private String videoUrl;

    @Column(nullable = true)
    private String pdfUrl;

    @Column(nullable = false)
    private Integer duration = 0; // Thời lượng bài (phút)

    @Column(nullable = true)
    private Long examId; // Link tới Bài tập / Đề thi trắc nghiệm (MockExam)

    @Column(nullable = true)
    private String practiceCompiler; // Phân loại bài tập thực hành: excel, word, powerpoint

    @Column(columnDefinition = "TEXT", nullable = true)
    private String practiceInstructions; // Đề bài & yêu cầu thực hành

    @Column(nullable = true)
    private String practiceFileUrl; // Đường dẫn file dữ liệu mẫu (.xlsx/.docx) cho sinh viên

    @Column(nullable = false)
    private Boolean isPublished = false;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
