package com.ngoquanghieu.itlearning.gamification.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_xp_logs")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserXpLog {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "xp_amount", nullable = false)
    private Integer xpAmount = 0;

    @Column(name = "action_type", nullable = false, length = 50)
    private String actionType; // LESSON_COMPLETE, EXAM_PASS, BADGE_EARNED, STREAK_BONUS, COMMENT_POST, ENROLLMENT

    @Column(name = "action_description")
    private String actionDescription;

    @Column(name = "reference_id")
    private Long referenceId;

    @Column(name = "created_at", nullable = false)
    private LocalDateTime createdAt = LocalDateTime.now();

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.xpAmount == null) {
            this.xpAmount = 0;
        }
    }
}
