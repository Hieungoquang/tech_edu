package com.ngoquanghieu.itlearning.certbank.controller;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.grading.CriterionType;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.GradingCriteriaRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.certbank.service.CertFileStorageService;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.List;
import java.util.Set;

@Controller
@RequestMapping("/certbank/practical-tasks")
public class CertPracticalBankController {

    @Autowired
    private PracticalTaskRepository taskRepository;

    @Autowired
    private GradingCriteriaRepository criteriaRepository;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private CertFileStorageService fileStorageService;

    @Autowired
    private ExamPracticalTaskRepository examPracticalTaskRepository;

    @Autowired
    private TaskSubmissionRepository taskSubmissionRepository;

    @GetMapping
    public String listTasks(@RequestParam(required = false) Long subjectId,
                            Model model, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
        Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);

        List<PracticalTask> tasks = taskRepository.findByStatusNotOrderByIdDesc(CertConstants.CONTENT_ARCHIVED);
        if (activeSubId != null) {
            tasks = tasks.stream().filter(t -> t.getSubject().getId().equals(activeSubId)).toList();
        }

        Subject currentSub = activeSubId != null ? subjectRepository.findById(activeSubId).orElse(null) : null;
        String subCode = currentSub != null ? currentSub.getCode() : "WORD";

        model.addAttribute("user", user);
        model.addAttribute("subjects", subjects);
        model.addAttribute("activeSubjectId", activeSubId);
        model.addAttribute("currentSubject", currentSub);
        model.addAttribute("tasks", tasks);
        model.addAttribute("criterionTypes", CriterionType.forSubject(subCode));
        model.addAttribute("activeNav", "cert-tasks");
        model.addAttribute("pageTitle", "Ngân hàng Bài thực hành Office | TechEdu");

