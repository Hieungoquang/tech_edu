package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.ExamResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface ExamResultRepository extends JpaRepository<ExamResult, Long> {
    List<ExamResult> findByUserIdOrderByCompletedAtDesc(Long userId);
    List<ExamResult> findByUserId(Long userId);
    List<ExamResult> findByExamId(Long examId);
    long countByExamId(Long examId);
    List<ExamResult> findTop10ByOrderByCompletedAtDesc();
}
