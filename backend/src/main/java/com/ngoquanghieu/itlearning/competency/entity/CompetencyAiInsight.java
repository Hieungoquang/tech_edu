package com.ngoquanghieu.itlearning.competency.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "competency_ai_insights")
@Data
@NoArgsConstructor
public class CompetencyAiInsight {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "group_code", length = 50)
    private String groupCode;

    @Column(name = "profile_version_hash", length = 120)
    private String profileVersionHash;

    @Column(name = "summary_text", columnDefinition = "TEXT")
    private String summaryText;

    @Column(name = "strengths_json", columnDefinition = "TEXT")
    private String strengthsJson;

    @Column(name = "weaknesses_json", columnDefinition = "TEXT")
    private String weaknessesJson;

    @Column(name = "recommendations_json", columnDefinition = "TEXT")
    private String recommendationsJson;

    @Column(name = "rag_sources_count")
    private Integer ragSourcesCount = 0;

    @Column(name = "is_fallback")
    private Boolean isFallback = false;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
