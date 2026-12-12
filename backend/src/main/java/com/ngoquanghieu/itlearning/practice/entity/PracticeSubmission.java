package com.ngoquanghieu.itlearning.practice.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "practice_submissions")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class PracticeSubmission {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = false)
    private Long lessonId;

    @Column(nullable = false)
    private String originalFileName;

    @Column(nullable = true)
    private String storedFilePath;

    @Column(nullable = false)
    private String fileType; // WORD, EXCEL, POWERPOINT, OTHER

    @Column(nullable = false)
    private Double totalScore = 0.0;

    @Column(nullable = false)
    private Boolean isPassed = false;

    @Column(nullable = false)
    private LocalDateTime submittedAt = LocalDateTime.now();
}
