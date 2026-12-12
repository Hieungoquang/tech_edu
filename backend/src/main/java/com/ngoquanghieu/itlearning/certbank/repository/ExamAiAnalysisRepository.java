package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.ExamAiAnalysis;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExamAiAnalysisRepository extends JpaRepository<ExamAiAnalysis, Long> {
    Optional<ExamAiAnalysis> findByAttemptId(Long attemptId);
    List<ExamAiAnalysis> findByStudentIdOrderByCreatedAtDesc(Long studentId);
    void deleteByExamId(Long examId);
}
