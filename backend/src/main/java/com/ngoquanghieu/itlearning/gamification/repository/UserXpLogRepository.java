package com.ngoquanghieu.itlearning.gamification.repository;

import com.ngoquanghieu.itlearning.gamification.entity.UserXpLog;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface UserXpLogRepository extends JpaRepository<UserXpLog, Long> {

    List<UserXpLog> findByUserIdOrderByCreatedAtDesc(Long userId);

    List<UserXpLog> findByUserId(Long userId);

    @Query("SELECT COALESCE(SUM(x.xpAmount), 0) FROM UserXpLog x WHERE x.userId = :userId")
    int getTotalXpByUserId(@Param("userId") Long userId);

    @Query("SELECT x.userId, COALESCE(SUM(x.xpAmount), 0) as total FROM UserXpLog x GROUP BY x.userId ORDER BY total DESC")
    List<Object[]> getXpLeaderboard();

    long countByUserId(Long userId);
}
