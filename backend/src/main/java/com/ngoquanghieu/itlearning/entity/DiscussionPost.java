package com.ngoquanghieu.itlearning.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "discussion_posts")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DiscussionPost {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(nullable = true)
    private String category = "Excel"; // VD: Excel, Word, PowerPoint, CNTT...

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = true)
    private String authorName;

    @Column(nullable = true)
    private String authorRole = "STUDENT";

    @Column(nullable = false)
    private Integer voteCount = 0;

    @Column(nullable = false)
    private Integer commentCount = 0;

    @Column(nullable = false)
    private Boolean isHidden = false; // true = Ẩn bởi Admin, false = Hiển thị

    @Column(nullable = false)
    private Boolean isPinned = false; // true = Ghim lên đầu

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(nullable = false)
    private LocalDateTime updatedAt = LocalDateTime.now();
}
