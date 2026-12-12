package com.ngoquanghieu.itlearning.exam.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "mock_exams")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class MockExam {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title; // Tên đề thi

    @Column(columnDefinition = "TEXT")
    private String description; // Mô tả (ví dụ: 60 câu · 60 phút · ...)

    @Column(nullable = true)
    private String category = "Microsoft Word"; // Chuyên ngành: Word, Excel, PowerPoint, CNTT...

    public String getCategory() {
        return category != null && !category.trim().isEmpty() ? category : "Microsoft Word";
    }

    @Column(nullable = false)
    private String type = "Đề thi thử"; // Loại: "Đề thi thử", "Kiểm tra nhanh", "Thi thử mô phỏng MOS"...

    @Column(nullable = false)
    private Integer totalQuestions = 0; // Tổng số câu hỏi

    @Column(nullable = false)
    private Integer durationMinutes = 60; // Thời gian làm bài (phút)

    @Column(nullable = false)
    private String createdBy; // Tên người tạo (Admin/Giảng viên)

    @Column(name = "created_by_id", nullable = true)
    private Long createdById; // ID người tạo để kiểm tra ownership

    @Column(nullable = false)
    private String createdByRole = "ADMIN"; // ADMIN hoặc INSTRUCTOR

    @Column(nullable = false)
    private Boolean isActive = true; // Hiện/ẩn đề thi

    @Column(nullable = true)
    private Integer passMark = 70; // Điểm đạt (Pass mark %, mặc định 70%)

    @Column(nullable = true)
    private Boolean shuffleQuestions = false; // Cho phép xáo trộn thứ tự câu hỏi

    @Column(nullable = true)
    private Boolean shuffleOptions = false; // Cho phép xáo trộn thứ tự đáp án

    @Column(nullable = true)
    private String status = "PUBLISHED"; // "DRAFT" (Nháp) hoặc "PUBLISHED" (Đã xuất bản)

    public Integer getPassMark() {
        return passMark != null ? passMark : 70;
    }

    public Boolean getShuffleQuestions() {
        return Boolean.TRUE.equals(shuffleQuestions);
    }

    public Boolean getShuffleOptions() {
        return Boolean.TRUE.equals(shuffleOptions);
    }

    public String getStatus() {
        return status != null ? status : "PUBLISHED";
    }

    @Column(nullable = true)
    private Boolean isContest = false; // true = Cuộc thi mô phỏng / Đấu trường, false = Đề thi thử luyện tập

    @Column(name = "start_time", nullable = true)
    private LocalDateTime startTime; // Thời gian bắt đầu cuộc thi

    @Column(name = "end_time", nullable = true)
    private LocalDateTime endTime; // Thời gian kết thúc cuộc thi

    @Column(name = "max_attempts", nullable = true)
    private Integer maxAttempts = 0; // 0 = Không giới hạn, 1 = Chỉ làm 1 lần (Cuộc thi)

    @Column(name = "prize_info", nullable = true)
    private String prizeInfo; // Giải thưởng cuộc thi

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public String getStatusLabel() {
        if ("DRAFT".equalsIgnoreCase(status) || !Boolean.TRUE.equals(isActive)) {
            return "DRAFT";
        }
        return "PUBLISHED";
    }
}
