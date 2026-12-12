package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTestCase;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CodingTestCaseRepository extends JpaRepository<CodingTestCase, Long> {
    List<CodingTestCase> findByProblemIdOrderByOrderIndexAscIdAsc(Long problemId);
    List<CodingTestCase> findByProblemIdAndIsPublicTrueOrderByOrderIndexAscIdAsc(Long problemId);
}
