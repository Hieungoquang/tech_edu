package com.ngoquanghieu.itlearning.exam.repository;

import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface MockExamRepository extends JpaRepository<MockExam, Long> {
    List<MockExam> findByIsActiveTrueOrderByCreatedAtDesc();
    List<MockExam> findByIsActiveAndStatusOrderByCreatedAtDesc(Boolean isActive, String status);
    List<MockExam> findAllByOrderByCreatedAtDesc();
    List<MockExam> findByCreatedByAndCreatedByRole(String createdBy, String role);
}
