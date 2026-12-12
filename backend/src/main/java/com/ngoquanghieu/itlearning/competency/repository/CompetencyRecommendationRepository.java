package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CompetencyRecommendationRepository extends JpaRepository<CompetencyRecommendation, Long> {
    List<CompetencyRecommendation> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<CompetencyRecommendation> findByUserIdAndCompetencyIdOrderByCreatedAtDesc(Long userId, Long competencyId);
}
