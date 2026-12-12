package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyScore;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface StudentCompetencyScoreRepository extends JpaRepository<StudentCompetencyScore, Long> {
    List<StudentCompetencyScore> findByUserId(Long userId);
    Optional<StudentCompetencyScore> findByUserIdAndCompetencyId(Long userId, Long competencyId);
    long countByCompetencyId(Long competencyId);
}
