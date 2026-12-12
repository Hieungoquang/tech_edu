package com.ngoquanghieu.itlearning.gamification.repository;

import com.ngoquanghieu.itlearning.gamification.entity.Certificate;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface CertificateRepository extends JpaRepository<Certificate, Long> {

    Optional<Certificate> findByCertificateCode(String certificateCode);

    Optional<Certificate> findByUserIdAndCourseId(Long userId, Long courseId);

    List<Certificate> findByUserIdOrderByIssueDateDesc(Long userId);

    List<Certificate> findAllByOrderByIssueDateDesc();

    boolean existsByUserIdAndCourseId(Long userId, Long courseId);

    long countByUserId(Long userId);
}
