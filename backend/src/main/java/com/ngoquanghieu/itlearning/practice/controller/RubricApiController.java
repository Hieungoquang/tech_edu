package com.ngoquanghieu.itlearning.practice.controller;

import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.practice.entity.Rubric;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.practice.repository.RubricCriteriaRepository;
import com.ngoquanghieu.itlearning.practice.repository.RubricRepository;
import com.ngoquanghieu.itlearning.practice.service.RubricService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;
import java.util.Optional;

@RestController
@RequestMapping("/api/rubrics")
public class RubricApiController {

    @Autowired
    private RubricService rubricService;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private RubricCriteriaRepository rubricCriteriaRepository;

    @Autowired
    private RubricRepository rubricRepository;

    private ResponseEntity<Map<String, Object>> verifyLessonOwnership(Long lessonId, HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<Lesson> lessonOpt = lessonRepository.findById(lessonId);
        if (lessonOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy bài học.");
        Course course = lessonOpt.get().getCourseId() != null
                ? courseRepository.findById(lessonOpt.get().getCourseId()).orElse(null) : null;
        return WebApiHelper.requireInstructorOwnerOrAdmin(
                session,
                course != null ? course.getInstructorId() : null,
                "Bạn không có quyền quản lý tiêu chí chấm của khóa học khác.");
    }

    // GET - Lấy Rubric và danh sách tiêu chí của bài học
    @GetMapping("/lesson/{lessonId}")
    public ResponseEntity<Map<String, Object>> getRubricForLesson(@PathVariable("lessonId") Long lessonId) {
        Map<String, Object> response = new HashMap<>();
        Optional<Rubric> rubricOpt = rubricService.getRubricByLessonId(lessonId);
        List<RubricCriteria> criteriaList = rubricService.getCriteriaByLessonId(lessonId);

        response.put("success", true);
        response.put("hasRubric", rubricOpt.isPresent());
        response.put("rubric", rubricOpt.orElse(null));
        response.put("criteria", criteriaList);
        return ResponseEntity.ok(response);
    }

    public static class SaveRubricRequest {
        private String title;
        private String description;
        private List<RubricCriteria> criteria;

        public String getTitle() { return title; }
        public void setTitle(String title) { this.title = title; }
        public String getDescription() { return description; }
        public void setDescription(String description) { this.description = description; }
        public List<RubricCriteria> getCriteria() { return criteria; }
        public void setCriteria(List<RubricCriteria> criteria) { this.criteria = criteria; }
    }

    // POST - Lưu hoặc cập nhật bộ tiêu chí Rubric cho bài học
    @PostMapping("/lesson/{lessonId}/save")
    public ResponseEntity<Map<String, Object>> saveRubricForLesson(
            @PathVariable("lessonId") Long lessonId,
            @RequestBody SaveRubricRequest request,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> deny = verifyLessonOwnership(lessonId, session);
        if (deny != null) return deny;

        Map<String, Object> response = new HashMap<>();
        try {
            Rubric saved = rubricService.saveRubricAndCriteria(lessonId, request.getTitle(), request.getDescription(), request.getCriteria());
            List<RubricCriteria> criteriaList = rubricService.getCriteriaByLessonId(lessonId);
            response.put("success", true);
            response.put("message", "Lưu bộ tiêu chí Rubric thành công!");
            response.put("rubric", saved);
            response.put("criteria", criteriaList);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Lỗi lưu Rubric: " + e.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }

    // POST - Tự động sinh bộ tiêu chí Rubric chuẩn theo loại bài thực hành (Excel / Word / PowerPoint)
    @PostMapping("/lesson/{lessonId}/generate-default")
    public ResponseEntity<Map<String, Object>> generateDefaultRubric(
            @PathVariable("lessonId") Long lessonId,
            @RequestParam(value = "type", defaultValue = "EXCEL") String type,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> deny = verifyLessonOwnership(lessonId, session);
        if (deny != null) return deny;

        Map<String, Object> response = new HashMap<>();
        try {
            Rubric saved = rubricService.generateDefaultRubric(lessonId, type);
            List<RubricCriteria> criteriaList = rubricService.getCriteriaByLessonId(lessonId);
            response.put("success", true);
            response.put("message", "Đã tạo bộ tiêu chí mẫu thành công!");
            response.put("rubric", saved);
            response.put("criteria", criteriaList);
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Lỗi sinh tiêu chí mẫu: " + e.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }

    // DELETE - Xóa một tiêu chí
    @DeleteMapping("/criteria/{criteriaId}")
    public ResponseEntity<Map<String, Object>> deleteCriteria(
            @PathVariable("criteriaId") Long criteriaId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;

        Optional<RubricCriteria> criteriaOpt = rubricCriteriaRepository.findById(criteriaId);
        if (criteriaOpt.isEmpty()) return WebApiHelper.notFound("Không tìm thấy tiêu chí chấm.");

        Long rubricId = criteriaOpt.get().getRubricId();
        Rubric rubric = rubricId != null ? rubricRepository.findById(rubricId).orElse(null) : null;
        if (rubric != null && rubric.getLessonId() != null) {
            ResponseEntity<Map<String, Object>> deny = verifyLessonOwnership(rubric.getLessonId(), session);
            if (deny != null) return deny;
        } else if (!WebApiHelper.isAdmin(session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa tiêu chí chấm này.");
        }

        Map<String, Object> response = new HashMap<>();
        try {
            rubricService.deleteCriteria(criteriaId);
            response.put("success", true);
            response.put("message", "Đã xóa tiêu chí thành công");
            return ResponseEntity.ok(response);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Lỗi xóa tiêu chí: " + e.getMessage());
            return ResponseEntity.badRequest().body(response);
        }
    }
}
