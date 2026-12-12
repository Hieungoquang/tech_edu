package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningPathItemRepository extends JpaRepository<LearningPathItem, Long> {
    List<LearningPathItem> findByPathIdOrderByItemOrderAsc(Long pathId);
    List<LearningPathItem> findByStageIdOrderByItemOrderAsc(Long stageId);
}
