package com.ngoquanghieu.itlearning.classroom.repository;

import com.ngoquanghieu.itlearning.classroom.entity.ClassroomFeedback;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface ClassroomFeedbackRepository extends JpaRepository<ClassroomFeedback, Long> {
    List<ClassroomFeedback> findByClassroomIdOrderByCreatedAtDesc(Long classroomId);
    Optional<ClassroomFeedback> findByClassroomIdAndUserId(Long classroomId, Long userId);
    long countByClassroomId(Long classroomId);
}
