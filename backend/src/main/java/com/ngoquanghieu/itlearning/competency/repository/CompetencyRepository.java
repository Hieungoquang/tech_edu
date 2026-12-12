package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.Competency;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CompetencyRepository extends JpaRepository<Competency, Long> {
    List<Competency> findAllByOrderByDisplayOrderAscIdAsc();
    List<Competency> findByGroupIdOrderByDisplayOrderAscIdAsc(Long groupId);
    List<Competency> findByParentIdOrderByDisplayOrderAscIdAsc(Long parentId);
    List<Competency> findByParentIdIsNullAndActiveTrueOrderByDisplayOrderAscIdAsc();
    Optional<Competency> findByCode(String code);
}
