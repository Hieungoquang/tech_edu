package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathTemplate;

import java.util.List;
import java.util.Optional;

public interface LearningPathTemplateRepository extends JpaRepository<LearningPathTemplate, Long> {
    List<LearningPathTemplate> findByIsActiveTrueOrderByUpdatedAtDesc();
    List<LearningPathTemplate> findAllByOrderByUpdatedAtDesc();
    Optional<LearningPathTemplate> findFirstByGoalTypeAndIsActiveTrueOrderByIsDefaultFallbackDescUpdatedAtDesc(String goalType);
}
