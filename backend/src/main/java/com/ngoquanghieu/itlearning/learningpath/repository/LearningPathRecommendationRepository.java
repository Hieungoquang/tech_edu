package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningPathRecommendationRepository extends JpaRepository<LearningPathRecommendation, Long> {
    List<LearningPathRecommendation> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<LearningPathRecommendation> findByPathIdAndStatusOrderByCreatedAtDesc(Long pathId, String status);
}
