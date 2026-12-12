package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmissionResult;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CodingSubmissionResultRepository extends JpaRepository<CodingSubmissionResult, Long> {
    List<CodingSubmissionResult> findBySubmissionIdOrderByOrderIndexAscIdAsc(Long submissionId);
}
