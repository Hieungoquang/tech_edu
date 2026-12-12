package com.ngoquanghieu.itlearning.document.repository;

import com.ngoquanghieu.itlearning.document.entity.Document;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DocumentRepository extends JpaRepository<Document, Long> {
    List<Document> findByOwnerIdOrderByCreatedAtDesc(Long ownerId);
    List<Document> findByOwnerIdAndParentIdIsNullOrderByCreatedAtDesc(Long ownerId);
    List<Document> findByOwnerIdAndParentIdOrderByCreatedAtDesc(Long ownerId, Long parentId);
    List<Document> findByVisibility(String visibility);
    List<Document> findAllByOrderByCreatedAtDesc();
    List<Document> findByParentIdIsNullOrderByCreatedAtDesc();
    List<Document> findByParentIdOrderByCreatedAtDesc(Long parentId);
}
