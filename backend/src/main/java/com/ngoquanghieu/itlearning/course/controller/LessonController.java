package com.ngoquanghieu.itlearning.course.controller;

import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@Controller
@RequestMapping("/lessons")
public class LessonController {

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.course.repository.CourseRepository courseRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.exam.repository.MockExamRepository mockExamRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.practice.repository.QuestionRepository questionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.practice.service.QuizFileParserService quizFileParserService;

    @Autowired
    private com.ngoquanghieu.itlearning.practice.service.OfficePracticeEvaluationService officePracticeEvaluationService;

    @Autowired
    private com.ngoquanghieu.itlearning.practice.service.AutoGradingService autoGradingService;

    @Autowired
    private com.ngoquanghieu.itlearning.document.repository.DocumentRepository documentRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.notification.service.NotificationService notificationService;

    @Autowired
    private com.ngoquanghieu.itlearning.course.service.LessonDocumentParserService lessonDocumentParserService;

    @Autowired
    private com.ngoquanghieu.itlearning.gamification.service.GamificationService gamificationService;

    @Autowired(required = false)
    private com.ngoquanghieu.itlearning.AI.service.AsyncAiIndexingService asyncAiIndexingService;

    // POST - Thẩm định tự động bài nộp Tin học văn phòng (Excel/Word/PowerPoint) bằng Apache POI & Rubric Rule-based
    @PostMapping("/evaluate-practice")
    @ResponseBody
    public java.util.Map<String, Object> evaluateStudentOfficePractice(
            @RequestParam("practiceFile") org.springframework.web.multipart.MultipartFile practiceFile,
            @RequestParam(value = "lessonId", required = false) Long lessonId,
            HttpSession session) {
        java.util.Map<String, Object> response = new java.util.HashMap<>();
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            response.put("success", false);
            response.put("message", "Vui lòng đăng nhập để nộp bài thực hành.");
            return response;
        }
        try {
            var result = autoGradingService.processAndGradeSubmission(practiceFile, userId, lessonId);
            response.put("success", result.isSuccess());
            response.put("passed", result.isPassed());
            response.put("score", result.getScore());
            response.put("fileType", result.getFileType());
            response.put("fileName", result.getFileName());
            response.put("summary", result.getSummary());
            response.put("details", result.getDetails());
            response.put("rubricDetails", result.getRubricDetails());
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Lỗi thẩm định bài thực hành: " + e.getMessage());
        }
        return response;
    }


    // GET - Danh sách bài học của khóa học
    @GetMapping("/course/{courseId}")
    public String listLessonsByCourse(@PathVariable("courseId") Long courseId, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/courses/lesson?courseId=" + courseId;
    }

    // GET - Chi tiết bài học
    @GetMapping("/{id}")
    public String getLessonDetail(@PathVariable("id") Long id, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        Optional<Lesson> lessonOpt = lessonRepository.findById(id);
        if (lessonOpt.isEmpty()) {
            return "redirect:/courses";
        }
        Lesson lesson = lessonOpt.get();
        return "redirect:/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId();
    }

    // GET - Tạo bài học (Instructor / Admin)
    @GetMapping("/create")
    public String showCreateForm(@RequestParam(value = "courseId", required = false) Long courseId, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        String role = (String) session.getAttribute("userRole");
        if (!"INSTRUCTOR".equals(role) && !"ADMIN".equals(role)) {
            return "redirect:/courses";
        }

        Lesson lesson = new Lesson();
        if (courseId != null) {
            lesson.setCourseId(courseId);
        }

        model.addAttribute("lesson", lesson);
        model.addAttribute("selectedCourseId", courseId);
        model.addAttribute("courses", courseRepository.findAll());
        model.addAttribute("documents", documentRepository.findAll());
        model.addAttribute("pageTitle", "Tạo bài học mới");
        return "lessons/create";
    }

    // POST - Bóc tách nội dung bài học từ file Word (.docx, .doc), PDF (.pdf), Text (.txt, .md) qua AJAX
    @PostMapping("/parse-document-content")
    @ResponseBody
    public java.util.Map<String, Object> parseLessonDocumentContent(
            @RequestParam("contentFile") org.springframework.web.multipart.MultipartFile contentFile,
            HttpSession session) {
        java.util.Map<String, Object> response = new java.util.HashMap<>();
        String role = session != null ? (String) session.getAttribute("userRole") : null;
        if (session == null || session.getAttribute("userId") == null
                || (!"INSTRUCTOR".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(role))) {
            response.put("success", false);
            response.put("message", "Bạn không có quyền thực hiện thao tác này.");
            return response;
        }
        try {
            if (contentFile == null || contentFile.isEmpty()) {
                response.put("success", false);
                response.put("message", "Tập tin rỗng hoặc chưa được chọn.");
                return response;
            }
            var result = lessonDocumentParserService.parseDocument(contentFile);
            response.put("success", result.isSuccess());
            response.put("fileName", result.getFileName());
            response.put("suggestedTitle", result.getSuggestedTitle());
            response.put("htmlContent", result.getHtmlContent());
            response.put("plainText", result.getPlainText());
            response.put("message", result.getMessage());
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Lỗi phân tích tập tin: " + e.getMessage());
        }
        return response;
    }

    // POST - Xem trước bóc tách câu hỏi từ file qua AJAX
    @PostMapping("/parse-quiz-file")
    @ResponseBody
    public java.util.Map<String, Object> parseQuizFilePreview(
            @RequestParam("quizFile") org.springframework.web.multipart.MultipartFile quizFile,
            HttpSession session) {
        java.util.Map<String, Object> response = new java.util.HashMap<>();
        String role = session != null ? (String) session.getAttribute("userRole") : null;
        if (session == null || session.getAttribute("userId") == null
                || (!"INSTRUCTOR".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(role))) {
            response.put("success", false);
            response.put("message", "Bạn không có quyền thực hiện thao tác này.");
            return response;
        }
        try {
            if (quizFile == null || quizFile.isEmpty()) {
                response.put("success", false);
                response.put("message", "Tập tin rỗng hoặc không hợp lệ.");
                return response;
            }

            List<com.ngoquanghieu.itlearning.practice.entity.Question> questions = quizFileParserService.parseFile(quizFile, null);
            response.put("success", true);
            response.put("count", questions.size());
            response.put("fileName", quizFile.getOriginalFilename());
            response.put("questions", questions);
            if (questions.isEmpty()) {
                response.put("message", "Chưa nhận diện được câu hỏi nào từ file '" + quizFile.getOriginalFilename() + "'. Hãy đảm bảo định dạng file có chứa 'Câu 1:', 'A.', 'B.', 'C.', 'D.' hoặc định dạng bảng Excel.");
            }
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", "Lỗi phân tích tập tin: " + e.getMessage());
        }
        return response;
    }

    // POST - Tạo bài học
    @PostMapping("/create")
    public String createLesson(@ModelAttribute Lesson lesson,
                               @RequestParam(name = "contentFile", required = false) org.springframework.web.multipart.MultipartFile contentFile,
                               @RequestParam(name = "quizFile", required = false) org.springframework.web.multipart.MultipartFile quizFile,
                               @RequestParam(name = "practiceFile", required = false) org.springframework.web.multipart.MultipartFile practiceFile,
                               @RequestParam(name = "selectedDocumentUrl", required = false) String selectedDocumentUrl,
                               HttpSession session,
                               org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        String role = (String) session.getAttribute("userRole");
        if (!"INSTRUCTOR".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        try {
            // Xử lý nạp nội dung từ file DOC/PDF nếu được đính kèm
            if (contentFile != null && !contentFile.isEmpty()) {
                var parseRes = lessonDocumentParserService.parseDocument(contentFile);
                if (parseRes.isSuccess() && (lesson.getContent() == null || lesson.getContent().trim().isEmpty())) {
                    lesson.setContent(parseRes.getHtmlContent());
                    if (lesson.getTitle() == null || lesson.getTitle().trim().isEmpty()) {
                        lesson.setTitle(parseRes.getSuggestedTitle());
                    }
                }
            }

            // Xử lý tải lên file bài tập trắc nghiệm đính kèm nếu có
            processQuizFileUpload(lesson, quizFile, session);

            // Xử lý tải lên file dữ liệu mẫu thực hành nếu có
            processPracticeFileUpload(lesson, practiceFile, selectedDocumentUrl);

            lesson.setCreatedAt(java.time.LocalDateTime.now());
            lesson.setUpdatedAt(java.time.LocalDateTime.now());
            lesson = lessonRepository.save(lesson);
            if (asyncAiIndexingService != null) {
                asyncAiIndexingService.indexLessonAsync(lesson.getId());
            }

            // Cập nhật số bài học trong khóa học
            courseRepository.findById(lesson.getCourseId()).ifPresent(c -> {
                int count = lessonRepository.findByCourseId(c.getId()).size();
                c.setTotalLessons(count);
                courseRepository.save(c);
            });

            redirectAttributes.addFlashAttribute("success", "Tạo bài học thành công!");
            return "redirect:/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId() + "&success=T%E1%BA%A1o+b%C3%A0i+h%E1%BB%8Dc+th%C3%A0nh+c%C3%B4ng!";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi tạo bài học: " + e.getMessage());
            return "redirect:/lessons/create?error=" + e.getMessage();
        }
    }


    // GET - Chỉnh sửa bài học
    @GetMapping("/{id}/edit")
    public String showEditForm(@PathVariable("id") Long id, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"INSTRUCTOR".equals(role) && !"ADMIN".equals(role)) {
            return "redirect:/courses";
        }

        Optional<Lesson> lesson = lessonRepository.findById(id);
        if (lesson.isEmpty()) {
            return "redirect:/courses";
        }

        Lesson target = lesson.get();
        return "redirect:/courses/lesson?courseId=" + target.getCourseId() + "&lessonId=" + target.getId();
    }

    // POST - Cập nhật bài học
    @PostMapping({"/{id}/edit", "/update"})
    public String updateLesson(@PathVariable(value = "id", required = false) Long id,
                               @RequestParam(name = "lessonId", required = false) Long lessonId,
                               @ModelAttribute Lesson lesson,
                               @RequestParam(name = "contentFile", required = false) org.springframework.web.multipart.MultipartFile contentFile,
                               @RequestParam(name = "quizFile", required = false) org.springframework.web.multipart.MultipartFile quizFile,
                               @RequestParam(name = "practiceFile", required = false) org.springframework.web.multipart.MultipartFile practiceFile,
                               @RequestParam(name = "selectedDocumentUrl", required = false) String selectedDocumentUrl,
                               @RequestParam(value = "redirect", required = false) String redirect,
                               HttpSession session,
                               org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        String role = (String) session.getAttribute("userRole");
        if (!"INSTRUCTOR".equalsIgnoreCase(role) && !"ADMIN".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        Long targetId = id != null ? id : lessonId;
        if (targetId == null && lesson.getId() != null) {
            targetId = lesson.getId();
        }

        try {
            if (targetId != null) {
                lesson.setId(targetId);
                Optional<Lesson> existingOpt = lessonRepository.findById(targetId);
                if (existingOpt.isPresent()) {
                    Lesson existing = existingOpt.get();
                    if (lesson.getExamId() == null) lesson.setExamId(existing.getExamId());
                    if (lesson.getPracticeCompiler() == null) lesson.setPracticeCompiler(existing.getPracticeCompiler());
                    if (lesson.getPracticeInstructions() == null) lesson.setPracticeInstructions(existing.getPracticeInstructions());
                    if (lesson.getPracticeFileUrl() == null) lesson.setPracticeFileUrl(existing.getPracticeFileUrl());
                }
            }

            // Xử lý nạp nội dung từ file DOC/PDF nếu được đính kèm
            if (contentFile != null && !contentFile.isEmpty()) {
                var parseRes = lessonDocumentParserService.parseDocument(contentFile);
                if (parseRes.isSuccess()) {
                    lesson.setContent(parseRes.getHtmlContent());
                }
            }

            // Xử lý tải lên file bài tập trắc nghiệm đính kèm nếu có
            processQuizFileUpload(lesson, quizFile, session);

            // Xử lý tải lên file dữ liệu mẫu thực hành nếu có
            processPracticeFileUpload(lesson, practiceFile, selectedDocumentUrl);

            lesson.setUpdatedAt(java.time.LocalDateTime.now());
            lesson = lessonRepository.save(lesson);
            if (asyncAiIndexingService != null) {
                asyncAiIndexingService.indexLessonAsync(lesson.getId());
            }

            redirectAttributes.addFlashAttribute("success", "Cập nhật bài học thành công");

            if (redirect != null && !redirect.trim().isEmpty()) {
                return "redirect:" + redirect + (redirect.contains("?") ? "&" : "?") + "success=C%E1%BA%ADp+nh%E1%BA%ADt+b%C3%A0i+h%E1%BB%8Dc+th%C3%A0nh+c%C3%B4ng";
            }
            return "redirect:/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId() + "&success=C%E1%BA%ADp+nh%E1%BA%ADt+b%C3%A0i+h%E1%BB%8Dc+th%C3%A0nh+c%C3%B4ng";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi cập nhật bài học: " + e.getMessage());
            return "redirect:/courses?error=" + e.getMessage();
        }
    }

    private void processPracticeFileUpload(Lesson lesson, org.springframework.web.multipart.MultipartFile practiceFile, String selectedDocumentUrl) {
        if (practiceFile != null && !practiceFile.isEmpty()) {
            try {
                // Use absolute path resolution consistent with WebConfig
                java.nio.file.Path uploadDir = java.nio.file.Paths.get("uploads", "practice").toAbsolutePath();
                java.io.File uploadDirFile = uploadDir.toFile();
                if (!uploadDirFile.exists()) {
                    uploadDirFile.mkdirs();
                }
                String originalFilename = practiceFile.getOriginalFilename();
                String ext = "";
                if (originalFilename != null && originalFilename.contains(".")) {
                    ext = originalFilename.substring(originalFilename.lastIndexOf("."));
                }
                String filename = "sample_" + System.currentTimeMillis() + ext;
                java.io.File dest = new java.io.File(uploadDirFile, filename);
                practiceFile.transferTo(dest);
                lesson.setPracticeFileUrl("/uploads/practice/" + filename);
                System.out.println("[LessonController] Practice file uploaded: " + dest.getAbsolutePath() + ", practiceFileUrl=" + lesson.getPracticeFileUrl());
            } catch (Exception e) {
                System.err.println("[LessonController] Error uploading practice sample file: " + e.getMessage());
                e.printStackTrace();
            }
        } else if (selectedDocumentUrl != null && !selectedDocumentUrl.trim().isEmpty()) {
            lesson.setPracticeFileUrl(selectedDocumentUrl.trim());
            System.out.println("[LessonController] Practice file set from Document Management: " + selectedDocumentUrl.trim());
        } else {
            System.out.println("[LessonController] processPracticeFileUpload: No new practice file or document selected.");
        }
    }

    private void processQuizFileUpload(Lesson lesson, org.springframework.web.multipart.MultipartFile quizFile, HttpSession session) {
        if (quizFile != null && !quizFile.isEmpty()) {
            try {
                List<com.ngoquanghieu.itlearning.practice.entity.Question> questions = quizFileParserService.parseFile(quizFile, null);
                if (!questions.isEmpty()) {
                    com.ngoquanghieu.itlearning.exam.entity.MockExam exam = new com.ngoquanghieu.itlearning.exam.entity.MockExam();
                    String createdBy = (String) session.getAttribute("userFullName");
                    if (createdBy == null || createdBy.trim().isEmpty()) {
                        createdBy = (String) session.getAttribute("userName");
                    }
                    String lessonTitle = lesson.getTitle() != null && !lesson.getTitle().trim().isEmpty() ? lesson.getTitle().trim() : "Bài học";
                    exam.setTitle("Bài tập: " + lessonTitle);
                    exam.setDescription("Bài tập trắc nghiệm đính kèm từ file '" + quizFile.getOriginalFilename() + "' (" + questions.size() + " câu)");
                    exam.setCategory("Chung");
                    exam.setType("Bài tập đính kèm");
                    exam.setDurationMinutes(15);
                    exam.setCreatedBy(createdBy != null ? createdBy : "Giảng viên");
                    exam.setCreatedByRole((String) session.getAttribute("userRole"));
                    exam.setIsActive(true);
                    exam.setTotalQuestions(questions.size());
                    mockExamRepository.save(exam);

                    for (com.ngoquanghieu.itlearning.practice.entity.Question q : questions) {
                        q.setQuizId(exam.getId());
                    }
                    questionRepository.saveAll(questions);

                    lesson.setExamId(exam.getId());
                }
            } catch (Exception e) {
                System.err.println("[LessonController] Error parsing quiz file upload: " + e.getMessage());
            }
        }
    }

    // Xóa bài học
    @RequestMapping(value = {"/{id}/delete", "/delete"}, method = {RequestMethod.GET, RequestMethod.POST})
    @org.springframework.transaction.annotation.Transactional
    public String deleteLesson(@PathVariable(value = "id", required = false) Long id,
                               @RequestParam(name = "lessonId", required = false) Long lessonId,
                               @RequestParam(value = "redirect", required = false) String redirect,
                               HttpSession session,
                               org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        Long targetId = id != null ? id : lessonId;
        if (targetId == null) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy bài học cần xóa");
            return "redirect:/courses";
        }

        try {
            Long courseId = null;
            Optional<Lesson> lOpt = lessonRepository.findById(targetId);
            if (lOpt.isPresent()) {
                courseId = lOpt.get().getCourseId();
            }
            if (asyncAiIndexingService != null) {
                asyncAiIndexingService.deleteLessonChunksAsync(targetId);
            }
            lessonRepository.deleteById(targetId);

            if (courseId != null) {
                final Long cId = courseId;
                courseRepository.findById(cId).ifPresent(c -> {
                    int count = lessonRepository.findByCourseId(cId).size();
                    c.setTotalLessons(count);
                    courseRepository.save(c);
                });
            }

            redirectAttributes.addFlashAttribute("success", "Xóa bài học thành công");

            if (redirect != null && !redirect.trim().isEmpty() && redirect.trim().startsWith("/") && !redirect.trim().startsWith("//")) {
                return "redirect:" + redirect.trim();
            }
            return courseId != null ? "redirect:/courses/lesson?courseId=" + courseId : "redirect:/courses";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xóa bài học: " + e.getMessage());
            return "redirect:/courses";
        }
    }

    // POST - Đánh dấu bài học đã hoàn thành qua AJAX (trả về JSON)
    @PostMapping("/{id}/complete-ajax")
    @ResponseBody
    public java.util.Map<String, Object> completeLessonAjax(@PathVariable("id") Long id, HttpSession session) {
        java.util.Map<String, Object> response = new java.util.HashMap<>();
        if (session.getAttribute("userId") == null) {
            response.put("success", false);
            response.put("message", "Chưa đăng nhập");
            return response;
        }

        Long userId = (Long) session.getAttribute("userId");
        Optional<Lesson> lessonOpt = lessonRepository.findById(id);
        if (lessonOpt.isPresent()) {
            Lesson lesson = lessonOpt.get();
            if (!lessonCompletionRepository.existsByUserIdAndLessonId(userId, id)) {
                LessonCompletion lc = new LessonCompletion();
                lc.setUserId(userId);
                lc.setLessonId(id);
                lc.setCourseId(lesson.getCourseId());
                lc.setCompletedAt(java.time.LocalDateTime.now());
                lessonCompletionRepository.save(lc);

                try {
                    String notifTitle = "✓ Hoàn thành bài học!";
                    String notifMsg = "Bạn đã hoàn thành bài học '" + lesson.getTitle() + "'. Tiếp tục phát huy nhé!";
                    notificationService.sendNotification(userId, notifTitle, notifMsg, "LESSON", "/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId());
                } catch (Exception ignored) {}

                // Trigger gamification: badges & XP
                try {
                    java.util.List<String> newBadges = gamificationService.onLessonCompleted(userId, id, lesson.getCourseId());
                    if (!newBadges.isEmpty()) {
                        response.put("newBadges", newBadges);
                    }
                    response.put("streak", gamificationService.calculateStreak(userId));
                    response.put("totalXp", gamificationService.getUserTotalXp(userId));
                    response.put("level", gamificationService.getUserLevel(userId));
                } catch (Exception ignored) {}
            }
            response.put("success", true);
            response.put("message", "Đã hoàn thành bài học thành công!");
            return response;
        }

        response.put("success", false);
        response.put("message", "Không tìm thấy bài học");
        return response;
    }

    // POST - Đánh dấu bài học đã hoàn thành
    @PostMapping("/{id}/complete")
    public String completeLesson(@PathVariable("id") Long id,
                                 HttpSession session,
                                 org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        Optional<Lesson> lessonOpt = lessonRepository.findById(id);
        if (lessonOpt.isPresent()) {
            Lesson lesson = lessonOpt.get();
            if (!lessonCompletionRepository.existsByUserIdAndLessonId(userId, id)) {
                LessonCompletion lc = new LessonCompletion();
                lc.setUserId(userId);
                lc.setLessonId(id);
                lc.setCourseId(lesson.getCourseId());
                lc.setCompletedAt(java.time.LocalDateTime.now());
                lessonCompletionRepository.save(lc);

                try {
                    String notifTitle = "✓ Hoàn thành bài học!";
                    String notifMsg = "Bạn đã hoàn thành bài học '" + lesson.getTitle() + "'. Tiếp tục phát huy nhé!";
                    notificationService.sendNotification(userId, notifTitle, notifMsg, "LESSON", "/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId());
                } catch (Exception ignored) {}

                // Trigger gamification: badges & XP
                try {
                    gamificationService.onLessonCompleted(userId, id, lesson.getCourseId());
                } catch (Exception ignored) {}
            }

            // Tìm bài học tiếp theo trong khóa học
            List<Lesson> siblingLessons = lessonRepository.findByCourseIdOrderByOrderIndex(lesson.getCourseId());
            Lesson nextLesson = null;
            boolean isLast = false;
            for (int i = 0; i < siblingLessons.size(); i++) {
                if (siblingLessons.get(i).getId().equals(lesson.getId())) {
                    if (i < siblingLessons.size() - 1) {
                        nextLesson = siblingLessons.get(i + 1);
                    } else {
                        isLast = true;
                    }
                    break;
                }
            }



            // Nếu còn bài tiếp theo -> Chuyển sang bài tiếp theo
            if (nextLesson != null) {
                String msg = java.net.URLEncoder.encode("Đã hoàn thành bài học! Chuyển sang bài tiếp theo.", java.nio.charset.StandardCharsets.UTF_8);
                return "redirect:/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + nextLesson.getId() + "&success=" + msg;
            }

            // Nếu là bài cuối cùng -> Hoàn thành khóa học!
            String doneMsg = java.net.URLEncoder.encode("Chúc mừng bạn đã hoàn thành khóa học!", java.nio.charset.StandardCharsets.UTF_8);
            return "redirect:/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId() + "&success=" + doneMsg;
        }

        String errMsg = java.net.URLEncoder.encode("Không tìm thấy bài học", java.nio.charset.StandardCharsets.UTF_8);
        return "redirect:/courses?error=" + errMsg;
    }

    // POST - Ẩn / Hiện bài học
    @PostMapping("/toggle-status")
    @org.springframework.transaction.annotation.Transactional
    public String toggleLessonStatus(@RequestParam("lessonId") Long lessonId,
                                     @RequestParam(value = "redirect", required = false) String redirect,
                                     HttpSession session,
                                     org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        lessonRepository.findById(lessonId).ifPresent(lesson -> {
            lesson.setIsPublished(!Boolean.TRUE.equals(lesson.getIsPublished()));
            lesson.setUpdatedAt(java.time.LocalDateTime.now());
            lessonRepository.save(lesson);
        });

        redirectAttributes.addFlashAttribute("success", "Đã cập nhật trạng thái bài học thành công!");

        if (redirect != null && !redirect.trim().isEmpty()) {
            return "redirect:" + redirect;
        }
        Optional<Lesson> lOpt = lessonRepository.findById(lessonId);
        Long courseId = lOpt.map(Lesson::getCourseId).orElse(null);
        return "redirect:/courses/lesson" + (courseId != null ? "?courseId=" + courseId + "&lessonId=" + lessonId : "");
    }

    // GET - Tải file đề bài thực hành chính thức của giảng viên
    @GetMapping("/{id}/download-practice-file")
    public org.springframework.http.ResponseEntity<org.springframework.core.io.Resource> downloadLessonPracticeFile(
            @PathVariable("id") Long id,
            HttpSession session) {
        if (session == null || session.getAttribute("userId") == null) {
            return org.springframework.http.ResponseEntity.status(401).build();
        }
        Optional<Lesson> lessonOpt = lessonRepository.findById(id);
        if (lessonOpt.isEmpty()) {
            System.err.println("[LessonController] download-practice-file: Lesson not found, id=" + id);
            return org.springframework.http.ResponseEntity.notFound().build();
        }

        Lesson lesson = lessonOpt.get();
        String fileUrl = lesson.getPracticeFileUrl();
        System.out.println("[LessonController] download-practice-file: lessonId=" + id + ", practiceFileUrl=" + fileUrl);

        if (fileUrl == null || fileUrl.trim().isEmpty()) {
            System.err.println("[LessonController] download-practice-file: practiceFileUrl is NULL/empty for lessonId=" + id);
            return org.springframework.http.ResponseEntity.notFound().build();
        }

        try {
            // Strip leading "/" to get relative path like "uploads/practice/sample_xxx.pdf"
            String relativePath = fileUrl.startsWith("/") ? fileUrl.substring(1) : fileUrl;

            // Confine resolved path inside uploads/ to prevent path traversal
            java.nio.file.Path uploadsRoot = java.nio.file.Paths.get("uploads").toAbsolutePath().normalize();
            java.nio.file.Path absolutePath = java.nio.file.Paths.get(relativePath).toAbsolutePath().normalize();
            if (!absolutePath.startsWith(uploadsRoot)) {
                return org.springframework.http.ResponseEntity.status(403).build();
            }
            java.io.File file = absolutePath.toFile();

            System.out.println("[LessonController] download-practice-file: resolved absolute path=" + absolutePath);
            System.out.println("[LessonController] download-practice-file: file exists=" + file.exists() + ", isFile=" + (file.exists() && file.isFile()));

            if (file.exists() && file.isFile()) {
                org.springframework.core.io.FileSystemResource resource = new org.springframework.core.io.FileSystemResource(file);
                String filename = file.getName();

                String mediaTypeStr = "application/octet-stream";
                String lower = filename.toLowerCase();
                if (lower.endsWith(".pdf")) mediaTypeStr = "application/pdf";
                else if (lower.endsWith(".xlsx")) mediaTypeStr = "application/vnd.openxmlformats-officedocument.spreadsheetml.sheet";
                else if (lower.endsWith(".xls")) mediaTypeStr = "application/vnd.ms-excel";
                else if (lower.endsWith(".docx")) mediaTypeStr = "application/vnd.openxmlformats-officedocument.wordprocessingml.document";
                else if (lower.endsWith(".doc")) mediaTypeStr = "application/msword";
                else if (lower.endsWith(".pptx")) mediaTypeStr = "application/vnd.openxmlformats-officedocument.presentationml.presentation";
                else if (lower.endsWith(".ppt")) mediaTypeStr = "application/vnd.ms-powerpoint";
                else if (lower.endsWith(".zip")) mediaTypeStr = "application/zip";
                else if (lower.endsWith(".png")) mediaTypeStr = "image/png";
                else if (lower.endsWith(".jpg") || lower.endsWith(".jpeg")) mediaTypeStr = "image/jpeg";

                return org.springframework.http.ResponseEntity.ok()
                        .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                        .contentType(org.springframework.http.MediaType.parseMediaType(mediaTypeStr))
                        .contentLength(file.length())
                        .body(resource);
            } else {
                System.err.println("[LessonController] download-practice-file: File NOT found at: " + absolutePath);
                return org.springframework.http.ResponseEntity.notFound().build();
            }
        } catch (Exception e) {
            System.err.println("[LessonController] download-practice-file: Error serving file: " + e.getMessage());
            e.printStackTrace();
            return org.springframework.http.ResponseEntity.internalServerError().build();
        }
    }

    // GET - Tải đề bài / File mẫu dữ liệu thực hành (.xlsx hoặc .docx)
    @GetMapping("/sample-template")
    public org.springframework.http.ResponseEntity<org.springframework.core.io.Resource> downloadSampleTemplate(
            @RequestParam(required = false, defaultValue = "excel") String type) {
        try {
            byte[] content;
            String filename;
            org.springframework.http.MediaType mediaType;

            if ("word".equalsIgnoreCase(type)) {
                org.apache.poi.xwpf.usermodel.XWPFDocument doc = new org.apache.poi.xwpf.usermodel.XWPFDocument();
                org.apache.poi.xwpf.usermodel.XWPFParagraph p = doc.createParagraph();
                org.apache.poi.xwpf.usermodel.XWPFRun r = p.createRun();
                r.setText("BÀI THỰC HÀNH SOẠN THẢO VĂN BẢN WORD");
                r.setBold(true);
                r.setFontSize(16);

                org.apache.poi.xwpf.usermodel.XWPFParagraph p2 = doc.createParagraph();
                org.apache.poi.xwpf.usermodel.XWPFRun r2 = p2.createRun();
                r2.setText("Yêu cầu: Hãy định dạng lại đoạn văn bản này, căn chỉnh lề, tạo bảng biểu và trình bày theo đúng quy chuẩn Tin học văn phòng.");

                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                doc.write(out);
                doc.close();
                content = out.toByteArray();
                filename = "De_Bai_Thuc_Hanh_Word.docx";
                mediaType = org.springframework.http.MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.wordprocessingml.document");
            } else {
                org.apache.poi.ss.usermodel.Workbook workbook = new org.apache.poi.xssf.usermodel.XSSFWorkbook();
                org.apache.poi.ss.usermodel.Sheet sheet = workbook.createSheet("BangDiem");
                org.apache.poi.ss.usermodel.Row header = sheet.createRow(0);
                header.createCell(0).setCellValue("STT");
                header.createCell(1).setCellValue("Họ và Tên");
                header.createCell(2).setCellValue("Điểm Lý Thuyết");
                header.createCell(3).setCellValue("Điểm Thực Hành");
                header.createCell(4).setCellValue("Điểm Trung Bình (Dùng hàm AVERAGE)");
                header.createCell(5).setCellValue("Xếp Loại (Dùng hàm IF)");

                Object[][] data = {
                    {1, "Nguyễn Văn A", 8.5, 9.0},
                    {2, "Trần Thị B", 7.0, 8.0},
                    {3, "Lê Văn C", 9.0, 9.5},
                    {4, "Phạm Thị D", 6.5, 7.0}
                };

                for (int i = 0; i < data.length; i++) {
                    org.apache.poi.ss.usermodel.Row row = sheet.createRow(i + 1);
                    row.createCell(0).setCellValue((Integer) data[i][0]);
                    row.createCell(1).setCellValue((String) data[i][1]);
                    row.createCell(2).setCellValue((Double) data[i][2]);
                    row.createCell(3).setCellValue((Double) data[i][3]);
                }

                for (int c = 0; c < 6; c++) {
                    sheet.autoSizeColumn(c);
                }

                java.io.ByteArrayOutputStream out = new java.io.ByteArrayOutputStream();
                workbook.write(out);
                workbook.close();
                content = out.toByteArray();
                filename = "De_Bai_Thuc_Hanh_Excel.xlsx";
                mediaType = org.springframework.http.MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet");
            }

            org.springframework.core.io.ByteArrayResource resource = new org.springframework.core.io.ByteArrayResource(content);
            return org.springframework.http.ResponseEntity.ok()
                    .header(org.springframework.http.HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + filename + "\"")
                    .contentType(mediaType)
                    .contentLength(content.length)
                    .body(resource);
        } catch (Exception e) {
            return org.springframework.http.ResponseEntity.internalServerError().build();
        }
    }
}
