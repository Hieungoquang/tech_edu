package com.ngoquanghieu.itlearning.learningpath.repository;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathVersion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface LearningPathVersionRepository extends JpaRepository<LearningPathVersion, Long> {
    List<LearningPathVersion> findByPathIdOrderByVersionNumberDesc(Long pathId);
}
