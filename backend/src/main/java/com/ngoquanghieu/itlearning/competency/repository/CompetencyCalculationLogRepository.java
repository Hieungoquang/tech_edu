package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyCalculationLog;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CompetencyCalculationLogRepository extends JpaRepository<CompetencyCalculationLog, Long> {
    List<CompetencyCalculationLog> findTop100ByOrderByCreatedAtDesc();
}
