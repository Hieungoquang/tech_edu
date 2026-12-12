package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeReviewItem;

import java.util.List;

public interface MistakeReviewItemRepository extends JpaRepository<MistakeReviewItem, Long> {
    List<MistakeReviewItem> findBySessionIdOrderByIdAsc(Long sessionId);
}
