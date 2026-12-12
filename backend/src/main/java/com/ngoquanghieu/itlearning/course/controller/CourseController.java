package com.ngoquanghieu.itlearning.course.controller;

import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.List;
import java.util.Optional;

@Controller
@RequestMapping("/courses")
public class CourseController {

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.exam.repository.MockExamRepository mockExamRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.practice.repository.QuestionRepository questionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.document.repository.DocumentRepository documentRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.course.repository.CategoryRepository categoryRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.gamification.service.GamificationService gamificationService;

    // GET - Danh sách khóa học
    @GetMapping
    public String listCourses(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        List<Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
        model.addAttribute("courses", courses);
        model.addAttribute("categories", categoryRepository.findAllByOrderByDisplayOrderAsc());
        model.addAttribute("pageTitle", "Danh sách khóa học");
        model.addAttribute("active", "courses");
        model.addAttribute("userRole", session.getAttribute("userRole"));

        return "courses/index";
    }

    // GET - Xem bài học của khóa học
    @GetMapping("/lesson")
    public String viewLesson(@RequestParam(value = "courseId", required = false) Long courseId,
                             @RequestParam(value = "lessonId", required = false) Long lessonId,
                             Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Course course = null;
        List<Lesson> lessons = List.of();
        Lesson currentLesson = null;

        // 1. Nếu có lessonId -> Tìm bài học và tự động xác định courseId tương ứng
        if (lessonId != null) {
            Optional<Lesson> lOpt = lessonRepository.findById(lessonId);
            if (lOpt.isPresent()) {
                currentLesson = lOpt.get();
                if (courseId == null) {
                    courseId = currentLesson.getCourseId();
                }
            }
        }

        // 2. Nếu có courseId -> Tìm khóa học và danh sách bài học
        if (courseId != null) {
            Optional<Course> courseOpt = courseRepository.findById(courseId);
            if (courseOpt.isPresent()) {
                course = courseOpt.get();
                lessons = lessonRepository.findByCourseIdOrderByOrderIndex(courseId);
            }
        }

        // 3. Nếu chưa xác định được khóa học -> Chọn khóa học đầu tiên (Ưu tiên Active -> Fallback Tất cả)
        if (course == null) {
            List<Course> activeCourses = courseRepository.findByIsActiveTrueOrderByIdDesc();
            if (activeCourses.isEmpty()) {
                activeCourses = courseRepository.findAllByOrderByIdDesc();
            }
            if (!activeCourses.isEmpty()) {
                course = activeCourses.get(0);
                lessons = lessonRepository.findByCourseIdOrderByOrderIndex(course.getId());
            }
        }

        // 4. Nếu chưa chọn bài học hiện tại -> Chọn bài học đầu tiên trong giáo trình
        if (currentLesson == null && !lessons.isEmpty()) {
            currentLesson = lessons.get(0);
        }

        Long userId = (Long) session.getAttribute("userId");
        if (course != null && userId != null) {
            Long cId = course.getId();
            if (!enrollmentRepository.existsByUserIdAndCourseId(userId, cId)) {
                Enrollment e = new Enrollment();
                e.setUserId(userId);
                e.setCourseId(cId);
                e.setEnrolledAt(java.time.LocalDateTime.now());
                enrollmentRepository.save(e);
                
                course.setEnrolledCount((course.getEnrolledCount() == null ? 0 : course.getEnrolledCount()) + 1);
                courseRepository.save(course);
                
                try {
                    gamificationService.onCourseEnrolled(userId);
                } catch (Exception ignored) {}
            }
        }

        boolean isCompleted = false;
        if (currentLesson != null && userId != null) {
            isCompleted = lessonCompletionRepository.existsByUserIdAndLessonId(userId, currentLesson.getId());
        }
        model.addAttribute("isCompleted", isCompleted);

        Lesson nextLesson = null;
        Lesson prevLesson = null;
        boolean isLastLesson = false;
        boolean isFirstLesson = false;
        if (currentLesson != null && !lessons.isEmpty()) {
            for (int i = 0; i < lessons.size(); i++) {
                if (lessons.get(i).getId().equals(currentLesson.getId())) {
                    if (i > 0) {
                        prevLesson = lessons.get(i - 1);
                    } else {
                        isFirstLesson = true;
                    }
                    if (i < lessons.size() - 1) {
                        nextLesson = lessons.get(i + 1);
                    } else {
                        isLastLesson = true;
                    }
                    break;
                }
            }
        }
        model.addAttribute("prevLesson", prevLesson);
        model.addAttribute("isFirstLesson", isFirstLesson);
        model.addAttribute("nextLesson", nextLesson);
        model.addAttribute("isLastLesson", isLastLesson);
        // Calc course progress for the user
        int totalLessonsCount = lessons != null ? lessons.size() : 0;
        int completedLessonsCount = 0;
        int courseProgressPercent = 0;
        java.util.Set<Long> completedLessonIds = java.util.Set.of();

        if (course != null && userId != null && totalLessonsCount > 0) {
            List<com.ngoquanghieu.itlearning.course.entity.LessonCompletion> userCompletions = lessonCompletionRepository.findByUserIdAndCourseId(userId, course.getId());
            if (userCompletions != null && !userCompletions.isEmpty()) {
                completedLessonIds = userCompletions.stream()
                        .map(com.ngoquanghieu.itlearning.course.entity.LessonCompletion::getLessonId)
                        .collect(java.util.stream.Collectors.toSet());
                completedLessonsCount = Math.min(completedLessonIds.size(), totalLessonsCount);
                courseProgressPercent = (completedLessonsCount * 100) / totalLessonsCount;
                if (courseProgressPercent > 100) courseProgressPercent = 100;
            }
        }
        model.addAttribute("totalLessonsCount", totalLessonsCount);
        model.addAttribute("completedLessonsCount", completedLessonsCount);
        model.addAttribute("courseProgressPercent", courseProgressPercent);
        model.addAttribute("completedLessonIds", completedLessonIds);

        List<com.ngoquanghieu.itlearning.exam.entity.MockExam> exams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        model.addAttribute("exams", exams);
        model.addAttribute("documents", documentRepository.findAll());

        boolean hasQuiz = false;
        if (currentLesson != null && currentLesson.getExamId() != null) {
            mockExamRepository.findById(currentLesson.getExamId()).ifPresent(ex -> {
                model.addAttribute("linkedExam", ex);
                model.addAttribute("linkedQuestions", questionRepository.findByQuizId(ex.getId()));
            });
            hasQuiz = true;
        }

        boolean hasPractice = (currentLesson != null && (
            (currentLesson.getPracticeFileUrl() != null && !currentLesson.getPracticeFileUrl().trim().isEmpty()) ||
            (currentLesson.getPracticeInstructions() != null && !currentLesson.getPracticeInstructions().trim().isEmpty()) ||
            (currentLesson.getPracticeCompiler() != null && !currentLesson.getPracticeCompiler().trim().isEmpty())
        ));

        boolean hasExercise = hasQuiz || hasPractice;
        model.addAttribute("hasExercise", hasExercise);
        model.addAttribute("hasQuiz", hasQuiz);
        model.addAttribute("hasPractice", hasPractice);

        boolean requirePassword = false;
        String userRole = (String) session.getAttribute("userRole");
        if (course != null && course.getPassword() != null && !course.getPassword().trim().isEmpty()) {
            if (!"ADMIN".equalsIgnoreCase(userRole) && !"INSTRUCTOR".equalsIgnoreCase(userRole)) {
                Boolean isUnlocked = (Boolean) session.getAttribute("unlocked_course_" + course.getId());
                if (!Boolean.TRUE.equals(isUnlocked)) {
                    requirePassword = true;
                }
            }
        }
        model.addAttribute("requirePassword", requirePassword);

        model.addAttribute("course", course);
        model.addAttribute("courseTitle", course != null ? course.getTitle() : "Khóa học");
        model.addAttribute("lessons", lessons);
        model.addAttribute("lesson", currentLesson);
        model.addAttribute("pageTitle", currentLesson != null ? currentLesson.getTitle() : (course != null ? course.getTitle() : "Bài học"));
        model.addAttribute("active", "courses");
        model.addAttribute("userRole", userRole);

        return "courses/lesson";
    }

