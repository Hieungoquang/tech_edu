package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingLanguage;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingLanguageRepository extends JpaRepository<CodingLanguage, Long> {
    Optional<CodingLanguage> findByCodeIgnoreCase(String code);
    List<CodingLanguage> findByIsActiveTrueOrderByDisplayOrderAscIdAsc();
    List<CodingLanguage> findAllByOrderByDisplayOrderAscIdAsc();
}
