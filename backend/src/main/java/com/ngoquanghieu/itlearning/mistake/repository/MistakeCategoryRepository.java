package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeCategory;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface MistakeCategoryRepository extends JpaRepository<MistakeCategory, Long> {
    List<MistakeCategory> findAllByOrderByDisplayOrderAscIdAsc();
    Optional<MistakeCategory> findByCode(String code);
}
