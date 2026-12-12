package com.ngoquanghieu.itlearning.gamification.entity;

import jakarta.persistence.*;
import lombok.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "user_badges", uniqueConstraints = {
    @UniqueConstraint(columnNames = {"user_id", "badge_code"})
})
@Data
@NoArgsConstructor
@AllArgsConstructor
public class UserBadge {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "badge_code", nullable = false, length = 80)
    private String badgeCode;

    @Column(name = "badge_name", nullable = false)
    private String badgeName;

    @Column(name = "badge_description", columnDefinition = "TEXT")
    private String badgeDescription;

    @Column(name = "badge_icon", length = 10)
    private String badgeIcon;

    @Column(name = "badge_color", length = 20)
    private String badgeColor;

    @Column(name = "badge_category", length = 50)
    private String badgeCategory;

    @Column(name = "xp_reward", nullable = false)
    private Integer xpReward = 0;

    @Column(name = "earned_at", nullable = false)
    private LocalDateTime earnedAt = LocalDateTime.now();

    @PrePersist
    public void prePersist() {
        if (this.earnedAt == null) {
            this.earnedAt = LocalDateTime.now();
        }
        if (this.xpReward == null) {
            this.xpReward = 0;
        }
    }
}
