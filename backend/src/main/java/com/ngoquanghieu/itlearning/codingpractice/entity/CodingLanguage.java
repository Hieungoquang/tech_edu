package com.ngoquanghieu.itlearning.codingpractice.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

@Entity
@Table(name = "coding_languages")
@Getter
@Setter
@NoArgsConstructor
public class CodingLanguage {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Mã ngôn ngữ duy nhất: python, java */
    @Column(nullable = false, unique = true, length = 30)
    private String code;

    @Column(nullable = false, length = 80)
    private String name;

    /** Phiên bản môi trường (vd: Python 3.8.1, OpenJDK 13.0.1) */
    @Column(length = 80)
    private String versionLabel;

    /** ID ngôn ngữ tương ứng trong Judge0 CE */
    @Column(nullable = false)
    private Integer judge0LanguageId;

    /** Language id cho Monaco Editor (python, java) */
    @Column(nullable = false, length = 30)
    private String monacoLanguage;

    @Column(length = 16)
    private String fileExtension;

    @Column(columnDefinition = "TEXT")
    private String defaultStarterCode;

    @Column(nullable = false)
    private Boolean isActive = true;

    @Column(nullable = false)
    private Integer displayOrder = 0;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();
}
