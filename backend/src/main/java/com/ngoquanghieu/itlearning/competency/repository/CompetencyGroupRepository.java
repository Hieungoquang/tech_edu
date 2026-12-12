package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyGroup;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompetencyGroupRepository extends JpaRepository<CompetencyGroup, Long> {
    List<CompetencyGroup> findAllByOrderByDisplayOrderAscIdAsc();
    List<CompetencyGroup> findByActiveTrueOrderByDisplayOrderAscIdAsc();
    Optional<CompetencyGroup> findByCode(String code);
}
