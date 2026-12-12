package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathStage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningPathStageRepository extends JpaRepository<LearningPathStage, Long> {
    List<LearningPathStage> findByPathIdOrderByStageOrderAsc(Long pathId);
}
