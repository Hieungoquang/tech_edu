package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface CertExamRepository extends JpaRepository<CertExam, Long> {
    List<CertExam> findAllByOrderByIdDesc();
    List<CertExam> findByCreatedByOrderByIdDesc(Long createdBy);
    List<CertExam> findByStatusOrderByPublishedAtDesc(String status);
    long countByStatus(String status);
    long countBySubjectId(Long subjectId);
}