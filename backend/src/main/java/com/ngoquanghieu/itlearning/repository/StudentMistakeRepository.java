package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.StudentMistake;

import java.util.List;
import java.util.Optional;

public interface StudentMistakeRepository extends JpaRepository<StudentMistake, Long> {
    Optional<StudentMistake> findByUserIdAndGroupKey(Long userId, String groupKey);
    List<StudentMistake> findByUserIdOrderByLastOccurredAtDesc(Long userId);
    Page<StudentMistake> findByUserIdAndHiddenFromMainFalseOrderByPriorityScoreDescLastOccurredAtDesc(Long userId, Pageable pageable);
    List<StudentMistake> findByUserIdAndStatusInOrderByPriorityScoreDescLastOccurredAtDesc(Long userId, List<String> statuses);
}
