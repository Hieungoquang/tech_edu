package com.ngoquanghieu.itlearning.AI.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "document_chunks")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class DocumentChunk {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "course_id")
    private Long courseId;

    @Column(name = "lesson_id")
    private Long lessonId;

    @Column(name = "document_id")
    private Long documentId;

    @Column(length = 500)
    private String sourceTitle;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(name = "chunk_index")
    private Integer chunkIndex;

    @Column(name = "page_number")
    private Integer pageNumber;

    /**
     * Vector embedding dạng chuỗi JSON float[] (768 chiều cho Gemini text-embedding-004)
     * Lưu TEXT để tương thích 100% mọi phiên bản PostgreSQL mà không bắt buộc phải cài đặt binary pgvector.
     */
    @Column(columnDefinition = "TEXT", nullable = false)
    private String embeddingJson;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
    }
}
