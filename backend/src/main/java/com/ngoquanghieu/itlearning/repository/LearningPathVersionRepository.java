package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.entity.LearningPathVersion;

import java.util.List;

public interface LearningPathVersionRepository extends JpaRepository<LearningPathVersion, Long> {
    List<LearningPathVersion> findByPathIdOrderByVersionNumberDesc(Long pathId);
}
