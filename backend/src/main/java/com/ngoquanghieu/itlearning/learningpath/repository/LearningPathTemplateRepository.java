package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningPathTemplateRepository extends JpaRepository<LearningPathTemplate, Long> {
    List<LearningPathTemplate> findByIsActiveTrueOrderByUpdatedAtDesc();
    List<LearningPathTemplate> findAllByOrderByUpdatedAtDesc();
    Optional<LearningPathTemplate> findFirstByGoalTypeAndIsActiveTrueOrderByIsDefaultFallbackDescUpdatedAtDesc(String goalType);
}
