package com.ngoquanghieu.itlearning.learningpath.controller;

import com.ngoquanghieu.itlearning.learningpath.entity.LearningGoal;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPath;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathRecommendation;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathTemplate;
import com.ngoquanghieu.itlearning.learningpath.service.LearningPathService;
import com.ngoquanghieu.itlearning.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.Map;

@RestController
@RequestMapping("/api/learning-paths")
@RequiredArgsConstructor
public class LearningPathApiController {

    private final LearningPathService learningPathService;

    @GetMapping("/me")
    public ResponseEntity<?> getMyDashboard(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        return ResponseEntity.ok(learningPathService.getStudentDashboard(user.id()));
    }

    @PostMapping("/goals")
    public ResponseEntity<?> saveGoal(@AuthenticationPrincipal AuthenticatedUser user,
                                      @RequestBody Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        LearningGoal goal = learningPathService.saveGoal(user.id(), body);
        return ResponseEntity.ok(Map.of("success", true, "goal", goal));
    }

    @PostMapping("/generate")
    public ResponseEntity<?> generatePath(@AuthenticationPrincipal AuthenticatedUser user,
                                          @RequestBody(required = false) Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        try {
            return ResponseEntity.ok(learningPathService.generateLearningPath(user.id(), body));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.SERVICE_UNAVAILABLE).body(Map.of("success", false, "error", ex.getMessage()));
        }
    }

    @GetMapping("/{pathId}/stages/{stageId}")
    public ResponseEntity<?> getStageDetail(@AuthenticationPrincipal AuthenticatedUser user,
                                            @PathVariable Long pathId,
                                            @PathVariable Long stageId) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        try {
            return ResponseEntity.ok(learningPathService.getStageDetail(user.id(), pathId, stageId));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/{pathId}/pause")
    public ResponseEntity<?> pausePath(@AuthenticationPrincipal AuthenticatedUser user,
                                       @PathVariable Long pathId) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        try {
            LearningPath path = learningPathService.pausePath(user.id(), pathId);
            return ResponseEntity.ok(Map.of("success", true, "path", learningPathService.serializePath(path)));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/{pathId}/resume")
    public ResponseEntity<?> resumePath(@AuthenticationPrincipal AuthenticatedUser user,
                                        @PathVariable Long pathId) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        try {
            LearningPath path = learningPathService.resumePath(user.id(), pathId);
            return ResponseEntity.ok(Map.of("success", true, "path", learningPathService.serializePath(path)));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/{pathId}/adapt")
    public ResponseEntity<?> adaptPath(@AuthenticationPrincipal AuthenticatedUser user,
                                       @PathVariable Long pathId,
                                       @RequestBody(required = false) Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        try {
            return ResponseEntity.ok(learningPathService.adaptPath(user.id(), pathId, body));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/recommendations/{recId}/respond")
    public ResponseEntity<?> respondRecommendation(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @PathVariable Long recId,
                                                   @RequestBody Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        try {
            String action = body != null && body.get("action") != null ? String.valueOf(body.get("action")) : "DISMISS";
            return ResponseEntity.ok(learningPathService.respondRecommendation(user.id(), recId, action));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/sync-progress")
    public ResponseEntity<?> syncProgress(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        return ResponseEntity.ok(learningPathService.getStudentDashboard(user.id()));
    }

    // ==================== INSTRUCTOR ====================

    @GetMapping("/instructor/students")
    public ResponseEntity<?> getInstructorStudents(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isInstructor() && !user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Chỉ giảng viên hoặc quản trị viên mới có quyền truy cập."));
        }
        return ResponseEntity.ok(Map.of("students", learningPathService.getInstructorStudentsLearningPaths(user.id())));
    }

    @GetMapping("/instructor/students/{studentId}")
    public ResponseEntity<?> getInstructorStudentDetail(@AuthenticationPrincipal AuthenticatedUser user,
                                                        @PathVariable Long studentId) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isInstructor() && !user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Chỉ giảng viên hoặc quản trị viên mới có quyền truy cập."));
        }
        try {
            return ResponseEntity.ok(learningPathService.getInstructorStudentDetail(user.id(), studentId));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/instructor/students/{studentId}/recommend")
    public ResponseEntity<?> instructorSuggestItem(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @PathVariable Long studentId,
                                                   @RequestBody Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isInstructor() && !user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Chỉ giảng viên hoặc quản trị viên mới có quyền đề xuất."));
        }
        try {
            LearningPathRecommendation rec = learningPathService.instructorSuggestItem(user.id(), studentId, body);
            return ResponseEntity.ok(Map.of("success", true, "recommendation", rec));
        } catch (AccessDeniedException ex) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", ex.getMessage()));
        }
    }

    // ==================== TEMPLATES (INSTRUCTOR & ADMIN) ====================

    @GetMapping("/templates")
    public ResponseEntity<?> listTemplates(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        boolean activeOnly = user.isStudent();
        return ResponseEntity.ok(Map.of("templates", learningPathService.listTemplates(activeOnly)));
    }

    @PostMapping("/templates")
    public ResponseEntity<?> createTemplate(@AuthenticationPrincipal AuthenticatedUser user,
                                            @RequestBody Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isInstructor() && !user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Không có quyền tạo lộ trình mẫu."));
        }
        LearningPathTemplate tpl = learningPathService.saveTemplate(user.id(), user.fullName(), null, body);
        return ResponseEntity.ok(Map.of("success", true, "template", tpl));
    }

    @PutMapping("/templates/{templateId}")
    public ResponseEntity<?> updateTemplate(@AuthenticationPrincipal AuthenticatedUser user,
                                            @PathVariable Long templateId,
                                            @RequestBody Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isInstructor() && !user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Không có quyền cập nhật lộ trình mẫu."));
        }
        LearningPathTemplate tpl = learningPathService.saveTemplate(user.id(), user.fullName(), templateId, body);
        return ResponseEntity.ok(Map.of("success", true, "template", tpl));
    }

    @DeleteMapping("/templates/{templateId}")
    public ResponseEntity<?> deleteTemplate(@AuthenticationPrincipal AuthenticatedUser user,
                                            @PathVariable Long templateId) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isInstructor() && !user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Không có quyền xóa lộ trình mẫu."));
        }
        learningPathService.deleteTemplate(templateId);
        return ResponseEntity.ok(Map.of("success", true));
    }

    // ==================== ADMIN ====================

    @GetMapping("/admin/overview")
    public ResponseEntity<?> getAdminOverview(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Chỉ quản trị viên mới có quyền truy cập."));
        }
        return ResponseEntity.ok(learningPathService.getAdminOverview());
    }

    @PutMapping("/admin/config")
    public ResponseEntity<?> updateAdminConfig(@AuthenticationPrincipal AuthenticatedUser user,
                                               @RequestBody Map<String, Object> body) {
        if (user == null) return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
        if (!user.isAdmin()) {
            return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", "Chỉ quản trị viên mới có quyền cập nhật cấu hình."));
        }
        return ResponseEntity.ok(learningPathService.updateAdminConfig(body));
    }
}