    // POST - Xác nhận mật khẩu khóa học
    @PostMapping("/verify-password")
    public String verifyCoursePassword(@RequestParam("courseId") Long courseId,
                                       @RequestParam("password") String password,
                                       HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        Optional<Course> courseOpt = courseRepository.findById(courseId);
        if (courseOpt.isPresent()) {
            Course c = courseOpt.get();
            if (c.getPassword() != null && c.getPassword().equals(password != null ? password.trim() : "")) {
                session.setAttribute("unlocked_course_" + courseId, true);
                return "redirect:/courses/lesson?courseId=" + courseId + "&success=Nh%E1%BA%ADp+m%E1%BA%ADt+kh%E1%BA%A9u+th%C3%A0nh+c%C3%B4ng";
            }
        }
        return "redirect:/courses/lesson?courseId=" + courseId + "&error=M%E1%BA%ADt+kh%E1%BA%A9u+kh%C3%B3a+h%E1%BB%8Dc+kh%C3%B4ng+ch%C3%ADnh+x%C3%A1c!";
    }

    // GET - Chi tiết khóa học (Hiển thị trang giới thiệu / modal thay vì vào thẳng bài học)
    @GetMapping("/{id}")
    public String getCourseDetail(@PathVariable("id") Long id, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/courses?previewId=" + id;
    }


