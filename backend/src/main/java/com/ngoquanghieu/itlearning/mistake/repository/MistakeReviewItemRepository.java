package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeReviewItem;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeReviewItemRepository extends JpaRepository<MistakeReviewItem, Long> {
    List<MistakeReviewItem> findBySessionIdOrderByIdAsc(Long sessionId);
}
