package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTemplate;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingTemplateRepository extends JpaRepository<CodingTemplate, Long> {
    List<CodingTemplate> findByProblemId(Long problemId);
    Optional<CodingTemplate> findByProblemIdAndLanguageId(Long problemId, Long languageId);
}
