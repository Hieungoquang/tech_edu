package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeResolutionHistory;

import java.util.List;

public interface MistakeResolutionHistoryRepository extends JpaRepository<MistakeResolutionHistory, Long> {
    List<MistakeResolutionHistory> findByMistakeIdOrderByRecordedAtDesc(Long mistakeId);
}
