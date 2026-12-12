package com.ngoquanghieu.itlearning.classroom.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "classroom_materials", indexes = {
        @Index(name = "idx_cls_mat_classroom", columnList = "classroom_id")
})
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ClassroomMaterial {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "classroom_id", nullable = false)
    private Long classroomId;

    @Column(nullable = false, length = 300)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(name = "file_url", nullable = false, length = 1000)
    private String fileUrl;

    @Column(name = "file_name", length = 500)
    private String fileName;

    /**
     * Loại tài liệu: SLIDE, PDF, WORD, EXCEL, SOURCE_CODE, DRIVE, VIDEO, AUDIO, OTHER
     */
    @Column(name = "file_type", length = 50)
    @Builder.Default
    private String fileType = "PDF";

    @Column(name = "file_size")
    private Long fileSize;

    @Column(name = "uploaded_by", length = 150)
    private String uploadedBy;

    @Column(name = "created_at", nullable = false)
    @Builder.Default
    private LocalDateTime createdAt = LocalDateTime.now();

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.fileType == null || this.fileType.isBlank()) {
            this.fileType = "OTHER";
        }
    }

    public String getFormattedSize() {
        if (this.fileSize == null || this.fileSize <= 0) {
            return "Liên kết ngoài";
        }
        if (this.fileSize < 1024) {
            return this.fileSize + " B";
        }
        double kb = this.fileSize / 1024.0;
        if (kb < 1024) {
            return String.format("%.1f KB", kb);
        }
        double mb = kb / 1024.0;
        return String.format("%.2f MB", mb);
    }
}
