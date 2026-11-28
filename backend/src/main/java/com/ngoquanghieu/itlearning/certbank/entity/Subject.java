package com.ngoquanghieu.itlearning.certbank.entity;

import jakarta.persistence.*;
import lombok.Getter;
import lombok.NoArgsConstructor;
import lombok.Setter;

import java.time.LocalDateTime;

/** Môn học: Microsoft Word / Excel / PowerPoint ... */
@Entity
@Table(name = "subjects")
@Getter
@Setter
@NoArgsConstructor
public class Subject {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    /** Mã môn: WORD, EXCEL, POWERPOINT (dùng để chọn bộ chấm tự động). */
    @Column(nullable = false, unique = true, length = 50)
    private String code;

    @Column(nullable = false)
    private String name;

    @Column(length = 100)
    private String icon;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    public Subject(String code, String name, String icon, String description) {
        this.code = code;
        this.name = name;
        this.icon = icon;
        this.description = description;
    }
}
