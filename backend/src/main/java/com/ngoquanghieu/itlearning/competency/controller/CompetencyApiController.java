package com.ngoquanghieu.itlearning.competency.controller;

import com.ngoquanghieu.itlearning.competency.entity.Competency;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyMapping;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyRecommendation;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoringConfig;
import com.ngoquanghieu.itlearning.competency.service.CompetencyEngineService;
import com.ngoquanghieu.itlearning.competency.service.CompetencyService;
import com.ngoquanghieu.itlearning.security.AuthenticatedUser;
import lombok.RequiredArgsConstructor;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.AccessDeniedException;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.Map;

@RestController
@RequestMapping("/api/competencies")
@RequiredArgsConstructor
public class CompetencyApiController {

    private final CompetencyService competencyService;
    private final CompetencyEngineService engineService;

    // ==================== STUDENT ====================

    @GetMapping("/me")
    public ResponseEntity<?> getMyProfile(@AuthenticationPrincipal AuthenticatedUser user,
                                          @RequestParam(required = false) String groupCode) {
        if (user == null) return unauthorized();
        return ResponseEntity.ok(competencyService.getStudentProfileDashboard(user.id(), groupCode));
    }

    @GetMapping("/me/skills/{competencyId}")
    public ResponseEntity<?> getMySkillDetail(@AuthenticationPrincipal AuthenticatedUser user,
                                              @PathVariable Long competencyId) {
        if (user == null) return unauthorized();
        try {
            return ResponseEntity.ok(competencyService.getSkillDetail(user.id(), competencyId));
        } catch (IllegalArgumentException ex) {
            return ResponseEntity.status(HttpStatus.NOT_FOUND).body(Map.of("error", ex.getMessage()));
        }
    }

    @GetMapping("/me/history")
    public ResponseEntity<?> getMyHistory(@AuthenticationPrincipal AuthenticatedUser user,
                                          @RequestParam(required = false) Long competencyId,
                                          @RequestParam(required = false) String from,
                                          @RequestParam(required = false) String to) {
        if (user == null) return unauthorized();
        LocalDateTime fromDt = from != null && !from.isBlank() ? LocalDateTime.parse(from) : null;
        LocalDateTime toDt = to != null && !to.isBlank() ? LocalDateTime.parse(to) : null;
        return ResponseEntity.ok(Map.of("history", competencyService.getHistory(user.id(), competencyId, fromDt, toDt)));
    }

    @PostMapping("/me/ai-insights")
    public ResponseEntity<?> getAiInsights(@AuthenticationPrincipal AuthenticatedUser user,
                                           @RequestBody(required = false) Map<String, Object> body) {
        if (user == null) return unauthorized();
        String groupCode = body != null && body.get("groupCode") != null ? String.valueOf(body.get("groupCode")) : null;
        boolean force = body != null && Boolean.TRUE.equals(body.get("forceRefresh"));
        return ResponseEntity.ok(competencyService.getOrGenerateAiInsights(user.id(), groupCode, force));
    }

    @PostMapping("/me/skills/{competencyId}/improve")
    public ResponseEntity<?> improveSkill(@AuthenticationPrincipal AuthenticatedUser user,
                                          @PathVariable Long competencyId) {
        if (user == null) return unauthorized();
        return ResponseEntity.ok(competencyService.improveSkillToLearningPath(user.id(), competencyId));
    }

    @PostMapping("/me/recalculate")
    public ResponseEntity<?> recalculateMine(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return unauthorized();
        engineService.recalculateForStudent(user.id(), "STUDENT_MANUAL");
        return ResponseEntity.ok(competencyService.getStudentProfileDashboard(user.id(), null));
    }

    // ==================== INSTRUCTOR ====================

