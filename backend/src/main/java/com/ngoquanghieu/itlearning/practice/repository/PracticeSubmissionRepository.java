package com.ngoquanghieu.itlearning.practice.repository;

import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface PracticeSubmissionRepository extends JpaRepository<PracticeSubmission, Long> {
    List<PracticeSubmission> findByUserIdAndLessonIdOrderBySubmittedAtDesc(Long userId, Long lessonId);
    List<PracticeSubmission> findByLessonIdOrderBySubmittedAtDesc(Long lessonId);
    List<PracticeSubmission> findByUserIdOrderBySubmittedAtDesc(Long userId);
}
