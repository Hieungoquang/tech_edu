package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeResolutionHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeResolutionHistoryRepository extends JpaRepository<MistakeResolutionHistory, Long> {
    List<MistakeResolutionHistory> findByMistakeIdOrderByRecordedAtDesc(Long mistakeId);
}
