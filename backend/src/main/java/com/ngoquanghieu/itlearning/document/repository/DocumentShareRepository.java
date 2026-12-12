package com.ngoquanghieu.itlearning.document.repository;

import com.ngoquanghieu.itlearning.document.entity.DocumentShare;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface DocumentShareRepository extends JpaRepository<DocumentShare, Long> {
    List<DocumentShare> findByDocumentId(Long documentId);
    List<DocumentShare> findBySharedWithUserId(Long userId);
    Optional<DocumentShare> findByDocumentIdAndSharedWithUserId(Long documentId, Long userId);
    void deleteByDocumentId(Long documentId);
}
