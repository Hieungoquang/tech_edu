package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathItem;

import java.util.List;

public interface LearningPathItemRepository extends JpaRepository<LearningPathItem, Long> {
    List<LearningPathItem> findByPathIdOrderByItemOrderAsc(Long pathId);
    List<LearningPathItem> findByStageIdOrderByItemOrderAsc(Long stageId);
}
