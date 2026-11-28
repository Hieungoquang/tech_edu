package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface PracticalTaskRepository extends JpaRepository<PracticalTask, Long> {
    List<PracticalTask> findByStatusNotOrderByIdDesc(String status);
    List<PracticalTask> findBySubjectIdAndStatusOrderByIdDesc(Long subjectId, String status);
    long countBySubjectId(Long subjectId);
    long countByStatusNot(String status);
}