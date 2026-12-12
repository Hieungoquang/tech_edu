package com.ngoquanghieu.itlearning.codingchallenge.controller;

import com.ngoquanghieu.itlearning.codingchallenge.entity.CodeSubmission;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.codingchallenge.repository.CodeSubmissionRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService.ChallengeInput;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;

/**
 * REST API cho Coding Challenges.
 *
 * <pre>
 * GET    /api/challenges/languages              Ngôn ngữ hỗ trợ trên máy chủ
 * GET    /api/challenges                        (GV) Danh sách + thống kê
 * GET    /api/challenges/{id}/manage            (GV) Chi tiết đầy đủ kể cả test ẩn
 * POST   /api/challenges                        (GV) Tạo mới
 * PUT    /api/challenges/{id}                   (GV) Cập nhật
 * DELETE /api/challenges/{id}                   (GV) Xóa
 * POST   /api/challenges/{id}/toggle-publish    (GV) Xuất bản / ẩn
 * GET    /api/challenges/{id}/submissions       GV: tất cả, HV: của mình
 * GET    /api/challenges/submissions/{sid}      Chi tiết bài nộp
 * POST   /api/challenges/{id}/run               Chạy thử (test công khai / input tự nhập)
 * POST   /api/challenges/{id}/submit            Nộp bài chấm toàn bộ test
 * GET    /api/challenges/lessons?courseId=      (GV) Bài học của khóa (để gắn challenge)
 * </pre>
 */
@RestController
@RequestMapping("/api/challenges")
public class CodingChallengeApiController {

    @Autowired private CodingChallengeService service;
    @Autowired private CodeRunnerService runner;
    @Autowired private CodeSubmissionRepository submissionRepository;
    @Autowired private LessonRepository lessonRepository;
    @Autowired private CourseRepository courseRepository;

    public record RunRequest(String language, String sourceCode, String customInput) {}

    // ======================= Helpers =======================

    private static Long userId(HttpSession s) {
        Object v = s.getAttribute("userId");
        return v instanceof Long l ? l : null;
    }

    private static String userName(HttpSession s) {
        Object full = s.getAttribute("userFullName");
        if (full instanceof String f && !f.isBlank()) return f;
        Object un = s.getAttribute("userName");
        return un == null ? null : un.toString();
    }

    private static boolean isManager(HttpSession s) {
        Object role = s.getAttribute("userRole");
        if (role == null) return false;
        String r = role.toString().toUpperCase(Locale.ROOT);
        return r.equals("ADMIN") || r.equals("INSTRUCTOR");
    }

