package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningPathProgressRepository extends JpaRepository<LearningPathProgress, Long> {
    List<LearningPathProgress> findByUserIdOrderByRecordedAtDesc(Long userId);
    List<LearningPathProgress> findByUserIdAndCompletedTrue(Long userId);
    Optional<LearningPathProgress> findFirstByUserIdAndItemTypeAndReferenceId(Long userId, String itemType, Long referenceId);
}
