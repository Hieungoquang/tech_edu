package com.ngoquanghieu.itlearning.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "courses")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class Course {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private String level; // Cơ bản, Nâng cao, Chuyên sâu

    @Column(nullable = false)
    private String category;

    @Column(nullable = true)
    private String instructor;

    @Column(nullable = false)
    private Integer totalLessons = 0;

    @Column(nullable = false)
    private Double rating = 0.0;

    @Column(nullable = false)
    private Integer enrolledCount = 0;

    @Column(nullable = false)
    private Boolean isActive = true;

    @Column(name = "password", nullable = true)
    private String password;
}
