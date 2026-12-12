package com.ngoquanghieu.itlearning.course.controller;

import com.ngoquanghieu.itlearning.course.entity.LessonNote;
import com.ngoquanghieu.itlearning.course.repository.LessonNoteRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/lesson-notes")
public class LessonNoteApiController {

    @Autowired
    private LessonNoteRepository lessonNoteRepository;

    @Autowired
    private LessonRepository lessonRepository;

    // Helper: format relative time
    private String formatDateTime(LocalDateTime dt) {
        if (dt == null) return "";
        return dt.format(DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy"));
    }

    // GET /api/lesson-notes?lessonId=123
    @GetMapping
    public ResponseEntity<?> getNotesByLesson(@RequestParam("lessonId") Long lessonId, HttpSession session) {
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập để xem ghi chú"));
        }

        List<LessonNote> notes = lessonNoteRepository.findByUserIdAndLessonIdOrderByTimestampSecondsAscCreatedAtAsc(currentUserId, lessonId);

        List<Map<String, Object>> result = new ArrayList<>();
        for (LessonNote note : notes) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", note.getId());
            item.put("userId", note.getUserId());
            item.put("lessonId", note.getLessonId());
            item.put("courseId", note.getCourseId());
            item.put("timestampSeconds", note.getTimestampSeconds());
            item.put("timestampDisplay", note.getTimestampDisplay());
            item.put("content", note.getContent());
            item.put("createdAt", formatDateTime(note.getCreatedAt()));
            item.put("updatedAt", formatDateTime(note.getUpdatedAt()));
            result.add(item);
        }

        return ResponseEntity.ok(Map.of(
            "success", true,
            "total", result.size(),
            "notes", result
        ));
    }

    // Request DTO
    public static class CreateNoteRequest {
        private Long lessonId;
        private Long courseId;
        private Integer timestampSeconds;
        private String timestampDisplay;
        private String content;

        public Long getLessonId() { return lessonId; }
        public void setLessonId(Long lessonId) { this.lessonId = lessonId; }

        public Long getCourseId() { return courseId; }
        public void setCourseId(Long courseId) { this.courseId = courseId; }

        public Integer getTimestampSeconds() { return timestampSeconds; }
        public void setTimestampSeconds(Integer timestampSeconds) { this.timestampSeconds = timestampSeconds; }

        public String getTimestampDisplay() { return timestampDisplay; }
        public void setTimestampDisplay(String timestampDisplay) { this.timestampDisplay = timestampDisplay; }

        public String getContent() { return content; }
        public void setContent(String content) { this.content = content; }
    }

    // POST /api/lesson-notes
    @PostMapping
    public ResponseEntity<?> createNote(@RequestBody CreateNoteRequest req, HttpSession session) {
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập để lưu ghi chú"));
        }

        if (req.getLessonId() == null || req.getContent() == null || req.getContent().trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Nội dung ghi chú không được để trống"));
        }

        LessonNote note = new LessonNote();
        note.setUserId(currentUserId);
        note.setLessonId(req.getLessonId());
        note.setCourseId(req.getCourseId());
        note.setTimestampSeconds(req.getTimestampSeconds());
        note.setTimestampDisplay(req.getTimestampDisplay());
        note.setContent(req.getContent().trim());
        note.setCreatedAt(LocalDateTime.now());
        note.setUpdatedAt(LocalDateTime.now());

        LessonNote saved = lessonNoteRepository.save(note);

        Map<String, Object> resp = new HashMap<>();
        resp.put("success", true);
        resp.put("id", saved.getId());
        resp.put("lessonId", saved.getLessonId());
        resp.put("timestampSeconds", saved.getTimestampSeconds());
        resp.put("timestampDisplay", saved.getTimestampDisplay());
        resp.put("content", saved.getContent());
        resp.put("createdAt", formatDateTime(saved.getCreatedAt()));

        return ResponseEntity.ok(resp);
    }

    // PUT /api/lesson-notes/{id}
    @PutMapping("/{id}")
    public ResponseEntity<?> updateNote(@PathVariable("id") Long id, @RequestBody Map<String, String> body, HttpSession session) {
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập"));
        }

        String newContent = body.get("content");
        if (newContent == null || newContent.trim().isEmpty()) {
            return ResponseEntity.badRequest().body(Map.of("error", "Nội dung ghi chú không được để trống"));
        }

        Optional<LessonNote> noteOpt = lessonNoteRepository.findByIdAndUserId(id, currentUserId);
        if (noteOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Không tìm thấy ghi chú hoặc bạn không có quyền sửa"));
        }

        LessonNote note = noteOpt.get();
        note.setContent(newContent.trim());
        note.setUpdatedAt(LocalDateTime.now());
        lessonNoteRepository.save(note);

        return ResponseEntity.ok(Map.of(
            "success", true,
            "id", note.getId(),
            "content", note.getContent(),
            "updatedAt", formatDateTime(note.getUpdatedAt())
        ));
    }

    // DELETE /api/lesson-notes/{id}
    @DeleteMapping("/{id}")
    public ResponseEntity<?> deleteNote(@PathVariable("id") Long id, HttpSession session) {
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập"));
        }

        Optional<LessonNote> noteOpt = lessonNoteRepository.findByIdAndUserId(id, currentUserId);
        if (noteOpt.isEmpty()) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", "Không tìm thấy ghi chú"));
        }

        lessonNoteRepository.delete(noteOpt.get());
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa ghi chú thành công"));
    }

    // GET /api/lesson-notes/course/{courseId} - Lấy tất cả ghi chú của cả khóa học
    @GetMapping("/course/{courseId}")
    public ResponseEntity<?> getNotesByCourse(@PathVariable("courseId") Long courseId, HttpSession session) {
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập"));
        }

        List<LessonNote> notes = lessonNoteRepository.findByUserIdAndCourseIdOrderByLessonIdAscTimestampSecondsAsc(currentUserId, courseId);
        List<Map<String, Object>> result = new ArrayList<>();
        for (LessonNote note : notes) {
            Map<String, Object> item = new HashMap<>();
            item.put("id", note.getId());
            item.put("lessonId", note.getLessonId());
            item.put("timestampSeconds", note.getTimestampSeconds());
            item.put("timestampDisplay", note.getTimestampDisplay());
            item.put("content", note.getContent());
            item.put("createdAt", formatDateTime(note.getCreatedAt()));
            
            // Get lesson title
            lessonRepository.findById(note.getLessonId()).ifPresent(l -> item.put("lessonTitle", l.getTitle()));
            result.add(item);
        }

        return ResponseEntity.ok(Map.of("success", true, "notes", result));
    }
}
