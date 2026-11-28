package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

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

    /** Điểm tối đa của bài trong đề tại thời điểm thi. */
    @Column(nullable = false)
    private Double examScore = 0.0;

    private String originalFileName;
    private String storedPath;
    private Long fileSize;
    private LocalDateTime uploadedAt;

    /** Điểm theo tiêu chí (thang maxScore của bài thực hành). */
    private Double rawScore = 0.0;
    private Double rawMaxScore = 0.0;

    /** Điểm sau quy đổi theo thang điểm của đề. */
    private Double scaledScore = 0.0;

    @Column(nullable = false)
    private Boolean graded = false;

    @Column(columnDefinition = "TEXT")
    private String gradingSummary;

    @OneToMany(mappedBy = "submission", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<SubmissionGradingResult> results = new ArrayList<>();

    public boolean hasFile() {
        return storedPath != null && !storedPath.isBlank();
    }

    public long getPassedCount() {
        return results.stream().filter(r -> Boolean.TRUE.equals(r.getPassed())).count();
    }
}
