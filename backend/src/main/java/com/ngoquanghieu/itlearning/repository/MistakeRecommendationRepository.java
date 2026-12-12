package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeRecommendation;

import java.util.List;

public interface MistakeRecommendationRepository extends JpaRepository<MistakeRecommendation, Long> {
    List<MistakeRecommendation> findByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
    List<MistakeRecommendation> findByUserIdOrderByCreatedAtDesc(Long userId);
}
