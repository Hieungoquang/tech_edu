package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewSchedule;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;
import java.util.Optional;

public interface MistakeReviewScheduleRepository extends JpaRepository<MistakeReviewSchedule, Long> {
    Optional<MistakeReviewSchedule> findByMistakeId(Long mistakeId);
    List<MistakeReviewSchedule> findByUserIdAndNextReviewAtLessThanEqualOrderByNextReviewAtAsc(Long userId, LocalDateTime now);
    List<MistakeReviewSchedule> findByUserIdOrderByNextReviewAtAsc(Long userId);
}
