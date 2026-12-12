package com.ngoquanghieu.itlearning.certbank.entity;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Đề luyện tập và thi thử Tin học cơ bản (thang điểm 10). */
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

    /** Mã đề tự sinh, vd: THCB-2026-0001. */
    @Column(length = 50)
    private String examCode;

    /** Loại đề: PRACTICE (Luyện tập) hoặc MOCK (Thi thử). */
    @Column(length = 20)
    private String examType = CertConstants.EXAM_TYPE_MOCK;

    /** Chương trình học, mặc định: Tin học cơ bản. */
    private String certificate = CertConstants.PROGRAM_BASIC;

    /** Cấp độ đánh giá: BASIC (Tin học cơ bản) | ADVANCED (Tin học nâng cao). */
    @Column(length = 20)
    private String assessmentLevel = CertConstants.LEVEL_BASIC;

    /** Nhóm kiến thức / Mô đun (6 nhóm cơ bản hoặc 3 mô đun nâng cao). */
    @Column(length = 60)
    private String moduleCode;

    /** Bắt buộc hoàn thành cấp độ Cơ bản trước khi thi Nâng cao. */
    private Boolean requireBasicPassed = false;

    /** Thời gian thi phần 1 (Lý thuyết - phút). */
    private Integer theoryDurationMinutes = 45;

    /** Thời gian thi phần 2 (Thực hành - phút). */
    private Integer practicalDurationMinutes = 45;

    /** Ngưỡng đạt phần lý thuyết (thang 10, mặc định 5.0). */
    @Column(precision = 6, scale = 2)
    private BigDecimal theoryPassScore = CertConstants.DEFAULT_PASS_SCORE;

    /** Ngưỡng đạt phần thực hành (thang 10, mặc định 5.0). */
    @Column(precision = 6, scale = 2)
    private BigDecimal practicalPassScore = CertConstants.DEFAULT_PASS_SCORE;

    /** Phiên bản bộ đề để bảo toàn lịch sử các lượt thi trước. */
    private Integer examVersion = 1;

    /** Phạm vi kiến thức (vd: Kiến thức nền tảng, Tổng hợp cuối kỳ...). */
    @Column(length = 255)
    private String knowledgeScope;

    /** Danh sách ID môn học (JSON array, hỗ trợ chọn nhiều môn). */
    @Column(columnDefinition = "TEXT")
    private String subjectIdsJson;

    /** Chủ đề trọng tâm. */
    @Column(length = 500)
    private String topicNames;

    /** Mức độ tổng thể: EASY / MEDIUM / HARD / MIXED. */
    @Column(length = 30)
    private String difficultyLevel = "MEDIUM";

    /** Đối tượng áp dụng (vd: Học viên mới bắt đầu, Sinh viên không chuyên...). */
    @Column(length = 255)
    private String targetAudience;

    /** Ảnh đại diện bài đánh giá. */
    @Column(length = 500)
    private String thumbnailUrl;

    /** Khóa học liên quan (tùy chọn). */
    private Long courseId;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject;

    @Column(columnDefinition = "TEXT")
    private String description;

    /** Hướng dẫn làm bài chi tiết cho học viên. */
    @Column(columnDefinition = "TEXT")
    private String instructions;

    /** Cấu trúc nhiều phần thi (JSON array). */
    @Column(columnDefinition = "TEXT")
    private String sectionsJson;

    @Column(nullable = false)
    private Integer durationMinutes = 45;

    /** Điểm đạt trên thang 10 (bắt buộc với Thi thử, tùy chọn với Luyện tập). */
    @Column(precision = 6, scale = 2)
    private BigDecimal passScore = CertConstants.DEFAULT_PASS_SCORE;

    /** Tổng điểm phần lý thuyết trên thang 10. */
    @Column(nullable = false, precision = 6, scale = 2)
    private BigDecimal mcqTotalScore = CertConstants.DEFAULT_COMBINED_THEORY;

    /** Tổng điểm phần thực hành cấu hình trên thang 10. */
    @Column(precision = 6, scale = 2)
    private BigDecimal practicalTotalScoreConfig = CertConstants.DEFAULT_COMBINED_PRACTICAL;

    /** Tổng điểm toàn bài cố định = 10.00. */
    @Column(precision = 6, scale = 2)
    private BigDecimal totalScoreConfig = CertConstants.MAX_SCORE_SCALE_10;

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

    // ----- Tùy chọn làm bài -----
    @Column(nullable = false)
    private Boolean shuffleQuestions = false;

    @Column(nullable = false)
    private Boolean shuffleOptions = false;

    /** Cho phép học viên xem đáp án đúng & giải thích sau khi nộp. */
    @Column(nullable = false)
    private Boolean showAnswers = true;

    /** Cho phép làm lại nhiều lần (chủ yếu cho Luyện tập). */
    private Boolean allowRetake = true;

    /** Cho phép giải thích đáp án bằng AI (Luyện tập). */
    private Boolean allowAiExplanation = true;

    /** Bật/tắt giới hạn thời gian (Luyện tập có thể tắt). */
    private Boolean enableTimeLimit = true;

    /** Tự động nộp bài khi hết giờ. */
    private Boolean autoSubmitOnTimeout = true;

    /** Cho phép quay lại câu hỏi trước. */
    private Boolean allowBackNavigation = true;

    /** Cho phép đánh dấu câu hỏi cần xem lại. */
    private Boolean allowFlagQuestions = true;

    /** Tự động lưu đáp án vào backend. */
    private Boolean autoSaveAnswers = true;

    /** Cho phép xem lời giải chi tiết sau khi nộp bài. */
    private Boolean showDetailedExplanation = true;

    /** Thời gian mở bài đánh giá (null = mở ngay khi xuất bản). */
    private LocalDateTime openAt;

    /** Thời gian đóng bài đánh giá (null = không giới hạn). */
    private LocalDateTime closeAt;

    /** Admin ẩn bài đánh giá vi phạm. */
    private Boolean hiddenByAdmin = false;

    /** Lý do Admin ẩn bài đánh giá. */
    @Column(columnDefinition = "TEXT")
    private String adminHiddenReason;

    /** Quyền xem kết quả sau khi nộp: IMMEDIATE / SCORE_ONLY / AFTER_CLOSE. */
    @Column(length = 30)
    private String resultVisibility = CertConstants.RESULT_VISIBILITY_IMMEDIATE;

    /** Tự động chia đều điểm câu hỏi theo tổng điểm phần lý thuyết. */
    private Boolean autoDistributeScores = true;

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

    public boolean isPracticeExam() {
        return CertConstants.EXAM_TYPE_PRACTICE.equalsIgnoreCase(examType);
    }

    public boolean isMockExam() {
        return !isPracticeExam();
    }

    public String getExamTypeLabel() {
        return CertConstants.label(CertConstants.EXAM_TYPES, isPracticeExam() ? CertConstants.EXAM_TYPE_PRACTICE : CertConstants.EXAM_TYPE_MOCK);
    }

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

    public BigDecimal getPracticalTotalScore() {
        if (isTheoryOnly()) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (examTasks != null && !examTasks.isEmpty()) {
            BigDecimal sum = BigDecimal.ZERO;
            for (ExamPracticalTask t : examTasks) {
                if (t.getExamScore() != null) sum = sum.add(t.getExamScore());
            }
            return sum.setScale(2, RoundingMode.HALF_UP);
        }
        if (practicalTotalScoreConfig != null) {
            return practicalTotalScoreConfig.setScale(2, RoundingMode.HALF_UP);
        }
        return isPracticeOnly() ? CertConstants.MAX_SCORE_SCALE_10 : CertConstants.DEFAULT_COMBINED_PRACTICAL;
    }

    /** Điểm tối đa phần trắc nghiệm trên thang 10. */
    public BigDecimal getEffectiveMcqTotal() {
        if (isPracticeOnly()) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (mcqTotalScore == null) {
            return isTheoryOnly() ? CertConstants.MAX_SCORE_SCALE_10 : CertConstants.DEFAULT_COMBINED_THEORY;
        }
        return mcqTotalScore.setScale(2, RoundingMode.HALF_UP);
    }

    /** Tổng điểm toàn bài (thang 10). */
    public BigDecimal getTotalScore() {
        if (isTheoryOnly()) return getEffectiveMcqTotal();
        if (isPracticeOnly()) return getPracticalTotalScore();
        return getEffectiveMcqTotal().add(getPracticalTotalScore()).setScale(2, RoundingMode.HALF_UP);
    }

    public boolean isEditable() {
        return CertConstants.EXAM_DRAFT.equals(status) || CertConstants.EXAM_REVIEW.equals(status);
    }
}
