package com.ngoquanghieu.itlearning.classroom.repository;

import com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClassroomQuestionRepository extends JpaRepository<ClassroomQuestion, Long> {
    List<ClassroomQuestion> findByClassroomIdOrderByCreatedAtDesc(Long classroomId);
    long countByClassroomId(Long classroomId);
}
