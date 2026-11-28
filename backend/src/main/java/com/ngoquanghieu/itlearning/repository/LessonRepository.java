package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LessonRepository extends JpaRepository<Lesson, Long> {
    List<Lesson> findByCourseId(Long courseId);
    List<Lesson> findByCourseIdOrderByOrderIndex(Long courseId);
    List<Lesson> findByIsPublishedTrue();
    long countByCourseId(Long courseId);
}
