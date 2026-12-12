package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingProgressRepository extends JpaRepository<CodingProgress, Long> {
    Optional<CodingProgress> findByUserIdAndProblemId(Long userId, Long problemId);
    Optional<CodingProgress> findByUserIdAndProblemIdAndLanguageCode(Long userId, Long problemId, String languageCode);
    List<CodingProgress> findByUserId(Long userId);
    List<CodingProgress> findByUserIdAndLanguageCode(Long userId, String languageCode);
    long countByUserIdAndStatus(Long userId, String status);
    void deleteByProblemId(Long problemId);
}
