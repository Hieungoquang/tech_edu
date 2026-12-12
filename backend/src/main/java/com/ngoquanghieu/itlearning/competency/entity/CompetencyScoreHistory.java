package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.math.BigDecimal;
import java.time.LocalDateTime;

@Entity
@Table(name = "competency_score_history")
@Data
@NoArgsConstructor
public class CompetencyScoreHistory {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "competency_id", nullable = false)
    private Long competencyId;

    @Column(precision = 5, scale = 2)
    private BigDecimal score;

    @Column(length = 30)
    private String level;

    @Column(name = "evidence_count")
    private Integer evidenceCount = 0;

    @Column(name = "data_sufficiency", length = 24)
    private String dataSufficiency;

    @Column(name = "source_summary", length = 255)
    private String sourceSummary;

    @Column(name = "config_version")
    private Integer configVersion = 1;

    @Column(name = "recorded_at")
    private LocalDateTime recordedAt = LocalDateTime.now();
}
