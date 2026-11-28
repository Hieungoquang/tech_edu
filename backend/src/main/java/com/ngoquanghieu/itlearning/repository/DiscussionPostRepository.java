package com.ngoquanghieu.itlearning.repository;

import com.ngoquanghieu.itlearning.entity.DiscussionPost;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface DiscussionPostRepository extends JpaRepository<DiscussionPost, Long> {
    List<DiscussionPost> findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc();
    List<DiscussionPost> findAllByOrderByIsPinnedDescCreatedAtDesc();
    List<DiscussionPost> findByUserIdOrderByCreatedAtDesc(Long userId);
    List<DiscussionPost> findByCategoryAndIsHiddenFalseOrderByCreatedAtDesc(String category);
}
