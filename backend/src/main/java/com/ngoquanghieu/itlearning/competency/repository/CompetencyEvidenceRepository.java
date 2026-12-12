package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompetencyEvidenceRepository extends JpaRepository<CompetencyEvidence, Long> {
    List<CompetencyEvidence> findByUserIdAndCompetencyIdOrderByRecordedAtDesc(Long userId, Long competencyId);
    List<CompetencyEvidence> findByUserIdOrderByRecordedAtDesc(Long userId);
    Optional<CompetencyEvidence> findByUserIdAndCompetencyIdAndSourceTypeAndSourceRefId(
            Long userId, Long competencyId, String sourceType, Long sourceRefId);
}
