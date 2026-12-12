package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface StudentAnswerRepository extends JpaRepository<StudentAnswer, Long> {
    List<StudentAnswer> findByAttemptIdOrderByOrderIndexAsc(Long attemptId);
    boolean existsByQuestionId(Long questionId);
    void deleteByQuestionId(Long questionId);

    @Query("""
        SELECT sa FROM StudentAnswer sa
        JOIN FETCH sa.attempt a
        JOIN FETCH sa.question q
        WHERE a.studentId = :studentId
          AND a.submittedAt IS NOT NULL
          AND (sa.isCorrect IS NULL OR sa.isCorrect = false)
        ORDER BY a.submittedAt DESC, sa.id DESC
    """)
    List<StudentAnswer> findWrongAnswersByStudentId(@Param("studentId") Long studentId);
}