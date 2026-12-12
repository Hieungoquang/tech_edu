package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPath;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface LearningPathRepository extends JpaRepository<LearningPath, Long> {
    Optional<LearningPath> findFirstByUserIdOrderByUpdatedAtDesc(Long userId);
    List<LearningPath> findByUserIdOrderByUpdatedAtDesc(Long userId);
    List<LearningPath> findAllByOrderByUpdatedAtDesc();
}
