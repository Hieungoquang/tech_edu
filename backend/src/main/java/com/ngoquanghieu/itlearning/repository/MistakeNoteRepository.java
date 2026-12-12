package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeNote;

import java.util.List;

public interface MistakeNoteRepository extends JpaRepository<MistakeNote, Long> {
    List<MistakeNote> findByMistakeIdAndUserIdOrderByUpdatedAtDesc(Long mistakeId, Long userId);
}
