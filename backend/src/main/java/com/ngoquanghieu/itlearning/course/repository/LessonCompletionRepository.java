package com.ngoquanghieu.itlearning.course.repository;

import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;
import java.util.Optional;

@Repository
public interface LessonCompletionRepository extends JpaRepository<LessonCompletion, Long> {
    List<LessonCompletion> findByUserId(Long userId);
    List<LessonCompletion> findByUserIdAndCourseId(Long userId, Long courseId);
    List<LessonCompletion> findByCourseId(Long courseId);
    Optional<LessonCompletion> findByUserIdAndLessonId(Long userId, Long lessonId);
    boolean existsByUserIdAndLessonId(Long userId, Long lessonId);
    void deleteByUserIdAndCourseId(Long userId, Long courseId);
    long countByCourseId(Long courseId);
}
