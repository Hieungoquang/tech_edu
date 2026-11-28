package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.RubricCriteria;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface RubricCriteriaRepository extends JpaRepository<RubricCriteria, Long> {
    List<RubricCriteria> findByRubricIdOrderByOrderIndexAsc(Long rubricId);
    void deleteByRubricId(Long rubricId);
}
