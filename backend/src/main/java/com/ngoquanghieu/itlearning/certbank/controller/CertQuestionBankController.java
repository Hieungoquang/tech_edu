package com.ngoquanghieu.itlearning.certbank.controller;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionTopic;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import com.ngoquanghieu.itlearning.certbank.service.CertUser;
import com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Controller
@RequestMapping("/certbank/questions")
public class CertQuestionBankController {

    @Autowired
    private BankQuestionRepository questionRepository;

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private QuestionTopicRepository topicRepository;

    @Autowired
    private ExcelQuestionImportService excelImportService;

    @Autowired
    private ExamQuestionRepository examQuestionRepository;

    @Autowired
    private StudentAnswerRepository studentAnswerRepository;

    @GetMapping
    public String listQuestions(@RequestParam(required = false) Long subjectId,
                                @RequestParam(required = false) Long topicId,
                                @RequestParam(required = false) String difficulty,
                                @RequestParam(required = false) String type,
                                @RequestParam(required = false) String keyword,
                                Model model, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
        Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);

        List<BankQuestion> allSubjectQuestions = questionRepository.findAll().stream()
                .filter(q -> activeSubId == null || (q.getSubject() != null && q.getSubject().getId().equals(activeSubId)))
                .sorted(Comparator.comparing(BankQuestion::getId, Comparator.nullsLast(Comparator.reverseOrder())))
                .toList();

        long totalSubjectCount = allSubjectQuestions.size();
        long easyCount = allSubjectQuestions.stream().filter(q -> CertConstants.EASY.equalsIgnoreCase(q.getDifficulty())).count();
        long mediumCount = allSubjectQuestions.stream().filter(q -> CertConstants.MEDIUM.equalsIgnoreCase(q.getDifficulty())).count();
        long hardCount = allSubjectQuestions.stream().filter(q -> CertConstants.HARD.equalsIgnoreCase(q.getDifficulty())).count();

        List<BankQuestion> questions = new ArrayList<>(allSubjectQuestions);

        if (topicId != null) {
            questions = questions.stream().filter(q -> q.getTopic() != null && q.getTopic().getId().equals(topicId)).toList();
        }
        if (difficulty != null && !difficulty.isBlank()) {
            questions = questions.stream().filter(q -> difficulty.equalsIgnoreCase(q.getDifficulty())).toList();
        }
        if (type != null && !type.isBlank()) {
            questions = questions.stream().filter(q -> type.equalsIgnoreCase(q.getType())).toList();
        }
        if (keyword != null && !keyword.isBlank()) {
            String kw = keyword.trim().toLowerCase();
            questions = questions.stream().filter(q -> {
                boolean matchContent = q.getContent() != null && q.getContent().toLowerCase().contains(kw);
                boolean matchTopic = q.getTopic() != null && q.getTopic().getName() != null && q.getTopic().getName().toLowerCase().contains(kw);
                boolean matchOption = q.getOptions() != null && q.getOptions().stream()
                        .anyMatch(o -> o.getContent() != null && o.getContent().toLowerCase().contains(kw));
                return matchContent || matchTopic || matchOption;
            }).toList();
        }

        List<QuestionTopic> topics = activeSubId != null
                ? topicRepository.findBySubjectIdOrderByNameAsc(activeSubId)
                : List.of();

        model.addAttribute("user", user);
        model.addAttribute("subjects", subjects);
        model.addAttribute("activeSubjectId", activeSubId);
        model.addAttribute("selectedTopicId", topicId);
        model.addAttribute("selectedDifficulty", difficulty != null ? difficulty : "");
        model.addAttribute("selectedType", type != null ? type : "");
        model.addAttribute("keyword", keyword != null ? keyword.trim() : "");
        model.addAttribute("topics", topics);
        model.addAttribute("questions", questions);
        model.addAttribute("totalSubjectCount", totalSubjectCount);
        model.addAttribute("easyCount", easyCount);
        model.addAttribute("mediumCount", mediumCount);
        model.addAttribute("hardCount", hardCount);
        model.addAttribute("questionTypes", CertConstants.QUESTION_TYPES);
        model.addAttribute("difficulties", CertConstants.DIFFICULTIES);
        model.addAttribute("activeNav", "cert-questions");
        model.addAttribute("pageTitle", "Ngân hàng Câu hỏi Trắc nghiệm | TechEdu");

