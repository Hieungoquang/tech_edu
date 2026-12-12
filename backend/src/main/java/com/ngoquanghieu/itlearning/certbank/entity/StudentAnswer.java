package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.math.BigDecimal;
import java.util.*;

/**
 * Câu trả lời của học viên cho một câu hỏi trong lượt thi.
 * Bản ghi được tạo ngay khi bắt đầu thi để "chốt" bộ câu hỏi (kể cả khi lấy ngẫu nhiên).
 */
@Entity
@Table(name = "student_answers")
@Getter
@Setter
@NoArgsConstructor
public class StudentAnswer {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "attempt_id", nullable = false)
    private ExamAttempt attempt;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private BankQuestion question;

    @Column(nullable = false)
    private Integer orderIndex = 0;

    /** Thứ tự hiển thị phương án (danh sách id, phân tách bởi dấu phẩy) — phục vụ xáo trộn đáp án. */
    @Column(columnDefinition = "TEXT")
    private String optionOrder;

    /** Các phương án học viên chọn (danh sách id, phân tách bởi dấu phẩy). */
    @Column(columnDefinition = "TEXT")
    private String selectedOptionIds;

    /** Đáp án dạng văn bản (FILL_IN_BLANK) hoặc JSON mapping (MATCHING: {"left":"right"}). */
    @Column(columnDefinition = "TEXT")
    private String answerText;

    /** Học viên đánh dấu câu hỏi cần xem lại. */
    private Boolean flagged = false;

    /** Snapshot phiên bản câu hỏi + đáp án đúng tại thời điểm học viên bắt đầu làm bài. */
    @Column(columnDefinition = "TEXT")
    private String questionSnapshotJson;

    private Boolean isCorrect = false;

    /** Điểm gốc của câu (theo ngân hàng). */
    @Column(precision = 8, scale = 2)
    private BigDecimal rawScore = BigDecimal.ZERO;

    /** Điểm đạt được sau khi quy đổi theo thang điểm 10 của đề. */
    @Column(precision = 6, scale = 2)
    private BigDecimal scoreEarned = BigDecimal.ZERO;

    @Column(precision = 6, scale = 2)
    private BigDecimal maxScore = BigDecimal.ZERO;

    /** Trọng số chính xác (scale 6) để tránh sai số làm tròn trung gian khi cộng tổng. */
    @Column(precision = 10, scale = 6)
    private BigDecimal exactWeight;

    public Set<Long> getSelectedIdSet() {
        return parseIds(selectedOptionIds);
    }

    public List<Long> getOptionOrderList() {
        return new ArrayList<>(parseIdsOrdered(optionOrder));
    }

    public boolean isAnswered() {
        return (selectedOptionIds != null && !selectedOptionIds.isBlank())
                || (answerText != null && !answerText.isBlank() && !"{}".equals(answerText.trim()));
    }

    public boolean isSelected(Long optionId) {
        return getSelectedIdSet().contains(optionId);
    }

    /** Danh sách phương án theo thứ tự hiển thị cho học viên. */
    public List<QuestionOption> getDisplayOptions() {
        List<QuestionOption> all = question != null ? question.getOptions() : List.of();
        List<Long> order = getOptionOrderList();
        if (order.isEmpty()) return all;
        Map<Long, QuestionOption> byId = new LinkedHashMap<>();
        for (QuestionOption o : all) byId.put(o.getId(), o);
        List<QuestionOption> result = new ArrayList<>();
        for (Long id : order) {
            QuestionOption o = byId.remove(id);
            if (o != null) result.add(o);
        }
        result.addAll(byId.values()); // các phương án mới thêm sau (nếu có)
        return result;
    }

    public static Set<Long> parseIds(String csv) {
        return new TreeSet<>(parseIdsOrdered(csv));
    }

    private static LinkedHashSet<Long> parseIdsOrdered(String csv) {
        LinkedHashSet<Long> ids = new LinkedHashSet<>();
        if (csv == null || csv.isBlank()) return ids;
        for (String p : csv.split(",")) {
            try {
                ids.add(Long.parseLong(p.trim()));
            } catch (NumberFormatException ignored) {}
        }
        return ids;
    }
}
