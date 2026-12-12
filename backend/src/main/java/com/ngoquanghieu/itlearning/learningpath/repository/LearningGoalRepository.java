package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningGoal;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningGoalRepository extends JpaRepository<LearningGoal, Long> {
    Optional<LearningGoal> findFirstByUserIdAndActiveTrueOrderByUpdatedAtDesc(Long userId);
    List<LearningGoal> findByUserIdOrderByUpdatedAtDesc(Long userId);
}
