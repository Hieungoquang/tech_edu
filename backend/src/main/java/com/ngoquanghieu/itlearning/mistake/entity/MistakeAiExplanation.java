package com.ngoquanghieu.itlearning.mistake.entity;

import jakarta.persistence.*;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "mistake_ai_explanations")
@Data
@NoArgsConstructor
public class MistakeAiExplanation {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "mistake_id", nullable = false)
    private Long mistakeId;

    @Column(name = "summary_text", columnDefinition = "TEXT")
    private String summaryText;

    @Column(name = "verified_cause", columnDefinition = "TEXT")
    private String verifiedCause;

    @Column(name = "ai_hypothesis", columnDefinition = "TEXT")
    private String aiHypothesis;

    @Column(name = "knowledge_to_reinforce", columnDefinition = "TEXT")
    private String knowledgeToReinforce;

    @Column(name = "remediation_guide", columnDefinition = "TEXT")
    private String remediationGuide;

    @Column(name = "example_text", columnDefinition = "TEXT")
    private String exampleText;

    @Column(name = "related_lessons_json", columnDefinition = "TEXT")
    private String relatedLessonsJson;

    @Column(name = "related_practices_json", columnDefinition = "TEXT")
    private String relatedPracticesJson;

    @Column(name = "rag_sources_count")
    private Integer ragSourcesCount = 0;

    @Column(name = "evidence_sufficient")
    private Boolean evidenceSufficient = true;

    @Column(name = "is_fallback")
    private Boolean isFallback = false;

    @Column(name = "created_at")
    private LocalDateTime createdAt = LocalDateTime.now();
}
