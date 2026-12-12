package com.ngoquanghieu.itlearning.practice.repository;

import com.ngoquanghieu.itlearning.practice.entity.PracticeWrongQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface PracticeWrongQuestionRepository extends JpaRepository<PracticeWrongQuestion, Long> {
    List<PracticeWrongQuestion> findByUserIdOrderByLastWrongAtDesc(Long userId);
    Optional<PracticeWrongQuestion> findByUserIdAndQuestionId(Long userId, Long questionId);
    void deleteByUserIdAndQuestionId(Long userId, Long questionId);
    long countByUserId(Long userId);
}
