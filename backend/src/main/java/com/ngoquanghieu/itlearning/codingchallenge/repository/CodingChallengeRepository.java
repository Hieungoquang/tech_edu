package com.ngoquanghieu.itlearning.codingchallenge.repository;

import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CodingChallengeRepository extends JpaRepository<CodingChallenge, Long> {
    List<CodingChallenge> findAllByOrderByIdDesc();
    List<CodingChallenge> findByIsPublishedTrueOrderByIdDesc();
    List<CodingChallenge> findByCourseIdOrderByIdAsc(Long courseId);
    List<CodingChallenge> findByCourseIdAndIsPublishedTrueOrderByIdAsc(Long courseId);
    List<CodingChallenge> findByLessonId(Long lessonId);
}
