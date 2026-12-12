package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeNote;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;

public interface MistakeNoteRepository extends JpaRepository<MistakeNote, Long> {
    List<MistakeNote> findByMistakeIdAndUserIdOrderByUpdatedAtDesc(Long mistakeId, Long userId);
}
