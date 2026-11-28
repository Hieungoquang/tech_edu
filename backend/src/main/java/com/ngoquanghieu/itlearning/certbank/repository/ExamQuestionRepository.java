package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExamQuestionRepository extends JpaRepository<ExamQuestion, Long> {
    List<ExamQuestion> findByExamIdOrderByOrderIndexAsc(Long examId);
    boolean existsByQuestionId(Long questionId);
    boolean existsByExamIdAndQuestionId(Long examId, Long questionId);
    void deleteByExamIdAndQuestionId(Long examId, Long questionId);
    void deleteByQuestionId(Long questionId);
}