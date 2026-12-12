package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeEvidence;

import java.util.List;

public interface MistakeEvidenceRepository extends JpaRepository<MistakeEvidence, Long> {
    List<MistakeEvidence> findByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
    void deleteByOccurrenceId(Long occurrenceId);
}
