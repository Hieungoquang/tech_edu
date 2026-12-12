package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyMapping;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompetencyMappingRepository extends JpaRepository<CompetencyMapping, Long> {
    List<CompetencyMapping> findByTargetTypeAndTargetId(String targetType, Long targetId);
    List<CompetencyMapping> findByCompetencyId(Long competencyId);
    Optional<CompetencyMapping> findFirstByCompetencyIdAndTargetTypeAndTargetId(Long competencyId, String targetType, Long targetId);
}
