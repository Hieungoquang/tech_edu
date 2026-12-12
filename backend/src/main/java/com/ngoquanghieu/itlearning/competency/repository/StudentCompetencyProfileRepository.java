package com.ngoquanghieu.itlearning.competency.repository;

import com.ngoquanghieu.itlearning.competency.entity.StudentCompetencyProfile;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface StudentCompetencyProfileRepository extends JpaRepository<StudentCompetencyProfile, Long> {
    Optional<StudentCompetencyProfile> findByUserId(Long userId);
}
