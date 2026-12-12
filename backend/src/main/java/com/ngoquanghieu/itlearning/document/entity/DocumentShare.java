package com.ngoquanghieu.itlearning.document.entity;

import jakarta.persistence.*;
import lombok.*;

import java.time.LocalDateTime;

@Entity
@Table(name = "document_shares", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"document_id", "shared_with_user_id"})
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class DocumentShare {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "document_id", nullable = false)
    private Long documentId;

    @Column(name = "shared_with_user_id", nullable = false)
    private Long sharedWithUserId;

    @Column(nullable = false, length = 20)
    private String permission = "VIEW";

    @Column(name = "shared_at", nullable = false)
    private LocalDateTime sharedAt;

    @PrePersist
    public void prePersist() {
        if (this.sharedAt == null) this.sharedAt = LocalDateTime.now();
        if (this.permission == null) this.permission = "VIEW";
    }
}
