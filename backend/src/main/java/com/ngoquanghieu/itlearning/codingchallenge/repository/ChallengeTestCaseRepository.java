package com.ngoquanghieu.itlearning.codingchallenge.repository;

import com.ngoquanghieu.itlearning.codingchallenge.entity.ChallengeTestCase;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Modifying;
import org.springframework.stereotype.Repository;
import org.springframework.transaction.annotation.Transactional;

import java.util.List;

@Repository
public interface ChallengeTestCaseRepository extends JpaRepository<ChallengeTestCase, Long> {
    List<ChallengeTestCase> findByChallengeIdOrderByOrderIndexAsc(Long challengeId);
    long countByChallengeId(Long challengeId);
    long countByChallengeIdAndHiddenTrue(Long challengeId);

    @Modifying
    @Transactional
    void deleteByChallengeId(Long challengeId);
}
