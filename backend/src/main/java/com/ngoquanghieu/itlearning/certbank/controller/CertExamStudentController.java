package com.ngoquanghieu.itlearning.certbank.controller;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.service.CertFileStorageService;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import com.ngoquanghieu.itlearning.certbank.service.ExamRoomExecutionService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.core.io.ByteArrayResource;
import org.springframework.core.io.Resource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.io.IOException;
import java.util.List;
import java.util.Map;

@Controller
@RequestMapping({"/certbank/simulation", "/certbank/student"})
public class CertExamStudentController {

    @Autowired
    private CertExamRepository examRepository;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private ExamAttemptRepository attemptRepository;

    @Autowired
    private ExamRoomExecutionService examRoomService;

    @Autowired
    private CertFileStorageService fileStorageService;

    @GetMapping
    public String portal(@RequestParam(required = false) Long subjectId) {
        StringBuilder url = new StringBuilder("redirect:/practice?tab=mockExams");
        if (subjectId != null) {
            url.append("&subjectId=").append(subjectId);
        }
        return url.toString();
    }

    @GetMapping({"/exam/{id}", "/exams/{id}"})
    public String examDetail(@PathVariable Long id, Model model, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) {
            return "redirect:/auth/login";
        }

        CertExam exam = examRepository.findById(id).orElseThrow();

