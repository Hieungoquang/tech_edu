package com.ngoquanghieu.itlearning.course.repository;

import com.ngoquanghieu.itlearning.course.entity.LessonNote;
import org.springframework.data.jpa.repository.JpaRepository;
import org.springframework.stereotype.Repository;

import java.util.List;
import java.util.Optional;

@Repository
public interface LessonNoteRepository extends JpaRepository<LessonNote, Long> {

    // Lấy ghi chú của học viên trong một bài học (sắp xếp theo timestamp của video, hoặc thời gian tạo)
    List<LessonNote> findByUserIdAndLessonIdOrderByTimestampSecondsAscCreatedAtAsc(Long userId, Long lessonId);

    // Lấy toàn bộ ghi chú của học viên trong cả khóa học (phục vụ ôn tập, in PDF)
    List<LessonNote> findByUserIdAndCourseIdOrderByLessonIdAscTimestampSecondsAsc(Long userId, Long courseId);

    // Đếm số ghi chú của học viên trong bài học
    long countByUserIdAndLessonId(Long userId, Long lessonId);

    // Tìm ghi chú theo id và userId (đảm bảo quyền bảo mật, học viên chỉ xem/sửa/xóa ghi chú của chính mình)
    Optional<LessonNote> findByIdAndUserId(Long id, Long userId);
}
