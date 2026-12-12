package com.ngoquanghieu.itlearning.mistake.controller;

import com.ngoquanghieu.itlearning.mistake.service.MistakeAnalysisEngineService;
import com.ngoquanghieu.itlearning.mistake.service.MistakeService;
import com.ngoquanghieu.itlearning.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.util.LinkedHashMap;
import java.util.Map;

@RestController
@RequestMapping("/api/mistakes")
@RequiredArgsConstructor
public class MistakeApiController {

    private final MistakeService mistakeService;
    private final MistakeAnalysisEngineService engineService;

    @GetMapping("/me")
    public ResponseEntity<?> getMyMistakes(@AuthenticationPrincipal AuthenticatedUser user,
                                           @RequestParam(required = false) String domain,
                                           @RequestParam(required = false) String subjectName,
                                           @RequestParam(required = false) String mistakeType,
                                           @RequestParam(required = false) Long competencyId,
                                           @RequestParam(required = false) String status,
                                           @RequestParam(required = false) String priority,
                                           @RequestParam(required = false) String search,
                                           @RequestParam(required = false) String sortBy,
                                           @RequestParam(defaultValue = "false") boolean excludeCoding,
                                           @RequestParam(defaultValue = "false") boolean includeHidden,
                                           @RequestParam(defaultValue = "0") int page,
                                           @RequestParam(defaultValue = "12") int size) {
        if (user == null) return unauthorized();
        return ResponseEntity.ok(mistakeService.getStudentDashboard(
                user.id(), domain, subjectName, mistakeType, competencyId, status, priority, search, sortBy, excludeCoding, includeHidden, page, size
        ));
    }

