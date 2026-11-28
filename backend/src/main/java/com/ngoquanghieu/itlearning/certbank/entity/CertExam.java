package com.ngoquanghieu.itlearning.certbank.entity;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Đề thi mô phỏng chứng chỉ Tin học (bảng exams theo đặc tả). */
@Entity
@Table(name = "cert_exams")
@Getter
@Setter
@NoArgsConstructor
public class CertExam {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    /** Tên chứng chỉ mô phỏng, vd: MOS Word 365, IC3, Ứng dụng CNTT cơ bản. */
    private String certificate;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private Integer durationMinutes = 50;

    /** Điểm đạt (theo thang tổng điểm của đề). */
    @Column(nullable = false)
    private Double passScore = 700.0;

    /** Tổng điểm của phần trắc nghiệm (điểm từng câu sẽ được quy đổi theo tỉ lệ). */
    @Column(nullable = false)
    private Double mcqTotalScore = 400.0;

    /** COMBINED = Kết hợp, THEORY_ONLY = Chỉ lý thuyết, PRACTICE_ONLY = Chỉ thực hành */
    @Column(nullable = false, length = 30)
    private String examFormat = CertConstants.FORMAT_COMBINED;

    /** MANUAL = chọn thủ công, RANDOM = lấy ngẫu nhiên khi học viên bắt đầu thi. */
    @Column(nullable = false, length = 20)
    private String questionMode = CertConstants.MODE_MANUAL;

    // ----- Cấu hình random -----
    private Long randomTopicId;
    private Integer randomCount = 20;
    private Integer easyPercent = 30;
    private Integer mediumPercent = 50;
    private Integer hardPercent = 20;

    // ----- Tùy chọn -----
    @Column(nullable = false)
    private Boolean shuffleQuestions = false;

    @Column(nullable = false)
    private Boolean shuffleOptions = false;

    /** Cho phép học viên xem đáp án đúng & giải thích sau khi nộp. */
    @Column(nullable = false)
    private Boolean showAnswers = true;

    /** 0 = không giới hạn số lần thi. */
    @Column(nullable = false)
    private Integer maxAttempts = 0;

    @Column(nullable = false, length = 20)
    private String status = CertConstants.EXAM_DRAFT;

    @Column(columnDefinition = "TEXT")
    private String reviewNote;

    private Long createdBy;
    private String createdByName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;
    private LocalDateTime publishedAt;

    @OneToMany(mappedBy = "exam", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<ExamQuestion> examQuestions = new ArrayList<>();

    @OneToMany(mappedBy = "exam", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<ExamPracticalTask> examTasks = new ArrayList<>();

    public boolean isRandomMode() {
        return CertConstants.MODE_RANDOM.equals(questionMode);
    }

    public boolean isTheoryOnly() {
        return CertConstants.FORMAT_THEORY_ONLY.equalsIgnoreCase(examFormat);
    }

    public boolean isPracticeOnly() {
        return CertConstants.FORMAT_PRACTICE_ONLY.equalsIgnoreCase(examFormat);
    }

    public boolean isCombined() {
        return !isTheoryOnly() && !isPracticeOnly();
    }

    public String getFormatLabel() {
        return CertConstants.label(CertConstants.EXAM_FORMATS, examFormat);
    }

    public String getStatusLabel() {
        return CertConstants.label(CertConstants.EXAM_STATUSES, status);
    }

    /** Số câu trắc nghiệm sẽ xuất hiện trong đề. */
    public int getQuestionCount() {
        if (isPracticeOnly()) return 0;
        if (isRandomMode()) return randomCount != null ? randomCount : 0;
        return examQuestions.size();
    }

    public int getTaskCount() {
        if (isTheoryOnly()) return 0;
        return examTasks.size();
    }

    public double getPracticalTotalScore() {
        if (isTheoryOnly()) return 0.0;
        double sum = 0;
        for (ExamPracticalTask t : examTasks) sum += t.getExamScore() != null ? t.getExamScore() : 0;
        return sum;
    }

    /** Điểm tối đa phần trắc nghiệm (0 nếu đề không có câu hỏi hoặc là đề chỉ thực hành). */
    public double getEffectiveMcqTotal() {
        if (isPracticeOnly()) return 0.0;
        return getQuestionCount() > 0 && mcqTotalScore != null ? mcqTotalScore : 0;
    }

    public double getTotalScore() {
        if (isTheoryOnly()) return getEffectiveMcqTotal();
        if (isPracticeOnly()) return getPracticalTotalScore();
        return getEffectiveMcqTotal() + getPracticalTotalScore();
    }

    public boolean isEditable() {
        return CertConstants.EXAM_DRAFT.equals(status) || CertConstants.EXAM_REVIEW.equals(status);
    }
}
