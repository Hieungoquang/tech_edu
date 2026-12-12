package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeOccurrence;

import java.util.List;
import java.util.Optional;

public interface MistakeOccurrenceRepository extends JpaRepository<MistakeOccurrence, Long> {
    Optional<MistakeOccurrence> findByUserIdAndSourceTypeAndSourceRefIdAndMistakeId(
            Long userId, String sourceType, Long sourceRefId, Long mistakeId);
    List<MistakeOccurrence> findByUserIdAndSourceTypeAndSourceRefId(Long userId, String sourceType, Long sourceRefId);
    List<MistakeOccurrence> findByMistakeIdOrderByOccurredAtDesc(Long mistakeId);
}
