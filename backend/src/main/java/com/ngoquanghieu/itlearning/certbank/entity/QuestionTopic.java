package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** Chủ đề câu hỏi thuộc một môn học (vd: Định dạng văn bản, Font, Paragraph...). Bảng categories theo đặc tả. */
@Entity
@Table(name = "question_topics",
        uniqueConstraints = @UniqueConstraint(columnNames = {"subject_id", "name"}))
@Getter
@Setter
@NoArgsConstructor
public class QuestionTopic {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.EAGER, optional = false)
    @JoinColumn(name = "subject_id", nullable = false)
    private Subject subject;

    @Column(nullable = false)
    private String name;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public QuestionTopic(Subject subject, String name) {
        this.subject = subject;
        this.name = name;
    }
}