    @GetMapping("/instructor/overview")
    public ResponseEntity<?> getInstructorOverview(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @RequestParam(required = false) Long courseId,
                                                   @RequestParam(required = false) Long classroomId,
                                                   @RequestParam(required = false) String groupCode) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Chỉ giảng viên mới có quyền truy cập.");
        return ResponseEntity.ok(competencyService.getInstructorOverview(user.id(), courseId, classroomId, groupCode));
    }

    @GetMapping("/instructor/students/{studentId}")
    public ResponseEntity<?> getInstructorStudentProfile(@AuthenticationPrincipal AuthenticatedUser user,
                                                         @PathVariable Long studentId,
                                                         @RequestParam(required = false) String groupCode) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Chỉ giảng viên mới có quyền truy cập.");
        try {
            return ResponseEntity.ok(competencyService.getInstructorStudentProfile(user.id(), studentId, groupCode));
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
            CompetencyRecommendation rec = competencyService.instructorRecommend(user.id(), studentId, body);
            return ResponseEntity.ok(Map.of("success", true, "recommendation", rec));
        } catch (AccessDeniedException ex) {
            return forbidden(ex.getMessage());
        }
    }

    @GetMapping("/instructor/export")
    public ResponseEntity<?> exportInstructorExcel(@AuthenticationPrincipal AuthenticatedUser user,
                                                   @RequestParam(required = false) Long courseId,
                                                   @RequestParam(required = false) Long classroomId,
                                                   @RequestParam(required = false) String groupCode) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Không có quyền xuất báo cáo.");
        byte[] bytes = competencyService.exportInstructorExcelReport(user.id(), courseId, classroomId, groupCode);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"bao-cao-nang-luc.xlsx\"")
                .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                .body(bytes);
    }

    // ==================== MAPPINGS (INSTRUCTOR & ADMIN) ====================

    @PostMapping("/mappings")
    public ResponseEntity<?> saveMapping(@AuthenticationPrincipal AuthenticatedUser user,
                                         @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Không có quyền liên kết kỹ năng.");
        CompetencyMapping m = competencyService.saveMapping(user.id(), body);
        return ResponseEntity.ok(Map.of("success", true, "mapping", m));
    }

    @PostMapping("/mappings/suggest-ai")
    public ResponseEntity<?> suggestTags(@AuthenticationPrincipal AuthenticatedUser user,
                                         @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isInstructor() && !user.isAdmin()) return forbidden("Không có quyền sử dụng gợi ý nhãn.");
        String title = body.get("title") != null ? String.valueOf(body.get("title")) : "";
        String content = body.get("content") != null ? String.valueOf(body.get("content")) : "";
        return ResponseEntity.ok(competencyService.suggestTagsWithAi(title, content));
    }

    // ==================== ADMIN ====================

    @GetMapping("/admin/overview")
    public ResponseEntity<?> getAdminOverview(@AuthenticationPrincipal AuthenticatedUser user) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền truy cập.");
        return ResponseEntity.ok(competencyService.getAdminCatalogAndConfig());
    }

    @PostMapping("/admin/competencies")
    public ResponseEntity<?> createCompetency(@AuthenticationPrincipal AuthenticatedUser user,
                                              @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền thêm kỹ năng.");
        Competency saved = competencyService.saveCompetency(body, null);
        return ResponseEntity.ok(Map.of("success", true, "competency", saved));
    }

    @PutMapping("/admin/competencies/{id}")
    public ResponseEntity<?> updateCompetency(@AuthenticationPrincipal AuthenticatedUser user,
                                              @PathVariable Long id,
                                              @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền cập nhật kỹ năng.");
        Competency saved = competencyService.saveCompetency(body, id);
        return ResponseEntity.ok(Map.of("success", true, "competency", saved));
    }

    @DeleteMapping("/admin/competencies/{id}")
    public ResponseEntity<?> deleteCompetency(@AuthenticationPrincipal AuthenticatedUser user,
                                              @PathVariable Long id) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền xóa kỹ năng.");
        try {
            competencyService.deleteOrDeactivateCompetency(id);
            return ResponseEntity.ok(Map.of("success", true));
        } catch (IllegalStateException ex) {
            return ResponseEntity.status(HttpStatus.CONFLICT).body(Map.of("error", ex.getMessage()));
        }
    }

    @PutMapping("/admin/config")
    public ResponseEntity<?> updateConfig(@AuthenticationPrincipal AuthenticatedUser user,
                                          @RequestBody Map<String, Object> body) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền cấu hình công thức.");
        CompetencyScoringConfig cfg = competencyService.updateScoringConfig(user.id(), body);
        return ResponseEntity.ok(Map.of("success", true, "config", cfg));
    }

    @PostMapping("/admin/recalculate/{studentId}")
    public ResponseEntity<?> adminRecalculate(@AuthenticationPrincipal AuthenticatedUser user,
                                              @PathVariable Long studentId) {
        if (user == null) return unauthorized();
        if (!user.isAdmin()) return forbidden("Chỉ quản trị viên mới có quyền tính lại.");
        return ResponseEntity.ok(Map.of(
                "success", true,
                "profile", engineService.recalculateForStudent(studentId, "ADMIN_RECALC")
        ));
    }

    private ResponseEntity<?> unauthorized() {
        return ResponseEntity.status(HttpStatus.UNAUTHORIZED).body(Map.of("error", "Vui lòng đăng nhập."));
    }

    private ResponseEntity<?> forbidden(String msg) {
        return ResponseEntity.status(HttpStatus.FORBIDDEN).body(Map.of("error", msg));
    }
}