    // GET - Tạo khóa học (Admin)
    @GetMapping("/create")
    public String showCreateForm(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equals(role) && !"INSTRUCTOR".equals(role)) {
            return "redirect:/courses";
        }

        model.addAttribute("course", new Course());
        model.addAttribute("pageTitle", "Tạo khóa học mới");
        return "courses/create";
    }

    // POST - Lưu khóa học
    @PostMapping("/create")
    public String createCourse(@ModelAttribute Course course, HttpSession session,
                               org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        try {
            courseRepository.save(course);
            redirectAttributes.addFlashAttribute("success", "Tạo khóa học thành công");
            return "redirect:/courses";
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi tạo khóa học: " + e.getMessage());
            return "redirect:/courses/create";
        }
    }

    // GET - Chỉnh sửa khóa học
    @GetMapping("/{id}/edit")
    public String showEditForm(@PathVariable("id") Long id, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equals(role) && !"INSTRUCTOR".equals(role)) {
            return "redirect:/courses";
        }

        Optional<Course> course = courseRepository.findById(id);
        if (course.isEmpty()) {
            return "redirect:/courses";
        }

        model.addAttribute("course", course.get());
        model.addAttribute("pageTitle", "Chỉnh sửa khóa học");
        return "redirect:/courses";
    }

    // POST - Cập nhật khóa học từ Modal Popup hoặc Form
    @PostMapping("/update")
    public String updateCourseModal(@RequestParam("courseId") Long courseId,
                                    @RequestParam("title") String title,
                                    @RequestParam(value = "description", required = false) String description,
                                    @RequestParam(value = "category", required = false) String category,
                                    @RequestParam(value = "level", required = false) String level,
                                    @RequestParam(value = "instructor", required = false) String instructor,
                                    @RequestParam(value = "password", required = false) String password,
                                    @RequestParam(value = "isActive", required = false) Boolean isActive,
                                    @RequestParam(value = "redirect", required = false, defaultValue = "/courses") String redirect,
                                    HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        try {
            Optional<Course> courseOpt = courseRepository.findById(courseId);
            if (courseOpt.isPresent()) {
                Course c = courseOpt.get();
                c.setTitle(title);
                if (description != null) c.setDescription(description);
                if (category != null) c.setCategory(category);
                if (level != null) c.setLevel(level);
                if (instructor != null && !instructor.trim().isEmpty()) c.setInstructor(instructor);
                if (password != null) c.setPassword(password.trim().isEmpty() ? null : password.trim());
                if (isActive != null) c.setIsActive(isActive);
                courseRepository.save(c);
            }
            return "redirect:" + redirect + (redirect.contains("?") ? "&" : "?") + "success=C%E1%BA%ADp+nh%E1%BA%ADt+kh%C3%B3a+h%E1%BB%8Dc+th%C3%A0nh+c%C3%B4ng";
        } catch (Exception e) {
            return "redirect:" + redirect + (redirect.contains("?") ? "&" : "?") + "error=" + e.getMessage();
        }
    }

    // POST - Cập nhật khóa học
    @PostMapping("/{id}/edit")
    public String updateCourse(@PathVariable("id") Long id, @ModelAttribute Course course, HttpSession session,
                               org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        String role = (String) session.getAttribute("userRole");
        if (!"ADMIN".equalsIgnoreCase(role) && !"INSTRUCTOR".equalsIgnoreCase(role)) {
            return "redirect:/courses";
        }

        try {
            course.setId(id);
            courseRepository.save(course);
            redirectAttributes.addFlashAttribute("success", "Cập nhật thành công");
            return "redirect:/courses/" + id;
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi cập nhật: " + e.getMessage());
            return "redirect:/courses";
        }
    }

    // Xóa khóa học
    @RequestMapping(value = {"/{id}/delete", "/delete"}, method = {RequestMethod.GET, RequestMethod.POST})
    @org.springframework.transaction.annotation.Transactional
    public String deleteCourse(@PathVariable(value = "id", required = false) Long id,
                               @RequestParam(name = "courseId", required = false) Long courseId,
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

        Long targetId = id != null ? id : courseId;
        String targetRed = (redirect != null && !redirect.trim().isEmpty() && redirect.trim().startsWith("/") && !redirect.trim().startsWith("//"))
                ? redirect.trim() : "/courses";

        if (targetId == null) {
            redirectAttributes.addFlashAttribute("error", "Không xác định được khóa học cần xóa");
            return "redirect:" + targetRed;
        }

        try {
            // Xóa toàn bộ bài học con trước
            List<Lesson> childLessons = lessonRepository.findByCourseId(targetId);
            if (childLessons != null && !childLessons.isEmpty()) {
                lessonRepository.deleteAll(childLessons);
            }
            courseRepository.deleteById(targetId);
            redirectAttributes.addFlashAttribute("success", "Xóa khóa học thành công");
            return "redirect:" + targetRed;
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xóa khóa học: " + e.getMessage());
            return "redirect:" + targetRed;
        }
    }

    // POST - Đăng ký khóa học
    @PostMapping("/{id}/enroll")
    public String enrollCourse(@PathVariable("id") Long id, HttpSession session,
                               org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        if (!enrollmentRepository.existsByUserIdAndCourseId(userId, id)) {
            Enrollment e = new Enrollment();
            e.setUserId(userId);
            e.setCourseId(id);
            e.setEnrolledAt(java.time.LocalDateTime.now());
            enrollmentRepository.save(e);
            
            courseRepository.findById(id).ifPresent(c -> {
                c.setEnrolledCount((c.getEnrolledCount() == null ? 0 : c.getEnrolledCount()) + 1);
                courseRepository.save(c);
            });

            try {
                gamificationService.onCourseEnrolled(userId);
            } catch (Exception ignored) {}
        }

        redirectAttributes.addFlashAttribute("success", "Đăng ký khóa học thành công");
        return "redirect:/courses/lesson?courseId=" + id;
    }
}
