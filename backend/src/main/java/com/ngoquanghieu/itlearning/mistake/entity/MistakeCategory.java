package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

@Entity
@Table(name = "mistake_categories")
@Data
@NoArgsConstructor
public class MistakeCategory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false, unique = true, length = 60)
    private String code;

    @Column(nullable = false, length = 150)
    private String name;

    /** THEORY, OFFICE_WORD, OFFICE_EXCEL, OFFICE_POWERPOINT, CODING */
    @Column(nullable = false, length = 30)
    private String domain;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "default_competency_code", length = 80)
    private String defaultCompetencyCode;

    @Column(name = "display_order")
    private Integer displayOrder = 1;

    private Boolean active = true;
}
