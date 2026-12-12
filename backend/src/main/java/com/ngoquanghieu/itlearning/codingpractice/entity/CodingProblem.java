package com.ngoquanghieu.itlearning.codingpractice.entity;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

@Entity
@Table(name = "coding_problems")
@Getter
@Setter
@NoArgsConstructor
public class CodingProblem {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Mã bài tập duy nhất, vd: PY-001, ALG-002 */
    @Column(nullable = false, unique = true, length = 50)
    private String code;

    @Column(nullable = false, length = 220)
    private String title;

    @ManyToOne(fetch = FetchType.EAGER)
    @JoinColumn(name = "topic_id")
    private CodingTopic topic;

    /** Liên kết tùy chọn tới khóa học hiện có (courses.id) */
    private Long courseId;

    /** EASY, MEDIUM, HARD */
    @Column(nullable = false, length = 20)
    private String difficulty = CodingPracticeConstants.DIFF_EASY;

    /** STDIN_STDOUT hoặc FUNCTION_BASED */
    @Column(nullable = false, length = 30)
    private String gradingMode = CodingPracticeConstants.MODE_STDIN_STDOUT;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String description;

    /** Định dạng đầu vào */
    @Column(columnDefinition = "TEXT")
    private String inputFormat;

    /** Định dạng đầu ra */
    @Column(columnDefinition = "TEXT")
    private String outputFormat;

    /** Ràng buộc bài toán */
    @Column(columnDefinition = "TEXT")
    private String constraintsText;

    /** Ví dụ minh họa (JSON array: [{input, output, explanation}]) */
    @Column(columnDefinition = "TEXT")
    private String examplesJson;

    /** Gợi ý từng bước (JSON array of strings) */
    @Column(columnDefinition = "TEXT")
    private String hintsJson;

    /** Giới hạn thời gian (ms), mặc định 2000ms */
    @Column(nullable = false)
    private Integer timeLimitMs = 2000;

    /** Giới hạn bộ nhớ (KB), mặc định 262144 KB (256MB) */
    @Column(nullable = false)
    private Integer memoryLimitKb = 262144;

    /** DRAFT, PUBLISHED, ARCHIVED */
    @Column(nullable = false, length = 20)
    private String status = CodingPracticeConstants.PROBLEM_DRAFT;

    /** Đã kiểm chứng lời giải tham chiếu qua toàn bộ test case hay chưa */
    @Column(nullable = false)
    private Boolean referenceVerified = false;

    private LocalDateTime referenceVerifiedAt;

    @Column(nullable = false)
    private Integer displayOrder = 0;

    private Long createdBy;
    private String createdByName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;
    private LocalDateTime publishedAt;

    @OneToMany(mappedBy = "problem", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<CodingProblemLanguage> problemLanguages = new ArrayList<>();

    @OneToMany(mappedBy = "problem", cascade = CascadeType.ALL, orphanRemoval = true)
    private List<CodingTemplate> templates = new ArrayList<>();

    @OneToMany(mappedBy = "problem", cascade = CascadeType.ALL, orphanRemoval = true)
    @OrderBy("orderIndex ASC")
    private List<CodingTestCase> testCases = new ArrayList<>();
}
