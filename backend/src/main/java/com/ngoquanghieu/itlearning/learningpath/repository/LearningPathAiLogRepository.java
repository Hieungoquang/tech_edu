package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathAiLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningPathAiLogRepository extends JpaRepository<LearningPathAiLog, Long> {
    List<LearningPathAiLog> findTop100ByOrderByCreatedAtDesc();
}
