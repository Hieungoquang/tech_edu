package com.ngoquanghieu.itlearning.mistake.repository;

import org.springframework.data.jpa.repository.JpaRepository;

import com.ngoquanghieu.itlearning.entity.MistakeConfig;

import java.util.Optional;

public interface MistakeConfigRepository extends JpaRepository<MistakeConfig, Long> {
    Optional<MistakeConfig> findByDomain(String domain);
}
