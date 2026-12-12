package com.ngoquanghieu.itlearning.instructor.controller;

import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Controller
@RequestMapping("/instructor")
public class InstructorController {

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private QuestionRepository questionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService excelQuestionImportService;

    @Autowired
    private com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository enrollmentRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.auth.repository.UserRepository userRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository examResultRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.classroom.repository.ClassroomSubmissionRepository classroomSubmissionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.classroom.repository.ClassroomAssignmentRepository classroomAssignmentRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.classroom.repository.ClassroomQuestionRepository classroomQuestionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository onlineClassroomRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.notification.repository.NotificationRepository notificationRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.notification.service.NotificationService notificationService;

    @Autowired
    private com.ngoquanghieu.itlearning.common.service.MailService mailService;

    private boolean isInstructorOrAdmin(HttpSession session) {
        if (session == null || session.getAttribute("userId") == null) {
            return false;
        }
        String role = (String) session.getAttribute("userRole");
        return "INSTRUCTOR".equalsIgnoreCase(role) || "ADMIN".equalsIgnoreCase(role);
    }

    private boolean canModifyExam(MockExam exam, HttpSession session) {
        if (exam == null || session == null) return false;
        String role = (String) session.getAttribute("userRole");
        if ("ADMIN".equalsIgnoreCase(role)) return true;
        String fullName = (String) session.getAttribute("userFullName");
        String userName = (String) session.getAttribute("userName");
        String createdBy = exam.getCreatedBy();
        if (createdBy == null || createdBy.isBlank()) return false;
        return createdBy.equalsIgnoreCase(fullName) || createdBy.equalsIgnoreCase(userName);
    }

    private void populateUser(Model model, HttpSession session, String pageTitle, String activeNav) {
        model.addAttribute("pageTitle", pageTitle + " | Giảng viên TechEdu");
        model.addAttribute("activeNav", activeNav);
        if (session != null) {
            model.addAttribute("userId", session.getAttribute("userId"));
            model.addAttribute("userName", session.getAttribute("userName"));
            model.addAttribute("userFullName", session.getAttribute("userFullName"));
            model.addAttribute("userRole", session.getAttribute("userRole"));
        }
    }

    @GetMapping({"", "/dashboard"})
    public String dashboard(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Dashboard Giảng viên", "dashboard");
        List<Course> courses = courseRepository.findAll();
        model.addAttribute("courses", courses);
        model.addAttribute("totalCourses", courses.size());
        model.addAttribute("totalLessons", lessonRepository.count());
        return "instructor/dashboard";
    }

    @GetMapping("/courses")
    public String courses(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Quản lý Khóa học", "courses");
        List<Course> courses = courseRepository.findAll();
        model.addAttribute("courses", courses);
        return "instructor/courses";
    }

    @GetMapping("/courses/curriculum")
    public String curriculum(@RequestParam(required = false) Long courseId, Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Cấu trúc Bài giảng", "curriculum");
        List<Course> courses = courseRepository.findAll();
        model.addAttribute("courses", courses);

        Course selectedCourse = null;
        List<Lesson> lessons = List.of();
        if (courseId != null) {
            selectedCourse = courseRepository.findById(courseId).orElse(null);
            if (selectedCourse != null) {
                lessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
            }
        } else if (!courses.isEmpty()) {
            selectedCourse = courses.get(0);
            lessons = lessonRepository.findByCourseIdOrderByOrderIndex(selectedCourse.getId());
        }

        model.addAttribute("selectedCourse", selectedCourse);
        model.addAttribute("lessons", lessons);
        return "instructor/curriculum";
    }

    @GetMapping("/challenges")
    public String challenges(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Coding Challenges & Test Cases", "challenges");
        // Danh sách challenge được tải động qua REST API /api/challenges
        model.addAttribute("courses", courseRepository.findAll());
        return "instructor/challenges";
    }

