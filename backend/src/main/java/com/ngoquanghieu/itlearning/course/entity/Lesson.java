package com.ngoquanghieu.itlearning.course.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;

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

    @Column(name = "approval_status", length = 30)
    private String approvalStatus = "APPROVED"; // PENDING, APPROVED, REJECTED

    @Column(name = "rejection_reason", length = 500)
    private String rejectionReason;

    @Column(length = 255)
    private String chapterTitle;

    @Column(length = 40)
    private String lessonType = "VIDEO"; // VIDEO, THEORY, DOCUMENT, PRACTICE, QUIZ

    @Column(nullable = true)
    private Boolean allowPreview = false;

    @Column(nullable = true)
    private Boolean isRequired = true;

    @Column(nullable = true)
    private Boolean allowNotesComments = true;

    @Column(nullable = true)
    private Boolean useForRag = true;

    /** Bắt buộc học viên vượt qua bài kiểm tra cuối bài mới được mở khóa bài tiếp theo. */
    @Column(name = "require_checkpoint", nullable = true)
    private Boolean requireCheckpoint = false;

    /** Ngưỡng phần trăm tối thiểu để đạt bài kiểm tra cuối bài (mặc định 70%). */
    @Column(name = "checkpoint_pass_percent", nullable = true)
    private Integer checkpointPassPercent = 70;

    /** Danh sách câu hỏi kiểm tra cuối bài dạng JSON (hỗ trợ MCQ và SHORT_ANSWER). */
    @Column(name = "checkpoint_questions_json", columnDefinition = "TEXT", nullable = true)
    private String checkpointQuestionsJson;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
