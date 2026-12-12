package com.ngoquanghieu.itlearning.codingchallenge.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "code_submissions", indexes = {
        @Index(name = "idx_code_sub_user_challenge", columnList = "userId,challengeId"),
        @Index(name = "idx_code_sub_challenge", columnList = "challengeId")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class CodeSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long challengeId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = true)
    private String userName;

    @Column(nullable = false)
    private String language;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String sourceCode;

    /** ACCEPTED | WRONG_ANSWER | COMPILE_ERROR | RUNTIME_ERROR | TIME_LIMIT_EXCEEDED | SYSTEM_ERROR */
    @Column(nullable = false)
    private String status;

    @Column(nullable = false)
    private Integer passedCount = 0;

    @Column(nullable = false)
    private Integer totalCount = 0;

    @Column(nullable = false)
    private Integer score = 0;

    /** Thời gian chạy lớn nhất trên các test (ms) */
    @Column(nullable = false)
    private Long maxRuntimeMs = 0L;

    /** Thông báo lỗi biên dịch (nếu có) */
    @Column(columnDefinition = "TEXT")
    private String compileOutput;

    /** Chi tiết từng test case (JSON) */
    @Column(columnDefinition = "TEXT")
    private String resultDetails;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
