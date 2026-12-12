package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingDraft;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingDraftRepository extends JpaRepository<CodingDraft, Long> {
    Optional<CodingDraft> findByUserIdAndProblemIdAndLanguageId(Long userId, Long problemId, Long languageId);
    List<CodingDraft> findByUserIdAndProblemId(Long userId, Long problemId);
    void deleteByProblemId(Long problemId);
}
