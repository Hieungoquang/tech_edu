package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoreHistory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.time.LocalDateTime;
import java.util.List;

public interface CompetencyScoreHistoryRepository extends JpaRepository<CompetencyScoreHistory, Long> {
    List<CompetencyScoreHistory> findByUserIdOrderByRecordedAtAsc(Long userId);
    List<CompetencyScoreHistory> findByUserIdAndCompetencyIdOrderByRecordedAtAsc(Long userId, Long competencyId);
    List<CompetencyScoreHistory> findByUserIdAndRecordedAtBetweenOrderByRecordedAtAsc(Long userId, LocalDateTime from, LocalDateTime to);
}
