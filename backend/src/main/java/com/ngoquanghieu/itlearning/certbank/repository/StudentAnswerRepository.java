package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface StudentAnswerRepository extends JpaRepository<StudentAnswer, Long> {
    List<StudentAnswer> findByAttemptIdOrderByOrderIndexAsc(Long attemptId);
    boolean existsByQuestionId(Long questionId);
    void deleteByQuestionId(Long questionId);
}