    @GetMapping("/{mistakeId}")
    public ResponseEntity<?> getDetail(@AuthenticationPrincipal AuthenticatedUser user,
                                       @PathVariable Long mistakeId) {
        if (user == null) return unauthorized();
        try {
            return ResponseEntity.ok(mistakeService.getMistakeDetail(user.id(), mistakeId));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/{mistakeId}/explain")
    public ResponseEntity<?> explainWithAi(@AuthenticationPrincipal AuthenticatedUser user,
                                           @PathVariable Long mistakeId) {
        if (user == null) return unauthorized();
        try {
            return ResponseEntity.ok(Map.of("success", true, "explanation", mistakeService.explainMistakeWithAi(user.id(), mistakeId)));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    @PostMapping("/{mistakeId}/notes")
    public ResponseEntity<?> addNote(@AuthenticationPrincipal AuthenticatedUser user,
                                     @PathVariable Long mistakeId,
                                     @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        try {
            String content = body.get("content") != null ? String.valueOf(body.get("content")) : "";
            return ResponseEntity.ok(Map.of("success", true, "note", mistakeService.addNote(user.id(), mistakeId, content)));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    @PatchMapping("/{mistakeId}/preferences")
    public ResponseEntity<?> updatePreferences(@AuthenticationPrincipal AuthenticatedUser user,
                                               @PathVariable Long mistakeId,
                                               @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        try {
            Boolean hidden = body.containsKey("hiddenFromMain") ? Boolean.TRUE.equals(body.get("hiddenFromMain")) : null;
            Boolean pinned = body.containsKey("pinnedForReview") ? Boolean.TRUE.equals(body.get("pinnedForReview")) : null;
            return ResponseEntity.ok(Map.of("success", true, "mistake", mistakeService.toggleHideOrPin(user.id(), mistakeId, hidden, pinned)));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    @PatchMapping("/{mistakeId}/schedule-notify")
    public ResponseEntity<?> toggleScheduleNotify(@AuthenticationPrincipal AuthenticatedUser user,
                                                  @PathVariable Long mistakeId,
                                                  @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        try {
            boolean enabled = Boolean.TRUE.equals(body.get("notificationsEnabled"));
            return ResponseEntity.ok(Map.of("success", true, "schedule", mistakeService.updateScheduleNotification(user.id(), mistakeId, enabled)));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    @PostMapping("/{mistakeId}/push-to-path")
    public ResponseEntity<?> pushToLearningPath(@AuthenticationPrincipal AuthenticatedUser user,
                                                @PathVariable Long mistakeId) {
        if (user == null) return unauthorized();
        try {
            return ResponseEntity.ok(mistakeService.pushMistakeToLearningPath(user.id(), mistakeId));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    // ==================== REVIEW SESSIONS ====================

    @PostMapping("/review-sessions")
    public ResponseEntity<?> createSession(@AuthenticationPrincipal AuthenticatedUser user,
                                           @RequestBody(required = false) Map<String, Object> body) {
        if (user == null) return unauthorized();
        try {
            return ResponseEntity.ok(mistakeService.createReviewSession(user.id(), body));
        } catch (IllegalStateException ex) {
            return ResponseEntity.badRequest().body(Map.of("error", ex.getMessage()));
        }
    }

    @PostMapping("/review-sessions/{sessionId}/submit")
    public ResponseEntity<?> submitSession(@AuthenticationPrincipal AuthenticatedUser user,
                                           @PathVariable Long sessionId,
                                           @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        try {
            Map<Long, String> answers = new LinkedHashMap<>();
            Object rawAns = body != null ? body.get("answers") : null;
            if (rawAns instanceof Map<?, ?> m) {
                for (Map.Entry<?, ?> e : m.entrySet()) {
                    try {
                        answers.put(Long.parseLong(String.valueOf(e.getKey())), e.getValue() != null ? String.valueOf(e.getValue()) : "");
                    } catch (Exception ignored) {}
                }
            }
            return ResponseEntity.ok(mistakeService.submitReviewSession(user.id(), sessionId, answers));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    // ==================== INSTRUCTOR ====================

    @GetMapping("/instructor/overview")
    public ResponseEntity<?> getInstructorOverview(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @RequestParam(required = false) Long courseId,
                                                   @RequestParam(required = false) Long classroomId) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Chỉ giảng viên mới có quyền truy cập.");
        return ResponseEntity.ok(mistakeService.getInstructorOverview(user.id(), courseId, classroomId));
    }

    @GetMapping("/instructor/students/{studentId}")
    public ResponseEntity<?> getInstructorStudentMistakes(@AuthenticationPrincipal AuthenticatedUser user,
                                                          @PathVariable Long studentId) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Chỉ giảng viên mới có quyền truy cập.");
        try {
            return ResponseEntity.ok(mistakeService.getInstructorStudentMistakes(user.id(), studentId));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    @PostMapping("/instructor/students/{studentId}/recommend")
    public ResponseEntity<?> instructorRecommend(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @PathVariable Long studentId,
                                                   @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Chỉ giảng viên mới có quyền đề xuất.");
        try {
            return ResponseEntity.ok(Map.of("success", true, "recommendation", mistakeService.instructorRecommend(user.id(), studentId, body)));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    // ==================== ADMIN ====================

    @GetMapping("/admin/overview")
    public ResponseEntity<?> getAdminOverview(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền truy cập.");
        return ResponseEntity.ok(mistakeService.getAdminOverview());
    }

    @PutMapping("/admin/config")
    public ResponseEntity<?> updateConfig(@AuthenticationPrincipal AuthenticatedUser user,
                                          @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền cấu hình.");
        return ResponseEntity.ok(Map.of("success", true, "config", mistakeService.updateConfig(user.id(), body)));
    }

    @PostMapping("/admin/sync/{studentId}")
    public ResponseEntity<?> adminSyncStudent(@AuthenticationPrincipal AuthenticatedUser user,
                                              @PathVariable Long studentId) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền đồng bộ.");
        engineService.syncMistakesForUser(studentId);
        return ResponseEntity.ok(Map.of("success", true));
    }

    private ResponseEntity<?> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
    }

    private ResponseEntity<?> forbidden(String msg) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", msg));
    }
}
