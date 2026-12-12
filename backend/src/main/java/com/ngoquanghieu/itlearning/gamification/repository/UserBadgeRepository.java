package com.ngoquanghieu.itlearning.gamification.repository;

import com.ngoquanghieu.itlearning.gamification.entity.UserBadge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface UserBadgeRepository extends JpaRepository<UserBadge, Long> {

    List<UserBadge> findByUserIdOrderByEarnedAtDesc(Long userId);

    List<UserBadge> findByUserId(Long userId);

    Optional<UserBadge> findByUserIdAndBadgeCode(Long userId, String badgeCode);

    boolean existsByUserIdAndBadgeCode(Long userId, String badgeCode);

    long countByUserId(Long userId);

    long countByBadgeCode(String badgeCode);
}
