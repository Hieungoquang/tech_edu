package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeRecommendation;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeRecommendationRepository extends JpaRepository<MistakeRecommendation, Long> {
    List<MistakeRecommendation> findByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
    List<MistakeRecommendation> findByUserIdOrderByCreatedAtDesc(Long userId);
}
