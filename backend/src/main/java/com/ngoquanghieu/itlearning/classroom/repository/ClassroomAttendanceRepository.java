package com.ngoquanghieu.itlearning.classroom.repository;

import com.ngoquanghieu.itlearning.classroom.entity.ClassroomAttendance;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;

@Repository
public interface ClassroomAttendanceRepository extends JpaRepository<ClassroomAttendance, Long> {
    List<ClassroomAttendance> findByClassroomIdOrderByJoinedAtDesc(Long classroomId);
    long countByClassroomId(Long classroomId);
    boolean existsByClassroomIdAndUserId(Long classroomId, Long userId);
}
