package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.Rubric;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;

@Repository
public interface RubricRepository extends JpaRepository<Rubric, Long> {
    Optional<Rubric> findByLessonId(Long lessonId);
}
