package com.ngoquanghieu.itlearning.certbank.entity;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Set;
import java.util.TreeSet;

/** Câu hỏi trắc nghiệm trong ngân hàng câu hỏi. */
@Entity
@Table(name = "bank_questions")
@Getter
@Setter
@NoArgsConstructor
public class BankQuestion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "category_id")
    private QuestionTopic topic;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    /** SINGLE_CHOICE / MULTIPLE_CHOICE / TRUE_FALSE / FILL_IN_BLANK / MATCHING */
    @Column(nullable = false, length = 30)
    private String type = CertConstants.SINGLE_CHOICE;

    /** Đáp án đúng dạng văn bản cho FILL_IN_BLANK (nhiều đáp án chấp nhận phân tách bởi dấu '|'). */
    @Column(columnDefinition = "TEXT")
    private String correctTextAnswer;

    /** Các cặp ghép cho MATCHING (JSON array: [{"left":"...", "right":"..."}]). */
    @Column(columnDefinition = "TEXT")
    private String matchingPairsJson;

    /** Đánh dấu câu hỏi được sinh bởi AI. */
    private Boolean aiGenerated = false;

    /** Đánh dấu giảng viên đã kiểm tra và xác nhận câu hỏi AI trước khi xuất bản. */
    private Boolean aiVerified = true;

    /** EASY / MEDIUM / HARD */
    @Column(nullable = false, length = 20)
    private String difficulty = CertConstants.EASY;

    @Column(nullable = false)
    private Double score = 10.0;

    @Column(columnDefinition = "TEXT")
    private String explanation;

    private Long createdBy;

    private String createdByName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;

    /** ACTIVE / INACTIVE / ARCHIVED */
    @Column(nullable = false, length = 20)
    private String status = CertConstants.CONTENT_ACTIVE;

    @OneToMany(mappedBy = "question", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("optionOrder ASC")
    private List<QuestionOption> options = new ArrayList<>();

    public String getTypeLabel() {
        return CertConstants.label(CertConstants.QUESTION_TYPES, type);
    }

    public String getDifficultyLabel() {
        return CertConstants.label(CertConstants.DIFFICULTIES, difficulty);
    }

    public String getStatusLabel() {
        return CertConstants.label(CertConstants.CONTENT_STATUSES, status);
    }

    public Set<Long> getCorrectOptionIds() {
        Set<Long> ids = new TreeSet<>();
        for (QuestionOption o : options) {
            if (Boolean.TRUE.equals(o.getIsCorrect()) && o.getId() != null) ids.add(o.getId());
        }
        return ids;
    }

    /** Chuỗi đáp án đúng dạng "A, C". */
    public String getCorrectLetters() {
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < options.size(); i++) {
            if (Boolean.TRUE.equals(options.get(i).getIsCorrect())) {
                if (!sb.isEmpty()) sb.append(", ");
                sb.append((char) ('A' + i));
            }
        }
        return sb.toString();
    }

    public void addOption(QuestionOption option) {
        option.setQuestion(this);
        options.add(option);
    }
}
