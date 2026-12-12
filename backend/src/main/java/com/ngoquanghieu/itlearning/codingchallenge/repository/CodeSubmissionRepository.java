package com.ngoquanghieu.itlearning.codingchallenge.repository;

import com.ngoquanghieu.itlearning.codingchallenge.entity.CodeSubmission;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface CodeSubmissionRepository extends JpaRepository<CodeSubmission, Long> {
    List<CodeSubmission> findByChallengeIdOrderByCreatedAtDesc(Long challengeId);
    List<CodeSubmission> findByUserIdAndChallengeIdOrderByCreatedAtDesc(Long userId, Long challengeId);
    List<CodeSubmission> findTop50ByUserIdOrderByCreatedAtDesc(Long userId);
    long countByChallengeId(Long challengeId);
    long countByChallengeIdAndStatus(Long challengeId, String status);
    boolean existsByUserIdAndChallengeIdAndStatus(Long userId, Long challengeId, String status);

    @Query("select distinct s.challengeId from CodeSubmission s where s.userId = :userId and s.status = 'ACCEPTED'")
    List<Long> findSolvedChallengeIds(@Param("userId") Long userId);

    @Query("select distinct s.challengeId from CodeSubmission s where s.userId = :userId")
    List<Long> findAttemptedChallengeIds(@Param("userId") Long userId);

    @Modifying
    @Transactional
    void deleteByChallengeId(Long challengeId);
}
