package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningGoal;

import java.util.List;
import java.util.Optional;

public interface LearningGoalRepository extends JpaRepository<LearningGoal, Long> {
    Optional<LearningGoal> findFirstByUserIdAndActiveTrueOrderByUpdatedAtDesc(Long userId);
    List<LearningGoal> findByUserIdOrderByUpdatedAtDesc(Long userId);
}
