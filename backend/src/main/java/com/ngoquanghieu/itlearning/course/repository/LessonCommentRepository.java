package com.ngoquanghieu.itlearning.course.repository;

import com.ngoquanghieu.itlearning.course.entity.LessonComment;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface LessonCommentRepository extends JpaRepository<LessonComment, Long> {

    List<LessonComment> findByLessonIdAndParentIdIsNullOrderByCreatedAtDesc(Long lessonId);

    List<LessonComment> findByLessonIdAndParentIdIsNullOrderByCreatedAtAsc(Long lessonId);

    List<LessonComment> findByLessonIdAndParentIdIsNotNullOrderByCreatedAtAsc(Long lessonId);

    List<LessonComment> findByParentIdOrderByCreatedAtAsc(Long parentId);

    long countByLessonId(Long lessonId);

    void deleteByParentId(Long parentId);

    void deleteByLessonId(Long lessonId);
}
