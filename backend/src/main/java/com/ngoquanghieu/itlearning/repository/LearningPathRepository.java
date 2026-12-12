package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPath;

import java.util.List;
import java.util.Optional;

public interface LearningPathRepository extends JpaRepository<LearningPath, Long> {
    Optional<LearningPath> findFirstByUserIdOrderByUpdatedAtDesc(Long userId);
    List<LearningPath> findByUserIdOrderByUpdatedAtDesc(Long userId);
    List<LearningPath> findAllByOrderByUpdatedAtDesc();
}
