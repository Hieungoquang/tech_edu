package com.ngoquanghieu.itlearning.codingpractice.repository;

import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTopic;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface CodingTopicRepository extends JpaRepository<CodingTopic, Long> {
    Optional<CodingTopic> findBySlugIgnoreCase(String slug);
    List<CodingTopic> findByIsActiveTrueOrderByDisplayOrderAscIdAsc();
    List<CodingTopic> findAllByOrderByDisplayOrderAscIdAsc();
}
