package com.ngoquanghieu.itlearning.practice.repository;

import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;
import java.util.List;

@Repository
public interface GradingDetailRepository extends JpaRepository<GradingDetail, Long> {
    List<GradingDetail> findByResultId(Long resultId);
}
