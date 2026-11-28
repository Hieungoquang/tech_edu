package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface TaskSubmissionRepository extends JpaRepository<TaskSubmission, Long> {
    List<TaskSubmission> findByAttemptIdOrderByIdAsc(Long attemptId);
    Optional<TaskSubmission> findByAttemptIdAndTaskId(Long attemptId, Long taskId);
    boolean existsByTaskId(Long taskId);
    List<TaskSubmission> findByTaskId(Long taskId);
    void deleteByTaskId(Long taskId);
}