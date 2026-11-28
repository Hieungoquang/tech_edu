package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface GradingCriteriaRepository extends JpaRepository<GradingCriteria, Long> {
    List<GradingCriteria> findByPracticalTaskIdOrderByOrderIndexAsc(Long practicalTaskId);
}