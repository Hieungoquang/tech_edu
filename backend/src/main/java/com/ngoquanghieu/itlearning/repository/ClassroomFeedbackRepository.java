package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.ClassroomFeedback;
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
