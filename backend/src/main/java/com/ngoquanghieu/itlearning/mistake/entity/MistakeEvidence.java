package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "mistake_evidences")
@Data
@NoArgsConstructor
public class MistakeEvidence {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mistake_id", nullable = false)
    private Long mistakeId;

    @Column(name = "occurrence_id")
    private Long occurrenceId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "source_type", length = 40)
    private String sourceType;

    @Column(name = "source_ref_id")
    private Long sourceRefId;

    @Column(name = "question_id")
    private Long questionId;

    @Column(name = "question_version")
    private Integer questionVersion;

    @Column(name = "question_content", columnDefinition = "TEXT")
    private String questionContent;

    @Column(name = "selected_answer", columnDefinition = "TEXT")
    private String selectedAnswer;

    @Column(name = "correct_answer", columnDefinition = "TEXT")
    private String correctAnswer;

    @Column(name = "answer_disclosed")
    private Boolean answerDisclosed = true;

    @Column(name = "criterion_name", length = 255)
    private String criterionName;

    @Column(name = "expected_value", columnDefinition = "TEXT")
    private String expectedValue;

    @Column(name = "actual_value", columnDefinition = "TEXT")
    private String actualValue;

    @Column(name = "score_lost", precision = 6, scale = 2)
    private BigDecimal scoreLost;

    @Column(name = "code_language", length = 30)
    private String codeLanguage;

    @Column(name = "submitted_code", columnDefinition = "TEXT")
    private String submittedCode;

    @Column(name = "sanitized_error_message", columnDefinition = "TEXT")
    private String sanitizedErrorMessage;

    @Column(name = "failed_public_test_case", columnDefinition = "TEXT")
    private String failedPublicTestCase;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
