package com.ngoquanghieu.itlearning.typing.repository;

import com.ngoquanghieu.itlearning.typing.entity.TypingTestResult;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface TypingTestResultRepository extends JpaRepository<TypingTestResult, Long> {

    List<TypingTestResult> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<TypingTestResult> findTop10ByOrderByWpmDescAccuracyDescCreatedAtDesc();

    Optional<TypingTestResult> findTopByUserIdOrderByWpmDesc(Long userId);

    long countByUserId(Long userId);

    @Query("SELECT MAX(t.wpm) FROM TypingTestResult t WHERE t.userId = :userId")
    Integer findMaxWpmByUserId(Long userId);
}
