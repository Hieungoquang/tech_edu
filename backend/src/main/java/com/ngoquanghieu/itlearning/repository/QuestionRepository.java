package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.Question;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface QuestionRepository extends JpaRepository<Question, Long> {
    List<Question> findByQuizId(Long quizId);
    List<Question> findByQuizIdAndDifficulty(Long quizId, Integer difficulty);
    List<Question> findByQuizIdAndType(Long quizId, String type);
    List<Question> findByQuizIdIsNullOrderByIdDesc();
    List<Question> findByCategoryIgnoreCase(String category);
    List<Question> findByDifficulty(Integer difficulty);
    List<Question> findByCategoryIgnoreCaseAndDifficulty(String category, Integer difficulty);
    List<Question> findAllByOrderByIdDesc();
}
