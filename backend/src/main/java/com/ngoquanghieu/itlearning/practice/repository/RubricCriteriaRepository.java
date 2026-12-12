package com.ngoquanghieu.itlearning.practice.repository;

import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface RubricCriteriaRepository extends JpaRepository<RubricCriteria, Long> {
    List<RubricCriteria> findByRubricIdOrderByOrderIndexAsc(Long rubricId);
    void deleteByRubricId(Long rubricId);
}
