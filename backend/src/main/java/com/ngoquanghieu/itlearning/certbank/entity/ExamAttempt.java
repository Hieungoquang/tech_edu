package com.ngoquanghieu.itlearning.certbank.entity;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.time.Duration;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Một lượt thi của học viên. */
@Entity
@Table(name = "exam_attempts")
@Getter
@Setter
@NoArgsConstructor
public class ExamAttempt {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "exam_id", nullable = false)
    private CertExam exam;

    @Column(nullable = false)
    private Long studentId;

    private String studentName;

    @Column(nullable = false)
    private LocalDateTime startedAt = LocalDateTime.now();

    /** Hạn nộp bài = startedAt + thời gian làm bài. */
    @Column(nullable = false)
    private LocalDateTime deadlineAt;

    private LocalDateTime submittedAt;

    @Column(nullable = false, length = 30)
    private String status = CertConstants.ATTEMPT_IN_PROGRESS;

    private Integer examVersion = 1;

    private LocalDateTime theoryStartedAt;
    private LocalDateTime theoryDeadlineAt;
    private LocalDateTime theorySubmittedAt;

    private LocalDateTime practicalStartedAt;
    private LocalDateTime practicalDeadlineAt;
    private LocalDateTime practicalSubmittedAt;

    /** Điểm lý thuyết quy đổi về thang 10. */
    @Column(precision = 6, scale = 2)
    private BigDecimal theoryScore10 = BigDecimal.ZERO;

    /** Điểm thực hành quy đổi về thang 10. */
    @Column(precision = 6, scale = 2)
    private BigDecimal practicalScore10 = BigDecimal.ZERO;

    /** Điểm trung bình tham khảo = (theoryScore10 + practicalScore10) / 2. */
    @Column(precision = 6, scale = 2)
    private BigDecimal referenceAverageScore = BigDecimal.ZERO;

    /** Kết quả đánh giá: PASSED, FAILED, PENDING_REVIEW, INCOMPLETE. */
    @Column(length = 24)
    private String evaluationResult = CertConstants.EVAL_INCOMPLETE;

    /** true nếu hệ thống tự nộp do hết giờ. */
    private Boolean autoSubmitted = false;

    @Column(precision = 6, scale = 2)
    private BigDecimal mcqScore = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal mcqMaxScore = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal practicalScore = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal practicalMaxScore = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal totalScore = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal maxScore = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal passScore;

    private Boolean passed = false;

    private Integer correctCount = 0;
    private Integer questionCount = 0;

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<StudentAnswer> answers = new ArrayList<>();

    @OneToMany(mappedBy = "attempt", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("id ASC")
    private List<TaskSubmission> submissions = new ArrayList<>();

    public boolean isInProgress() {
        return CertConstants.ATTEMPT_IN_PROGRESS.equals(status)
                || CertConstants.ATTEMPT_THEORY_IN_PROGRESS.equals(status)
                || CertConstants.ATTEMPT_THEORY_SUBMITTED.equals(status)
                || CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS.equals(status);
    }

    public boolean isTheoryPhase() {
        return CertConstants.ATTEMPT_IN_PROGRESS.equals(status)
                || CertConstants.ATTEMPT_THEORY_IN_PROGRESS.equals(status);
    }

    public boolean isPracticalPhase() {
        return CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS.equals(status);
    }

    public boolean isFinished() {
        return CertConstants.ATTEMPT_GRADED.equals(status)
                || CertConstants.ATTEMPT_COMPLETED.equals(status)
                || CertConstants.ATTEMPT_NEEDS_REVIEW.equals(status)
                || CertConstants.ATTEMPT_PRACTICAL_SUBMITTED.equals(status);
    }

    public String getStatusLabel() {
        return CertConstants.label(CertConstants.ATTEMPT_STATUSES, status);
    }

    /** Thời gian làm bài (giây). */
    public long getDurationSeconds() {
        LocalDateTime end = submittedAt != null ? submittedAt : LocalDateTime.now();
        if (end.isAfter(deadlineAt) && submittedAt == null) end = deadlineAt;
        long s = Duration.between(startedAt, end).getSeconds();
        return Math.max(0, s);
    }

    public String getDurationText() {
        long s = getDurationSeconds();
        long m = s / 60;
        long sec = s % 60;
        if (m >= 60) return String.format("%d giờ %02d phút %02d giây", m / 60, m % 60, sec);
        return String.format("%d phút %02d giây", m, sec);
    }

    public long getRemainingSeconds() {
        LocalDateTime activeDeadline = deadlineAt;
        if (isTheoryPhase() && theoryDeadlineAt != null) activeDeadline = theoryDeadlineAt;
        else if (isPracticalPhase() && practicalDeadlineAt != null) activeDeadline = practicalDeadlineAt;
        if (activeDeadline == null) return 0;
        long s = Duration.between(LocalDateTime.now(), activeDeadline).getSeconds();
        return Math.max(0, s);
    }
}
