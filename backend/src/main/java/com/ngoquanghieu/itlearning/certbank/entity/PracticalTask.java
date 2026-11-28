package com.ngoquanghieu.itlearning.certbank.entity;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;

/** Bài thực hành Word / Excel / PowerPoint trong ngân hàng thực hành. */
@Entity
@Table(name = "practical_tasks")
@Getter
@Setter
@NoArgsConstructor
public class PracticalTask {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject;

    @Column(nullable = false)
    private String title;

    /** Mô tả ngắn. */
    @Column(columnDefinition = "TEXT")
    private String description;

    /** Đề bài / hướng dẫn dạng văn bản (hiển thị trực tiếp trong phòng thi). */
    @Column(columnDefinition = "TEXT")
    private String instructionText;

    /** Đường dẫn lưu file đề bài (.pdf / .docx / .txt). */
    private String instructionFile;
    private String instructionFileName;

    /** Đường dẫn lưu file mẫu (.docx / .xlsx / .pptx) cho học viên tải về làm bài. */
    private String templateFile;
    private String templateFileName;

    /** Thời gian gợi ý (phút). */
    @Column(nullable = false)
    private Integer duration = 30;

    @Column(nullable = false)
    private Double maxScore = 100.0;

    private Long createdBy;

    private String createdByName;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    private LocalDateTime updatedAt;

    @Column(nullable = false, length = 20)
    private String status = CertConstants.CONTENT_ACTIVE;

    @OneToMany(mappedBy = "practicalTask", cascade = CascadeType.ALL, orphanRemoval = true, fetch = FetchType.EAGER)
    @OrderBy("orderIndex ASC")
    private List<GradingCriteria> criteria = new ArrayList<>();

    public String getStatusLabel() {
        return CertConstants.label(CertConstants.CONTENT_STATUSES, status);
    }

    public double getCriteriaTotal() {
        double sum = 0;
        for (GradingCriteria c : criteria) sum += c.getScore() != null ? c.getScore() : 0;
        return sum;
    }

    public void addCriteria(GradingCriteria c) {
        c.setPracticalTask(this);
        criteria.add(c);
    }
}
