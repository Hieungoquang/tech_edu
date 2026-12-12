package com.ngoquanghieu.itlearning.mistake.repository;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeConfig;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.Optional;

public interface MistakeConfigRepository extends JpaRepository<MistakeConfig, Long> {
    Optional<MistakeConfig> findByDomain(String domain);
}
