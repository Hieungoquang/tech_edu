package com.ngoquanghieu.itlearning.classroom.controller;

import com.ngoquanghieu.itlearning.course.entity.Category;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomAssignment;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomAttendance;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomFeedback;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomMaterial;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission;
import com.ngoquanghieu.itlearning.document.entity.Document;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.course.entity.Tag;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAssignmentRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomFeedbackRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomMaterialRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomQuestionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomSubmissionRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.service.GoogleCalendarMeetService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.HttpHeaders;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestMethod;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseBody;
import org.springframework.web.multipart.MultipartFile;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.Comparator;
import java.util.List;
import java.util.Map;
import java.util.Optional;
import java.util.Set;
import java.util.UUID;
import java.util.stream.Collectors;

@Controller
public class ClassroomController {

    @Autowired
    private OnlineClassroomRepository onlineClassroomRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TagRepository tagRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private EnrollmentRepository enrollmentRepository;

    @Autowired
    private GoogleCalendarMeetService googleCalendarMeetService;

    @Autowired
    private ClassroomAttendanceRepository classroomAttendanceRepository;

    @Autowired
    private ClassroomQuestionRepository classroomQuestionRepository;

    @Autowired
    private ClassroomFeedbackRepository classroomFeedbackRepository;

    @Autowired
    private ClassroomMaterialRepository classroomMaterialRepository;

    @Autowired
    private ClassroomAssignmentRepository classroomAssignmentRepository;

    @Autowired
    private ClassroomSubmissionRepository classroomSubmissionRepository;

    @Autowired
    private DocumentRepository documentRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private MockExamRepository mockExamRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired(required = false)
    private com.ngoquanghieu.itlearning.common.service.MailService mailService;

    private List<User> getActiveInstructors() {
        return userRepository.findAll().stream()
                .filter(u -> !Boolean.FALSE.equals(u.getIsActive()) &&
                        ("INSTRUCTOR".equalsIgnoreCase(u.getRole()) || "ADMIN".equalsIgnoreCase(u.getRole())))
                .sorted((a, b) -> {
                    boolean aInst = "INSTRUCTOR".equalsIgnoreCase(a.getRole());
                    boolean bInst = "INSTRUCTOR".equalsIgnoreCase(b.getRole());
                    if (aInst != bInst) return aInst ? -1 : 1;
                    String nameA = a.getFullName() != null ? a.getFullName() : a.getUserName();
                    String nameB = b.getFullName() != null ? b.getFullName() : b.getUserName();
                    return nameA != null && nameB != null ? nameA.compareToIgnoreCase(nameB) : 0;
                })
                .collect(Collectors.toList());
    }

    private String resolveValidInstructorName(String requestedName) {
        if (requestedName == null || requestedName.trim().isEmpty()) {
            return null;
        }
        String target = requestedName.trim();
        for (User u : getActiveInstructors()) {
            String fullName = (u.getFullName() != null && !u.getFullName().trim().isEmpty())
                    ? u.getFullName().trim()
                    : u.getUserName();
            if (target.equalsIgnoreCase(fullName) || (u.getUserName() != null && target.equalsIgnoreCase(u.getUserName().trim()))) {
                return fullName;
            }
        }
        return null;
    }

