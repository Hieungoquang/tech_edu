package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblemLanguage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingProblemLanguageRepository extends JpaRepository<CodingProblemLanguage, Long> {
    List<CodingProblemLanguage> findByProblemId(Long problemId);
    Optional<CodingProblemLanguage> findByProblemIdAndLanguageId(Long problemId, Long languageId);
}
