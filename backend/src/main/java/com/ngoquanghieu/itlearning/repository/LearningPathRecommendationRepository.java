package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathRecommendation;

import java.util.List;

public interface LearningPathRecommendationRepository extends JpaRepository<LearningPathRecommendation, Long> {
    List<LearningPathRecommendation> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<LearningPathRecommendation> findByPathIdAndStatusOrderByCreatedAtDesc(Long pathId, String status);
}
