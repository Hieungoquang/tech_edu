package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeAiExplanation;

import java.util.Optional;

public interface MistakeAiExplanationRepository extends JpaRepository<MistakeAiExplanation, Long> {
    Optional<MistakeAiExplanation> findFirstByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
}