        return "certbank/tasks/index";
    }

    @PostMapping("/create")
    public String createTask(@RequestParam Long subjectId,
                             @RequestParam String title,
                             @RequestParam(required = false) String description,
                             @RequestParam(required = false) String instructionText,
                             @RequestParam(defaultValue = "30") Integer duration,
                             @RequestParam(defaultValue = "100.0") Double maxScore,
                             @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
                             @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
                             HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        try {
            Subject subject = subjectRepository.findById(subjectId).orElseThrow();
            PracticalTask task = new PracticalTask();
            task.setSubject(subject);
            task.setTitle(title.trim());
            task.setDescription(description);
            task.setInstructionText(instructionText);
            task.setDuration(duration);
            task.setMaxScore(maxScore);
            task.setCreatedBy(user.id());
            task.setCreatedByName(user.name());
            task.setStatus(CertConstants.CONTENT_ACTIVE);

            if (instructionFile != null && !instructionFile.isEmpty()) {
                String path = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".txt"));
                task.setInstructionFile(path);
                task.setInstructionFileName(instructionFile.getOriginalFilename());
            }

            if (templateFile != null && !templateFile.isEmpty()) {
                String allowed = CertConstants.allowedSubmissionExtension(subject.getCode());
                Set<String> exts = allowed != null ? Set.of(allowed, ".pdf") : Set.of(".docx", ".xlsx", ".pptx", ".pdf");
                String path = fileStorageService.store(templateFile, "templates", exts);
                task.setTemplateFile(path);
                task.setTemplateFileName(templateFile.getOriginalFilename());
            }

            taskRepository.save(task);
            ra.addFlashAttribute("success", "Đã tạo bài thực hành thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi: " + e.getMessage());
        }
        return "redirect:/certbank/practical-tasks?subjectId=" + subjectId;
    }

    @GetMapping("/{id}/criteria")
    public String editCriteria(@PathVariable Long id, Model model, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        PracticalTask task = taskRepository.findById(id).orElseThrow();
        String subCode = task.getSubject().getCode();

        model.addAttribute("task", task);
        model.addAttribute("criteriaList", criteriaRepository.findByPracticalTaskIdOrderByOrderIndexAsc(id));
        model.addAttribute("criterionTypes", CriterionType.forSubject(subCode));
        model.addAttribute("user", user);
        return "certbank/tasks/criteria";
    }

    @PostMapping("/{id}/criteria/add")
    public String addCriterion(@PathVariable Long id,
                               @RequestParam String name,
                               @RequestParam String criterionType,
                               @RequestParam(required = false) String expectedValue,
                               @RequestParam(defaultValue = "10.0") Double score,
                               HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        PracticalTask task = taskRepository.findById(id).orElseThrow();
        int nextOrder = task.getCriteria().size() + 1;
        GradingCriteria c = new GradingCriteria(name.trim(), criterionType, expectedValue, score, nextOrder);
        c.setPracticalTask(task);
        criteriaRepository.save(c);

        ra.addFlashAttribute("success", "Đã thêm tiêu chí chấm!");
        return "redirect:/certbank/practical-tasks/" + id + "/criteria";
    }

    @PostMapping("/criteria/delete/{critId}")
    public String deleteCriterion(@PathVariable Long critId, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";
        GradingCriteria c = criteriaRepository.findById(critId).orElseThrow();
        Long taskId = c.getPracticalTask().getId();
        criteriaRepository.delete(c);
        ra.addFlashAttribute("success", "Đã xóa tiêu chí.");
        return "redirect:/certbank/practical-tasks/" + taskId + "/criteria";
    }

    @GetMapping("/api/{id}")
    @ResponseBody
    public org.springframework.http.ResponseEntity<?> getTaskJson(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return org.springframework.http.ResponseEntity.status(403).build();
        return taskRepository.findById(id)
                .map(t -> {
                    java.util.Map<String, Object> map = new java.util.HashMap<>();
                    map.put("id", t.getId());
                    map.put("title", t.getTitle());
                    map.put("description", t.getDescription());
                    map.put("instructionText", t.getInstructionText());
                    map.put("duration", t.getDuration());
                    map.put("maxScore", t.getMaxScore());
                    map.put("instructionFileName", t.getInstructionFileName());
                    map.put("templateFileName", t.getTemplateFileName());
                    return org.springframework.http.ResponseEntity.ok(map);
                })
                .orElse(org.springframework.http.ResponseEntity.notFound().build());
    }

    @PostMapping("/update/{id}")
    public String updateTask(@PathVariable Long id,
                             @RequestParam String title,
                             @RequestParam(required = false) String description,
                             @RequestParam(required = false) String instructionText,
                             @RequestParam(defaultValue = "30") Integer duration,
                             @RequestParam(defaultValue = "100.0") Double maxScore,
                             @RequestParam(value = "instructionFile", required = false) MultipartFile instructionFile,
                             @RequestParam(value = "templateFile", required = false) MultipartFile templateFile,
                             HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        Long subjectId = null;
        try {
            PracticalTask task = taskRepository.findById(id).orElseThrow();
            if (!user.canModify(task.getCreatedBy())) {
                ra.addFlashAttribute("error", "Bạn không có quyền sửa bài thực hành này.");
                return "redirect:/certbank/practical-tasks";
            }
            subjectId = task.getSubject().getId();
            task.setTitle(title.trim());
            task.setDescription(description);
            task.setInstructionText(instructionText);
            task.setDuration(duration);
            task.setMaxScore(maxScore);

            if (instructionFile != null && !instructionFile.isEmpty()) {
                String oldInstruction = task.getInstructionFile();
                String path = fileStorageService.store(instructionFile, "instructions", Set.of(".pdf", ".docx", ".txt"));
                task.setInstructionFile(path);
                task.setInstructionFileName(instructionFile.getOriginalFilename());
                if (oldInstruction != null) fileStorageService.deleteQuietly(oldInstruction);
            }

            if (templateFile != null && !templateFile.isEmpty()) {
                String oldTemplate = task.getTemplateFile();
                String allowed = CertConstants.allowedSubmissionExtension(task.getSubject().getCode());
                Set<String> exts = allowed != null ? Set.of(allowed, ".pdf") : Set.of(".docx", ".xlsx", ".pptx", ".pdf");
                String path = fileStorageService.store(templateFile, "templates", exts);
                task.setTemplateFile(path);
                task.setTemplateFileName(templateFile.getOriginalFilename());
                if (oldTemplate != null) fileStorageService.deleteQuietly(oldTemplate);
            }

            taskRepository.save(task);
            ra.addFlashAttribute("success", "Đã cập nhật bài thực hành thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi cập nhật: " + e.getMessage());
        }
        return "redirect:/certbank/practical-tasks" + (subjectId != null ? "?subjectId=" + subjectId : "");
    }

    @PostMapping("/delete/{id}")
    @org.springframework.transaction.annotation.Transactional
    public String deleteTask(@PathVariable Long id, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        Long subjectId = null;
        try {
            var taskOpt = taskRepository.findById(id);
            if (taskOpt.isPresent()) {
                PracticalTask t = taskOpt.get();
                subjectId = t.getSubject() != null ? t.getSubject().getId() : null;
                if (user.canModify(t.getCreatedBy())) {
                    if (t.getInstructionFile() != null) fileStorageService.deleteQuietly(t.getInstructionFile());
                    if (t.getTemplateFile() != null) fileStorageService.deleteQuietly(t.getTemplateFile());

                    // Xóa file nộp của học viên nếu có
                    List<TaskSubmission> submissions = taskSubmissionRepository.findByTaskId(id);
                    for (TaskSubmission sub : submissions) {
                        if (sub.getStoredPath() != null) fileStorageService.deleteQuietly(sub.getStoredPath());
                    }
                    taskSubmissionRepository.deleteAll(submissions);

                    // Xóa liên kết trong các đề thi
                    examPracticalTaskRepository.deleteByTaskId(id);

                    // Xóa tiêu chí chấm
                    criteriaRepository.deleteAll(criteriaRepository.findByPracticalTaskIdOrderByOrderIndexAsc(id));

                    taskRepository.delete(t);
                    ra.addFlashAttribute("success", "Đã xóa bài thực hành khỏi ngân hàng và các đề thi liên quan!");
                } else {
                    ra.addFlashAttribute("error", "Bạn không có quyền xóa bài thực hành này.");
                }
            }
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi xóa bài thực hành: " + e.getMessage());
        }
        return "redirect:/certbank/practical-tasks" + (subjectId != null ? "?subjectId=" + subjectId : "");
    }

    @GetMapping("/download/file")
    public org.springframework.http.ResponseEntity<byte[]> downloadFile(@RequestParam String path,
                                                                        @RequestParam(required = false) String name,
                                                                        HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return org.springframework.http.ResponseEntity.status(403).build();

        try {
            byte[] bytes = fileStorageService.read(path);
            String downloadName = (name != null && !name.isBlank()) ? name : "file";
            String encoded = java.net.URLEncoder.encode(downloadName, java.nio.charset.StandardCharsets.UTF_8).replace("+", "%20");
            return org.springframework.http.ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename*=UTF-8''" + encoded)
                    .header(org.springframework.http.HttpHeaders.CONTENT_TYPE, org.springframework.http.MediaType.APPLICATION_OCTET_STREAM_VALUE)
                    .body(bytes);
        } catch (Exception e) {
            return org.springframework.http.ResponseEntity.notFound().build();
        }
    }
}
