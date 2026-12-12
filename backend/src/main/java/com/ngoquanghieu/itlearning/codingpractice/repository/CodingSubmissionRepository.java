package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CodingSubmissionRepository extends JpaRepository<CodingSubmission, Long> {
    List<CodingSubmission> findByUserIdAndProblemIdAndRunTypeOrderByCreatedAtDesc(Long userId, Long problemId, String runType);
    List<CodingSubmission> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<CodingSubmission> findByProblemIdOrderByCreatedAtDesc(Long problemId);
    long countByProblemIdAndRunType(Long problemId, String runType);
    void deleteByProblemId(Long problemId);
}
