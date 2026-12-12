package com.ngoquanghieu.itlearning.course.repository;

import com.ngoquanghieu.itlearning.course.entity.Lesson;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LessonRepository extends JpaRepository<Lesson, Long> {
    List<Lesson> findByCourseId(Long courseId);

    @Query("SELECT l FROM Lesson l WHERE l.courseId = :courseId ORDER BY l.orderIndex ASC, l.id ASC")
    List<Lesson> findByCourseIdOrderByOrderIndex(@Param("courseId") Long courseId);

    List<Lesson> findByIsPublishedTrue();
    long countByCourseId(Long courseId);
}
