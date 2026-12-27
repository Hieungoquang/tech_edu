package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** File bài làm thực hành học viên nộp cho một bài thực hành trong lượt thi (bảng submissions). */
@Entity
@Table(name = "task_submissions")
@Getter
@Setter
@NoArgsConstructor
public class TaskSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    private ExamAttempt attempt;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "practical_task_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private PracticalTask task;

    /** Điểm tối đa của bài trong đề tại thời điểm thi (thang 10). */
    @Column(nullable = false, precision = 6, scale = 2)
    private BigDecimal examScore = BigDecimal.ZERO;

    private String originalFileName;
    private String storedPath;
    private Long fileSize;
    private LocalDateTime uploadedAt;

    /** Lưu bản sao nội dung file trong DB để không bị mất khi deploy trên Render (ephemeral disk). */
    @Basic(fetch = FetchType.LAZY)
    @Column(name = "file_content", columnDefinition = "BYTEA")
    private byte[] fileContent;

    /** Điểm theo tiêu chí (thang maxScore của bài thực hành). */
    @Column(precision = 8, scale = 2)
    private BigDecimal rawScore = BigDecimal.ZERO;

    @Column(precision = 8, scale = 2)
    private BigDecimal rawMaxScore = BigDecimal.ZERO;

    /** Điểm sau quy đổi theo thang điểm 10 của đề. */
    @Column(precision = 6, scale = 2)
    private BigDecimal scaledScore = BigDecimal.ZERO;

    @Column(nullable = false)
    private Boolean graded = false;

    /** Trạng thái chấm: AUTO_GRADED, PENDING_REVIEW, PUBLISHED. */
    @Column(length = 24)
    private String gradingStatus = "AUTO_GRADED";

    private Integer criteriaVersion;

    private Integer needsReviewCount = 0;

    private LocalDateTime publishedAt;

    private Integer regradeCount = 0;

    private LocalDateTime lastRegradedAt;

    @Column(columnDefinition = "TEXT")
    private String gradingSummary;

    @OneToMany(mappedBy = "submission", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<SubmissionGradingResult> results = new ArrayList<>();

    public boolean hasFile() {
        return (storedPath != null && !storedPath.isBlank()) || (fileContent != null && fileContent.length > 0);
    }

    public long getPassedCount() {
        return results.stream().filter(r -> Boolean.TRUE.equals(r.getPassed())).count();
    }
}
