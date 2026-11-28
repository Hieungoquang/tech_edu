package com.ngoquanghieu.itlearning.certbank.entity;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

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

    @Column(nullable = false, length = 20)
    private String status = CertConstants.ATTEMPT_IN_PROGRESS;

    /** true nếu hệ thống tự nộp do hết giờ. */
    @Column(nullable = false)
    private Boolean autoSubmitted = false;

    private Double mcqScore = 0.0;
    private Double mcqMaxScore = 0.0;
    private Double practicalScore = 0.0;
    private Double practicalMaxScore = 0.0;
    private Double totalScore = 0.0;
    private Double maxScore = 0.0;
    private Double passScore = 0.0;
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
        return CertConstants.ATTEMPT_IN_PROGRESS.equals(status);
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
        long s = Duration.between(LocalDateTime.now(), deadlineAt).getSeconds();
        return Math.max(0, s);
    }
}
