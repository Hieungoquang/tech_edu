package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingProblemRepository extends JpaRepository<CodingProblem, Long> {
    Optional<CodingProblem> findByCodeIgnoreCase(String code);
    boolean existsByCodeIgnoreCase(String code);
    List<CodingProblem> findByStatusOrderByDisplayOrderAscIdAsc(String status);
    List<CodingProblem> findAllByOrderByIdDesc();
    List<CodingProblem> findByCreatedByOrderByIdDesc(Long createdBy);
    long countByStatus(String status);
}