    private boolean isValidMeetingUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        String lower = rawUrl.trim().toLowerCase();
        return (lower.contains("meet.google.com/") || lower.contains("teams.microsoft.com/") || lower.contains("teams.live.com/"))
                && lower.length() <= 500;
    }

    private String resolveValidSubject(String requestedSubject) {
        if (requestedSubject == null || requestedSubject.trim().isEmpty()) return null;
        String target = requestedSubject.trim();
        List<Category> cats = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                .collect(Collectors.toList());
        List<Tag> tags = tagRepository.findAll();
        if (cats.isEmpty() && tags.isEmpty()) {
            return target;
        }
        for (Category c : cats) {
            if (c.getName() != null && target.equalsIgnoreCase(c.getName().trim())) {
                return c.getName().trim();
            }
        }
        for (Tag t : tags) {
            if (t.getName() != null && target.equalsIgnoreCase(t.getName().trim())) {
                return t.getName().trim();
            }
        }
        return null;
    }

    private void populateTaxonomy(Model model) {
        List<Category> categories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                .collect(Collectors.toList());
        List<Tag> tags = tagRepository.findAll();
        List<User> instructors = getActiveInstructors();
        List<com.ngoquanghieu.itlearning.course.entity.Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
        model.addAttribute("categories", categories);
        model.addAttribute("tags", tags);
        model.addAttribute("instructors", instructors);
        model.addAttribute("courses", courses);
    }

    private boolean isStaff(HttpSession session) {
        if (session == null) return false;
        String role = (String) session.getAttribute("userRole");
        return "ADMIN".equalsIgnoreCase(role) || "INSTRUCTOR".equalsIgnoreCase(role);
    }

    private int statusPriority(String status) {
        if ("LIVE".equalsIgnoreCase(status)) return 0;
        if ("UPCOMING".equalsIgnoreCase(status)) return 1;
        return 2;
    }

    private List<OnlineClassroom> getSortedClassrooms(List<OnlineClassroom> list) {
        LocalDateTime now = LocalDateTime.now();
        boolean hasChanges = false;
        for (OnlineClassroom c : list) {
            if (c.getStartTime() != null) {
                String computed;
                if (c.getEndTime() != null && now.isAfter(c.getEndTime())) {
                    computed = "ENDED";
                } else if (now.isBefore(c.getStartTime())) {
                    computed = "UPCOMING";
                } else {
                    computed = "LIVE";
                }
                if (!computed.equalsIgnoreCase(c.getStatus())) {
                    c.setStatus(computed);
                    hasChanges = true;
                }
            }
        }
        if (hasChanges) {
            onlineClassroomRepository.saveAll(list);
            onlineClassroomRepository.flush();
        }

        return list.stream()
                .sorted(Comparator
                        .comparingInt((OnlineClassroom c) -> statusPriority(c.getStatus()))
                        .thenComparing(OnlineClassroom::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .collect(Collectors.toList());
    }

    private void enrichClassroomStats(List<OnlineClassroom> classrooms, Long userId) {
        if (classrooms == null || classrooms.isEmpty()) return;
        List<Long> enrolledCourseIds = java.util.Collections.emptyList();
        if (userId != null) {
            try {
                enrolledCourseIds = enrollmentRepository.findByUserId(userId).stream()
                        .map(com.ngoquanghieu.itlearning.course.entity.Enrollment::getCourseId)
                        .collect(Collectors.toList());
            } catch (Exception ignored) {}
        }
        for (OnlineClassroom c : classrooms) {
            c.setAttendeeCount(classroomAttendanceRepository.countByClassroomId(c.getId()));
            c.setQuestionCount(classroomQuestionRepository.countByClassroomId(c.getId()));
            c.setMaterialCount(classroomMaterialRepository.countByClassroomId(c.getId()));
            c.setAssignmentCount(classroomAssignmentRepository.countByClassroomId(c.getId()));
            if (userId != null) {
                c.setIsAttended(classroomAttendanceRepository.existsByClassroomIdAndUserId(c.getId(), userId));
                boolean enrolled = c.getCourseId() != null && enrolledCourseIds.contains(c.getCourseId());
                c.setIsEnrolled(enrolled);
            }
        }
    }

    private String checkScheduleConflict(String instructorName, LocalDateTime start, LocalDateTime end, Long excludeId) {
        if (instructorName == null || start == null || end == null) return null;
        List<OnlineClassroom> instructorClasses = onlineClassroomRepository.findByIsActiveTrueOrderByCreatedAtDesc().stream()
                .filter(c -> excludeId == null || !c.getId().equals(excludeId))
                .filter(c -> instructorName.equalsIgnoreCase(c.getInstructorName()))
                .filter(c -> !"ENDED".equalsIgnoreCase(c.getStatus()) && !"CANCELLED".equalsIgnoreCase(c.getStatus()))
                .filter(c -> c.getStartTime() != null && c.getEndTime() != null)
                .collect(Collectors.toList());

        for (OnlineClassroom oc : instructorClasses) {
            if (start.isBefore(oc.getEndTime()) && end.isAfter(oc.getStartTime())) {
                DateTimeFormatter timeFmt = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");
                return "Giảng viên " + instructorName + " đã có lớp \"" + oc.getTitle()
                        + "\" diễn ra từ " + oc.getStartTime().format(timeFmt)
                        + " đến " + oc.getEndTime().format(timeFmt) + "!";
            }
        }
        return null;
    }

    // ==================== PUBLIC / STUDENT VIEW ====================
    @GetMapping("/classrooms")
    public String showClassroomsPage(Model model, HttpSession session, RedirectAttributes redirectAttributes) {
        if (session == null || session.getAttribute("userId") == null) {
            redirectAttributes.addFlashAttribute("error", "Vui lòng đăng nhập để truy cập trang Lớp học trực tuyến!");
            return "redirect:/auth/login?redirect=/classrooms";
        }

        List<OnlineClassroom> classrooms = getSortedClassrooms(
                onlineClassroomRepository.findByIsActiveTrueOrderByCreatedAtDesc()
        );

        Long currentUserId = (session != null) ? (Long) session.getAttribute("userId") : null;
        enrichClassroomStats(classrooms, currentUserId);

        long liveCount = classrooms.stream().filter(c -> "LIVE".equalsIgnoreCase(c.getStatus())).count();
        long upcomingCount = classrooms.stream().filter(c -> "UPCOMING".equalsIgnoreCase(c.getStatus())).count();
        long meetCount = classrooms.stream().filter(c -> "GOOGLE_MEET".equalsIgnoreCase(c.getPlatform())).count();
        long teamsCount = classrooms.stream().filter(c -> "MS_TEAMS".equalsIgnoreCase(c.getPlatform())).count();

        boolean isLoggedIn = session != null && session.getAttribute("userId") != null;
        List<Long> enrolledCourseIds = new java.util.ArrayList<>();
        if (isLoggedIn) {
            try {
                enrolledCourseIds = enrollmentRepository.findByUserId(currentUserId).stream()
                        .map(com.ngoquanghieu.itlearning.course.entity.Enrollment::getCourseId)
                        .collect(Collectors.toList());
            } catch (Exception ignored) {}
        }

        populateTaxonomy(model);
        model.addAttribute("pageTitle", "Lớp học trực tuyến | TechEdu");
        model.addAttribute("active", "classrooms");
        model.addAttribute("classrooms", classrooms);
        model.addAttribute("liveCount", liveCount);
        model.addAttribute("upcomingCount", upcomingCount);
        model.addAttribute("meetCount", meetCount);
        model.addAttribute("teamsCount", teamsCount);
        model.addAttribute("isLoggedIn", isLoggedIn);
        model.addAttribute("userId", currentUserId);
        model.addAttribute("userRole", session != null ? session.getAttribute("userRole") : null);
        model.addAttribute("userFullName", session != null ? session.getAttribute("userFullName") : null);
        model.addAttribute("enrolledCourseIds", enrolledCourseIds);
        return "classrooms/index";
    }

    // ==================== TRANG CHI TIẾT LỚP HỌC (CLASSROOM DETAIL PAGE) ====================
    @GetMapping("/classrooms/{id}")
    @Transactional
    public String showClassroomDetailPage(@PathVariable("id") Long id,
                                          Model model,
                                          HttpSession session,
                                          RedirectAttributes redirectAttributes) {
        if (session == null || session.getAttribute("userId") == null) {
            redirectAttributes.addFlashAttribute("error", "Vui lòng đăng nhập để xem chi tiết lớp học trực tuyến!");
            return "redirect:/auth/login?redirect=/classrooms/" + id;
        }

        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty() || !Boolean.TRUE.equals(opt.get().getIsActive())) {
            redirectAttributes.addFlashAttribute("error", "Lớp học không tồn tại hoặc đã bị xóa!");
            return "redirect:/classrooms";
        }

        OnlineClassroom classroom = opt.get();
        // Đồng bộ trạng thái thời gian thực
        if (classroom.getStartTime() != null) {
            LocalDateTime now = LocalDateTime.now();
            String computed;
            if (classroom.getEndTime() != null && now.isAfter(classroom.getEndTime())) {
                computed = "ENDED";
            } else if (now.isBefore(classroom.getStartTime())) {
                computed = "UPCOMING";
            } else {
                computed = "LIVE";
            }
            if (!computed.equalsIgnoreCase(classroom.getStatus())) {
                classroom.setStatus(computed);
                onlineClassroomRepository.saveAndFlush(classroom);
            }
        }

        Long currentUserId = (Long) session.getAttribute("userId");
        String userRole = (String) session.getAttribute("userRole");
        boolean staff = isStaff(session);

        // Dọn dẹp các dữ liệu mẫu tự động cũ (nếu có) — chỉ giữ lại dữ liệu do Giảng viên thực sự thêm
        cleanupAutoSeededResources(id);

        // Thống kê lớp học
        classroom.setAttendeeCount(classroomAttendanceRepository.countByClassroomId(id));
        classroom.setQuestionCount(classroomQuestionRepository.countByClassroomId(id));
        classroom.setMaterialCount(classroomMaterialRepository.countByClassroomId(id));
        classroom.setAssignmentCount(classroomAssignmentRepository.countByClassroomId(id));
        classroom.setIsAttended(classroomAttendanceRepository.existsByClassroomIdAndUserId(id, currentUserId));

        boolean isEnrolled = true;
        com.ngoquanghieu.itlearning.course.entity.Course linkedCourse = null;
        List<Lesson> courseLessons = java.util.Collections.emptyList();
        if (classroom.getCourseId() != null) {
            linkedCourse = courseRepository.findById(classroom.getCourseId()).orElse(null);
            isEnrolled = staff || enrollmentRepository.existsByUserIdAndCourseId(currentUserId, classroom.getCourseId());
            try {
                courseLessons = lessonRepository.findByCourseIdOrderByOrderIndex(classroom.getCourseId());
            } catch (Exception ignored) {}
        }
        classroom.setIsEnrolled(isEnrolled);

        // Danh sách tài liệu liên quan của buổi học
        List<ClassroomMaterial> materials = classroomMaterialRepository.findByClassroomIdOrderByCreatedAtDesc(id);

        // Danh sách bài tập của buổi học & bài nộp của học viên hiện tại
        List<ClassroomAssignment> assignments = classroomAssignmentRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        Map<Long, List<ClassroomSubmission>> submissionsByAssignment = new java.util.HashMap<>();
        for (ClassroomAssignment assign : assignments) {
            assign.setSubmissionCount(classroomSubmissionRepository.countByAssignmentId(assign.getId()));
            if (currentUserId != null) {
                classroomSubmissionRepository.findByAssignmentIdAndUserId(assign.getId(), currentUserId)
                        .ifPresent(assign::setMySubmission);
            }
            if (staff) {
                submissionsByAssignment.put(
                        assign.getId(),
                        classroomSubmissionRepository.findByAssignmentIdOrderBySubmittedAtDesc(assign.getId())
                );
            }
        }

        // Danh sách hỏi đáp & thảo luận (Gom nhóm bình luận gốc và các câu trả lời con)
        List<ClassroomQuestion> allQuestions = classroomQuestionRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        Map<Long, List<ClassroomQuestion>> repliesByParent = allQuestions.stream()
                .filter(q -> q.getParentId() != null)
                .sorted(Comparator.comparing(ClassroomQuestion::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.groupingBy(ClassroomQuestion::getParentId));

        List<ClassroomQuestion> questions = allQuestions.stream()
                .filter(q -> q.getParentId() == null)
                .peek(q -> q.setReplies(repliesByParent.getOrDefault(q.getId(), new java.util.ArrayList<>())))
                .collect(Collectors.toList());

        // Danh sách đánh giá buổi học
        List<ClassroomFeedback> feedbacks = classroomFeedbackRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        ClassroomFeedback myFeedback = classroomFeedbackRepository.findByClassroomIdAndUserId(id, currentUserId).orElse(null);

        // Danh sách điểm danh
        List<ClassroomAttendance> attendances = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id);

        // Danh sách đề thi trắc nghiệm để gắn vào bài tập
        List<MockExam> mockExams = java.util.Collections.emptyList();
        try {
            mockExams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc();
        } catch (Exception ignored) {}

        // Danh sách tài liệu đã tải lên trong trang Quản lý tài liệu (không lấy folder)
        List<Document> managedDocuments = java.util.Collections.emptyList();
        try {
            managedDocuments = documentRepository.findAllByOrderByCreatedAtDesc().stream()
                    .filter(d -> d.getFileType() == null || !"folder".equalsIgnoreCase(d.getFileType()))
                    .collect(Collectors.toList());
        } catch (Exception ignored) {}

        // Các lớp học liên quan cùng môn hoặc cùng khóa
        List<OnlineClassroom> relatedClassrooms = onlineClassroomRepository.findByIsActiveTrueOrderByCreatedAtDesc().stream()
                .filter(c -> !c.getId().equals(id))
                .filter(c -> (classroom.getCourseId() != null && classroom.getCourseId().equals(c.getCourseId()))
                        || (classroom.getSubject() != null && classroom.getSubject().equalsIgnoreCase(c.getSubject())))
                .limit(4)
                .collect(Collectors.toList());

        populateTaxonomy(model);
        model.addAttribute("pageTitle", classroom.getTitle() + " | Chi tiết Lớp học TechEdu");
        model.addAttribute("active", "classrooms");
        model.addAttribute("cls", classroom);
        model.addAttribute("linkedCourse", linkedCourse);
        model.addAttribute("courseLessons", courseLessons);
        model.addAttribute("isEnrolled", isEnrolled);
        model.addAttribute("isStaff", staff);
        model.addAttribute("isLoggedIn", true);
        model.addAttribute("userId", currentUserId);
        model.addAttribute("userRole", userRole);
        model.addAttribute("userFullName", session.getAttribute("userFullName"));
        model.addAttribute("materials", materials);
        model.addAttribute("assignments", assignments);
        model.addAttribute("submissionsByAssignment", submissionsByAssignment);
        model.addAttribute("questions", questions);
        model.addAttribute("feedbacks", feedbacks);
        model.addAttribute("myFeedback", myFeedback);
        model.addAttribute("attendances", attendances);
        model.addAttribute("mockExams", mockExams);
        model.addAttribute("managedDocuments", managedDocuments);
        model.addAttribute("relatedClassrooms", relatedClassrooms);

        return "classrooms/detail";
    }

    private void cleanupAutoSeededResources(Long cid) {
        if (cid == null) return;
        try {
            List<ClassroomMaterial> mats = classroomMaterialRepository.findByClassroomIdOrderByCreatedAtDesc(cid);
            for (ClassroomMaterial m : mats) {
                String fn = m.getFileName() != null ? m.getFileName() : "";
                if (fn.startsWith("Slide_BaiGiang_") || fn.startsWith("HuongDan_ThucHanh_Lab_")) {
                    classroomMaterialRepository.delete(m);
                }
            }
            List<ClassroomAssignment> assigns = classroomAssignmentRepository.findByClassroomIdOrderByCreatedAtDesc(cid);
            for (ClassroomAssignment a : assigns) {
                String t = a.getTitle() != null ? a.getTitle() : "";
                String d = a.getDescription() != null ? a.getDescription() : "";
                if (t.startsWith("Bài tập thực hành buổi học: ") && d.contains("1. Tổng hợp lại các nội dung chính và hoàn thành bài thực hành mẫu.")) {
                    classroomAssignmentRepository.delete(a);
                }
            }
        } catch (Exception ignored) {}
    }

    // ==================== ENDPOINT XÁC THỰC THAM GIA LỚP HỌC (BẢO MẬT & ĐIỂM DANH) ====================
    @GetMapping("/classrooms/{id}/join")
    public String joinClassroomSecure(@PathVariable("id") Long id,
                                      @RequestParam(value = "code", required = false) String code,
                                      HttpSession session,
                                      RedirectAttributes redirectAttributes) {
        if (session == null || session.getAttribute("userId") == null) {
            redirectAttributes.addFlashAttribute("error", "🔒 Vui lòng đăng nhập tài khoản học viên để tham gia lớp học trực tuyến!");
            return "redirect:/auth/login?redirect=/classrooms";
        }

        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty() || !Boolean.TRUE.equals(opt.get().getIsActive())) {
            redirectAttributes.addFlashAttribute("error", "Lớp học không tồn tại hoặc đã kết thúc!");
            return "redirect:/classrooms";
        }

        OnlineClassroom classroom = opt.get();

        if (Boolean.TRUE.equals(classroom.getIsLocked())) {
            redirectAttributes.addFlashAttribute("error", "⛔ Phòng học này hiện đang tạm thời bị khóa bởi Quản trị viên!");
            return "redirect:/classrooms";
        }

        Long userId = (Long) session.getAttribute("userId");
        String userRole = (String) session.getAttribute("userRole");
        boolean isStaff = "ADMIN".equalsIgnoreCase(userRole) || "INSTRUCTOR".equalsIgnoreCase(userRole);

        // KIỂM TRA NGHIỆP VỤ: Học viên phải đăng ký khóa học mới được vào lớp học trực tuyến của khóa học đó
        if (!isStaff && classroom.getCourseId() != null) {
            boolean isEnrolled = enrollmentRepository.existsByUserIdAndCourseId(userId, classroom.getCourseId());
            if (!isEnrolled) {
                redirectAttributes.addFlashAttribute("error", "⚠️ Bạn chưa đăng ký khóa học \""
                        + (classroom.getCourseTitle() != null ? classroom.getCourseTitle() : "này")
                        + "\". Vui lòng đăng ký khóa học để được tham gia buổi học trực tuyến!");
                return "redirect:/courses/" + classroom.getCourseId();
            }
        }

        if (classroom.getMeetingCode() != null && !classroom.getMeetingCode().isBlank()) {
            if (code == null || !code.trim().equals(classroom.getMeetingCode().trim())) {
                redirectAttributes.addFlashAttribute("error", "Mật khẩu lớp học không chính xác!");
                return "redirect:/classrooms";
            }
        }

        // Tự động ghi nhận điểm danh khi học viên tham gia
        if (userId != null && !classroomAttendanceRepository.existsByClassroomIdAndUserId(id, userId)) {
            User user = userRepository.findById(userId).orElse(null);
            String fullName = user != null && user.getFullName() != null && !user.getFullName().isBlank()
                    ? user.getFullName()
                    : (session.getAttribute("userFullName") != null ? (String) session.getAttribute("userFullName") : "Học viên");
            String username = user != null ? user.getUserName() : "student";
            String email = user != null ? user.getEmail() : "";

            ClassroomAttendance attendance = ClassroomAttendance.builder()
                    .classroomId(id)
                    .userId(userId)
                    .userName(username)
                    .userFullName(fullName)
                    .userEmail(email)
                    .joinedAt(LocalDateTime.now())
                    .build();
            classroomAttendanceRepository.save(attendance);
        }

        return "redirect:" + classroom.getMeetingUrl();
    }

    // ==================== TẢI FILE LỊCH (.ICS) CHO GOOGLE / APPLE / OUTLOOK ====================
    @GetMapping("/classrooms/{id}/calendar.ics")
    public ResponseEntity<byte[]> downloadIcs(@PathVariable("id") Long id, HttpSession session) {
        if (session == null || session.getAttribute("userId") == null) {
            return ResponseEntity.status(401).build();
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        OnlineClassroom classroom = opt.get();
        byte[] icsBytes = classroom.toIcsContent().getBytes(java.nio.charset.StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"classroom_" + id + ".ics\"")
                .contentType(MediaType.parseMediaType("text/calendar; charset=UTF-8"))
                .body(icsBytes);
    }

    // ==================== ADMIN & INSTRUCTOR MANAGEMENT VIEW ====================
    @GetMapping("/admin/classrooms")
    public String showAdminClassrooms(Model model, HttpSession session) {
        if (!isStaff(session)) {
            return "redirect:/?auth=login";
        }
        populateManageModel(model, session, "ADMIN");
        return "classrooms/manage";
    }

    @GetMapping("/instructor/classrooms")
    public String showInstructorClassrooms(Model model, HttpSession session) {
        if (!isStaff(session)) {
            return "redirect:/?auth=login";
        }
        populateManageModel(model, session, "INSTRUCTOR");
        return "classrooms/manage";
    }

    private void populateManageModel(Model model, HttpSession session, String portalRole) {
        String userRole = (session != null) ? (String) session.getAttribute("userRole") : null;
        String effectiveRole = "ADMIN".equalsIgnoreCase(userRole) ? "ADMIN" : portalRole;
        if (effectiveRole == null) {
            effectiveRole = "INSTRUCTOR";
        }

        List<OnlineClassroom> classrooms = getSortedClassrooms(
                onlineClassroomRepository.findByIsActiveTrueOrderByCreatedAtDesc()
        );
        Long currentUserId = (session != null) ? (Long) session.getAttribute("userId") : null;
        enrichClassroomStats(classrooms, currentUserId);

        long liveCount = classrooms.stream().filter(c -> "LIVE".equalsIgnoreCase(c.getStatus())).count();
        long upcomingCount = classrooms.stream().filter(c -> "UPCOMING".equalsIgnoreCase(c.getStatus())).count();
        long meetCount = classrooms.stream().filter(c -> "GOOGLE_MEET".equalsIgnoreCase(c.getPlatform())).count();
        long teamsCount = classrooms.stream().filter(c -> "MS_TEAMS".equalsIgnoreCase(c.getPlatform())).count();

        populateTaxonomy(model);
        model.addAttribute("pageTitle", "Quản lý Lớp học Trực tuyến | TechEdu");
        model.addAttribute("activeNav", "classrooms");
        model.addAttribute("portalRole", effectiveRole);
        model.addAttribute("classrooms", classrooms);
        model.addAttribute("totalCount", classrooms.size());
        model.addAttribute("liveCount", liveCount);
        model.addAttribute("upcomingCount", upcomingCount);
        model.addAttribute("meetCount", meetCount);
        model.addAttribute("teamsCount", teamsCount);
        model.addAttribute("userRole", userRole);
    }

    // ==================== CREATE CLASSROOM SCREEN (ADMIN & INSTRUCTOR) ====================
    @GetMapping("/admin/classrooms/create")
    public String showAdminCreateClassroomPage(Model model, HttpSession session) {
        if (!isStaff(session)) {
            return "redirect:/?auth=login";
        }
        populateCreateFormModel(model, session, "ADMIN");
        return "classrooms/create";
    }

    @GetMapping("/instructor/classrooms/create")
    public String showInstructorCreateClassroomPage(Model model, HttpSession session) {
        if (!isStaff(session)) {
            return "redirect:/?auth=login";
        }
        populateCreateFormModel(model, session, "INSTRUCTOR");
        return "classrooms/create";
    }

    @GetMapping("/classrooms/create")
    public String showCreateClassroomPage(Model model, HttpSession session) {
        if (!isStaff(session)) {
            return "redirect:/?auth=login";
        }
        String role = (String) session.getAttribute("userRole");
        String portalRole = "ADMIN".equalsIgnoreCase(role) ? "ADMIN" : "INSTRUCTOR";
        populateCreateFormModel(model, session, portalRole);
        return "classrooms/create";
    }

    private void populateCreateFormModel(Model model, HttpSession session, String portalRole) {
        String userRole = (session != null) ? (String) session.getAttribute("userRole") : null;
        String effectiveRole = "ADMIN".equalsIgnoreCase(userRole) ? "ADMIN" : portalRole;
        if (effectiveRole == null) {
            effectiveRole = "INSTRUCTOR";
        }

        List<User> instructors = getActiveInstructors();

        populateTaxonomy(model);
        model.addAttribute("pageTitle", ("ADMIN".equals(effectiveRole)
                ? "Thêm Lớp học Trực tuyến | Quản trị viên TechEdu"
                : "Thêm Lớp học Trực tuyến | Giảng viên TechEdu"));
        model.addAttribute("activeNav", "classrooms");
        model.addAttribute("portalRole", effectiveRole);
        model.addAttribute("instructors", instructors);
        model.addAttribute("userRole", userRole);

        String sessionFullName = session.getAttribute("userFullName") != null
                ? session.getAttribute("userFullName").toString()
                : null;
        String defaultInstructor = resolveValidInstructorName(sessionFullName);
        if (defaultInstructor == null && !instructors.isEmpty()) {
            User first = instructors.get(0);
            defaultInstructor = (first.getFullName() != null && !first.getFullName().trim().isEmpty())
                    ? first.getFullName().trim()
                    : first.getUserName();
        }
        model.addAttribute("defaultInstructor", defaultInstructor != null ? defaultInstructor : "");
    }

    // ==================== API KIỂM TRA TRÙNG LỊCH GIẢNG VIÊN ====================
    @GetMapping("/api/classrooms/check-conflict")
    @ResponseBody
    public Map<String, Object> checkConflictApi(@RequestParam(value = "instructorName", required = false) String instructorName,
                                                @RequestParam(value = "startTime", required = false) String startTimeStr,
                                                @RequestParam(value = "endTime", required = false) String endTimeStr,
                                                @RequestParam(value = "excludeId", required = false) Long excludeId) {
        LocalDateTime start = parseDateTime(startTimeStr);
        LocalDateTime end = parseDateTime(endTimeStr);
        String conflict = checkScheduleConflict(instructorName, start, end, excludeId);
        Map<String, Object> res = new java.util.HashMap<>();
        res.put("hasConflict", conflict != null);
        res.put("conflictMessage", conflict);
        return res;
    }

    // ==================== API TỰ ĐỘNG TẠO GOOGLE MEET QUA GOOGLE CALENDAR API ====================
    @GetMapping("/api/classrooms/generate-meet")
    @ResponseBody
    public Map<String, Object> generateMeetApi(@RequestParam(value = "title", required = false) String title,
                                               @RequestParam(value = "instructorName", required = false) String instructorName,
                                               @RequestParam(value = "startTime", required = false) String startTimeStr,
                                               @RequestParam(value = "endTime", required = false) String endTimeStr,
                                               HttpSession session) {
        Map<String, Object> map = new java.util.HashMap<>();
        if (!isStaff(session)) {
            map.put("success", false);
            map.put("message", "Chỉ Giảng viên và Quản trị viên mới có quyền tạo phòng Google Meet!");
            return map;
        }
        LocalDateTime start = parseDateTime(startTimeStr);
        LocalDateTime end = parseDateTime(endTimeStr);
        GoogleCalendarMeetService.GoogleMeetResult res =
                googleCalendarMeetService.createMeetRoom(title, instructorName, start, end, null);

        map.put("success", true);
        map.put("meetingUrl", res.meetingUrl());
        map.put("meetingCode", res.meetingCode());
        map.put("isRealGoogleApi", res.isRealGoogleApi());
        map.put("message", res.message());
        return map;
    }

    // ==================== CREATE CLASSROOM (POST) ====================
    @PostMapping({"/classrooms/create", "/admin/classrooms/create", "/instructor/classrooms/create"})
    @Transactional
    public String createClassroom(@RequestParam("title") String title,
                                  @RequestParam(value = "description", required = false) String description,
                                  @RequestParam(value = "subject", defaultValue = "Công nghệ thông tin") String subject,
                                  @RequestParam(value = "courseId", required = false) Long courseId,
                                  @RequestParam(value = "recordingUrl", required = false) String recordingUrl,
                                  @RequestParam(value = "materialsUrl", required = false) String materialsUrl,
                                  @RequestParam(value = "platform", defaultValue = "GOOGLE_MEET") String platform,
                                  @RequestParam(value = "meetingUrl", required = false) String meetingUrl,
                                  @RequestParam(value = "meetingCode", required = false) String meetingCode,
                                  @RequestParam(value = "instructorName", required = false) String instructorName,
                                  @RequestParam(value = "scheduleText", required = false) String scheduleText,
                                  @RequestParam(value = "startTime", required = false) String startTimeStr,
                                  @RequestParam(value = "endTime", required = false) String endTimeStr,
                                  @RequestParam(value = "status", defaultValue = "LIVE") String status,
                                  @RequestParam(value = "maxParticipants", defaultValue = "100") Integer maxParticipants,
                                  @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                                  HttpSession session,
                                  RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Quản trị viên và Giảng viên mới có quyền thêm lớp học trực tuyến!");
            return "redirect:/classrooms";
        }

        try {
            String trimmedTitle = title != null ? title.trim() : "";
            if (trimmedTitle.length() < 3 || trimmedTitle.length() > 150) {
                redirectAttributes.addFlashAttribute("error", "Tên lớp học phải từ 3 đến 150 ký tự!");
                return "redirect:" + sanitizeRedirect(redirect);
            }

            String candidateInstructor = (instructorName != null && !instructorName.trim().isEmpty())
                    ? instructorName.trim()
                    : (session.getAttribute("userFullName") != null ? session.getAttribute("userFullName").toString() : null);
            String finalInstructor = resolveValidInstructorName(candidateInstructor);
            if (finalInstructor == null) {
                List<User> activeInstructors = getActiveInstructors();
                if (!activeInstructors.isEmpty()) {
                    User u = activeInstructors.get(0);
                    finalInstructor = (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName().trim() : u.getUserName();
                } else {
                    finalInstructor = (session.getAttribute("userName") != null) ? session.getAttribute("userName").toString() : "Giảng viên TechEdu";
                }
            }

            LocalDateTime parsedStart = parseDateTime(startTimeStr);
            LocalDateTime parsedEnd = parseDateTime(endTimeStr);

            // Kiểm tra trùng lịch giảng viên
            String conflictMsg = checkScheduleConflict(finalInstructor, parsedStart, parsedEnd, null);
            if (conflictMsg != null) {
                redirectAttributes.addFlashAttribute("warning", "⚠️ Chú ý trùng lịch: " + conflictMsg);
            }

            String cleanDesc = description != null ? description.trim() : "";
            if (cleanDesc.length() > 300) {
                cleanDesc = cleanDesc.substring(0, 300);
            }

            // TỰ ĐỘNG SINH PHÒNG GOOGLE MEET QUA GOOGLE CALENDAR API
            String normalizedUrl;
            String normalizedPlatform;
            if (meetingUrl == null || meetingUrl.trim().isEmpty() || "AUTO".equalsIgnoreCase(meetingUrl.trim())) {
                GoogleCalendarMeetService.GoogleMeetResult meetRes =
                        googleCalendarMeetService.createMeetRoom(trimmedTitle, finalInstructor, parsedStart, parsedEnd, cleanDesc);
                normalizedUrl = meetRes.meetingUrl();
                normalizedPlatform = "GOOGLE_MEET";
            } else {
                if (!isValidMeetingUrl(meetingUrl)) {
                    redirectAttributes.addFlashAttribute("error", "Link phòng học không hợp lệ! Vui lòng để trống để hệ thống tự động sinh phòng Google Meet.");
                    return "redirect:" + sanitizeRedirect(redirect);
                }
                normalizedUrl = normalizeMeetingUrl(meetingUrl.trim());
                normalizedPlatform = normalizePlatform(platform, normalizedUrl);
            }

            String validSubject = resolveValidSubject(subject);
            if (validSubject == null) {
                List<Category> cats = categoryRepository.findAllByOrderByDisplayOrderAsc();
                validSubject = (!cats.isEmpty() && cats.get(0).getName() != null) ? cats.get(0).getName() : "Công nghệ thông tin";
            }

            String courseTitle = null;
            if (courseId != null) {
                Optional<com.ngoquanghieu.itlearning.course.entity.Course> cOpt = courseRepository.findById(courseId);
                if (cOpt.isPresent()) {
                    courseTitle = cOpt.get().getTitle();
                } else {
                    courseId = null;
                }
            }

            String cleanRecordingUrl = (recordingUrl != null && !recordingUrl.isBlank()) ? recordingUrl.trim() : null;
            String cleanMaterialsUrl = (materialsUrl != null && !materialsUrl.isBlank()) ? materialsUrl.trim() : null;

            int validMax = (maxParticipants != null) ? maxParticipants : 100;
            if (validMax < 5 || validMax > 500) {
                validMax = 100;
            }

            // TỰ ĐỘNG XÁC ĐỊNH TRẠNG THÁI HIỂN THỊ THEO THỜI GIAN
            String computedStatus;
            LocalDateTime now = LocalDateTime.now();
            if (parsedStart != null) {
                if (parsedEnd != null && now.isAfter(parsedEnd)) {
                    computedStatus = "ENDED";
                } else if (now.isBefore(parsedStart)) {
                    computedStatus = "UPCOMING";
                } else {
                    computedStatus = "LIVE";
                }
            } else {
                computedStatus = normalizeStatus(status);
            }

            String finalSchedule = (scheduleText != null && !scheduleText.trim().isEmpty())
                    ? scheduleText.trim()
                    : buildScheduleTextFromDates(parsedStart, parsedEnd, computedStatus);
            if (finalSchedule.length() > 100) {
                finalSchedule = finalSchedule.substring(0, 100);
            }

            OnlineClassroom classroom = OnlineClassroom.builder()
                    .title(trimmedTitle)
                    .description(cleanDesc)
                    .subject(validSubject)
                    .courseId(courseId)
                    .courseTitle(courseTitle)
                    .recordingUrl(cleanRecordingUrl)
                    .materialsUrl(cleanMaterialsUrl)
                    .platform(normalizedPlatform)
                    .meetingUrl(normalizedUrl)
                    .meetingCode(meetingCode != null ? meetingCode.trim() : "")
                    .instructorName(finalInstructor)
                    .createdByUserId((Long) session.getAttribute("userId"))
                    .scheduleText(finalSchedule)
                    .startTime(parsedStart)
                    .endTime(parsedEnd)
                    .status(computedStatus)
                    .maxParticipants(validMax)
                    .isActive(true)
                    .createdAt(LocalDateTime.now())
                    .build();

            onlineClassroomRepository.saveAndFlush(classroom);
            redirectAttributes.addFlashAttribute("success", "🎉 Đã tạo lớp học \"" + classroom.getTitle() + "\" với phòng Google Meet tự động thành công!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi khi tạo lớp học: " + e.getMessage());
        }

        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== UPDATE CLASSROOM ====================
    @PostMapping({"/classrooms/update", "/admin/classrooms/update", "/instructor/classrooms/update"})
    @Transactional
    public String updateClassroom(@RequestParam("classroomId") Long classroomId,
                                  @RequestParam("title") String title,
                                  @RequestParam(value = "description", required = false) String description,
                                  @RequestParam(value = "subject", defaultValue = "Công nghệ thông tin") String subject,
                                  @RequestParam(value = "courseId", required = false) Long courseId,
                                  @RequestParam(value = "recordingUrl", required = false) String recordingUrl,
                                  @RequestParam(value = "materialsUrl", required = false) String materialsUrl,
                                  @RequestParam(value = "platform", defaultValue = "GOOGLE_MEET") String platform,
                                  @RequestParam(value = "meetingUrl", required = false) String meetingUrl,
                                  @RequestParam(value = "meetingCode", required = false) String meetingCode,
                                  @RequestParam(value = "instructorName", required = false) String instructorName,
                                  @RequestParam(value = "scheduleText", required = false) String scheduleText,
                                  @RequestParam(value = "status", defaultValue = "LIVE") String status,
                                  @RequestParam(value = "maxParticipants", defaultValue = "100") Integer maxParticipants,
                                  @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                                  HttpSession session,
                                  RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa lớp học trực tuyến!");
            return "redirect:/classrooms";
        }

        try {
            Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(classroomId);
            if (opt.isEmpty()) {
                redirectAttributes.addFlashAttribute("error", "Không tìm thấy lớp học cần chỉnh sửa!");
                return "redirect:" + sanitizeRedirect(redirect);
            }

            OnlineClassroom classroom = opt.get();
            if (!canModifyClassroom(classroom, session)) {
                redirectAttributes.addFlashAttribute("error", "Bạn không có quyền chỉnh sửa lớp học của giảng viên khác!");
                return "redirect:" + sanitizeRedirect(redirect);
            }
            String trimmedTitle = title != null ? title.trim() : "";
            if (trimmedTitle.length() < 3 || trimmedTitle.length() > 150) {
                redirectAttributes.addFlashAttribute("error", "Tên lớp học phải từ 3 đến 150 ký tự!");
                return "redirect:" + sanitizeRedirect(redirect);
            }

            String normalizedUrl = classroom.getMeetingUrl();
            if (meetingUrl != null && !meetingUrl.trim().isEmpty()) {
                if (!isValidMeetingUrl(meetingUrl)) {
                    redirectAttributes.addFlashAttribute("error", "Link phòng học không hợp lệ! Chỉ chấp nhận Google Meet hoặc Microsoft Teams.");
                    return "redirect:" + sanitizeRedirect(redirect);
                }
                normalizedUrl = normalizeMeetingUrl(meetingUrl.trim());
            } else if (normalizedUrl == null || normalizedUrl.isBlank()) {
                GoogleCalendarMeetService.GoogleMeetResult meetRes =
                        googleCalendarMeetService.createMeetRoom(trimmedTitle, classroom.getInstructorName(), classroom.getStartTime(), classroom.getEndTime(), description);
                normalizedUrl = meetRes.meetingUrl();
            }

            String validSubject = resolveValidSubject(subject);
            if (validSubject != null) {
                classroom.setSubject(validSubject);
            }

            if (courseId != null) {
                Optional<com.ngoquanghieu.itlearning.course.entity.Course> cOpt = courseRepository.findById(courseId);
                if (cOpt.isPresent()) {
                    classroom.setCourseId(courseId);
                    classroom.setCourseTitle(cOpt.get().getTitle());
                } else {
                    classroom.setCourseId(null);
                    classroom.setCourseTitle(null);
                }
            } else {
                classroom.setCourseId(null);
                classroom.setCourseTitle(null);
            }
            classroom.setRecordingUrl(recordingUrl != null && !recordingUrl.isBlank() ? recordingUrl.trim() : null);
            classroom.setMaterialsUrl(materialsUrl != null && !materialsUrl.isBlank() ? materialsUrl.trim() : null);

            classroom.setTitle(trimmedTitle);
            String cleanDesc = description != null ? description.trim() : "";
            classroom.setDescription(cleanDesc.length() > 300 ? cleanDesc.substring(0, 300) : cleanDesc);
            classroom.setPlatform(normalizePlatform(platform, normalizedUrl));
            classroom.setMeetingUrl(normalizedUrl);
            classroom.setMeetingCode(meetingCode != null ? meetingCode.trim() : "");
            if (instructorName != null && !instructorName.trim().isEmpty()) {
                String validInstructor = resolveValidInstructorName(instructorName);
                if (validInstructor != null) {
                    classroom.setInstructorName(validInstructor);
                }
            }
            if (scheduleText != null && !scheduleText.trim().isEmpty()) {
                classroom.setScheduleText(scheduleText.trim());
            }
            if (classroom.getStartTime() != null) {
                LocalDateTime now = LocalDateTime.now();
                if (classroom.getEndTime() != null && now.isAfter(classroom.getEndTime())) {
                    classroom.setStatus("ENDED");
                } else if (now.isBefore(classroom.getStartTime())) {
                    classroom.setStatus("UPCOMING");
                } else {
                    classroom.setStatus("LIVE");
                }
            } else if (status != null && !status.isBlank()) {
                classroom.setStatus(normalizeStatus(status));
            }
            int validMax = (maxParticipants != null) ? maxParticipants : 100;
            classroom.setMaxParticipants(Math.max(5, Math.min(500, validMax)));

            onlineClassroomRepository.saveAndFlush(classroom);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật thông tin lớp học \"" + classroom.getTitle() + "\"!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi cập nhật lớp học: " + e.getMessage());
        }

        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== INSTANT HOST CONTROLS (BẮT ĐẦU NGAY & KẾT THÚC) ====================
    @PostMapping({"/classrooms/{id}/start-now", "/admin/classrooms/{id}/start-now", "/instructor/classrooms/{id}/start-now"})
    @Transactional
    public String startNow(@PathVariable("id") Long id,
                           @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                           HttpSession session,
                           RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên và Quản trị viên mới có thể mở lớp ngay!");
            return "redirect:" + sanitizeRedirect(redirect);
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isPresent()) {
            OnlineClassroom c = opt.get();
            if (!canModifyClassroom(c, session)) {
                redirectAttributes.addFlashAttribute("error", "Bạn không có quyền điều khiển lớp học của giảng viên khác!");
                return "redirect:" + sanitizeRedirect(redirect);
            }
            c.setStatus("LIVE");
            LocalDateTime now = LocalDateTime.now();
            if (c.getStartTime() != null && c.getStartTime().isAfter(now)) {
                c.setStartTime(now);
            }
            if (c.getEndTime() != null && !c.getEndTime().isAfter(now)) {
                c.setEndTime(now.plusHours(2));
            }
            onlineClassroomRepository.saveAndFlush(c);
            redirectAttributes.addFlashAttribute("success", "🟢 Lớp học \"" + c.getTitle() + "\" đã được mở LIVE ngay lập tức!");
        }
        return "redirect:" + sanitizeRedirect(redirect);
    }

    @PostMapping({"/classrooms/{id}/end-now", "/admin/classrooms/{id}/end-now", "/instructor/classrooms/{id}/end-now"})
    @Transactional
    public String endNow(@PathVariable("id") Long id,
                         @RequestParam(value = "recordingUrl", required = false) String recordingUrl,
                         @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                         HttpSession session,
                         RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên và Quản trị viên mới có thể kết thúc lớp học!");
            return "redirect:" + sanitizeRedirect(redirect);
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isPresent()) {
            OnlineClassroom c = opt.get();
            if (!canModifyClassroom(c, session)) {
                redirectAttributes.addFlashAttribute("error", "Bạn không có quyền điều khiển lớp học của giảng viên khác!");
                return "redirect:" + sanitizeRedirect(redirect);
            }
            c.setStatus("ENDED");
            LocalDateTime now = LocalDateTime.now();
            if (c.getStartTime() != null && c.getStartTime().isAfter(now)) {
                c.setStartTime(now.minusMinutes(1));
            }
            if (c.getStartTime() != null || c.getEndTime() != null) {
                c.setEndTime(now);
            }
            if (recordingUrl != null && !recordingUrl.isBlank()) {
                c.setRecordingUrl(recordingUrl.trim());
            }
            onlineClassroomRepository.saveAndFlush(c);
            redirectAttributes.addFlashAttribute("success", "🏁 Lớp học \"" + c.getTitle() + "\" đã kết thúc thành công!");
        }
        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== KHÓA / MỞ KHÓA PHÒNG HỌC (ADMIN / STAFF) ====================
    @PostMapping({"/admin/classrooms/{id}/toggle-lock", "/classrooms/{id}/toggle-lock"})
    @Transactional
    public String toggleLock(@PathVariable("id") Long id,
                             @RequestParam(value = "redirect", defaultValue = "/admin/classrooms") String redirect,
                             HttpSession session,
                             RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền thực hiện thao tác này!");
            return "redirect:" + sanitizeRedirect(redirect);
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isPresent()) {
            OnlineClassroom c = opt.get();
            if (!canModifyClassroom(c, session)) {
                redirectAttributes.addFlashAttribute("error", "Bạn không có quyền khóa/mở khóa lớp học của giảng viên khác!");
                return "redirect:" + sanitizeRedirect(redirect);
            }
            boolean newLock = !Boolean.TRUE.equals(c.getIsLocked());
            c.setIsLocked(newLock);
            onlineClassroomRepository.saveAndFlush(c);
            redirectAttributes.addFlashAttribute("success", (newLock ? "🔒 Đã khóa phòng học \"" : "🔓 Đã mở khóa phòng học \"") + c.getTitle() + "\"!");
        }
        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== GỬI THÔNG BÁO KHẨN ĐẾN HỌC VIÊN ====================
    @PostMapping({"/classrooms/{id}/broadcast", "/admin/classrooms/{id}/broadcast", "/instructor/classrooms/{id}/broadcast"})
    @Transactional
    public String broadcastMessage(@PathVariable("id") Long id,
                                   @RequestParam("message") String message,
                                   @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                                   HttpSession session,
                                   RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên và Quản trị viên mới có quyền phát thông báo khẩn!");
            return "redirect:" + sanitizeRedirect(redirect);
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty() || message == null || message.isBlank()) {
            redirectAttributes.addFlashAttribute("error", "Thông báo không thể để trống!");
            return "redirect:" + sanitizeRedirect(redirect);
        }

        OnlineClassroom c = opt.get();
        Set<Long> recipientUserIds = new java.util.HashSet<>();

        if (c.getCourseId() != null) {
            List<com.ngoquanghieu.itlearning.course.entity.Enrollment> enrollments = enrollmentRepository.findByCourseId(c.getCourseId());
            for (com.ngoquanghieu.itlearning.course.entity.Enrollment en : enrollments) {
                if (en.getUserId() != null) recipientUserIds.add(en.getUserId());
            }
        }
        List<ClassroomAttendance> attendances = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id);
        for (ClassroomAttendance att : attendances) {
            if (att.getUserId() != null) recipientUserIds.add(att.getUserId());
        }

        int sentCount = 0;
        String title = "📢 Thông báo khẩn từ lớp: " + c.getTitle();
        for (Long uid : recipientUserIds) {
            notificationService.sendNotification(uid, title, message.trim(), "CLASSROOM_BROADCAST", "/classrooms");
            if (mailService != null) {
                userRepository.findById(uid).ifPresent(u -> {
                    if (u.getEmail() != null && !u.getEmail().isBlank()) {
                        String displayName = (u.getFullName() != null && !u.getFullName().isBlank())
                                ? u.getFullName()
                                : u.getUserName();
                        mailService.sendClassroomAnnouncementEmailAsync(
                                u.getEmail(),
                                displayName,
                                c.getTitle(),
                                c.getInstructorName(),
                                message.trim(),
                                "/classrooms/" + c.getId()
                        );
                    }
                });
            }
            sentCount++;
        }

        redirectAttributes.addFlashAttribute("success", "📣 Đã gửi thông báo khẩn thành công tới " + sentCount + " học viên!");
        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== QUẢN LÝ ĐIỂM DANH & XUẤT CSV ====================
    @GetMapping("/api/classrooms/{id}/attendances")
    @ResponseBody
    public List<ClassroomAttendance> getClassroomAttendances(@PathVariable("id") Long id, HttpSession session) {
        if (!isStaff(session)) {
            return java.util.Collections.emptyList();
        }
        return classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id);
    }

    @GetMapping({"/classrooms/{id}/attendance/export", "/admin/classrooms/{id}/attendance/export", "/instructor/classrooms/{id}/attendance/export"})
    public ResponseEntity<byte[]> exportAttendanceCsv(@PathVariable("id") Long id, HttpSession session) {
        if (!isStaff(session)) {
            return ResponseEntity.status(403).build();
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            return ResponseEntity.notFound().build();
        }
        OnlineClassroom classroom = opt.get();
        List<ClassroomAttendance> attendances = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id);

        StringBuilder csv = new StringBuilder();
        csv.append("\uFEFF"); // UTF-8 BOM
        csv.append("DANH SÁCH ĐIỂM DANH LỚP HỌC: ").append(classroom.getTitle().replace(",", " ")).append("\r\n");
        csv.append("Thời gian xuất: ").append(LocalDateTime.now().format(DateTimeFormatter.ofPattern("HH:mm:ss dd/MM/yyyy"))).append("\r\n\r\n");
        csv.append("STT,Họ và tên,Tên đăng nhập,Email,Thời gian tham gia\r\n");

        DateTimeFormatter dtf = DateTimeFormatter.ofPattern("HH:mm:ss dd/MM/yyyy");
        int stt = 1;
        for (ClassroomAttendance att : attendances) {
            csv.append(stt++).append(",");
            csv.append("\"").append(att.getUserFullName() != null ? att.getUserFullName().replace("\"", "\"\"") : "").append("\",");
            csv.append("\"").append(att.getUserName() != null ? att.getUserName().replace("\"", "\"\"") : "").append("\",");
            csv.append("\"").append(att.getUserEmail() != null ? att.getUserEmail().replace("\"", "\"\"") : "").append("\",");
            csv.append("\"").append(att.getJoinedAt() != null ? att.getJoinedAt().format(dtf) : "").append("\"\r\n");
        }

        byte[] csvBytes = csv.toString().getBytes(java.nio.charset.StandardCharsets.UTF_8);
        return ResponseEntity.ok()
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"DiemDanh_Lop_" + id + ".csv\"")
                .contentType(MediaType.parseMediaType("text/csv; charset=UTF-8"))
                .body(csvBytes);
    }

    // ==================== REST APIS: HỎI - ĐÁP TRƯỚC BUỔI HỌC (PRE-SESSION Q&A) ====================
    @GetMapping("/api/classrooms/{id}/questions")
    @ResponseBody
    public List<ClassroomQuestion> getQuestions(@PathVariable("id") Long id) {
        return classroomQuestionRepository.findByClassroomIdOrderByCreatedAtDesc(id);
    }

    @PostMapping("/api/classrooms/{id}/questions")
    @ResponseBody
    public Map<String, Object> askQuestion(@PathVariable("id") Long id,
                                           @RequestBody Map<String, String> body,
                                           HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        if (session == null || session.getAttribute("userId") == null) {
            res.put("success", false);
            res.put("message", "Vui lòng đăng nhập để đặt câu hỏi!");
            return res;
        }
        String content = body != null ? body.get("content") : null;
        if (content == null || content.trim().isEmpty()) {
            res.put("success", false);
            res.put("message", "Nội dung câu hỏi không được để trống!");
            return res;
        }
        Long userId = (Long) session.getAttribute("userId");
        String role = session.getAttribute("userRole") != null ? session.getAttribute("userRole").toString() : "STUDENT";
        User user = userRepository.findById(userId).orElse(null);
        String fullName = user != null && user.getFullName() != null && !user.getFullName().isBlank()
                ? user.getFullName()
                : (session.getAttribute("userFullName") != null ? (String) session.getAttribute("userFullName") : "Học viên");

        ClassroomQuestion q = ClassroomQuestion.builder()
                .classroomId(id)
                .userId(userId)
                .userName(user != null ? user.getUserName() : "student")
                .userFullName(fullName)
                .userRole(role)
                .content(content.trim())
                .createdAt(LocalDateTime.now())
                .build();
        classroomQuestionRepository.save(q);

        res.put("success", true);
        res.put("question", q);
        return res;
    }

    @PostMapping("/api/classrooms/{id}/questions/{qId}/reply")
    @ResponseBody
    public Map<String, Object> replyQuestion(@PathVariable("id") Long id,
                                             @PathVariable("qId") Long qId,
                                             @RequestBody Map<String, String> body,
                                             HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        if (session == null || session.getAttribute("userId") == null) {
            res.put("success", false);
            res.put("message", "Vui lòng đăng nhập để trả lời bình luận!");
            return res;
        }
        String replyText = body != null ? body.get("reply") : null;
        if (replyText == null || replyText.trim().isEmpty()) {
            res.put("success", false);
            res.put("message", "Nội dung câu trả lời không được để trống!");
            return res;
        }
        Optional<ClassroomQuestion> qOpt = classroomQuestionRepository.findById(qId);
        if (qOpt.isEmpty()) {
            res.put("success", false);
            res.put("message", "Không tìm thấy bình luận gốc!");
            return res;
        }

        ClassroomQuestion parentQ = qOpt.get();
        Long rootParentId = parentQ.getParentId() != null ? parentQ.getParentId() : parentQ.getId();
        Long userId = (Long) session.getAttribute("userId");
        String role = session.getAttribute("userRole") != null ? session.getAttribute("userRole").toString() : "STUDENT";
        User user = userRepository.findById(userId).orElse(null);
        String replierName = user != null && user.getFullName() != null && !user.getFullName().isBlank()
                ? user.getFullName()
                : (session.getAttribute("userFullName") != null ? (String) session.getAttribute("userFullName") : "Học viên");

        ClassroomQuestion replyEntity = ClassroomQuestion.builder()
                .classroomId(id)
                .parentId(rootParentId)
                .userId(userId)
                .userName(user != null ? user.getUserName() : "student")
                .userFullName(replierName)
                .userRole(role)
                .content(replyText.trim())
                .createdAt(LocalDateTime.now())
                .build();
        classroomQuestionRepository.save(replyEntity);

        if (parentQ.getUserId() != null && !parentQ.getUserId().equals(userId)) {
            notificationService.sendNotification(
                    parentQ.getUserId(),
                    "💬 " + replierName + " đã trả lời bình luận của bạn",
                    replyText.trim(),
                    "QUESTION_REPLY",
                    "/classrooms/" + id + "#section-qna"
            );
        }

        res.put("success", true);
        res.put("reply", replyEntity);
        return res;
    }

    @PostMapping("/api/classrooms/{id}/questions/{qId}/react")
    @ResponseBody
    public Map<String, Object> reactQuestion(@PathVariable("id") Long id,
                                             @PathVariable("qId") Long qId,
                                             @RequestBody Map<String, String> body,
                                             HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        if (session == null || session.getAttribute("userId") == null) {
            res.put("success", false);
            res.put("message", "Vui lòng đăng nhập để thả cảm xúc!");
            return res;
        }
        Optional<ClassroomQuestion> qOpt = classroomQuestionRepository.findById(qId);
        if (qOpt.isEmpty() || !id.equals(qOpt.get().getClassroomId())) {
            res.put("success", false);
            res.put("message", "Không tìm thấy bình luận trong lớp học này!");
            return res;
        }
        String reactionsData = body != null ? body.get("reactionsData") : null;
        ClassroomQuestion q = qOpt.get();
        if (reactionsData != null) {
            q.setReactionsData(reactionsData);
            classroomQuestionRepository.save(q);
        }
        res.put("success", true);
        res.put("reactionsData", q.getReactionsData());
        return res;
    }

    @PostMapping("/api/classrooms/{id}/questions/{qId}/delete")
    @ResponseBody
    public Map<String, Object> deleteQuestion(@PathVariable("id") Long id,
                                              @PathVariable("qId") Long qId,
                                              HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        if (session == null || session.getAttribute("userId") == null) {
            res.put("success", false);
            res.put("message", "Vui lòng đăng nhập!");
            return res;
        }
        Long userId = (Long) session.getAttribute("userId");
        boolean staff = isStaff(session);
        Optional<ClassroomQuestion> qOpt = classroomQuestionRepository.findById(qId);
        if (qOpt.isEmpty() || !id.equals(qOpt.get().getClassroomId())) {
            res.put("success", false);
            res.put("message", "Không tìm thấy bình luận trong lớp học này!");
            return res;
        }
        ClassroomQuestion q = qOpt.get();
        if (!staff && !userId.equals(q.getUserId())) {
            res.put("success", false);
            res.put("message", "Bạn chỉ có thể xóa bình luận của chính mình!");
            return res;
        }
        classroomQuestionRepository.delete(q);
        res.put("success", true);
        return res;
    }

    // ==================== CẬP NHẬT MÔ TẢ CHI TIẾT & GHI ÂM BUỔI HỌC ====================
    @PostMapping("/classrooms/{id}/description")
    @Transactional
    public String updateClassroomDescription(@PathVariable("id") Long id,
                                             @RequestParam("description") String description,
                                             HttpSession session,
                                             RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên hoặc Quản trị viên mới có thể chỉnh sửa mô tả lớp học!");
            return "redirect:/classrooms/" + id;
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isPresent()) {
            OnlineClassroom cls = opt.get();
            cls.setDescription(description != null ? description.trim() : "");
            onlineClassroomRepository.saveAndFlush(cls);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật nội dung mô tả lớp học thành công!");
        }
        return "redirect:/classrooms/" + id;
    }

    @PostMapping("/classrooms/{id}/recording")
    @Transactional
    public String updateClassroomRecording(@PathVariable("id") Long id,
                                           @RequestParam(value = "recordingUrl", required = false) String recordingUrl,
                                           @RequestParam(value = "recordingFile", required = false) MultipartFile recordingFile,
                                           HttpSession session,
                                           RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên hoặc Quản trị viên mới có quyền cập nhật bản ghi buổi học!");
            return "redirect:/classrooms/" + id;
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            return "redirect:/classrooms";
        }
        OnlineClassroom cls = opt.get();
        try {
            if (recordingFile != null && !recordingFile.isEmpty()) {
                String savedUrl = storeClassroomFile(recordingFile, "recordings");
                cls.setRecordingUrl(savedUrl);
                redirectAttributes.addFlashAttribute("success", "🎙️ Đã tải lên và cập nhật file Ghi âm / Video buổi học thành công!");
            } else if (recordingUrl != null && !recordingUrl.isBlank()) {
                cls.setRecordingUrl(recordingUrl.trim());
                redirectAttributes.addFlashAttribute("success", "🎬 Đã cập nhật liên kết Ghi âm / Video xem lại buổi học thành công!");
            } else {
                cls.setRecordingUrl(null);
                redirectAttributes.addFlashAttribute("success", "Đã gỡ đường dẫn bản ghi buổi học.");
            }
            onlineClassroomRepository.saveAndFlush(cls);
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi lưu bản ghi buổi học: " + e.getMessage());
        }
        return "redirect:/classrooms/" + id + "#section-recording";
    }

    @PostMapping("/api/classrooms/{id}/recording/upload-audio")
    @ResponseBody
    @Transactional
    public Map<String, Object> uploadRecordedAudioBlob(@PathVariable("id") Long id,
                                                       @RequestParam("audioFile") MultipartFile audioFile,
                                                       HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        if (!isStaff(session)) {
            res.put("success", false);
            res.put("message", "Chỉ Giảng viên hoặc Quản trị viên mới có quyền lưu bản ghi âm cho buổi học!");
            return res;
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            res.put("success", false);
            res.put("message", "Lớp học không tồn tại!");
            return res;
        }
        try {
            String savedUrl = storeClassroomFile(audioFile, "audio_recordings");
            OnlineClassroom cls = opt.get();
            cls.setRecordingUrl(savedUrl);
            onlineClassroomRepository.saveAndFlush(cls);

            res.put("success", true);
            res.put("recordingUrl", savedUrl);
            res.put("message", "Đã lưu bản ghi âm buổi học thành công!");
        } catch (Exception e) {
            res.put("success", false);
            res.put("message", "Lỗi khi lưu ghi âm: " + e.getMessage());
        }
        return res;
    }

    // ==================== QUẢN LÝ TÀI LIỆU BUỔI HỌC (CLASSROOM MATERIALS) ====================
    @PostMapping("/classrooms/{id}/materials/add")
    @Transactional
    public String addClassroomMaterial(@PathVariable("id") Long id,
                                       @RequestParam(value = "title", required = false) String title,
                                       @RequestParam(value = "description", required = false) String description,
                                       @RequestParam(value = "fileType", defaultValue = "PDF") String fileType,
                                       @RequestParam(value = "documentId", required = false) Long documentId,
                                       @RequestParam(value = "fileUrl", required = false) String fileUrl,
                                       @RequestParam(value = "file", required = false) MultipartFile file,
                                       HttpSession session,
                                       RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên hoặc Quản trị viên mới có thể thêm tài liệu buổi học!");
            return "redirect:/classrooms/" + id;
        }
        try {
            String finalUrl = null;
            String fileName = null;
            Long fileSize = null;
            String resolvedTitle = (title != null && !title.isBlank()) ? title.trim() : null;
            String resolvedDesc = (description != null && !description.isBlank()) ? description.trim() : "";
            String resolvedType = (fileType != null && !fileType.isBlank()) ? fileType.toUpperCase() : "PDF";

            if (file != null && !file.isEmpty()) {
                finalUrl = storeClassroomFile(file, "materials");
                fileName = file.getOriginalFilename();
                fileSize = file.getSize();
                if (resolvedTitle == null) {
                    resolvedTitle = fileName != null ? fileName : "Tài liệu buổi học";
                }
            } else if (documentId != null) {
                Optional<Document> docOpt = documentRepository.findById(documentId);
                if (docOpt.isPresent()) {
                    Document doc = docOpt.get();
                    String rawPath = doc.getFilePath() != null ? doc.getFilePath().replace("\\", "/") : "";
                    finalUrl = rawPath.startsWith("/") ? rawPath : ("/" + rawPath);
                    fileName = doc.getFileName();
                    fileSize = doc.getFileSize();
                    if (resolvedTitle == null) {
                        resolvedTitle = (doc.getTitle() != null && !doc.getTitle().isBlank()) ? doc.getTitle().trim() : fileName;
                    }
                    if (resolvedDesc.isEmpty() && doc.getDescription() != null) {
                        resolvedDesc = doc.getDescription().trim();
                    }
                    String fnLower = fileName != null ? fileName.toLowerCase() : "";
                    if (fnLower.endsWith(".ppt") || fnLower.endsWith(".pptx")) resolvedType = "SLIDE";
                    else if (fnLower.endsWith(".pdf")) resolvedType = "PDF";
                    else if (fnLower.endsWith(".doc") || fnLower.endsWith(".docx")) resolvedType = "WORD";
                    else if (fnLower.endsWith(".xls") || fnLower.endsWith(".xlsx") || fnLower.endsWith(".zip") || fnLower.endsWith(".rar") || fnLower.endsWith(".sql")) resolvedType = "SOURCE_CODE";
                    else if (fnLower.endsWith(".mp3") || fnLower.endsWith(".wav") || fnLower.endsWith(".m4a")) resolvedType = "AUDIO";
                }
            } else if (fileUrl != null && !fileUrl.isBlank()) {
                finalUrl = fileUrl.trim();
                fileName = finalUrl;
            }

            if (finalUrl == null || finalUrl.isBlank()) {
                redirectAttributes.addFlashAttribute("error", "Vui lòng chọn tài liệu từ máy tính, từ kho Quản lý tài liệu hoặc nhập đường dẫn!");
                return "redirect:/classrooms/" + id + "#section-materials";
            }

            String uploader = session.getAttribute("userFullName") != null
                    ? session.getAttribute("userFullName").toString()
                    : "Giảng viên TechEdu";

            ClassroomMaterial mat = ClassroomMaterial.builder()
                    .classroomId(id)
                    .title(resolvedTitle != null && !resolvedTitle.isBlank() ? resolvedTitle : "Tài liệu buổi học")
                    .description(resolvedDesc)
                    .fileUrl(finalUrl)
                    .fileName(fileName)
                    .fileType(resolvedType)
                    .fileSize(fileSize)
                    .uploadedBy(uploader)
                    .createdAt(LocalDateTime.now())
                    .build();
            classroomMaterialRepository.save(mat);
            redirectAttributes.addFlashAttribute("success", "📚 Đã thêm tài liệu \"" + mat.getTitle() + "\" vào buổi học!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi khi thêm tài liệu: " + e.getMessage());
        }
        return "redirect:/classrooms/" + id + "#section-materials";
    }

    @PostMapping("/classrooms/{id}/materials/{matId}/delete")
    @Transactional
    public String deleteClassroomMaterial(@PathVariable("id") Long id,
                                          @PathVariable("matId") Long matId,
                                          HttpSession session,
                                          RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền xóa tài liệu này!");
            return "redirect:/classrooms/" + id;
        }
        classroomMaterialRepository.findById(matId).ifPresent(m -> {
            if (id.equals(m.getClassroomId())) {
                classroomMaterialRepository.delete(m);
            }
        });
        redirectAttributes.addFlashAttribute("success", "Đã xóa tài liệu khỏi buổi học!");
        return "redirect:/classrooms/" + id + "#section-materials";
    }

    // ==================== QUẢN LÝ BÀI TẬP BUỔI HỌC & NỘP BÀI (ASSIGNMENTS & SUBMISSIONS) ====================
    @PostMapping("/classrooms/{id}/assignments/add")
    @Transactional
    public String addClassroomAssignment(@PathVariable("id") Long id,
                                         @RequestParam("title") String title,
                                         @RequestParam(value = "description", required = false) String description,
                                         @RequestParam(value = "assignmentType", defaultValue = "HOMEWORK") String assignmentType,
                                         @RequestParam(value = "dueDate", required = false) String dueDateStr,
                                         @RequestParam(value = "maxScore", defaultValue = "10.0") Double maxScore,
                                         @RequestParam(value = "examId", required = false) Long examId,
                                         @RequestParam(value = "documentId", required = false) Long documentId,
                                         @RequestParam(value = "attachmentUrl", required = false) String attachmentUrl,
                                         @RequestParam(value = "attachmentFile", required = false) MultipartFile attachmentFile,
                                         HttpSession session,
                                         RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên hoặc Quản trị viên mới có thể giao bài tập buổi học!");
            return "redirect:/classrooms/" + id;
        }
        try {
            String finalAttachUrl = null;
            String attachName = null;
            if (attachmentFile != null && !attachmentFile.isEmpty()) {
                finalAttachUrl = storeClassroomFile(attachmentFile, "assignments");
                attachName = attachmentFile.getOriginalFilename();
            } else if (documentId != null) {
                Optional<Document> docOpt = documentRepository.findById(documentId);
                if (docOpt.isPresent()) {
                    Document doc = docOpt.get();
                    String rawPath = doc.getFilePath() != null ? doc.getFilePath().replace("\\", "/") : "";
                    finalAttachUrl = rawPath.startsWith("/") ? rawPath : ("/" + rawPath);
                    attachName = (doc.getTitle() != null && !doc.getTitle().isBlank()) ? doc.getTitle() : doc.getFileName();
                }
            } else if (attachmentUrl != null && !attachmentUrl.isBlank()) {
                finalAttachUrl = attachmentUrl.trim();
                attachName = "Tệp đính kèm đề bài";
            }

            String creator = session.getAttribute("userFullName") != null
                    ? session.getAttribute("userFullName").toString()
                    : "Giảng viên TechEdu";

            ClassroomAssignment assign = ClassroomAssignment.builder()
                    .classroomId(id)
                    .title(title != null && !title.isBlank() ? title.trim() : "Bài tập buổi học")
                    .description(description != null ? description.trim() : "")
                    .assignmentType(assignmentType != null ? assignmentType.toUpperCase() : "HOMEWORK")
                    .attachmentUrl(finalAttachUrl)
                    .attachmentName(attachName)
                    .examId(examId)
                    .dueDate(parseDateTime(dueDateStr))
                    .maxScore(maxScore != null && maxScore > 0 ? maxScore : 10.0)
                    .createdBy(creator)
                    .createdAt(LocalDateTime.now())
                    .build();
            classroomAssignmentRepository.save(assign);
            redirectAttributes.addFlashAttribute("success", "📝 Đã giao bài tập \"" + assign.getTitle() + "\" cho buổi học!");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi khi tạo bài tập: " + e.getMessage());
        }
        return "redirect:/classrooms/" + id + "#section-assignments";
    }

    @PostMapping("/classrooms/{id}/assignments/{assignId}/delete")
    @Transactional
    public String deleteClassroomAssignment(@PathVariable("id") Long id,
                                            @PathVariable("assignId") Long assignId,
                                            HttpSession session,
                                            RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền xóa bài tập này!");
            return "redirect:/classrooms/" + id;
        }
        classroomAssignmentRepository.findById(assignId).ifPresent(a -> {
            if (id.equals(a.getClassroomId())) {
                classroomAssignmentRepository.delete(a);
            }
        });
        redirectAttributes.addFlashAttribute("success", "Đã xóa bài tập khỏi buổi học!");
        return "redirect:/classrooms/" + id + "#section-assignments";
    }

    @PostMapping("/classrooms/{id}/assignments/{assignId}/submit")
    @Transactional
    public String submitClassroomAssignment(@PathVariable("id") Long id,
                                            @PathVariable("assignId") Long assignId,
                                            @RequestParam(value = "submissionFile", required = false) MultipartFile submissionFile,
                                            @RequestParam(value = "submissionUrl", required = false) String submissionUrl,
                                            @RequestParam(value = "note", required = false) String note,
                                            HttpSession session,
                                            RedirectAttributes redirectAttributes) {
        if (session == null || session.getAttribute("userId") == null) {
            redirectAttributes.addFlashAttribute("error", "Vui lòng đăng nhập để nộp bài tập!");
            return "redirect:/auth/login?redirect=/classrooms/" + id;
        }
        Long userId = (Long) session.getAttribute("userId");
        try {
            String finalSubUrl = null;
            String fileName = null;
            if (submissionFile != null && !submissionFile.isEmpty()) {
                finalSubUrl = storeClassroomFile(submissionFile, "submissions");
                fileName = submissionFile.getOriginalFilename();
            } else if (submissionUrl != null && !submissionUrl.isBlank()) {
                finalSubUrl = submissionUrl.trim();
                fileName = "Liên kết bài nộp";
            }

            if ((finalSubUrl == null || finalSubUrl.isBlank()) && (note == null || note.isBlank())) {
                redirectAttributes.addFlashAttribute("error", "Vui lòng tải lên tệp bài làm, dán link bài làm hoặc nhập nội dung trả lời!");
                return "redirect:/classrooms/" + id + "#section-assignments";
            }

            User user = userRepository.findById(userId).orElse(null);
            String fullName = user != null && user.getFullName() != null && !user.getFullName().isBlank()
                    ? user.getFullName()
                    : (session.getAttribute("userFullName") != null ? session.getAttribute("userFullName").toString() : "Học viên");
            String userName = user != null ? user.getUserName() : "student";

            ClassroomSubmission sub = classroomSubmissionRepository.findByAssignmentIdAndUserId(assignId, userId)
                    .orElseGet(() -> ClassroomSubmission.builder()
                            .assignmentId(assignId)
                            .classroomId(id)
                            .userId(userId)
                            .userName(userName)
                            .userFullName(fullName)
                            .build());

            if (finalSubUrl != null) {
                sub.setSubmissionUrl(finalSubUrl);
                sub.setFileName(fileName);
            }
            sub.setNote(note != null ? note.trim() : "");
            sub.setStatus("SUBMITTED");
            sub.setSubmittedAt(LocalDateTime.now());
            classroomSubmissionRepository.save(sub);

            redirectAttributes.addFlashAttribute("success", "✅ Đã nộp bài tập thành công! Giảng viên sẽ chấm điểm và phản hồi sớm.");
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi khi nộp bài tập: " + e.getMessage());
        }
        return "redirect:/classrooms/" + id + "#section-assignments";
    }

    @PostMapping("/classrooms/{id}/submissions/{subId}/grade")
    @Transactional
    public String gradeClassroomSubmission(@PathVariable("id") Long id,
                                           @PathVariable("subId") Long subId,
                                           @RequestParam("score") Double score,
                                           @RequestParam(value = "feedback", required = false) String feedback,
                                           HttpSession session,
                                           RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Chỉ Giảng viên hoặc Quản trị viên mới có quyền chấm điểm bài tập!");
            return "redirect:/classrooms/" + id;
        }
        Optional<ClassroomSubmission> subOpt = classroomSubmissionRepository.findById(subId);
        if (subOpt.isPresent()) {
            ClassroomSubmission sub = subOpt.get();
            sub.setScore(score);
            sub.setFeedback(feedback != null ? feedback.trim() : "");
            sub.setStatus("GRADED");
            sub.setGradedBy(session.getAttribute("userFullName") != null ? session.getAttribute("userFullName").toString() : "Giảng viên");
            sub.setGradedAt(LocalDateTime.now());
            classroomSubmissionRepository.save(sub);

            if (sub.getUserId() != null) {
                notificationService.sendNotification(
                        sub.getUserId(),
                        "🎯 Bài tập buổi học của bạn đã được chấm điểm: " + score + " điểm",
                        (feedback != null && !feedback.isBlank() ? "Nhận xét: " + feedback.trim() : "Xem chi tiết kết quả trong trang lớp học."),
                        "ASSIGNMENT_GRADED",
                        "/classrooms/" + id
                );
            }
            redirectAttributes.addFlashAttribute("success", "Đã chấm điểm bài nộp của học viên " + sub.getUserFullName() + " (" + score + " điểm)!");
        }
        return "redirect:/classrooms/" + id + "#section-assignments";
    }

    private String storeClassroomFile(MultipartFile file, String subFolder) throws Exception {
        String orig = file.getOriginalFilename();
        String safeName = (orig != null ? orig.replaceAll("[^a-zA-Z0-9._-]", "_") : "file.bin");
        String lowerName = safeName.toLowerCase();
        for (String blocked : java.util.List.of(".html", ".htm", ".svg", ".js", ".mjs", ".jsp", ".jspx", ".php", ".asp", ".aspx", ".exe", ".bat", ".cmd", ".ps1", ".sh", ".vbs")) {
            if (lowerName.endsWith(blocked)) {
                throw new IllegalArgumentException("Định dạng tệp không được phép tải lên vì lý do bảo mật: " + blocked);
            }
        }
        Path dir = Paths.get("uploads", "classrooms", subFolder);
        if (!Files.exists(dir)) {
            Files.createDirectories(dir);
        }
        String storedName = System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 6) + "_" + safeName;
        Path target = dir.resolve(storedName);
        Files.copy(file.getInputStream(), target, StandardCopyOption.REPLACE_EXISTING);
        return "/uploads/classrooms/" + subFolder + "/" + storedName;
    }

    // ==================== REST APIS: ĐÁNH GIÁ BUỔI HỌC (POST-CLASS FEEDBACK) ====================
    @PostMapping("/api/classrooms/{id}/feedback")
    @ResponseBody
    public Map<String, Object> submitFeedback(@PathVariable("id") Long id,
                                              @RequestBody Map<String, Object> body,
                                              HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        if (session == null || session.getAttribute("userId") == null) {
            res.put("success", false);
            res.put("message", "Vui lòng đăng nhập để đánh giá buổi học!");
            return res;
        }
        Long userId = (Long) session.getAttribute("userId");
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            res.put("success", false);
            res.put("message", "Lớp học không tồn tại!");
            return res;
        }

        int rating = 5;
        try {
            if (body.get("rating") != null) {
                rating = Integer.parseInt(body.get("rating").toString());
                rating = Math.max(1, Math.min(5, rating));
            }
        } catch (Exception ignored) {}

        String comment = body.get("comment") != null ? body.get("comment").toString().trim() : "";

        User user = userRepository.findById(userId).orElse(null);
        String fullName = user != null && user.getFullName() != null && !user.getFullName().isBlank()
                ? user.getFullName()
                : (session.getAttribute("userFullName") != null ? (String) session.getAttribute("userFullName") : "Học viên");

        Optional<ClassroomFeedback> fbOpt = classroomFeedbackRepository.findByClassroomIdAndUserId(id, userId);
        ClassroomFeedback fb = fbOpt.orElseGet(() -> ClassroomFeedback.builder()
                .classroomId(id)
                .userId(userId)
                .userName(user != null ? user.getUserName() : "student")
                .userFullName(fullName)
                .build());

        fb.setRating(rating);
        fb.setComment(comment);
        fb.setCreatedAt(LocalDateTime.now());
        classroomFeedbackRepository.save(fb);

        // Cập nhật điểm trung bình của phòng học
        OnlineClassroom classroom = opt.get();
        List<ClassroomFeedback> allFbs = classroomFeedbackRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        double avg = allFbs.stream().mapToInt(ClassroomFeedback::getRating).average().orElse(5.0);
        classroom.setRating(Math.round(avg * 10.0) / 10.0);
        classroom.setRatingCount(allFbs.size());
        onlineClassroomRepository.save(classroom);

        res.put("success", true);
        res.put("rating", classroom.getRating());
        res.put("ratingCount", classroom.getRatingCount());
        res.put("message", "Cảm ơn bạn đã đóng góp ý kiến đánh giá!");
        return res;
    }

    // ==================== REST APIS: NHẮC TÔI & THÊM VÀO LỊCH HỆ THỐNG ====================
    @PostMapping("/api/classrooms/{id}/remind")
    @ResponseBody
    public Map<String, Object> toggleClassroomReminder(@PathVariable("id") Long id,
                                                       @RequestBody(required = false) Map<String, Object> body,
                                                       HttpSession session) {
        Map<String, Object> res = new java.util.HashMap<>();
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            res.put("success", false);
            res.put("message", "Lớp học không tồn tại!");
            return res;
        }
        OnlineClassroom cls = opt.get();
        boolean active = true;
        if (body != null && body.get("active") != null) {
            active = Boolean.parseBoolean(body.get("active").toString());
        }

        Long userId = (session != null && session.getAttribute("userId") != null)
                ? (Long) session.getAttribute("userId")
                : null;

        if (active && userId != null) {
            String schedule = (cls.getScheduleText() != null && !cls.getScheduleText().isBlank())
                    ? cls.getScheduleText()
                    : "Theo lịch trực tuyến";
            notificationService.sendNotification(
                    userId,
                    "📅 Đã thêm vào Lịch học hệ thống",
                    "Lớp học \"" + cls.getTitle() + "\" (" + schedule + ") đã được lưu vào Thời khóa biểu của bạn.",
                    "CLASSROOM_REMINDER",
                    "/classrooms?view=timetable"
            );
        }

        res.put("success", true);
        res.put("active", active);
        res.put("scheduleUrl", "/classrooms?view=timetable");
        res.put("message", active
                ? "Đã thêm lớp học vào Thời khóa biểu trên hệ thống!"
                : "Đã xóa lịch nhắc nhở khỏi Thời khóa biểu.");
        return res;
    }

    // ==================== QUICK STATUS TOGGLE ====================
    @PostMapping({"/classrooms/status", "/admin/classrooms/status", "/instructor/classrooms/status"})
    @Transactional
    public String updateStatus(@RequestParam("classroomId") Long classroomId,
                               @RequestParam("status") String status,
                               @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                               HttpSession session,
                               RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền thay đổi trạng thái lớp học!");
            return "redirect:/classrooms";
        }

        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(classroomId);
        if (opt.isPresent()) {
            OnlineClassroom classroom = opt.get();
            if (!canModifyClassroom(classroom, session)) {
                redirectAttributes.addFlashAttribute("error", "Bạn không có quyền thay đổi trạng thái lớp học của giảng viên khác!");
                return "redirect:" + sanitizeRedirect(redirect);
            }
            if (status != null && !status.isBlank()) {
                String normalized = normalizeStatus(status);
                classroom.setStatus(normalized);
                LocalDateTime now = LocalDateTime.now();
                if ("LIVE".equals(normalized)) {
                    if (classroom.getStartTime() != null && classroom.getStartTime().isAfter(now)) {
                        classroom.setStartTime(now);
                    }
                    if (classroom.getEndTime() != null && !classroom.getEndTime().isAfter(now)) {
                        classroom.setEndTime(now.plusHours(2));
                    }
                } else if ("ENDED".equals(normalized)) {
                    if (classroom.getStartTime() != null && classroom.getStartTime().isAfter(now)) {
                        classroom.setStartTime(now.minusMinutes(1));
                    }
                    if (classroom.getStartTime() != null || classroom.getEndTime() != null) {
                        classroom.setEndTime(now);
                    }
                } else if ("UPCOMING".equals(normalized)) {
                    if (classroom.getStartTime() != null && !classroom.getStartTime().isAfter(now)) {
                        classroom.setStartTime(now.plusHours(1));
                        if (classroom.getEndTime() != null && !classroom.getEndTime().isAfter(classroom.getStartTime())) {
                            classroom.setEndTime(classroom.getStartTime().plusHours(2));
                        }
                    }
                }
            }
            onlineClassroomRepository.saveAndFlush(classroom);
            redirectAttributes.addFlashAttribute("success", "Đã cập nhật trạng thái lớp học thành công!");
        }
        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== DELETE CLASSROOM ====================
    @RequestMapping(value = {"/classrooms/delete", "/admin/classrooms/delete", "/instructor/classrooms/delete"}, method = {RequestMethod.GET, RequestMethod.POST})
    @Transactional
    public String deleteClassroom(@RequestParam("classroomId") Long classroomId,
                                  @RequestParam(value = "redirect", defaultValue = "/classrooms") String redirect,
                                  HttpSession session,
                                  RedirectAttributes redirectAttributes) {
        if (!isStaff(session)) {
            redirectAttributes.addFlashAttribute("error", "Bạn không có quyền xóa lớp học trực tuyến!");
            return "redirect:/classrooms";
        }

        try {
            Optional<OnlineClassroom> targetOpt = classroomId != null ? onlineClassroomRepository.findById(classroomId) : Optional.empty();
            if (targetOpt.isPresent()) {
                if (!canModifyClassroom(targetOpt.get(), session)) {
                    redirectAttributes.addFlashAttribute("error", "Bạn không có quyền xóa lớp học của giảng viên khác!");
                    return "redirect:" + sanitizeRedirect(redirect);
                }
                onlineClassroomRepository.deleteById(classroomId);
                onlineClassroomRepository.flush();
                redirectAttributes.addFlashAttribute("success", "Đã xóa vĩnh viễn lớp học trực tuyến!");
            } else {
                redirectAttributes.addFlashAttribute("error", "Lớp học không tồn tại hoặc đã được xóa!");
            }
        } catch (Exception e) {
            redirectAttributes.addFlashAttribute("error", "Lỗi xóa lớp học: " + e.getMessage());
        }

        return "redirect:" + sanitizeRedirect(redirect);
    }

    // ==================== HELPER METHODS ====================
    private LocalDateTime parseDateTime(String raw) {
        if (raw == null || raw.trim().isEmpty()) return null;
        try {
            return LocalDateTime.parse(raw.trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private String buildScheduleTextFromDates(LocalDateTime start, LocalDateTime end, String status) {
        DateTimeFormatter fmt = DateTimeFormatter.ofPattern("HH:mm - dd/MM/yyyy");
        DateTimeFormatter timeOnly = DateTimeFormatter.ofPattern("HH:mm");
        if (start != null && end != null) {
            if (start.toLocalDate().equals(end.toLocalDate())) {
                return start.format(timeOnly) + " - " + end.format(fmt);
            }
            return start.format(fmt) + " → " + end.format(fmt);
        } else if (start != null) {
            return "Bắt đầu: " + start.format(fmt);
        }
        if ("UPCOMING".equalsIgnoreCase(status)) {
            return "Sắp diễn ra theo lịch";
        }
        return "Đang diễn ra trực tuyến";
    }

    private String normalizeMeetingUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.isEmpty()) return "https://meet.google.com/";
        if (!rawUrl.startsWith("http://") && !rawUrl.startsWith("https://")) {
            return "https://" + rawUrl;
        }
        return rawUrl;
    }

    private String normalizePlatform(String platform, String url) {
        if (platform != null) {
            String p = platform.trim().toUpperCase();
            if ("MS_TEAMS".equals(p) || "TEAMS".equals(p) || "MICROSOFT_TEAMS".equals(p)) {
                return "MS_TEAMS";
            }
            if ("GOOGLE_MEET".equals(p) || "MEET".equals(p)) {
                return "GOOGLE_MEET";
            }
        }
        if (url != null && (url.toLowerCase().contains("teams.microsoft.com") || url.toLowerCase().contains("teams.live.com"))) {
            return "MS_TEAMS";
        }
        return "GOOGLE_MEET";
    }

    private String normalizeStatus(String status) {
        if (status == null) return "LIVE";
        String s = status.trim().toUpperCase();
        if ("UPCOMING".equals(s) || "ENDED".equals(s)) {
            return s;
        }
        return "LIVE";
    }

    private boolean canModifyClassroom(OnlineClassroom classroom, HttpSession session) {
        if (classroom == null || session == null) return false;
        String role = (String) session.getAttribute("userRole");
        if ("ADMIN".equalsIgnoreCase(role)) return true;
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) return false;
        return classroom.getCreatedByUserId() == null || userId.equals(classroom.getCreatedByUserId());
    }

    private String sanitizeRedirect(String redirect) {
        if (redirect == null) return "/classrooms";
        String trimmed = redirect.trim();
        if (trimmed.isEmpty() || !trimmed.startsWith("/") || trimmed.startsWith("//") || trimmed.startsWith("/\\")) {
            return "/classrooms";
        }
        return trimmed;
    }
}