        List<ExamAttempt> myHistory = attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()).stream().filter(a -> a.getExam().getId().equals(id)).toList();

        model.addAttribute("exam", exam);
        model.addAttribute("history", myHistory);
        model.addAttribute("user", user);
        model.addAttribute("active", "practice");
        return "certbank/student/detail";
    }

    @RequestMapping(value = {"/exam/{id}/start", "/exams/{id}/start"}, method = {RequestMethod.GET, RequestMethod.POST})
    public String startExam(@PathVariable Long id, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null) return "redirect:/auth/login";

        try {
            ExamAttempt attempt = examRoomService.startExam(id, user);
            return "redirect:/certbank/simulation/room/" + attempt.getId();
        } catch (Exception e) {
            ra.addFlashAttribute("error", e.getMessage());
            return "redirect:/certbank/simulation/exam/" + id;
        }
    }

    @GetMapping({"/room/{attemptId}", "/rooms/{attemptId}"})
    public String examRoom(@PathVariable Long attemptId, Model model, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null) return "redirect:/auth/login";

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElseThrow();
        if (!user.isManager() && !user.id().equals(attempt.getStudentId())) {
            ra.addFlashAttribute("error", "Bạn không có quyền truy cập phòng thi này.");
            return "redirect:/certbank/simulation";
        }
        if (!attempt.isInProgress()) {
            return "redirect:/certbank/simulation/result/" + attemptId;
        }

        model.addAttribute("attempt", attempt);
        model.addAttribute("exam", attempt.getExam());
        model.addAttribute("answers", attempt.getAnswers());
        model.addAttribute("submissions", attempt.getSubmissions());
        model.addAttribute("user", user);
        return "certbank/student/room";
    }

    @PostMapping({"/room/{attemptId}/answer", "/rooms/{attemptId}/answer"})
    @ResponseBody
    public ResponseEntity<Map<String, Object>> recordAnswer(@PathVariable Long attemptId,
                                                            @RequestBody Map<String, Object> payload,
                                                            HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "message", "Vui lòng đăng nhập"));
        }
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || !user.id().equals(attempt.getStudentId())) {
            return ResponseEntity.status(403).body(Map.of("success", false, "message", "Bạn không có quyền ghi đáp án cho phiên thi này"));
        }
        Long qId = Long.valueOf(payload.get("questionId").toString());
        List<?> list = (List<?>) payload.get("optionIds");
        List<Long> optIds = list.stream().map(o -> Long.valueOf(o.toString())).toList();

        examRoomService.saveAnswer(attemptId, qId, optIds);
        return ResponseEntity.ok(Map.of("success", true));
    }

    @PostMapping({"/room/{attemptId}/upload-task", "/rooms/{attemptId}/upload-task"})
    public String uploadTaskFile(@PathVariable Long attemptId,
                                 @RequestParam Long taskId,
                                 @RequestParam("file") MultipartFile file,
                                 HttpSession session,
                                 RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null) return "redirect:/auth/login";
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || !user.id().equals(attempt.getStudentId())) {
            ra.addFlashAttribute("error", "Bạn không có quyền nộp tệp cho phiên thi này.");
            return "redirect:/certbank/simulation";
        }
        try {
            examRoomService.uploadPracticalFile(attemptId, taskId, file);
            ra.addFlashAttribute("success", "Đã nộp bài tập thực hành!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi tải tệp: " + e.getMessage());
        }
        return "redirect:/certbank/simulation/room/" + attemptId;
    }

    @PostMapping({"/room/{attemptId}/submit", "/rooms/{attemptId}/submit"})
    public String submitExam(@PathVariable Long attemptId,
                             @RequestParam(defaultValue = "false") boolean autoSubmit,
                             HttpSession session,
                             RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null) return "redirect:/auth/login";
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElse(null);
        if (attempt == null || (!user.isManager() && !user.id().equals(attempt.getStudentId()))) {
            ra.addFlashAttribute("error", "Bạn không có quyền nộp bài cho phiên thi này.");
            return "redirect:/certbank/simulation";
        }
        examRoomService.submitExam(attemptId, user, autoSubmit);
        return "redirect:/certbank/simulation/result/" + attemptId;
    }

    @GetMapping({"/result/{attemptId}", "/results/{attemptId}"})
    public String examResult(@PathVariable Long attemptId, Model model, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null) {
            return "redirect:/auth/login";
        }

        ExamAttempt attempt = attemptRepository.findById(attemptId).orElseThrow();
        if (!user.isManager() && !user.id().equals(attempt.getStudentId())) {
            ra.addFlashAttribute("error", "Bạn không có quyền xem kết quả thi của học viên khác.");
            return "redirect:/certbank/simulation";
        }
        // Prevent viewing answers/explanations while exam is still IN_PROGRESS
        if (attempt.isInProgress() && !user.isManager()) {
            return "redirect:/certbank/simulation/room/" + attemptId;
        }

        model.addAttribute("attempt", attempt);
        model.addAttribute("exam", attempt.getExam());
        model.addAttribute("answers", attempt.getAnswers());
        model.addAttribute("submissions", attempt.getSubmissions());
        model.addAttribute("user", user);
        return "certbank/student/result";
    }

    @GetMapping("/download/file")
    public ResponseEntity<Resource> downloadStoredFile(@RequestParam String path,
                                                       @RequestParam String name,
                                                       HttpSession session) throws IOException {
        CertUser user = CertUser.from(session);
        if (user == null) {
            return ResponseEntity.status(401).build();
        }
        String normalizedPath = path != null ? path.replace("\\", "/").replaceAll("^/+", "") : "";
        if (normalizedPath.startsWith("submissions/") && !user.isManager()) {
            String[] parts = normalizedPath.split("/");
            if (parts.length < 2) {
                return ResponseEntity.status(403).build();
            }
            try {
                Long ownerAttemptId = Long.valueOf(parts[1]);
                ExamAttempt ownerAttempt = attemptRepository.findById(ownerAttemptId).orElse(null);
                if (ownerAttempt == null || !user.id().equals(ownerAttempt.getStudentId())) {
                    return ResponseEntity.status(403).build();
                }
            } catch (NumberFormatException ex) {
                return ResponseEntity.status(403).build();
            }
        }
        byte[] bytes = fileStorageService.read(path);
        ByteArrayResource bar = new ByteArrayResource(bytes);
        String disposition = org.springframework.http.ContentDisposition.attachment()
                .filename(name != null ? name : "file", java.nio.charset.StandardCharsets.UTF_8)
                .build().toString();
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, disposition)
                .contentType(MediaType.APPLICATION_OCTET_STREAM)
                .body(bar);
    }
}