    private static ResponseEntity<Map<String, Object>> error(HttpStatus status, String message) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("success", false);
        m.put("message", message);
        return ResponseEntity.status(status).body(m);
    }

    private ResponseEntity<Map<String, Object>> requireManager(HttpSession s) {
        if (userId(s) == null) return error(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        if (!isManager(s)) return error(HttpStatus.FORBIDDEN, "Chỉ giảng viên / quản trị viên được thực hiện thao tác này");
        return null;
    }

    private Map<String, Object> toManageDto(CodingChallenge c) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("challenge", c);
        m.put("allowedLanguages", service.getAllowedLanguages(c));
        m.put("starterCodes", service.getStarterCodes(c));
        m.put("testCases", service.getTestCases(c.getId()));
        m.put("stats", service.stats(c));
        return m;
    }

    // ======================= Endpoints =======================

    @GetMapping("/languages")
    public Map<String, Object> languages() {
        return runner.describeLanguages();
    }

    @GetMapping
    public ResponseEntity<?> list(HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        List<Map<String, Object>> out = new ArrayList<>();
        for (CodingChallenge c : service.listAll()) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("challenge", c);
            m.put("allowedLanguages", service.getAllowedLanguages(c));
            m.put("stats", service.stats(c));
            out.add(m);
        }
        return ResponseEntity.ok(out);
    }

    private boolean canModifyChallenge(CodingChallenge c, HttpSession session) {
        if (c == null || session == null) return false;
        return com.ngoquanghieu.itlearning.common.controller.WebApiHelper.canModifyInstructorResource(session, c.getCreatedById());
    }

    @GetMapping("/{id}/manage")
    public ResponseEntity<?> manage(@PathVariable Long id, HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        try {
            CodingChallenge c = service.getOrThrow(id);
            if (!canModifyChallenge(c, session)) {
                return error(HttpStatus.FORBIDDEN, "Bạn không có quyền quản lý bài tập này");
            }
            return ResponseEntity.ok(toManageDto(c));
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @PostMapping
    public ResponseEntity<?> create(@RequestBody ChallengeInput input, HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        try {
            CodingChallenge c = service.create(input, userId(session), userName(session));
            return ResponseEntity.ok(Map.of("success", true, "id", c.getId(), "message", "Đã tạo bài tập"));
        } catch (IllegalArgumentException | IllegalStateException e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PutMapping("/{id}")
    public ResponseEntity<?> update(@PathVariable Long id, @RequestBody ChallengeInput input, HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        try {
            CodingChallenge existing = service.getOrThrow(id);
            if (!canModifyChallenge(existing, session)) {
                return error(HttpStatus.FORBIDDEN, "Bạn không có quyền chỉnh sửa bài tập này");
            }
            service.update(id, input);
            return ResponseEntity.ok(Map.of("success", true, "id", id, "message", "Đã cập nhật bài tập"));
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        } catch (IllegalArgumentException | IllegalStateException e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @DeleteMapping("/{id}")
    public ResponseEntity<?> delete(@PathVariable Long id, HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        try {
            CodingChallenge existing = service.getOrThrow(id);
            if (!canModifyChallenge(existing, session)) {
                return error(HttpStatus.FORBIDDEN, "Bạn không có quyền xóa bài tập này");
            }
            service.delete(id);
            return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài tập"));
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        }
    }

    @PostMapping("/{id}/toggle-publish")
    public ResponseEntity<?> togglePublish(@PathVariable Long id, HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        try {
            CodingChallenge existing = service.getOrThrow(id);
            if (!canModifyChallenge(existing, session)) {
                return error(HttpStatus.FORBIDDEN, "Bạn không có quyền thay đổi trạng thái bài tập này");
            }
            CodingChallenge c = service.togglePublish(id);
            return ResponseEntity.ok(Map.of("success", true, "isPublished", c.getIsPublished()));
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        } catch (IllegalStateException e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @GetMapping("/lessons")
    public ResponseEntity<?> lessons(@RequestParam Long courseId, HttpSession session) {
        var deny = requireManager(session);
        if (deny != null) return deny;
        List<Map<String, Object>> out = new ArrayList<>();
        lessonRepository.findByCourseIdOrderByOrderIndex(courseId).forEach(l ->
                out.add(Map.of("id", l.getId(), "title", l.getTitle())));
        return ResponseEntity.ok(out);
    }

    @GetMapping("/{id}/submissions")
    public ResponseEntity<?> submissions(@PathVariable Long id, HttpSession session) {
        Long uid = userId(session);
        if (uid == null) return error(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        CodingChallenge challenge = null;
        try {
            challenge = service.getOrThrow(id);
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, "Không tìm thấy bài tập");
        }
        boolean canViewAll = canModifyChallenge(challenge, session);
        List<CodeSubmission> list = canViewAll
                ? submissionRepository.findByChallengeIdOrderByCreatedAtDesc(id)
                : submissionRepository.findByUserIdAndChallengeIdOrderByCreatedAtDesc(uid, id);
        List<Map<String, Object>> out = new ArrayList<>();
        for (CodeSubmission s : list) {
            Map<String, Object> m = new LinkedHashMap<>();
            m.put("id", s.getId());
            m.put("userId", s.getUserId());
            m.put("userName", s.getUserName());
            m.put("language", s.getLanguage());
            m.put("status", s.getStatus());
            m.put("passedCount", s.getPassedCount());
            m.put("totalCount", s.getTotalCount());
            m.put("score", s.getScore());
            m.put("maxRuntimeMs", s.getMaxRuntimeMs());
            m.put("createdAt", s.getCreatedAt() == null ? null : s.getCreatedAt().toString());
            out.add(m);
        }
        return ResponseEntity.ok(out);
    }

    @GetMapping("/submissions/{sid}")
    public ResponseEntity<?> submissionDetail(@PathVariable Long sid, HttpSession session) {
        Long uid = userId(session);
        if (uid == null) return error(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        Optional<CodeSubmission> opt = submissionRepository.findById(sid);
        if (opt.isEmpty()) return error(HttpStatus.NOT_FOUND, "Không tìm thấy bài nộp");
        CodeSubmission s = opt.get();
        boolean isOwner = uid.equals(s.getUserId());
        boolean canManageChallenge = false;
        if (!isOwner && s.getChallengeId() != null) {
            try {
                canManageChallenge = canModifyChallenge(service.getOrThrow(s.getChallengeId()), session);
            } catch (NoSuchElementException ignored) {}
        }
        if (!isOwner && !canManageChallenge) {
            return error(HttpStatus.FORBIDDEN, "Bạn không có quyền xem bài nộp này");
        }
        return ResponseEntity.ok(s);
    }

    @PostMapping("/{id}/run")
    public ResponseEntity<?> run(@PathVariable Long id, @RequestBody RunRequest req, HttpSession session) {
        if (userId(session) == null) return error(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        try {
            CodingChallenge c = service.getOrThrow(id);
            if (!Boolean.TRUE.equals(c.getIsPublished()) && !isManager(session)) {
                return error(HttpStatus.NOT_FOUND, "Bài tập chưa được xuất bản");
            }
            return ResponseEntity.ok(service.run(id, req.language(), req.sourceCode(), req.customInput()));
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        } catch (IllegalArgumentException | IllegalStateException e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }

    @PostMapping("/{id}/submit")
    public ResponseEntity<?> submit(@PathVariable Long id, @RequestBody RunRequest req, HttpSession session) {
        Long uid = userId(session);
        if (uid == null) return error(HttpStatus.UNAUTHORIZED, "Vui lòng đăng nhập");
        try {
            CodingChallenge c = service.getOrThrow(id);
            if (!Boolean.TRUE.equals(c.getIsPublished()) && !isManager(session)) {
                return error(HttpStatus.NOT_FOUND, "Bài tập chưa được xuất bản");
            }
            return ResponseEntity.ok(service.submit(id, uid, userName(session), req.language(), req.sourceCode()));
        } catch (NoSuchElementException e) {
            return error(HttpStatus.NOT_FOUND, e.getMessage());
        } catch (IllegalArgumentException | IllegalStateException e) {
            return error(HttpStatus.BAD_REQUEST, e.getMessage());
        }
    }
}
