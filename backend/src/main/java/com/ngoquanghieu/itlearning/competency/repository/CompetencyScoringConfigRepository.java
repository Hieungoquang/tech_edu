package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoringConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompetencyScoringConfigRepository extends JpaRepository<CompetencyScoringConfig, Long> {
    Optional<CompetencyScoringConfig> findFirstByGroupIdIsNullAndActiveTrueOrderByVersionNumberDesc();
    Optional<CompetencyScoringConfig> findFirstByGroupIdAndActiveTrueOrderByVersionNumberDesc(Long groupId);
    List<CompetencyScoringConfig> findAllByOrderByCreatedAtDesc();
}
