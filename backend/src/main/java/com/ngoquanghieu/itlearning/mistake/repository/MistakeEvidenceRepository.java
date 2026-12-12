package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeEvidence;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeEvidenceRepository extends JpaRepository<MistakeEvidence, Long> {
    List<MistakeEvidence> findByMistakeIdOrderByCreatedAtDesc(Long mistakeId);
    void deleteByOccurrenceId(Long occurrenceId);
}
