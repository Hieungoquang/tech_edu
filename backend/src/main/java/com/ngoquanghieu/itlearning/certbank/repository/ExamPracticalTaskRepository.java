package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface ExamPracticalTaskRepository extends JpaRepository<ExamPracticalTask, Long> {
    List<ExamPracticalTask> findByExamIdOrderByOrderIndexAsc(Long examId);
    boolean existsByTaskId(Long taskId);
    boolean existsByExamIdAndTaskId(Long examId, Long taskId);
    void deleteByExamIdAndTaskId(Long examId, Long taskId);
    void deleteByTaskId(Long taskId);
}