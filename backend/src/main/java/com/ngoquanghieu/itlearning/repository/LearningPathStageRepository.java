package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathStage;

import java.util.List;

public interface LearningPathStageRepository extends JpaRepository<LearningPathStage, Long> {
    List<LearningPathStage> findByPathIdOrderByStageOrderAsc(Long pathId);
}
