package com.ngoquanghieu.itlearning.classroom.repository;

import com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassroomSubmissionRepository extends JpaRepository<ClassroomSubmission, Long> {
    List<ClassroomSubmission> findByAssignmentIdOrderBySubmittedAtDesc(Long assignmentId);
    List<ClassroomSubmission> findByClassroomIdOrderBySubmittedAtDesc(Long classroomId);
    Optional<ClassroomSubmission> findByAssignmentIdAndUserId(Long assignmentId, Long userId);
    long countByAssignmentId(Long assignmentId);
}
