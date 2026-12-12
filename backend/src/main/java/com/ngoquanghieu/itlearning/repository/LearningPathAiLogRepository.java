package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathAiLog;

import java.util.List;

public interface LearningPathAiLogRepository extends JpaRepository<LearningPathAiLog, Long> {
    List<LearningPathAiLog> findTop100ByOrderByCreatedAtDesc();
}
