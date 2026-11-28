package com.ngoquanghieu.itlearning.AI.repository;

import com.ngoquanghieu.itlearning.AI.entity.DocumentChunk;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.data.jpa.repository.Query;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DocumentChunkRepository extends JpaRepository<DocumentChunk, Long> {
    List<DocumentChunk> findByCourseId(Long courseId);
    List<DocumentChunk> findByLessonId(Long lessonId);
    List<DocumentChunk> findByDocumentId(Long documentId);
    void deleteByLessonId(Long lessonId);
    void deleteByDocumentId(Long documentId);

    @Query("SELECT COUNT(DISTINCT c.lessonId) FROM DocumentChunk c WHERE c.lessonId IS NOT NULL")
    long countDistinctLessons();

    @Query("SELECT COUNT(DISTINCT c.documentId) FROM DocumentChunk c WHERE c.documentId IS NOT NULL")
    long countDistinctDocuments();
}
