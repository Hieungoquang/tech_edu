package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

/** Phương án trả lời của một câu hỏi. */
@Entity
@Table(name = "question_options")
@Getter
@Setter
@NoArgsConstructor
public class QuestionOption {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @ManyToOne(fetch = FetchType.LAZY, optional = false)
    @JoinColumn(name = "question_id", nullable = false)
    @org.hibernate.annotations.OnDelete(action = org.hibernate.annotations.OnDeleteAction.CASCADE)
    private BankQuestion question;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(nullable = false)
    private Boolean isCorrect = false;

    @Column(nullable = false)
    private Integer optionOrder = 0;

    public QuestionOption(String content, boolean isCorrect, int optionOrder) {
        this.content = content;
        this.isCorrect = isCorrect;
        this.optionOrder = optionOrder;
    }

    public String getLetter() {
        return String.valueOf((char) ('A' + (optionOrder != null ? optionOrder : 0)));
    }
}