    @GetMapping("/quizzes")
    public String quizzes(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Bộ đề Trắc nghiệm & Quizzes", "quizzes");
        List<MockExam> allExams = mockExamRepository.findAllByOrderByCreatedAtDesc();
        List<java.util.Map<String, Object>> quizItems = new ArrayList<>();
        for (MockExam ex : allExams) {
            if (!canModifyExam(ex, session)) continue;
            List<com.ngoquanghieu.itlearning.exam.entity.ExamResult> results = examResultRepository.findByExamId(ex.getId());
            double avg = results.stream()
                    .filter(r -> r.getScore() != null)
                    .mapToDouble(r -> r.getScore() / 10.0)
                    .average().orElse(0.0);
            java.util.Map<String, Object> row = new java.util.HashMap<>();
            row.put("exam", ex);
            row.put("attemptCount", results.size());
            row.put("avgScore", Math.round(avg * 10.0) / 10.0);
            quizItems.add(row);
        }
        model.addAttribute("quizItems", quizItems);
        model.addAttribute("courses", courseRepository.findAll());
        return "instructor/quizzes";
    }

    @PostMapping("/quizzes/delete")
    @Transactional
    public String deleteQuiz(@RequestParam("examId") Long examId, HttpSession session, RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        Optional<MockExam> opt = mockExamRepository.findById(examId);
        if (opt.isEmpty() || !canModifyExam(opt.get(), session)) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy bộ đề hoặc bạn không có quyền xóa.");
            return "redirect:/instructor/quizzes";
        }
        List<Question> qs = questionRepository.findByQuizId(examId);
        if (!qs.isEmpty()) questionRepository.deleteAll(qs);
        mockExamRepository.deleteById(examId);
        redirectAttributes.addFlashAttribute("success", "Đã xóa bộ đề trắc nghiệm thành công!");
        return "redirect:/instructor/quizzes";
    }

    @GetMapping("/grading")
    public String grading(@RequestParam(value = "submissionId", required = false) Long submissionId,
                          Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Chấm điểm & Nhận xét", "grading");

        List<com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission> allSubs = new ArrayList<>(classroomSubmissionRepository.findAll());
        allSubs.sort((a, b) -> {
            if (a.getSubmittedAt() == null) return 1;
            if (b.getSubmittedAt() == null) return -1;
            return b.getSubmittedAt().compareTo(a.getSubmittedAt());
        });

        java.util.Map<Long, String> assignmentTitles = new java.util.HashMap<>();
        classroomAssignmentRepository.findAll().forEach(a -> assignmentTitles.put(a.getId(), a.getTitle()));

        long pendingCount = allSubs.stream().filter(s -> !"GRADED".equalsIgnoreCase(s.getStatus())).count();
        com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission selected = null;
        if (submissionId != null) {
            selected = allSubs.stream().filter(s -> submissionId.equals(s.getId())).findFirst().orElse(null);
        }
        if (selected == null && !allSubs.isEmpty()) {
            selected = allSubs.get(0);
        }

        model.addAttribute("submissions", allSubs);
        model.addAttribute("assignmentTitles", assignmentTitles);
        model.addAttribute("pendingCount", pendingCount);
        model.addAttribute("selectedSubmission", selected);
        return "instructor/grading";
    }

    @PostMapping("/grading/submit")
    @Transactional
    public String submitGrade(@RequestParam("submissionId") Long submissionId,
                              @RequestParam("score") Double score,
                              @RequestParam(value = "feedback", required = false) String feedback,
                              HttpSession session,
                              RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        Optional<com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission> opt = classroomSubmissionRepository.findById(submissionId);
        if (opt.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy bài nộp cần chấm.");
            return "redirect:/instructor/grading";
        }
        com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission sub = opt.get();
        String graderName = (String) session.getAttribute("userFullName");
        if (graderName == null || graderName.isBlank()) graderName = (String) session.getAttribute("userName");
        sub.setScore(score);
        sub.setFeedback(feedback != null ? feedback.trim() : "");
        sub.setStatus("GRADED");
        sub.setGradedBy(graderName != null ? graderName : "Giảng viên");
        sub.setGradedAt(java.time.LocalDateTime.now());
        classroomSubmissionRepository.save(sub);

        if (sub.getUserId() != null) {
            notificationService.sendNotification(
                    sub.getUserId(),
                    "Bài nộp của bạn đã được chấm điểm (" + score + " điểm)",
                    (feedback != null && !feedback.isBlank() ? "Nhận xét: " + feedback.trim() : "Xem chi tiết điểm số trong lớp học."),
                    "COURSE",
                    "/classrooms/" + sub.getClassroomId()
            );
        }
        redirectAttributes.addFlashAttribute("success", "Đã lưu điểm (" + score + ") và gửi thông báo cho học viên!");
        return "redirect:/instructor/grading?submissionId=" + submissionId;
    }

    @GetMapping("/students")
    public String students(@RequestParam(value = "search", required = false) String search,
                           @RequestParam(value = "courseId", required = false) Long courseId,
                           Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Quản lý & Theo dõi Học viên", "students");

        List<Course> courses = courseRepository.findAll();
        java.util.Map<Long, Course> courseMap = new java.util.HashMap<>();
        courses.forEach(c -> courseMap.put(c.getId(), c));

        java.util.Map<Long, com.ngoquanghieu.itlearning.auth.entity.User> userMap = new java.util.HashMap<>();
        userRepository.findAll().forEach(u -> userMap.put(u.getId(), u));

        List<com.ngoquanghieu.itlearning.course.entity.Enrollment> enrollments = (courseId != null)
                ? enrollmentRepository.findByCourseId(courseId)
                : enrollmentRepository.findAll();

        String kw = search != null ? search.trim().toLowerCase() : "";
        List<java.util.Map<String, Object>> studentRows = new ArrayList<>();
        for (com.ngoquanghieu.itlearning.course.entity.Enrollment en : enrollments) {
            com.ngoquanghieu.itlearning.auth.entity.User u = userMap.get(en.getUserId());
            Course c = courseMap.get(en.getCourseId());
            if (u == null || c == null) continue;
            if (!kw.isEmpty()) {
                String full = (u.getFullName() != null ? u.getFullName() : "").toLowerCase();
                String em = (u.getEmail() != null ? u.getEmail() : "").toLowerCase();
                if (!full.contains(kw) && !em.contains(kw)) continue;
            }
            long completed = lessonCompletionRepository.findByUserId(u.getId()).stream()
                    .filter(lc -> c.getId().equals(lc.getCourseId())).count();
            int total = c.getTotalLessons() != null && c.getTotalLessons() > 0 ? c.getTotalLessons() : 1;
            int progressPct = (int) Math.min(100, Math.round((completed * 100.0) / total));

            double avgScore = examResultRepository.findByUserId(u.getId()).stream()
                    .filter(r -> r.getScore() != null)
                    .mapToDouble(r -> r.getScore() / 10.0)
                    .average().orElse(0.0);

            java.util.Map<String, Object> row = new java.util.HashMap<>();
            row.put("user", u);
            row.put("course", c);
            row.put("progressPct", progressPct);
            row.put("avgScore", Math.round(avgScore * 10.0) / 10.0);
            row.put("enrolledAt", en.getEnrolledAt());
            studentRows.add(row);
        }

        model.addAttribute("courses", courses);
        model.addAttribute("studentRows", studentRows);
        model.addAttribute("search", search);
        model.addAttribute("selectedCourseId", courseId);
        return "instructor/students";
    }

    @GetMapping("/students/export")
    public ResponseEntity<byte[]> exportStudentsCsv(HttpSession session) {
        if (!isInstructorOrAdmin(session)) return ResponseEntity.status(403).build();
        java.util.Map<Long, Course> courseMap = new java.util.HashMap<>();
        courseRepository.findAll().forEach(c -> courseMap.put(c.getId(), c));
        java.util.Map<Long, com.ngoquanghieu.itlearning.auth.entity.User> userMap = new java.util.HashMap<>();
        userRepository.findAll().forEach(u -> userMap.put(u.getId(), u));

        StringBuilder sb = new StringBuilder("\uFEFFHọ tên,Email,Khóa học,Ngày đăng ký\n");
        for (com.ngoquanghieu.itlearning.course.entity.Enrollment en : enrollmentRepository.findAll()) {
            com.ngoquanghieu.itlearning.auth.entity.User u = userMap.get(en.getUserId());
            Course c = courseMap.get(en.getCourseId());
            if (u == null || c == null) continue;
            sb.append('"').append((u.getFullName() != null ? u.getFullName() : u.getUserName()).replace("\"", "\"\"")).append("\",");
            sb.append('"').append((u.getEmail() != null ? u.getEmail() : "").replace("\"", "\"\"")).append("\",");
            sb.append('"').append((c.getTitle() != null ? c.getTitle() : "").replace("\"", "\"\"")).append("\",");
            sb.append('"').append(en.getEnrolledAt() != null ? en.getEnrolledAt().toString() : "").append("\"\n");
        }
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"danh_sach_hoc_vien.csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(sb.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8));
    }

    @GetMapping("/qna")
    public String qna(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Hỏi đáp & Hỗ trợ (Q&A)", "qna");

        java.util.Map<Long, String> classroomTitles = new java.util.HashMap<>();
        onlineClassroomRepository.findAll().forEach(c -> classroomTitles.put(c.getId(), c.getTitle()));

        List<com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion> allQs = classroomQuestionRepository.findAll();
        java.util.Map<Long, List<com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion>> repliesMap = new java.util.HashMap<>();
        List<com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion> rootQs = new ArrayList<>();
        for (com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion q : allQs) {
            if (q.getParentId() != null) {
                repliesMap.computeIfAbsent(q.getParentId(), k -> new ArrayList<>()).add(q);
            } else {
                rootQs.add(q);
            }
        }
        rootQs.sort((a, b) -> {
            if (a.getCreatedAt() == null) return 1;
            if (b.getCreatedAt() == null) return -1;
            return b.getCreatedAt().compareTo(a.getCreatedAt());
        });

        model.addAttribute("questions", rootQs);
        model.addAttribute("repliesMap", repliesMap);
        model.addAttribute("classroomTitles", classroomTitles);
        return "instructor/qna";
    }

    @PostMapping("/qna/reply")
    @Transactional
    public String replyQna(@RequestParam("questionId") Long questionId,
                           @RequestParam("replyContent") String replyContent,
                           HttpSession session,
                           RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        if (replyContent == null || replyContent.isBlank()) {
            redirectAttributes.addFlashAttribute("error", "Nội dung trả lời không được để trống.");
            return "redirect:/instructor/qna";
        }
        Optional<com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion> parentOpt = classroomQuestionRepository.findById(questionId);
        if (parentOpt.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy câu hỏi cần phản hồi.");
            return "redirect:/instructor/qna";
        }
        com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion parent = parentOpt.get();
        Long userId = (Long) session.getAttribute("userId");
        String userName = (String) session.getAttribute("userName");
        String fullName = (String) session.getAttribute("userFullName");
        String role = (String) session.getAttribute("userRole");

        com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion reply = com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion.builder()
                .classroomId(parent.getClassroomId())
                .parentId(parent.getId())
                .userId(userId)
                .userName(userName)
                .userFullName(fullName != null && !fullName.isBlank() ? fullName : userName)
                .userRole(role)
                .content(replyContent.trim())
                .build();
        classroomQuestionRepository.save(reply);

        if (parent.getUserId() != null) {
            notificationService.sendNotification(
                    parent.getUserId(),
                    "Giảng viên đã trả lời câu hỏi của bạn",
                    replyContent.trim(),
                    "COURSE",
                    "/classrooms/" + parent.getClassroomId()
            );
        }
        redirectAttributes.addFlashAttribute("success", "Đã gửi phản hồi thành công!");
        return "redirect:/instructor/qna";
    }

    @GetMapping("/announcements")
    public String announcements(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Gửi Thông báo Lớp học", "announcements");

        List<Course> courses = courseRepository.findAll();
        java.util.Map<Long, Long> enrollCounts = new java.util.HashMap<>();
        courses.forEach(c -> enrollCounts.put(c.getId(), enrollmentRepository.countByCourseId(c.getId())));

        List<com.ngoquanghieu.itlearning.notification.entity.Notification> recent = notificationRepository.findAll().stream()
                .filter(n -> "ANNOUNCEMENT".equalsIgnoreCase(n.getType()))
                .sorted((a, b) -> {
                    if (a.getCreatedAt() == null) return 1;
                    if (b.getCreatedAt() == null) return -1;
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .limit(20)
                .toList();

        model.addAttribute("courses", courses);
        model.addAttribute("enrollCounts", enrollCounts);
        model.addAttribute("recentAnnouncements", recent);
        return "instructor/announcements";
    }

    @PostMapping("/announcements/send")
    @Transactional
    public String sendAnnouncement(@RequestParam(value = "courseId", required = false) Long courseId,
                                   @RequestParam("title") String title,
                                   @RequestParam("content") String content,
                                   @RequestParam(value = "sendEmail", required = false) Boolean sendEmail,
                                   HttpSession session,
                                   RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        if (title == null || title.isBlank() || content == null || content.isBlank()) {
            redirectAttributes.addFlashAttribute("error", "Vui lòng nhập đầy đủ tiêu đề và nội dung thông báo.");
            return "redirect:/instructor/announcements";
        }

        java.util.Set<Long> targetUserIds = new java.util.LinkedHashSet<>();
        if (courseId != null) {
            enrollmentRepository.findByCourseId(courseId).forEach(e -> targetUserIds.add(e.getUserId()));
        } else {
            enrollmentRepository.findAll().forEach(e -> targetUserIds.add(e.getUserId()));
        }
        String link = courseId != null ? "/courses/" + courseId : "/courses";
        int sentCount = 0;
        for (Long uid : targetUserIds) {
            notificationService.sendNotification(uid, title.trim(), content.trim(), "ANNOUNCEMENT", link);
            if (Boolean.TRUE.equals(sendEmail)) {
                userRepository.findById(uid).ifPresent(u -> {
                    if (u.getEmail() != null && !u.getEmail().isBlank()) {
                        mailService.sendPlainEmail(u.getEmail(), "[TechEdu Thông báo] " + title.trim(), content.trim());
                    }
                });
            }
            sentCount++;
        }
        redirectAttributes.addFlashAttribute("success", "Đã phát thông báo tới " + sentCount + " học viên!");
        return "redirect:/instructor/announcements";
    }

    // ==================== QUẢN LÝ ĐỀ THI MÔ PHỎNG ====================

    @GetMapping("/mock-exams")
    public String mockExams(Model model, HttpSession session) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        populateUser(model, session, "Quản lý Đề thi Mô phỏng", "quizzes");
        String userName = (String) session.getAttribute("userName");
        String fullName = (String) session.getAttribute("userFullName");
        String createdBy = (fullName != null && !fullName.isEmpty()) ? fullName : userName;

        List<MockExam> exams = mockExamRepository.findByCreatedByAndCreatedByRole(
                createdBy != null ? createdBy : "", "INSTRUCTOR");
        model.addAttribute("exams", exams);
        model.addAttribute("totalExams", exams.size());
        return "instructor/mock-exams";
    }

    @PostMapping("/mock-exams/create")
    @Transactional
    public String createMockExam(@RequestParam("title") String title,
                                  @RequestParam(value = "description", required = false) String description,
                                  @RequestParam(value = "type", required = false, defaultValue = "Đề thi thử") String type,
                                  @RequestParam(value = "durationMinutes", required = false, defaultValue = "60") Integer durationMinutes,
                                  HttpSession session,
                                  RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        try {
            String fullName = (String) session.getAttribute("userFullName");
            String userName = (String) session.getAttribute("userName");
            String createdBy = (fullName != null && !fullName.isEmpty()) ? fullName : userName;

            MockExam exam = new MockExam();
            exam.setTitle(title.trim());
            exam.setDescription(description != null ? description.trim() : "");
            exam.setType(type != null ? type.trim() : "Đề thi thử");
            exam.setTotalQuestions(0);
            exam.setDurationMinutes(durationMinutes != null ? durationMinutes : 60);
            exam.setCreatedBy(createdBy != null ? createdBy : "Giảng viên");
            exam.setCreatedByRole("INSTRUCTOR");
            exam.setIsActive(true);
            mockExamRepository.save(exam);

            redirectAttributes.addFlashAttribute("success", "✅ Đã tạo đề thi: " + title);
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi tạo đề thi: " + e.getMessage());
        }
        return "redirect:/instructor/mock-exams";
    }

    @GetMapping("/mock-exams/{examId}/questions")
    public String examQuestions(@PathVariable("examId") Long examId, Model model, HttpSession session, RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty()) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy đề thi");
            return "redirect:/instructor/mock-exams";
        }
        if (!canModifyExam(examOpt.get(), session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền truy cập đề thi này.");
            return "redirect:/instructor/mock-exams";
        }
        populateUser(model, session, "Câu hỏi - " + examOpt.get().getTitle(), "quizzes");
        List<Question> questions = questionRepository.findByQuizId(examId);
        model.addAttribute("exam", examOpt.get());
        model.addAttribute("questions", questions);
        return "instructor/mock-exam-questions";
    }

    @PostMapping("/mock-exams/{examId}/questions/add")
    @Transactional
    public String addQuestion(@PathVariable("examId") Long examId,
                               @RequestParam("questionText") String questionText,
                               @RequestParam("optionA") String optionA,
                               @RequestParam("optionB") String optionB,
                               @RequestParam(value = "optionC", required = false) String optionC,
                               @RequestParam(value = "optionD", required = false) String optionD,
                               @RequestParam("correctAnswer") String correctAnswer,
                               @RequestParam(value = "explanation", required = false) String explanation,
                               @RequestParam(value = "difficulty", required = false, defaultValue = "1") Integer difficulty,
                               HttpSession session,
                               RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty() || !canModifyExam(examOpt.get(), session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa đề thi này.");
            return "redirect:/instructor/mock-exams";
        }
        try {
            Question q = new Question();
            q.setQuizId(examId);
            q.setQuestionText(questionText.trim());
            q.setOptionA(optionA.trim());
            q.setOptionB(optionB.trim());
            q.setOptionC(optionC != null ? optionC.trim() : null);
            q.setOptionD(optionD != null ? optionD.trim() : null);
            q.setCorrectAnswer(correctAnswer.trim().toUpperCase());
            q.setExplanation(explanation != null ? explanation.trim() : null);
            q.setDifficulty(difficulty != null ? difficulty : 1);
            q.setType("MULTIPLE_CHOICE");
            q.setPoints(1);
            questionRepository.save(q);

            MockExam exam = examOpt.get();
            long count = questionRepository.findByQuizId(examId).size();
            exam.setTotalQuestions((int) count);
            mockExamRepository.save(exam);

            redirectAttributes.addFlashAttribute("success", "✅ Đã thêm câu hỏi.");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi thêm câu hỏi: " + e.getMessage());
        }
        return "redirect:/instructor/mock-exams/" + examId + "/questions";
    }

    @GetMapping("/mock-exams/{examId}/questions/template")
    public ResponseEntity<byte[]> downloadMockExamTemplate(@PathVariable("examId") Long examId, HttpSession session) {
        if (!isInstructorOrAdmin(session)) {
            return ResponseEntity.status(403).build();
        }
        try {
            byte[] bytes = excelQuestionImportService.generateSampleExcelTemplate();
            return ResponseEntity.ok()
                    .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"Mau_Import_Cau_Hoi_Thi_Thu.xlsx\"")
                    .contentType(MediaType.parseMediaType("application/vnd.openxmlformats-officedocument.spreadsheetml.sheet"))
                    .body(bytes);
        } catch (Exception e) {
            return ResponseEntity.internalServerError().build();
        }
    }

    @PostMapping("/mock-exams/{examId}/questions/import/preview")
    public String previewMockExamImport(@PathVariable("examId") Long examId,
                                        @RequestParam("file") MultipartFile file,
                                        Model model,
                                        HttpSession session,
                                        RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty() || !canModifyExam(examOpt.get(), session)) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy đề thi hoặc bạn không có quyền!");
            return "redirect:/instructor/mock-exams";
        }
        MockExam exam = examOpt.get();
        var result = excelQuestionImportService.previewFile(file, null);
        if (result.globalError() != null && !result.globalError().isBlank()) {
            redirectAttributes.addFlashAttribute("error", result.globalError());
            return "redirect:/instructor/mock-exams/" + examId + "/questions";
        }

        session.setAttribute("INSTRUCTOR_MOCK_EXAM_PREVIEW_" + examId, result);
        populateUser(model, session, "Xem trước câu hỏi Import - " + exam.getTitle(), "quizzes");
        model.addAttribute("exam", exam);
        model.addAttribute("preview", result);
        model.addAttribute("fileName", file != null ? file.getOriginalFilename() : "");
        return "instructor/mock-exam-import-preview";
    }

    @PostMapping("/mock-exams/{examId}/questions/import/commit")
    @Transactional
    public String commitMockExamImport(@PathVariable("examId") Long examId,
                                       HttpSession session,
                                       RedirectAttributes redirectAttributes) {
        if (!isInstructorOrAdmin(session)) return "redirect:/auth/login";
        Optional<MockExam> examOpt = mockExamRepository.findById(examId);
        if (examOpt.isEmpty() || !canModifyExam(examOpt.get(), session)) {
            redirectAttributes.addFlashAttribute("error", "Không tìm thấy đề thi hoặc bạn không có quyền!");
            return "redirect:/instructor/mock-exams";
        }
        MockExam exam = examOpt.get();
        var preview = (com.ngoquanghieu.itlearning.certbank.service.ExcelQuestionImportService.ImportPreviewResult) session.getAttribute("INSTRUCTOR_MOCK_EXAM_PREVIEW_" + examId);
        if (preview == null || preview.rows() == null) {
            redirectAttributes.addFlashAttribute("error", "Phiên import đã hết hạn, vui lòng tải lại file.");
            return "redirect:/instructor/mock-exams/" + examId + "/questions";
        }

        List<Question> toSave = new ArrayList<>();
        for (var row : preview.rows()) {
            if (!row.hasError()) {
                Question q = new Question();
                q.setQuizId(examId);
                q.setQuestionText(row.content());
                q.setOptionA(row.optionA());
                q.setOptionB(row.optionB());
                q.setOptionC(row.optionC() != null && !row.optionC().isBlank() ? row.optionC() : null);
                q.setOptionD(row.optionD() != null && !row.optionD().isBlank() ? row.optionD() : null);
                q.setCorrectAnswer(row.answer() != null && !row.answer().isBlank() ? row.answer() : "A");
                q.setExplanation(row.explanation());
                q.setType("MULTIPLE_CHOICE");
                q.setPoints(1);
                q.setCategory(exam.getCategory());
                int diff = 1;
                if ("Trung bình".equalsIgnoreCase(row.difficultyStr()) || "Medium".equalsIgnoreCase(row.difficultyStr())) diff = 2;
                else if ("Khó".equalsIgnoreCase(row.difficultyStr()) || "Hard".equalsIgnoreCase(row.difficultyStr())) diff = 3;
                q.setDifficulty(diff);
                toSave.add(q);
            }
        }

        if (!toSave.isEmpty()) {
            questionRepository.saveAll(toSave);
            long count = questionRepository.findByQuizId(examId).size();
            exam.setTotalQuestions((int) count);
            mockExamRepository.save(exam);
        }

        session.removeAttribute("INSTRUCTOR_MOCK_EXAM_PREVIEW_" + examId);
        redirectAttributes.addFlashAttribute("success", "🎉 Đã nhập thành công " + toSave.size() + " câu hỏi trắc nghiệm từ file Excel vào đề thi!");
        return "redirect:/instructor/mock-exams/" + examId + "/questions";
    }
}
