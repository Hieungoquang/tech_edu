package com.ngoquanghieu.itlearning.practice.repository;

import com.ngoquanghieu.itlearning.practice.entity.GradingResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.Optional;
import java.util.List;

@Repository
public interface GradingResultRepository extends JpaRepository<GradingResult, Long> {
    Optional<GradingResult> findBySubmissionId(Long submissionId);
    List<GradingResult> findByUserIdAndLessonIdOrderByGradedAtDesc(Long userId, Long lessonId);
    List<GradingResult> findByUserIdOrderByGradedAtDesc(Long userId);
}
