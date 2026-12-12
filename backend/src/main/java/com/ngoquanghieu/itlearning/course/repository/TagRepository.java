package com.ngoquanghieu.itlearning.course.repository;

import com.ngoquanghieu.itlearning.course.entity.Tag;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.Optional;

@Repository
public interface TagRepository extends JpaRepository<Tag, Long> {
    Optional<Tag> findByNameIgnoreCase(String name);
    Optional<Tag> findBySlug(String slug);
}
