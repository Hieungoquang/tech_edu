package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.QuestionTopic;
import org.springframework.data.jpa.repository.JpaRepository;

import java.util.List;
import java.util.Optional;

public interface QuestionTopicRepository extends JpaRepository<QuestionTopic, Long> {
    List<QuestionTopic> findBySubjectIdOrderByNameAsc(Long subjectId);
    List<QuestionTopic> findAllByOrderBySubjectIdAscNameAsc();
    Optional<QuestionTopic> findBySubjectIdAndNameIgnoreCase(Long subjectId, String name);
}