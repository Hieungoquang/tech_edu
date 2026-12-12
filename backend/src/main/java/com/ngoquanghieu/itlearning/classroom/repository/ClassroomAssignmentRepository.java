package com.ngoquanghieu.itlearning.classroom.repository;

import com.ngoquanghieu.itlearning.classroom.entity.ClassroomAssignment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClassroomAssignmentRepository extends JpaRepository<ClassroomAssignment, Long> {
    List<ClassroomAssignment> findByClassroomIdOrderByCreatedAtDesc(Long classroomId);
    long countByClassroomId(Long classroomId);
}
