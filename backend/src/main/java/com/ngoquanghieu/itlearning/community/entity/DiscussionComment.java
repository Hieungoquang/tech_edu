package com.ngoquanghieu.itlearning.community.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "discussion_comments")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DiscussionComment {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long postId;

    @Column(name = "parent_id", nullable = true)
    private Long parentId;

    @Column(nullable = false)
    private Long userId;

    @Column(nullable = true)
    private String authorName;

    @Column(nullable = true)
    private String authorRole = "STUDENT";

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @Column(name = "updated_at", nullable = true)
    private LocalDateTime updatedAt;

    @Column(name = "is_hidden", nullable = true)
    private Boolean isHidden = false;

    @Column(name = "moderation_reason", length = 500, nullable = true)
    private String moderationReason;
}
