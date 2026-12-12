package com.ngoquanghieu.itlearning.course.repository;

import com.ngoquanghieu.itlearning.course.entity.Course;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface CourseRepository extends JpaRepository<Course, Long> {
    List<Course> findByIsActiveTrue();
    List<Course> findByIsActiveTrueOrderByIdDesc();
    List<Course> findAllByOrderByIdDesc();
    List<Course> findByCategory(String category);
    List<Course> findByLevel(String level);
}
