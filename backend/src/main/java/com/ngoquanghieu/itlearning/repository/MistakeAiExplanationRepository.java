package com.ngoquanghieu.itlearning.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeAiExplanation;

import java.util.Optional;

public interface MistakeAiExplanationRepository extends JpaRepository<MistakeAiExplanation, Long> {
    Optional<MistakeAiExplanation> findFirstByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
}
