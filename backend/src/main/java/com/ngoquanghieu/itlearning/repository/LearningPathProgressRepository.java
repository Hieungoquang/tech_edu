package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathProgress;

import java.util.List;
import java.util.Optional;

public interface LearningPathProgressRepository extends JpaRepository<LearningPathProgress, Long> {
    List<LearningPathProgress> findByUserIdOrderByRecordedAtDesc(Long userId);
    List<LearningPathProgress> findByUserIdAndCompletedTrue(Long userId);
    Optional<LearningPathProgress> findFirstByUserIdAndItemTypeAndReferenceId(Long userId, String itemType, Long referenceId);
}
