package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewSession;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeReviewSessionRepository extends JpaRepository<MistakeReviewSession, Long> {
    List<MistakeReviewSession> findByUserIdOrderByStartedAtDesc(Long userId);
}