        return "certbank/questions/index";
    }

    @PostMapping("/create")
    @Transactional
    public String createQuestion(@RequestParam Long subjectId,
                                 @RequestParam(required = false) Long topicId,
                                 @RequestParam(required = false) String newTopicName,
                                 @RequestParam String content,
                                 @RequestParam String type,
                                 @RequestParam String difficulty,
                                 @RequestParam(defaultValue = "10.0") Double score,
                                 @RequestParam(required = false) String explanation,
                                 @RequestParam List<String> optionTexts,
                                 @RequestParam(required = false) List<Integer> correctIndices,
                                 HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        try {
            Subject subject = subjectRepository.findById(subjectId).orElseThrow();
            BankQuestion q = new BankQuestion();
            q.setSubject(subject);

            if (newTopicName != null && !newTopicName.trim().isEmpty()) {
                String tName = newTopicName.trim();
                QuestionTopic topic = topicRepository.findBySubjectIdAndNameIgnoreCase(subjectId, tName)
                        .orElseGet(() -> topicRepository.save(new QuestionTopic(subject, tName)));
                q.setTopic(topic);
            } else if (topicId != null) {
                topicRepository.findById(topicId).ifPresent(q::setTopic);
            }

            q.setContent(content.trim());
            q.setType(type);
            q.setDifficulty(difficulty);
            q.setScore(score != null ? score : 10.0);
            q.setExplanation(explanation != null && !explanation.isBlank() ? explanation.trim() : null);
            q.setCreatedBy(user.id());
            q.setCreatedByName(user.name());
            q.setStatus(CertConstants.CONTENT_ACTIVE);

            if (correctIndices == null || correctIndices.isEmpty()) {
                correctIndices = List.of(0);
            }

            for (int i = 0; i < optionTexts.size(); i++) {
                String text = optionTexts.get(i).trim();
                if (!text.isEmpty()) {
                    boolean isCorrect = correctIndices.contains(i);
                    q.addOption(new QuestionOption(text, isCorrect, i));
                }
            }

            questionRepository.save(q);
            ra.addFlashAttribute("success", "Đã thêm câu hỏi trắc nghiệm vào ngân hàng thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi khi thêm câu hỏi: " + e.getMessage());
        }
        return "redirect:/certbank/questions?subjectId=" + subjectId;
    }

    @GetMapping("/import/template")
    public ResponseEntity<byte[]> downloadExcelTemplate() {
        try {
            byte[] bytes = excelImportService.generateSampleExcelTemplate();
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Mau_Import_Cau_Hoi_Trac_Nghiem_TechEdu.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @GetMapping("/export-excel")
    public ResponseEntity<byte[]> exportQuestionsExcel(@RequestParam(required = false) Long subjectId, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) {
            return ResponseEntity.status(403).build();
        }
        try {
            List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
            Long activeSubId = (subjectId != null) ? subjectId : (!subjects.isEmpty() ? subjects.get(0).getId() : null);
            Subject subject = activeSubId != null ? subjectRepository.findById(activeSubId).orElse(null) : null;

            List<BankQuestion> questions = questionRepository.findAll().stream()
                    .filter(q -> activeSubId == null || (q.getSubject() != null && q.getSubject().getId().equals(activeSubId)))
                    .sorted(Comparator.comparing(BankQuestion::getId))
                    .toList();

            String subName = subject != null ? subject.getName() : "Ngan_Hang_Cau_Hoi";
            byte[] bytes = excelImportService.exportQuestionsToExcel(questions, subName);

            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Ngan_Hang_Cau_Hoi_TechEdu.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/import/preview")
    @Transactional
    public String previewImport(@RequestParam("file") MultipartFile file,
                                @RequestParam Long subjectId,
                                @RequestParam(required = false, defaultValue = "false") boolean directCommit,
                                Model model, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        var result = excelImportService.previewFile(file, subjectId);

        if (directCommit && result.valid() && result.validRows() > 0) {
            int count = excelImportService.commitImport(result.rows(), subjectId, user);
            ra.addFlashAttribute("success", "Đã import trực tiếp thành công " + count + " câu hỏi trắc nghiệm từ file ("
                    + (result.errorRows() > 0 ? "bỏ qua " + result.errorRows() + " dòng lỗi" : "tất cả hợp lệ") + ")!");
            return "redirect:/certbank/questions?subjectId=" + subjectId;
        }

        session.setAttribute("EXCEL_IMPORT_PREVIEW", result);
        session.setAttribute("EXCEL_IMPORT_SUBJ", subjectId);

        List<Subject> subjects = subjectRepository.findAllByOrderByIdAsc();
        Subject selectedSubject = subjectRepository.findById(subjectId).orElse(null);

        model.addAttribute("preview", result);
        model.addAttribute("subjectId", subjectId);
        model.addAttribute("selectedSubject", selectedSubject);
        model.addAttribute("subjects", subjects);
        model.addAttribute("fileName", file != null ? file.getOriginalFilename() : "");
        model.addAttribute("user", user);
        model.addAttribute("activeNav", "cert-questions");
        return "certbank/questions/import-preview";
    }

    @PostMapping("/import/commit")
    @Transactional
    public String commitImport(@RequestParam(required = false) Long targetSubjectId,
                               HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        var preview = (ExcelQuestionImportService.ImportPreviewResult) session.getAttribute("EXCEL_IMPORT_PREVIEW");
        Long subjectId = targetSubjectId != null ? targetSubjectId : (Long) session.getAttribute("EXCEL_IMPORT_SUBJ");

        if (preview == null || subjectId == null) {
            ra.addFlashAttribute("error", "Phiên import đã hết hạn, vui lòng tải lại file.");
            return "redirect:/certbank/questions";
        }

        int count = excelImportService.commitImport(preview.rows(), subjectId, user);
        session.removeAttribute("EXCEL_IMPORT_PREVIEW");
        session.removeAttribute("EXCEL_IMPORT_SUBJ");

        ra.addFlashAttribute("success", "Nhập thành công " + count + " câu hỏi trắc nghiệm vào Ngân hàng câu hỏi!");
        return "redirect:/certbank/questions?subjectId=" + subjectId;
    }

    @GetMapping("/api/{id}")
    @ResponseBody
    public ResponseEntity<?> getQuestionJson(@PathVariable Long id, HttpSession session) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return ResponseEntity.status(403).build();
        return questionRepository.findById(id)
                .map(q -> {
                    Map<String, Object> map = new HashMap<>();
                    map.put("id", q.getId());
                    map.put("content", q.getContent());
                    map.put("type", q.getType());
                    map.put("difficulty", q.getDifficulty());
                    map.put("score", q.getScore());
                    map.put("explanation", q.getExplanation());
                    map.put("topicId", q.getTopic() != null ? q.getTopic().getId() : null);
                    map.put("subjectId", q.getSubject() != null ? q.getSubject().getId() : null);
                    List<Map<String, Object>> opts = new ArrayList<>();
                    for (int i = 0; i < q.getOptions().size(); i++) {
                        var o = q.getOptions().get(i);
                        Map<String, Object> optMap = new HashMap<>();
                        optMap.put("text", o.getContent());
                        optMap.put("isCorrect", o.getIsCorrect());
                        optMap.put("order", i);
                        opts.add(optMap);
                    }
                    map.put("options", opts);
                    return ResponseEntity.ok(map);
                })
                .orElse(ResponseEntity.notFound().build());
    }

    @PostMapping("/update/{id}")
    @Transactional
    public String updateQuestion(@PathVariable Long id,
                                 @RequestParam(required = false) Long topicId,
                                 @RequestParam(required = false) String newTopicName,
                                 @RequestParam String content,
                                 @RequestParam String type,
                                 @RequestParam String difficulty,
                                 @RequestParam(defaultValue = "10.0") Double score,
                                 @RequestParam(required = false) String explanation,
                                 @RequestParam List<String> optionTexts,
                                 @RequestParam(required = false) List<Integer> correctIndices,
                                 HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        Long subjectId = null;
        try {
            BankQuestion q = questionRepository.findById(id).orElseThrow();
            if (!user.canModify(q.getCreatedBy())) {
                ra.addFlashAttribute("error", "Bạn không có quyền sửa câu hỏi này.");
                return "redirect:/certbank/questions";
            }
            subjectId = q.getSubject().getId();

            if (newTopicName != null && !newTopicName.trim().isEmpty()) {
                String tName = newTopicName.trim();
                Long finalSubId = subjectId;
                QuestionTopic topic = topicRepository.findBySubjectIdAndNameIgnoreCase(finalSubId, tName)
                        .orElseGet(() -> topicRepository.save(new QuestionTopic(q.getSubject(), tName)));
                q.setTopic(topic);
            } else if (topicId != null) {
                topicRepository.findById(topicId).ifPresent(q::setTopic);
            } else {
                q.setTopic(null);
            }

            q.setContent(content.trim());
            q.setType(type);
            q.setDifficulty(difficulty);
            q.setScore(score != null ? score : 10.0);
            q.setExplanation(explanation != null && !explanation.isBlank() ? explanation.trim() : null);
            q.setUpdatedAt(LocalDateTime.now());

            if (correctIndices == null || correctIndices.isEmpty()) {
                correctIndices = List.of(0);
            }

            // Update existing options in-place to preserve QuestionOption IDs referenced by StudentAnswer
            List<QuestionOption> existingOpts = q.getOptions();
            List<QuestionOption> validOptions = new java.util.ArrayList<>();
            int validIdx = 0;
            for (int i = 0; i < optionTexts.size(); i++) {
                String text = optionTexts.get(i).trim();
                if (!text.isEmpty()) {
                    boolean isCorrect = correctIndices.contains(i);
                    if (validIdx < existingOpts.size()) {
                        QuestionOption existing = existingOpts.get(validIdx);
                        existing.setContent(text);
                        existing.setIsCorrect(isCorrect);
                        existing.setOptionOrder(validIdx);
                        validOptions.add(existing);
                    } else {
                        QuestionOption added = new QuestionOption(text, isCorrect, validIdx);
                        added.setQuestion(q);
                        existingOpts.add(added);
                        validOptions.add(added);
                    }
                    validIdx++;
                }
            }
            while (existingOpts.size() > validOptions.size()) {
                existingOpts.remove(existingOpts.size() - 1);
            }
            questionRepository.save(q);
            ra.addFlashAttribute("success", "Đã cập nhật câu hỏi thành công!");
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi cập nhật câu hỏi: " + e.getMessage());
        }
        return "redirect:/certbank/questions" + (subjectId != null ? "?subjectId=" + subjectId : "");
    }

    @PostMapping("/delete/{id}")
    @Transactional
    public String deleteQuestion(@PathVariable Long id, HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        Long subjectId = null;
        try {
            var qOpt = questionRepository.findById(id);
            if (qOpt.isPresent()) {
                var q = qOpt.get();
                subjectId = q.getSubject() != null ? q.getSubject().getId() : null;
                if (user.canModify(q.getCreatedBy())) {
                    studentAnswerRepository.deleteByQuestionId(id);
                    examQuestionRepository.deleteByQuestionId(id);
                    questionRepository.delete(q);
                    ra.addFlashAttribute("success", "Đã xóa câu hỏi khỏi ngân hàng và các đề thi liên quan!");
                } else {
                    ra.addFlashAttribute("error", "Bạn không có quyền xóa câu hỏi này.");
                }
            }
        } catch (Exception e) {
            ra.addFlashAttribute("error", "Lỗi xóa câu hỏi: " + e.getMessage());
        }
        return "redirect:/certbank/questions" + (subjectId != null ? "?subjectId=" + subjectId : "");
    }

    @PostMapping("/bulk-delete")
    @Transactional
    public String bulkDeleteQuestions(@RequestParam(required = false) List<Long> questionIds,
                                      @RequestParam(required = false) Long subjectId,
                                      HttpSession session, RedirectAttributes ra) {
        CertUser user = CertUser.from(session);
        if (user == null || !user.isManager()) return "redirect:/auth/login";

        if (questionIds == null || questionIds.isEmpty()) {
            ra.addFlashAttribute("error", "Vui lòng chọn ít nhất 1 câu hỏi để xóa.");
            return "redirect:/certbank/questions" + (subjectId != null ? "?subjectId=" + subjectId : "");
        }

        int deleted = 0;
        for (Long qId : questionIds) {
            var qOpt = questionRepository.findById(qId);
            if (qOpt.isPresent() && user.canModify(qOpt.get().getCreatedBy())) {
                studentAnswerRepository.deleteByQuestionId(qId);
                examQuestionRepository.deleteByQuestionId(qId);
                questionRepository.delete(qOpt.get());
                deleted++;
            }
        }
        ra.addFlashAttribute("success", "Đã xóa thành công " + deleted + " câu hỏi đã chọn!");
        return "redirect:/certbank/questions" + (subjectId != null ? "?subjectId=" + subjectId : "");
    }
}
