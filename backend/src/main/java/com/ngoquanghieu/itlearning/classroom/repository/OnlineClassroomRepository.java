package com.ngoquanghieu.itlearning.classroom.repository;

import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface OnlineClassroomRepository extends JpaRepository<OnlineClassroom, Long> {
    List<OnlineClassroom> findByIsActiveTrueOrderByCreatedAtDesc();
    List<OnlineClassroom> findAllByOrderByCreatedAtDesc();
}
