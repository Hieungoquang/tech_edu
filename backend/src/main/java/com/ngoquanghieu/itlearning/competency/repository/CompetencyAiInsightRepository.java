package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.CompetencyAiInsight;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface CompetencyAiInsightRepository extends JpaRepository<CompetencyAiInsight, Long> {
    Optional<CompetencyAiInsight> findFirstByUserIdAndGroupCodeAndProfileVersionHashOrderByCreatedAtDesc(
            Long userId, String groupCode, String profileVersionHash);
}
