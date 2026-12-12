package com.ngoquanghieu.itlearning.certbank.repository;

import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.JpaSpecificationExecutor;
import org.springframework.data.jpa.repository.Query;
import org.springframework.data.repository.query.Param;

import java.util.List;

public interface BankQuestionRepository extends JpaRepository<BankQuestion, Long>, JpaSpecificationExecutor<BankQuestion> {

    List<BankQuestion> findBySubjectIdAndStatusAndDifficulty(Long subjectId, String status, String difficulty);

    List<BankQuestion> findBySubjectIdAndStatusOrderByIdDesc(Long subjectId, String status);

    List<BankQuestion> findBySubjectIdAndTopicIdAndStatusAndDifficulty(Long subjectId, Long topicId, String status, String difficulty);

    long countBySubjectIdAndStatus(Long subjectId, String status);

    long countByTopicId(Long topicId);

    long countBySubjectId(Long subjectId);

    long countByStatusNot(String status);

    @Query("select q.content from BankQuestion q where q.subject.id = :subjectId and q.status <> 'ARCHIVED'")
    List<String> findContentsBySubject(@Param("subjectId") Long subjectId);
}