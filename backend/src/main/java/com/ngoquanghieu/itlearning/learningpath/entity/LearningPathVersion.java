package com.ngoquanghieu.itlearning.learningpath.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "learning_path_versions")
@Data
@NoArgsConstructor
public class LearningPathVersion {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "path_id", nullable = false)
    private Long pathId;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "version_number")
    private Integer versionNumber = 1;

    @Column(name = "source_type", length = 30)
    private String sourceType;

    @Column(name = "snapshot_json", columnDefinition = "TEXT")
    private String snapshotJson;

    @Column(name = "change_reason", columnDefinition = "TEXT")
    private String changeReason;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
