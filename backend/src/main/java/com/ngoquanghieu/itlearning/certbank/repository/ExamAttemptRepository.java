package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface ExamAttemptRepository extends JpaRepository<ExamAttempt, Long> {
    List<ExamAttempt> findByStudentIdOrderByStartedAtDesc(Long studentId);
    List<ExamAttempt> findByExamIdOrderByStartedAtDesc(Long examId);
    List<ExamAttempt> findAllByOrderByStartedAtDesc();
    List<ExamAttempt> findByExamCreatedByOrderByStartedAtDesc(Long createdBy);
    Optional<ExamAttempt> findFirstByExamIdAndStudentIdAndStatusOrderByStartedAtDesc(Long examId, Long studentId, String status);
    long countByExamIdAndStudentId(Long examId, Long studentId);
    long countByExamId(Long examId);
    long countByStatus(String status);
}