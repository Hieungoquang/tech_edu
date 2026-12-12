package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeReviewSession;

import java.util.List;

public interface MistakeReviewSessionRepository extends JpaRepository<MistakeReviewSession, Long> {
    List<MistakeReviewSession> findByUserIdOrderByStartedAtDesc(Long userId);
}
