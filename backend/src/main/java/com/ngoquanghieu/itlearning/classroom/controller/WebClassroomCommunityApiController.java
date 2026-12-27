package com.ngoquanghieu.itlearning.classroom.controller;

import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.classroom.service.GoogleCalendarMeetService;
import com.ngoquanghieu.itlearning.common.service.MailService;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import com.ngoquanghieu.itlearning.practice.service.OfficePracticeEvaluationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;
import org.springframework.web.multipart.MultipartFile;

import java.nio.file.Files;
import java.nio.file.Path;
import java.nio.file.Paths;
import java.nio.file.StandardCopyOption;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomAssignment;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomAttendance;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomFeedback;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomMaterial;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomQuestion;
import com.ngoquanghieu.itlearning.classroom.entity.ClassroomSubmission;
import com.ngoquanghieu.itlearning.classroom.entity.OnlineClassroom;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAssignmentRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomFeedbackRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomMaterialRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomQuestionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomSubmissionRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.community.entity.DiscussionComment;
import com.ngoquanghieu.itlearning.community.entity.DiscussionPost;
import com.ngoquanghieu.itlearning.community.repository.DiscussionCommentRepository;
import com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository;
import com.ngoquanghieu.itlearning.course.entity.Category;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Tag;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.document.entity.Document;
import com.ngoquanghieu.itlearning.document.repository.DocumentRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;

@RestController
@RequestMapping("/api/web")
public class WebClassroomCommunityApiController {

    private static final String LIKED_POSTS_SESSION_KEY = "likedCommunityPostIds";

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
    private MailService mailService;

    @Autowired
    private OfficePracticeEvaluationService officePracticeEvaluationService;

    @Autowired(required = false)
    private PythonRagClientService pythonRagClientService;

    @Autowired
    private DiscussionPostRepository discussionPostRepository;

    @Autowired
    private DiscussionCommentRepository discussionCommentRepository;

    // ==================== CLASSROOMS LIST ====================

    @GetMapping("/classrooms")
    public ResponseEntity<Map<String, Object>> listClassrooms(
            @RequestParam(value = "scope", defaultValue = "all") String scope,
            @RequestParam(value = "status", required = false) String statusFilter,
            @RequestParam(value = "platform", required = false) String platformFilter,
            @RequestParam(value = "subject", required = false) String subjectFilter,
            @RequestParam(value = "search", required = false) String search,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        List<OnlineClassroom> allActive = getSortedClassrooms(
                onlineClassroomRepository.findByIsActiveTrueOrderByCreatedAtDesc()
        );
        enrichClassroomStats(allActive, userId);

        List<Long> enrolledCourseIds = Collections.emptyList();
        try {
            enrolledCourseIds = enrollmentRepository.findByUserId(userId).stream()
                    .map(Enrollment::getCourseId)
                    .filter(Objects::nonNull)
                    .collect(Collectors.toList());
        } catch (Exception ignored) {}

        long liveCount = allActive.stream().filter(c -> "LIVE".equalsIgnoreCase(c.getStatus())).count();
        long upcomingCount = allActive.stream().filter(c -> "UPCOMING".equalsIgnoreCase(c.getStatus())).count();
        long endedCount = allActive.stream().filter(c -> "ENDED".equalsIgnoreCase(c.getStatus())).count();
        long meetCount = allActive.stream().filter(c -> "GOOGLE_MEET".equalsIgnoreCase(c.getPlatform())).count();
        long teamsCount = allActive.stream().filter(c -> "MS_TEAMS".equalsIgnoreCase(c.getPlatform())).count();

        List<OnlineClassroom> filtered = allActive;
        if ("my".equalsIgnoreCase(scope)) {
            boolean isInst = WebApiHelper.isInstructorOnly(session);
            filtered = filtered.stream().filter(c -> {
                if (Boolean.TRUE.equals(c.getIsAttended()) || Boolean.TRUE.equals(c.getIsEnrolled())) {
                    return true;
                }
                if (isInst && WebApiHelper.isOwner(userId, c.getCreatedByUserId())) {
                    return true;
                }
                return false;
            }).collect(Collectors.toList());
        }
        if (statusFilter != null && !statusFilter.isBlank() && !"ALL".equalsIgnoreCase(statusFilter)) {
            String st = statusFilter.trim();
            filtered = filtered.stream()
                    .filter(c -> st.equalsIgnoreCase(c.getStatus()))
                    .collect(Collectors.toList());
        }
        if (platformFilter != null && !platformFilter.isBlank() && !"ALL".equalsIgnoreCase(platformFilter)) {
            String pf = platformFilter.trim();
            filtered = filtered.stream()
                    .filter(c -> pf.equalsIgnoreCase(c.getPlatform()))
                    .collect(Collectors.toList());
        }
        if (subjectFilter != null && !subjectFilter.isBlank()) {
            String sf = subjectFilter.trim().toLowerCase();
            filtered = filtered.stream()
                    .filter(c -> c.getSubject() != null && c.getSubject().toLowerCase().contains(sf))
                    .collect(Collectors.toList());
        }
        if (search != null && !search.isBlank()) {
            String kw = search.trim().toLowerCase();
            filtered = filtered.stream()
                    .filter(c -> (c.getTitle() != null && c.getTitle().toLowerCase().contains(kw))
                            || (c.getInstructorName() != null && c.getInstructorName().toLowerCase().contains(kw))
                            || (c.getSubject() != null && c.getSubject().toLowerCase().contains(kw))
                            || (c.getMeetingCode() != null && c.getMeetingCode().toLowerCase().contains(kw))
                            || (c.getCourseTitle() != null && c.getCourseTitle().toLowerCase().contains(kw)))
                    .collect(Collectors.toList());
        }

        List<Map<String, Object>> classroomDtos = filtered.stream()
                .map(c -> toClassroomDto(c, session))
                .collect(Collectors.toList());

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalCount", allActive.size());
        stats.put("liveCount", liveCount);
        stats.put("upcomingCount", upcomingCount);
        stats.put("endedCount", endedCount);
        stats.put("meetCount", meetCount);
        stats.put("teamsCount", teamsCount);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("classrooms", classroomDtos);
        res.put("stats", stats);
        res.put("enrolledCourseIds", enrolledCourseIds);
        populateTaxonomyMap(res, session);
        return ResponseEntity.ok(res);
    }

    // ==================== JOIN CLASSROOM BY CODE OR ID ====================

    private boolean isPrivateClassroom(OnlineClassroom c) {
        return c != null && "PRIVATE".equalsIgnoreCase(c.getAccessType());
    }

    @PostMapping("/classrooms/join")
    @Transactional
    public ResponseEntity<Map<String, Object>> joinClassroom(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        Long classroomId = parseLong(body != null ? body.get("classroomId") : null);
        if (classroomId == null) {
            return WebApiHelper.badRequest("Vui lòng chọn lớp học cần tham gia.");
        }

        OnlineClassroom classroom = onlineClassroomRepository.findById(classroomId)
                .filter(c -> Boolean.TRUE.equals(c.getIsActive()))
                .orElse(null);

        if (classroom == null) {
            return WebApiHelper.notFound("Không tìm thấy lớp học!");
        }
        if (Boolean.TRUE.equals(classroom.getIsLocked())) {
            return WebApiHelper.forbidden("Phòng học này hiện đang tạm thời bị khóa bởi Quản trị viên!");
        }

        boolean staff = WebApiHelper.isInstructorOrAdmin(session);
        if (!staff && classroom.getCourseId() != null) {
            boolean enrolled = enrollmentRepository.existsByUserIdAndCourseId(userId, classroom.getCourseId());
            if (!enrolled) {
                Map<String, Object> err = new LinkedHashMap<>();
                err.put("success", false);
                err.put("error", "Bạn chưa đăng ký khóa học \""
                        + (classroom.getCourseTitle() != null ? classroom.getCourseTitle() : "này")
                        + "\". Vui lòng đăng ký khóa học trước khi tham gia!");
                err.put("courseId", classroom.getCourseId());
                return ResponseEntity.status(403).body(err);
            }
        }

        boolean canBypass = canModifyClassroom(classroom, session);
        List<ClassroomAttendance> atts = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(classroom.getId());
        boolean alreadyMember = atts.stream()
                .anyMatch(a -> userId.equals(a.getUserId()) && !"PENDING".equalsIgnoreCase(a.getApprovalStatus()));
        boolean hasPendingRequest = atts.stream()
                .anyMatch(a -> userId.equals(a.getUserId()) && "PENDING".equalsIgnoreCase(a.getApprovalStatus()));

        if (isPrivateClassroom(classroom) && !canBypass && !alreadyMember) {
            Map<String, Object> err = new LinkedHashMap<>();
            err.put("success", false);
            err.put("requireApproval", true);
            err.put("pendingRequest", hasPendingRequest);
            err.put("error", hasPendingRequest
                    ? "Yêu cầu tham gia lớp của bạn đang chờ giảng viên duyệt."
                    : "Lớp học này đang ở chế độ riêng tư. Vui lòng gửi yêu cầu tham gia và chờ giảng viên duyệt!");
            return ResponseEntity.status(403).body(err);
        }

        recordAttendanceIfAbsent(classroom.getId(), userId, session);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("message", "Tham gia lớp học \"" + classroom.getTitle() + "\" thành công!");
        res.put("classroomId", classroom.getId());
        res.put("meetingUrl", classroom.getMeetingUrl());
        res.put("classroom", toClassroomDto(classroom, session));
        return ResponseEntity.ok(res);
    }

    // ==================== HELPER APIS: CHECK CONFLICT & GENERATE MEET ====================

    @GetMapping("/classrooms/check-conflict")
    public ResponseEntity<Map<String, Object>> checkConflict(
            @RequestParam(value = "instructorName", required = false) String instructorName,
            @RequestParam(value = "startTime", required = false) String startTimeStr,
            @RequestParam(value = "endTime", required = false) String endTimeStr,
            @RequestParam(value = "excludeId", required = false) Long excludeId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        LocalDateTime start = parseDateTime(startTimeStr);
        LocalDateTime end = parseDateTime(endTimeStr);
        String conflict = checkScheduleConflict(instructorName, start, end, excludeId);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("hasConflict", conflict != null);
        res.put("conflictMessage", conflict);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/classrooms/generate-meet")
    public ResponseEntity<Map<String, Object>> generateMeet(
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "instructorName", required = false) String instructorName,
            @RequestParam(value = "startTime", required = false) String startTimeStr,
            @RequestParam(value = "endTime", required = false) String endTimeStr,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOnly(session);
        if (authErr != null) return authErr;
        LocalDateTime start = parseDateTime(startTimeStr);
        LocalDateTime end = parseDateTime(endTimeStr);
        GoogleCalendarMeetService.GoogleMeetResult meetRes =
                googleCalendarMeetService.createMeetRoom(title, instructorName, start, end, null);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("meetingUrl", meetRes.meetingUrl());
        res.put("meetingCode", meetRes.meetingCode());
        res.put("isRealGoogleApi", meetRes.isRealGoogleApi());
        res.put("message", meetRes.message());
        return ResponseEntity.ok(res);
    }

    // ==================== UPLOAD CLASSROOM THUMBNAIL ====================

    @PostMapping("/classrooms/upload-thumbnail")
    public ResponseEntity<Map<String, Object>> uploadClassroomThumbnail(
            @RequestParam("file") MultipartFile file,
            HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) {
            return WebApiHelper.unauthorized();
        }
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Quản trị viên và Giảng viên mới có quyền tải ảnh đại diện lớp học!");
        }
        if (file == null || file.isEmpty()) {
            return WebApiHelper.badRequest("Vui lòng chọn tệp ảnh (PNG, JPG, JPEG).");
        }
        String orig = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";
        if (!orig.endsWith(".png") && !orig.endsWith(".jpg") && !orig.endsWith(".jpeg")) {
            return WebApiHelper.badRequest("Chỉ hỗ trợ định dạng ảnh PNG, JPG, JPEG.");
        }
        try {
            String ext = orig.substring(orig.lastIndexOf('.'));
            Path dir = Paths.get("uploads", "classrooms");
            Files.createDirectories(dir);
            String filename = "cls_" + System.currentTimeMillis() + "_" + UUID.randomUUID().toString().substring(0, 8) + ext;
            Files.copy(file.getInputStream(), dir.resolve(filename), StandardCopyOption.REPLACE_EXISTING);
            return ResponseEntity.ok(Map.of("success", true, "url", "/uploads/classrooms/" + filename));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Không thể lưu ảnh đại diện: " + e.getMessage());
        }
    }

    // ==================== CREATE CLASSROOM ====================

    @GetMapping("/classrooms/instructors")
    public ResponseEntity<Map<String, Object>> listValidInstructors(HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Quản trị viên và Giảng viên mới có quyền xem danh sách giảng viên phụ trách.");
        }
        List<Map<String, Object>> list = getActiveInstructors().stream()
                .map(u -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", u.getId());
                    m.put("fullName", (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName().trim() : u.getUserName());
                    m.put("userName", u.getUserName());
                    m.put("email", u.getEmail());
                    m.put("role", u.getRole() != null ? u.getRole().toUpperCase() : "INSTRUCTOR");
                    return m;
                })
                .collect(Collectors.toList());
        return ResponseEntity.ok(Map.of("success", true, "instructors", list));
    }

    @PostMapping("/classrooms/create")
    @Transactional
    public ResponseEntity<Map<String, Object>> createClassroom(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) {
            return WebApiHelper.unauthorized();
        }
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Quản trị viên và Giảng viên mới có quyền thêm lớp học trực tuyến!");
        }

        try {
            String title = getString(body, "title");
            String trimmedTitle = title != null ? title.trim() : "";
            if (trimmedTitle.length() < 3 || trimmedTitle.length() > 150) {
                return WebApiHelper.badRequest("Tên lớp học phải từ 3 đến 150 ký tự!");
            }

            String description = getString(body, "description");
            String subject = getString(body, "subject");
            Long courseId = parseLong(body.get("courseId"));
            String recordingUrl = getString(body, "recordingUrl");
            String materialsUrl = getString(body, "materialsUrl");
            String platform = getString(body, "platform");
            String meetingUrl = getString(body, "meetingUrl");
            String meetingCode = getString(body, "meetingCode");
            String instructorName = getString(body, "instructorName");
            Long instructorId = parseLong(body.get("instructorId"));
            String scheduleText = getString(body, "scheduleText");
            LocalDateTime parsedStart = parseDateTime(getString(body, "startTime"));
            LocalDateTime parsedEnd = parseDateTime(getString(body, "endTime"));
            String status = getString(body, "status");
            Integer maxParticipants = parseInt(body.get("maxParticipants"), 100);

            String finalInstructor = null;
            Long assignedOwnerId = WebApiHelper.getUserId(session);
            if (instructorId != null) {
                Optional<User> instOpt = userRepository.findById(instructorId);
                if (instOpt.isEmpty()) {
                    return WebApiHelper.badRequest("Không tìm thấy tài khoản giảng viên phụ trách đã chọn!");
                }
                User chosen = instOpt.get();
                String r = chosen.getRole() != null ? chosen.getRole().toUpperCase() : "STUDENT";
                if (!"INSTRUCTOR".equals(r) && !"ADMIN".equals(r)) {
                    return WebApiHelper.badRequest("Không thể chọn tài khoản Học viên làm giảng viên phụ trách!");
                }
                if (Boolean.FALSE.equals(chosen.getIsActive())) {
                    return WebApiHelper.badRequest("Tài khoản giảng viên đã chọn hiện đang bị khóa!");
                }
                finalInstructor = (chosen.getFullName() != null && !chosen.getFullName().isBlank())
                        ? chosen.getFullName().trim() : chosen.getUserName();
                assignedOwnerId = chosen.getId();
            } else if (instructorName != null && !instructorName.isBlank()) {
                finalInstructor = resolveValidInstructorName(instructorName);
                if (finalInstructor == null) {
                    return WebApiHelper.badRequest("Giảng viên phụ trách phải là tài khoản có vai trò Giảng viên hoặc Quản trị viên (không được chọn Học viên)!");
                }
            } else {
                String sessionName = session.getAttribute("userFullName") != null ? session.getAttribute("userFullName").toString() : null;
                finalInstructor = resolveValidInstructorName(sessionName);
                if (finalInstructor == null) {
                    List<User> activeInstructors = getActiveInstructors();
                    if (!activeInstructors.isEmpty()) {
                        User u = activeInstructors.get(0);
                        finalInstructor = (u.getFullName() != null && !u.getFullName().isBlank()) ? u.getFullName().trim() : u.getUserName();
                        assignedOwnerId = u.getId();
                    } else {
                        finalInstructor = (session.getAttribute("userName") != null) ? session.getAttribute("userName").toString() : "Giảng viên TechEdu";
                    }
                }
            }

            String conflictMsg = checkScheduleConflict(finalInstructor, parsedStart, parsedEnd, null);
            String cleanDesc = description != null ? description.trim() : "";
            if (cleanDesc.length() > 500) {
                cleanDesc = cleanDesc.substring(0, 500);
            }

            String normalizedUrl;
            String normalizedPlatform;
            if (meetingUrl == null || meetingUrl.trim().isEmpty() || "AUTO".equalsIgnoreCase(meetingUrl.trim())) {
                GoogleCalendarMeetService.GoogleMeetResult meetRes =
                        googleCalendarMeetService.createMeetRoom(trimmedTitle, finalInstructor, parsedStart, parsedEnd, cleanDesc);
                normalizedUrl = meetRes.meetingUrl();
                normalizedPlatform = "GOOGLE_MEET";
            } else {
                String trimmedUrl = meetingUrl.trim();
                boolean isCustomPlatform = "CUSTOM".equalsIgnoreCase(platform);
                if (!isCustomPlatform && !isValidMeetingUrl(trimmedUrl)) {
                    // Still allow valid http(s) custom room links seamlessly
                    if (!trimmedUrl.matches("(?i)^https?://.+")) {
                        return WebApiHelper.badRequest("Link phòng học không hợp lệ! Vui lòng nhập đường dẫn hợp lệ (https://...) hoặc để trống để tự động sinh Google Meet.");
                    }
                    isCustomPlatform = true;
                }
                if (isCustomPlatform && !trimmedUrl.matches("(?i)^https?://.+")) {
                    trimmedUrl = "https://" + trimmedUrl;
                }
                normalizedUrl = isCustomPlatform ? trimmedUrl : normalizeMeetingUrl(trimmedUrl);
                normalizedPlatform = isCustomPlatform ? "CUSTOM" : normalizePlatform(platform, normalizedUrl);
            }

            String validSubject = resolveValidSubject(subject);
            if (validSubject == null) {
                if (subject != null && !subject.isBlank()) {
                    validSubject = subject.trim();
                } else {
                    List<Category> cats = categoryRepository.findAllByOrderByDisplayOrderAsc();
                    validSubject = (!cats.isEmpty() && cats.get(0).getName() != null) ? cats.get(0).getName() : "Công nghệ thông tin";
                }
            }

            String courseTitle = null;
            if (courseId != null) {
                Optional<Course> cOpt = courseRepository.findById(courseId);
                if (cOpt.isPresent()) {
                    courseTitle = cOpt.get().getTitle();
                } else {
                    courseId = null;
                }
            }

            int validMax = Math.max(5, Math.min(500, maxParticipants != null ? maxParticipants : 100));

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

            String thumbnailUrl = getString(body, "thumbnailUrl");
            String weeklyDays = getString(body, "weeklyDays");
            String accessType = getString(body, "accessType");
            boolean isPrivate = "PRIVATE".equalsIgnoreCase(accessType)
                    || Boolean.parseBoolean(String.valueOf(body.getOrDefault("isPrivate", false)));
            boolean requireApproval = isPrivate;
            boolean enableAttendance = body.get("enableAttendance") == null || Boolean.parseBoolean(String.valueOf(body.get("enableAttendance")));
            boolean enableAiAssistant = body.get("enableAiAssistant") == null || Boolean.parseBoolean(String.valueOf(body.get("enableAiAssistant")));

            OnlineClassroom classroom = OnlineClassroom.builder()
                    .title(trimmedTitle)
                    .description(cleanDesc)
                    .subject(validSubject)
                    .courseId(courseId)
                    .courseTitle(courseTitle)
                    .recordingUrl(recordingUrl != null && !recordingUrl.isBlank() ? recordingUrl.trim() : null)
                    .materialsUrl(materialsUrl != null && !materialsUrl.isBlank() ? materialsUrl.trim() : null)
                    .platform(normalizedPlatform)
                    .meetingUrl(normalizedUrl)
                    .meetingCode("")
                    .instructorName(finalInstructor)
                    .createdByUserId(assignedOwnerId)
                    .scheduleText(finalSchedule)
                    .startTime(parsedStart)
                    .endTime(parsedEnd)
                    .status(computedStatus)
                    .maxParticipants(validMax)
                    .thumbnailUrl(thumbnailUrl != null && !thumbnailUrl.isBlank() ? thumbnailUrl.trim() : null)
                    .weeklyDays(weeklyDays != null && !weeklyDays.isBlank() ? weeklyDays.trim() : null)
                    .accessType(isPrivate ? "PRIVATE" : "PUBLIC")
                    .requireApproval(requireApproval)
                    .enableAttendance(enableAttendance)
                    .enableAiAssistant(enableAiAssistant)
                    .isActive(true)
                    .createdAt(LocalDateTime.now())
                    .build();

            onlineClassroomRepository.saveAndFlush(classroom);

            int invitedEmailCount = 0;
            String inviteEmails = getString(body, "inviteEmails");
            if (inviteEmails != null && !inviteEmails.isBlank() && mailService != null) {
                for (String part : inviteEmails.split("[,;\\s]+")) {
                    String em = part.trim();
                    if (em.isEmpty() || !em.contains("@")) continue;
                    boolean sent = mailService.sendClassroomInviteEmail(
                            em,
                            "",
                            classroom.getTitle(),
                            classroom.getInstructorName(),
                            classroom.getScheduleText(),
                            classroom.getMeetingCode(),
                            "/classrooms/" + classroom.getId()
                    );
                    if (sent) invitedEmailCount++;
                }
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("classroom", toClassroomDto(classroom, session));
            res.put("invitedEmailCount", invitedEmailCount);
            res.put("message", "Đã tạo lớp học \"" + classroom.getTitle() + "\" thành công!"
                    + (invitedEmailCount > 0 ? " Đã gửi mã phòng qua email tới " + invitedEmailCount + " học viên." : ""));
            if (conflictMsg != null) {
                res.put("warning", conflictMsg);
            }
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi tạo lớp học: " + e.getMessage());
        }
    }

    // ==================== CLASSROOM DETAIL ====================

    @GetMapping("/classrooms/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> getClassroomDetail(
            @PathVariable("id") Long id,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty() || !Boolean.TRUE.equals(opt.get().getIsActive())) {
            return WebApiHelper.notFound("Lớp học không tồn tại hoặc đã bị xóa!");
        }

        OnlineClassroom classroom = opt.get();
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

        boolean staff = WebApiHelper.isInstructorOrAdmin(session);
        boolean canModify = canModifyClassroom(classroom, session);

        List<ClassroomAttendance> allAtts = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id);
        boolean isApprovedMember = allAtts.stream().anyMatch(a ->
                userId.equals(a.getUserId()) && !"PENDING".equalsIgnoreCase(a.getApprovalStatus()));
        boolean hasPendingRequest = allAtts.stream().anyMatch(a ->
                userId.equals(a.getUserId()) && "PENDING".equalsIgnoreCase(a.getApprovalStatus()));

        classroom.setAttendeeCount(allAtts.stream().filter(a -> !"PENDING".equalsIgnoreCase(a.getApprovalStatus())).count());
        classroom.setQuestionCount(classroomQuestionRepository.countByClassroomId(id));
        classroom.setMaterialCount(classroomMaterialRepository.countByClassroomId(id));
        classroom.setAssignmentCount(classroomAssignmentRepository.countByClassroomId(id));
        classroom.setIsAttended(isApprovedMember);

        boolean isPrivate = isPrivateClassroom(classroom);
        boolean canBypass = canModifyClassroom(classroom, session);
        boolean requireApproval = isPrivate && !canBypass && !isApprovedMember;
        if (requireApproval) {
            Map<String, Object> lockedRes = new LinkedHashMap<>();
            lockedRes.put("success", true);
            lockedRes.put("requireApproval", true);
            lockedRes.put("requireCode", false);
            lockedRes.put("pendingRequest", hasPendingRequest);
            lockedRes.put("classroom", toClassroomDto(classroom, session));
            lockedRes.put("isStaff", false);
            lockedRes.put("canModify", false);
            lockedRes.put("isEnrolled", false);
            lockedRes.put("announcements", Collections.emptyList());
            lockedRes.put("questions", Collections.emptyList());
            lockedRes.put("materials", Collections.emptyList());
            lockedRes.put("assignments", Collections.emptyList());
            lockedRes.put("members", Collections.emptyList());
            lockedRes.put("pendingMembers", Collections.emptyList());
            lockedRes.put("feedbacks", Collections.emptyList());
            return ResponseEntity.ok(lockedRes);
        }

        boolean isEnrolled = true;
        Map<String, Object> linkedCourseDto = null;
        List<Map<String, Object>> courseLessonsDto = Collections.emptyList();
        if (classroom.getCourseId() != null) {
            Course linkedCourse = courseRepository.findById(classroom.getCourseId()).orElse(null);
            linkedCourseDto = WebApiHelper.toCourseDto(linkedCourse);
            isEnrolled = staff || enrollmentRepository.existsByUserIdAndCourseId(userId, classroom.getCourseId());
            try {
                courseLessonsDto = lessonRepository.findByCourseIdOrderByOrderIndex(classroom.getCourseId()).stream()
                        .map(WebApiHelper::toLessonDto)
                        .collect(Collectors.toList());
            } catch (Exception ignored) {}
        }
        classroom.setIsEnrolled(isEnrolled);

        List<Map<String, Object>> materials = classroomMaterialRepository.findByClassroomIdOrderByCreatedAtDesc(id).stream()
                .map(this::toMaterialDto)
                .collect(Collectors.toList());

        List<ClassroomAssignment> rawAssignments = classroomAssignmentRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        List<Map<String, Object>> assignments = new ArrayList<>();
        Map<Long, List<Map<String, Object>>> submissionsByAssignment = new LinkedHashMap<>();
        for (ClassroomAssignment assign : rawAssignments) {
            long subCount = classroomSubmissionRepository.countByAssignmentId(assign.getId());
            ClassroomSubmission mySub = classroomSubmissionRepository.findByAssignmentIdAndUserId(assign.getId(), userId).orElse(null);
            List<Map<String, Object>> allSubs = Collections.emptyList();
            if (staff) {
                allSubs = classroomSubmissionRepository.findByAssignmentIdOrderBySubmittedAtDesc(assign.getId()).stream()
                        .map(this::toSubmissionDto)
                        .collect(Collectors.toList());
                submissionsByAssignment.put(assign.getId(), allSubs);
            }
            assignments.add(toAssignmentDto(assign, subCount, mySub, staff ? allSubs : null));
        }

        List<ClassroomQuestion> allQuestions = classroomQuestionRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        Map<Long, List<ClassroomQuestion>> repliesByParent = allQuestions.stream()
                .filter(q -> q.getParentId() != null)
                .sorted(Comparator.comparing(ClassroomQuestion::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                .collect(Collectors.groupingBy(ClassroomQuestion::getParentId));

        List<Map<String, Object>> announcements = allQuestions.stream()
                .filter(q -> q.getParentId() == null)
                .map(q -> toQuestionDto(q, repliesByParent.getOrDefault(q.getId(), Collections.emptyList())))
                .collect(Collectors.toList());

        List<Map<String, Object>> attendances = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id).stream()
                .map(this::toAttendanceDto)
                .collect(Collectors.toList());

        List<Map<String, Object>> feedbacks = classroomFeedbackRepository.findByClassroomIdOrderByCreatedAtDesc(id).stream()
                .map(this::toFeedbackDto)
                .collect(Collectors.toList());
        ClassroomFeedback myFeedback = classroomFeedbackRepository.findByClassroomIdAndUserId(id, userId).orElse(null);

        List<Map<String, Object>> mockExams = Collections.emptyList();
        if (staff) {
            try {
                mockExams = mockExamRepository.findByIsActiveTrueOrderByCreatedAtDesc().stream()
                        .map(e -> {
                            Map<String, Object> m = new LinkedHashMap<>();
                            m.put("id", e.getId());
                            m.put("title", e.getTitle());
                            m.put("category", e.getCategory());
                            m.put("durationMinutes", e.getDurationMinutes());
                            return m;
                        }).collect(Collectors.toList());
            } catch (Exception ignored) {}
        }

        List<Map<String, Object>> managedDocuments = Collections.emptyList();
        if (staff) {
            try {
                managedDocuments = documentRepository.findAllByOrderByCreatedAtDesc().stream()
                        .filter(d -> d.getFileType() == null || !"folder".equalsIgnoreCase(d.getFileType()))
                        .limit(100)
                        .map(d -> {
                            Map<String, Object> m = new LinkedHashMap<>();
                            m.put("id", d.getId());
                            m.put("title", d.getTitle());
                            m.put("fileName", d.getFileName());
                            m.put("fileType", d.getFileType());
                            m.put("fileSize", d.getFileSize());
                            return m;
                        }).collect(Collectors.toList());
            } catch (Exception ignored) {}
        }

        List<Map<String, Object>> relatedClassrooms = onlineClassroomRepository.findByIsActiveTrueOrderByCreatedAtDesc().stream()
                .filter(c -> !c.getId().equals(id))
                .filter(c -> (classroom.getCourseId() != null && classroom.getCourseId().equals(c.getCourseId()))
                        || (classroom.getSubject() != null && classroom.getSubject().equalsIgnoreCase(c.getSubject())))
                .limit(4)
                .map(c -> toClassroomDto(c, session))
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("classroom", toClassroomDto(classroom, session));
        res.put("linkedCourse", linkedCourseDto);
        res.put("courseLessons", courseLessonsDto);
        res.put("isStaff", staff);
        res.put("canModify", canModify);
        res.put("isEnrolled", isEnrolled);
        res.put("announcements", announcements);
        res.put("questions", announcements);
        res.put("materials", materials);
        res.put("assignments", assignments);
        res.put("submissionsByAssignment", submissionsByAssignment);
        res.put("members", allAtts.stream().filter(a -> !"PENDING".equalsIgnoreCase(a.getApprovalStatus())).map(this::toAttendanceDto).collect(Collectors.toList()));
        res.put("pendingMembers", staff ? allAtts.stream().filter(a -> "PENDING".equalsIgnoreCase(a.getApprovalStatus())).map(this::toAttendanceDto).collect(Collectors.toList()) : Collections.emptyList());
        res.put("attendances", attendances);
        res.put("feedbacks", feedbacks);
        res.put("myFeedback", myFeedback != null ? toFeedbackDto(myFeedback) : null);
        res.put("mockExams", mockExams);
        res.put("managedDocuments", managedDocuments);
        res.put("relatedClassrooms", relatedClassrooms);
        populateTaxonomyMap(res, session);
        return ResponseEntity.ok(res);
    }

    // ==================== UPDATE & DELETE CLASSROOM ====================

    @PostMapping("/classrooms/{id}/update")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateClassroom(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) {
            return WebApiHelper.unauthorized();
        }
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa lớp học trực tuyến!");
        }

        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            return WebApiHelper.notFound("Không tìm thấy lớp học cần chỉnh sửa!");
        }
        OnlineClassroom classroom = opt.get();
        if (!canModifyClassroom(classroom, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền chỉnh sửa lớp học của giảng viên khác!");
        }

        try {
            String title = getString(body, "title");
            if (title != null) {
                String trimmed = title.trim();
                if (trimmed.length() < 3 || trimmed.length() > 150) {
                    return WebApiHelper.badRequest("Tên lớp học phải từ 3 đến 150 ký tự!");
                }
                classroom.setTitle(trimmed);
            }

            if (body.containsKey("description")) {
                String desc = getString(body, "description");
                String cleanDesc = desc != null ? desc.trim() : "";
                classroom.setDescription(cleanDesc.length() > 500 ? cleanDesc.substring(0, 500) : cleanDesc);
            }

            if (body.containsKey("subject")) {
                String sub = getString(body, "subject");
                String validSub = resolveValidSubject(sub);
                if (validSub != null) {
                    classroom.setSubject(validSub);
                } else if (sub != null && !sub.isBlank()) {
                    classroom.setSubject(sub.trim());
                }
            }

            if (body.containsKey("courseId")) {
                Long courseId = parseLong(body.get("courseId"));
                if (courseId != null) {
                    Optional<Course> cOpt = courseRepository.findById(courseId);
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
            }

            if (body.containsKey("recordingUrl")) {
                String rec = getString(body, "recordingUrl");
                classroom.setRecordingUrl(rec != null && !rec.isBlank() ? rec.trim() : null);
            }
            if (body.containsKey("materialsUrl")) {
                String mat = getString(body, "materialsUrl");
                classroom.setMaterialsUrl(mat != null && !mat.isBlank() ? mat.trim() : null);
            }
            if (body.containsKey("thumbnailUrl")) {
                String thumb = getString(body, "thumbnailUrl");
                classroom.setThumbnailUrl(thumb != null && !thumb.isBlank() ? thumb.trim() : null);
            }

            String meetingUrl = getString(body, "meetingUrl");
            String platform = getString(body, "platform");
            if (meetingUrl != null && !meetingUrl.isBlank()) {
                if (!isValidMeetingUrl(meetingUrl)) {
                    return WebApiHelper.badRequest("Link phòng học không hợp lệ! Chỉ chấp nhận Google Meet hoặc Microsoft Teams.");
                }
                String normalizedUrl = normalizeMeetingUrl(meetingUrl.trim());
                classroom.setMeetingUrl(normalizedUrl);
                classroom.setPlatform(normalizePlatform(platform != null ? platform : classroom.getPlatform(), normalizedUrl));
            } else if (platform != null && !platform.isBlank()) {
                classroom.setPlatform(normalizePlatform(platform, classroom.getMeetingUrl()));
            }

            classroom.setMeetingCode("");
            if (body.containsKey("accessType") || body.containsKey("isPrivate")) {
                String at = getString(body, "accessType");
                boolean isPrivate = "PRIVATE".equalsIgnoreCase(at)
                        || (body.containsKey("isPrivate") && Boolean.parseBoolean(String.valueOf(body.get("isPrivate"))));
                classroom.setAccessType(isPrivate ? "PRIVATE" : "PUBLIC");
                classroom.setRequireApproval(isPrivate);
            }

            String instructorName = getString(body, "instructorName");
            if (instructorName != null && !instructorName.isBlank()) {
                String validInst = resolveValidInstructorName(instructorName);
                classroom.setInstructorName(validInst != null ? validInst : instructorName.trim());
            }

            if (body.containsKey("startTime")) {
                classroom.setStartTime(parseDateTime(getString(body, "startTime")));
            }
            if (body.containsKey("endTime")) {
                classroom.setEndTime(parseDateTime(getString(body, "endTime")));
            }
            if (body.containsKey("scheduleText")) {
                String st = getString(body, "scheduleText");
                if (st != null && !st.isBlank()) {
                    classroom.setScheduleText(st.trim());
                }
            }

            String status = getString(body, "status");
            if (status != null && !status.isBlank()) {
                classroom.setStatus(normalizeStatus(status));
            }

            if (body.containsKey("maxParticipants")) {
                int validMax = parseInt(body.get("maxParticipants"), 100);
                classroom.setMaxParticipants(Math.max(5, Math.min(500, validMax)));
            }

            onlineClassroomRepository.saveAndFlush(classroom);

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("classroom", toClassroomDto(classroom, session));
            res.put("message", "Đã cập nhật thông tin lớp học \"" + classroom.getTitle() + "\"!");
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi cập nhật lớp học: " + e.getMessage());
        }
    }

    @DeleteMapping("/classrooms/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteClassroom(
            @PathVariable("id") Long id,
            HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) {
            return WebApiHelper.unauthorized();
        }
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa lớp học trực tuyến!");
        }
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) {
            return WebApiHelper.notFound("Lớp học không tồn tại hoặc đã bị xóa!");
        }
        if (!canModifyClassroom(opt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa lớp học của giảng viên khác!");
        }
        onlineClassroomRepository.deleteById(id);
        onlineClassroomRepository.flush();
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa vĩnh viễn lớp học trực tuyến!"));
    }

    // ==================== HOST QUICK CONTROLS ====================

    @PostMapping("/classrooms/{id}/start-now")
    @Transactional
    public ResponseEntity<Map<String, Object>> startNow(@PathVariable("id") Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        OnlineClassroom c = opt.get();
        if (!canModifyClassroom(c, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền điều khiển lớp học của giảng viên khác!");
        }
        c.setStatus("LIVE");
        LocalDateTime now = LocalDateTime.now();
        if (c.getStartTime() != null && c.getStartTime().isAfter(now)) c.setStartTime(now);
        if (c.getEndTime() != null && !c.getEndTime().isAfter(now)) c.setEndTime(now.plusHours(2));
        onlineClassroomRepository.saveAndFlush(c);
        return ResponseEntity.ok(Map.of("success", true, "classroom", toClassroomDto(c, session), "message", "Lớp học đã được mở LIVE ngay lập tức!"));
    }

    @PostMapping("/classrooms/{id}/end-now")
    @Transactional
    public ResponseEntity<Map<String, Object>> endNow(
            @PathVariable("id") Long id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        OnlineClassroom c = opt.get();
        if (!canModifyClassroom(c, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền điều khiển lớp học của giảng viên khác!");
        }
        c.setStatus("ENDED");
        LocalDateTime now = LocalDateTime.now();
        if (c.getStartTime() != null && c.getStartTime().isAfter(now)) c.setStartTime(now.minusMinutes(1));
        if (c.getStartTime() != null || c.getEndTime() != null) c.setEndTime(now);
        String recordingUrl = body != null ? getString(body, "recordingUrl") : null;
        if (recordingUrl != null && !recordingUrl.isBlank()) {
            c.setRecordingUrl(recordingUrl.trim());
        }
        onlineClassroomRepository.saveAndFlush(c);
        return ResponseEntity.ok(Map.of("success", true, "classroom", toClassroomDto(c, session), "message", "Lớp học đã kết thúc thành công!"));
    }

    @PostMapping("/classrooms/{id}/toggle-lock")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleLock(@PathVariable("id") Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        OnlineClassroom c = opt.get();
        if (!canModifyClassroom(c, session) && !WebApiHelper.isAdmin(session)) {
            return WebApiHelper.forbidden("Bạn không có quyền khóa/mở khóa lớp học của giảng viên khác!");
        }
        boolean newLock = !Boolean.TRUE.equals(c.getIsLocked());
        c.setIsLocked(newLock);
        onlineClassroomRepository.saveAndFlush(c);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "isLocked", newLock,
                "classroom", toClassroomDto(c, session),
                "message", (newLock ? "Đã khóa phòng học \"" : "Đã mở khóa phòng học \"") + c.getTitle() + "\"!"
        ));
    }

    @PostMapping("/classrooms/{id}/broadcast")
    @Transactional
    public ResponseEntity<Map<String, Object>> broadcastMessage(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        OnlineClassroom c = opt.get();
        if (!canModifyClassroom(c, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền phát thông báo cho lớp học của giảng viên khác!");
        }
        String message = getString(body, "message");
        if (message == null || message.isBlank()) {
            return WebApiHelper.badRequest("Nội dung thông báo không thể để trống!");
        }

        int sentCount = sendBroadcastToClassroom(c, message.trim());
        return ResponseEntity.ok(Map.of(
                "success", true,
                "sentCount", sentCount,
                "message", "Đã gửi thông báo khẩn thành công tới " + sentCount + " học viên!"
        ));
    }

    // ==================== ANNOUNCEMENTS / STREAM / Q&A ====================

    @PostMapping("/classrooms/{id}/announcements")
    @Transactional
    public ResponseEntity<Map<String, Object>> postAnnouncement(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) {
            return WebApiHelper.notFound("Lớp học không tồn tại!");
        }

        String content = getString(body, "content");
        if (content == null || content.isBlank()) {
            return WebApiHelper.badRequest("Nội dung thông báo / thảo luận không được để trống!");
        }

        String role = WebApiHelper.getUserRole(session);
        if (role == null) role = "STUDENT";
        User user = userRepository.findById(userId).orElse(null);
        String fullName = resolveUserDisplayName(user, session);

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

        boolean sendNotify = body.get("notifyStudents") != null && Boolean.parseBoolean(body.get("notifyStudents").toString());
        int sentCount = 0;
        if (sendNotify && WebApiHelper.isInstructorOrAdmin(session)) {
            sentCount = sendBroadcastToClassroom(clsOpt.get(), content.trim());
        }

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("announcement", toQuestionDto(q, Collections.emptyList()));
        res.put("sentCount", sentCount);
        res.put("message", "Đã đăng bài viết lên bảng tin lớp học!");
        return ResponseEntity.ok(res);
    }

    @PostMapping("/classrooms/{id}/announcements/{qId}/reply")
    @Transactional
    public ResponseEntity<Map<String, Object>> replyAnnouncement(
            @PathVariable("id") Long id,
            @PathVariable("qId") Long qId,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        String replyText = getString(body, "reply");
        if (replyText == null || replyText.isBlank()) {
            replyText = getString(body, "content");
        }
        if (replyText == null || replyText.isBlank()) {
            return WebApiHelper.badRequest("Nội dung phản hồi không được để trống!");
        }

        Optional<ClassroomQuestion> qOpt = classroomQuestionRepository.findById(qId);
        if (qOpt.isEmpty() || !id.equals(qOpt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy bài viết gốc!");
        }

        ClassroomQuestion parentQ = qOpt.get();
        Long rootParentId = parentQ.getParentId() != null ? parentQ.getParentId() : parentQ.getId();
        String role = WebApiHelper.getUserRole(session);
        User user = userRepository.findById(userId).orElse(null);
        String replierName = resolveUserDisplayName(user, session);

        ClassroomQuestion replyEntity = ClassroomQuestion.builder()
                .classroomId(id)
                .parentId(rootParentId)
                .userId(userId)
                .userName(user != null ? user.getUserName() : "student")
                .userFullName(replierName)
                .userRole(role != null ? role : "STUDENT")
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
                    "/classrooms/" + id
            );
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "reply", toQuestionDto(replyEntity, Collections.emptyList()),
                "message", "Đã gửi phản hồi!"
        ));
    }

    @DeleteMapping("/classrooms/{id}/announcements/{qId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteAnnouncement(
            @PathVariable("id") Long id,
            @PathVariable("qId") Long qId,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<ClassroomQuestion> qOpt = classroomQuestionRepository.findById(qId);
        if (qOpt.isEmpty() || !id.equals(qOpt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy bài viết!");
        }
        ClassroomQuestion q = qOpt.get();
        boolean canMod = WebApiHelper.isAdmin(session) || WebApiHelper.isOwner(userId, q.getUserId());
        if (!canMod) {
            return WebApiHelper.forbidden("Bạn chỉ có thể xóa bình luận của chính mình!");
        }
        classroomQuestionRepository.delete(q);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bình luận!"));
    }

    // ==================== MATERIALS ====================

    @PostMapping("/classrooms/{id}/materials")
    @Transactional
    public ResponseEntity<Map<String, Object>> addMaterial(
            @PathVariable("id") Long id,
            @RequestParam(value = "title", required = false) String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "fileType", defaultValue = "PDF") String fileType,
            @RequestParam(value = "documentId", required = false) Long documentId,
            @RequestParam(value = "fileUrl", required = false) String fileUrl,
            @RequestParam(value = "file", required = false) MultipartFile file,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) {
            return WebApiHelper.notFound("Lớp học không tồn tại!");
        }
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền thêm tài liệu cho lớp học của giảng viên khác!");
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
                return WebApiHelper.badRequest("Vui lòng chọn tệp tải lên, chọn từ kho tài liệu hoặc nhập đường dẫn!");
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

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "material", toMaterialDto(mat),
                    "message", "Đã thêm tài liệu \"" + mat.getTitle() + "\" vào lớp học!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi thêm tài liệu: " + e.getMessage());
        }
    }

    @DeleteMapping("/classrooms/{id}/materials/{matId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteMaterial(
            @PathVariable("id") Long id,
            @PathVariable("matId") Long matId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa tài liệu của lớp học khác!");
        }
        Optional<ClassroomMaterial> opt = classroomMaterialRepository.findById(matId);
        if (opt.isEmpty() || !id.equals(opt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy tài liệu!");
        }
        classroomMaterialRepository.delete(opt.get());
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa tài liệu khỏi lớp học!"));
    }

    // ==================== ASSIGNMENTS, SUBMISSIONS & GRADING ====================

    @PostMapping("/classrooms/{id}/assignments")
    @Transactional
    public ResponseEntity<Map<String, Object>> addAssignment(
            @PathVariable("id") Long id,
            @RequestParam("title") String title,
            @RequestParam(value = "description", required = false) String description,
            @RequestParam(value = "assignmentType", defaultValue = "HOMEWORK") String assignmentType,
            @RequestParam(value = "dueDate", required = false) String dueDateStr,
            @RequestParam(value = "maxScore", defaultValue = "10.0") Double maxScore,
            @RequestParam(value = "examId", required = false) Long examId,
            @RequestParam(value = "documentId", required = false) Long documentId,
            @RequestParam(value = "attachmentUrl", required = false) String attachmentUrl,
            @RequestParam(value = "attachmentFile", required = false) MultipartFile attachmentFile,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) {
            return WebApiHelper.notFound("Lớp học không tồn tại!");
        }
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền giao bài tập cho lớp học của giảng viên khác!");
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

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "assignment", toAssignmentDto(assign, 0L, null, Collections.emptyList()),
                    "message", "Đã giao bài tập \"" + assign.getTitle() + "\" thành công!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi tạo bài tập: " + e.getMessage());
        }
    }

    @DeleteMapping("/classrooms/{id}/assignments/{assignmentId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteAssignment(
            @PathVariable("id") Long id,
            @PathVariable("assignmentId") Long assignmentId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa bài tập của lớp học khác!");
        }
        Optional<ClassroomAssignment> opt = classroomAssignmentRepository.findById(assignmentId);
        if (opt.isEmpty() || !id.equals(opt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy bài tập!");
        }
        classroomAssignmentRepository.delete(opt.get());
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài tập khỏi lớp học!"));
    }

    @PostMapping("/classrooms/{id}/assignments/{assignmentId}/submit")
    @Transactional
    public ResponseEntity<Map<String, Object>> submitAssignment(
            @PathVariable("id") Long id,
            @PathVariable("assignmentId") Long assignmentId,
            @RequestParam(value = "submissionFile", required = false) MultipartFile submissionFile,
            @RequestParam(value = "submissionUrl", required = false) String submissionUrl,
            @RequestParam(value = "note", required = false) String note,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<ClassroomAssignment> assignOpt = classroomAssignmentRepository.findById(assignmentId);
        if (assignOpt.isEmpty() || !id.equals(assignOpt.get().getClassroomId())) {
            return WebApiHelper.notFound("Bài tập không tồn tại trong lớp học này!");
        }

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
                return WebApiHelper.badRequest("Vui lòng tải lên tệp bài làm, dán link bài làm hoặc nhập nội dung trả lời!");
            }

            User user = userRepository.findById(userId).orElse(null);
            String fullName = resolveUserDisplayName(user, session);
            String userName = user != null ? user.getUserName() : "student";

            ClassroomSubmission sub = classroomSubmissionRepository.findByAssignmentIdAndUserId(assignmentId, userId)
                    .orElseGet(() -> ClassroomSubmission.builder()
                            .assignmentId(assignmentId)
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

            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "submission", toSubmissionDto(sub),
                    "message", "Đã nộp bài tập thành công! Giảng viên sẽ chấm điểm và phản hồi sớm."
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi khi nộp bài tập: " + e.getMessage());
        }
    }

    @PostMapping("/classrooms/{id}/submissions/{submissionId}/grade")
    @Transactional
    public ResponseEntity<Map<String, Object>> gradeSubmission(
            @PathVariable("id") Long id,
            @PathVariable("submissionId") Long submissionId,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền chấm điểm bài nộp của lớp học khác!");
        }

        Optional<ClassroomSubmission> subOpt = classroomSubmissionRepository.findById(submissionId);
        if (subOpt.isEmpty() || !id.equals(subOpt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy bài nộp!");
        }

        Double score = parseDouble(body != null ? body.get("score") : null);
        if (score == null || score < 0) {
            return WebApiHelper.badRequest("Vui lòng nhập điểm số hợp lệ!");
        }
        String feedback = body != null ? getString(body, "feedback") : "";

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

        return ResponseEntity.ok(Map.of(
                "success", true,
                "submission", toSubmissionDto(sub),
                "message", "Đã chấm điểm bài nộp của " + sub.getUserFullName() + " (" + score + " điểm)!"
        ));
    }

    @PostMapping("/classrooms/{id}/submissions/{submissionId}/auto-grade")
    @Transactional
    public ResponseEntity<Map<String, Object>> autoGradeSubmissionWithPoi(
            @PathVariable("id") Long id,
            @PathVariable("submissionId") Long submissionId,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền chấm điểm tự động cho lớp học khác!");
        }

        Optional<ClassroomSubmission> subOpt = classroomSubmissionRepository.findById(submissionId);
        if (subOpt.isEmpty() || !id.equals(subOpt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy bài nộp!");
        }

        ClassroomSubmission sub = subOpt.get();
        String url = sub.getSubmissionUrl() != null ? sub.getSubmissionUrl().trim() : "";
        String fileName = (sub.getFileName() != null && !sub.getFileName().isBlank()) ? sub.getFileName().trim() : url;
        String lower = fileName.toLowerCase();
        boolean isOfficeFile = lower.endsWith(".docx") || lower.endsWith(".doc")
                || lower.endsWith(".xlsx") || lower.endsWith(".xls")
                || lower.endsWith(".pptx") || lower.endsWith(".ppt");

        if (!isOfficeFile) {
            return WebApiHelper.badRequest("Chấm tự động bằng Apache POI chỉ hỗ trợ file Office (.docx, .xlsx, .pptx). Vui lòng chấm thủ công cho bài nộp này!");
        }

        if (!url.startsWith("/uploads/")) {
            return WebApiHelper.badRequest("Bài nộp là liên kết ngoài, không có tập tin lưu trên máy chủ để Apache POI phân tích. Vui lòng chấm thủ công!");
        }

        try {
            Path uploadsRoot = Paths.get("uploads").toAbsolutePath().normalize();
            String rel = url.substring("/uploads/".length()).replace("\\", "/");
            Path filePath = uploadsRoot.resolve(rel).normalize();
            if (!filePath.startsWith(uploadsRoot) || !Files.exists(filePath)) {
                return WebApiHelper.notFound("Không tìm thấy tập tin bài nộp trên máy chủ để chấm bằng Apache POI!");
            }

            byte[] bytes = Files.readAllBytes(filePath);
            OfficePracticeEvaluationService.EvaluationResult eval =
                    officePracticeEvaluationService.evaluateFileBytes(bytes, fileName);

            double maxScore = 10.0;
            ClassroomAssignment assign = sub.getAssignmentId() != null
                    ? classroomAssignmentRepository.findById(sub.getAssignmentId()).orElse(null)
                    : null;
            if (assign != null && assign.getMaxScore() != null && assign.getMaxScore() > 0) {
                maxScore = assign.getMaxScore();
            }

            double poiScaledScore = Math.round(((eval.getScore() / 100.0) * maxScore) * 10.0) / 10.0;
            double finalScore = poiScaledScore;
            boolean aiUsed = false;
            String aiFallbackReason = null;
            List<String> aiStrengths = Collections.emptyList();
            List<String> aiImprovements = Collections.emptyList();

            // Extract prompt attachment text if assignment has an Office file attached
            String assignmentPromptText = "";
            if (assign != null && assign.getAttachmentUrl() != null && assign.getAttachmentUrl().startsWith("/uploads/")) {
                try {
                    String aRel = assign.getAttachmentUrl().substring("/uploads/".length()).replace("\\", "/");
                    Path aPath = uploadsRoot.resolve(aRel).normalize();
                    String aName = assign.getAttachmentName() != null ? assign.getAttachmentName() : aRel;
                    if (aPath.startsWith(uploadsRoot) && Files.exists(aPath)
                            && aName.toLowerCase().matches(".*\\.(docx|doc|xlsx|xls|pptx|ppt)$")) {
                        OfficePracticeEvaluationService.EvaluationResult promptEval =
                                officePracticeEvaluationService.evaluateFileBytes(Files.readAllBytes(aPath), aName);
                        assignmentPromptText = promptEval.getExtractedPreview();
                    }
                } catch (Exception ignored) {}
            }

            boolean useAi = body == null || !Boolean.FALSE.equals(body.get("useAi"));
            String feedback;
            if (useAi && pythonRagClientService != null) {
                Map<String, Object> aiRes = pythonRagClientService.gradeOfficeSubmissionWithAi(
                        assign != null ? assign.getTitle() : "Bài tập lớp học",
                        assign != null ? assign.getDescription() : "",
                        assignmentPromptText,
                        eval.getFileType(),
                        fileName,
                        eval.getExtractedPreview(),
                        eval.getDetails(),
                        eval.getWarnings(),
                        poiScaledScore,
                        maxScore
                );
                if (Boolean.TRUE.equals(aiRes.get("aiUsed"))) {
                    aiUsed = true;
                    finalScore = ((Number) aiRes.get("score")).doubleValue();
                    String aiFb = aiRes.get("feedback") != null ? aiRes.get("feedback").toString() : "";
                    @SuppressWarnings("unchecked")
                    List<String> strList = (List<String>) aiRes.getOrDefault("strengths", Collections.emptyList());
                    @SuppressWarnings("unchecked")
                    List<String> impList = (List<String>) aiRes.getOrDefault("improvements", Collections.emptyList());
                    aiStrengths = strList;
                    aiImprovements = impList;
                    feedback = "[Apache POI + AI - " + eval.getFileType() + "] "
                            + (!aiFb.isBlank() ? aiFb : eval.getSummary());
                } else {
                    aiFallbackReason = aiRes.get("reason") != null ? aiRes.get("reason").toString() : "AI service chưa sẵn sàng";
                    List<String> feedbackParts = new ArrayList<>();
                    feedbackParts.add("[Apache POI - " + eval.getFileType() + "] " + eval.getSummary());
                    if (!eval.getDetails().isEmpty()) feedbackParts.addAll(eval.getDetails());
                    if (!eval.getWarnings().isEmpty()) feedbackParts.addAll(eval.getWarnings());
                    feedback = String.join(" | ", feedbackParts);
                }
            } else {
                List<String> feedbackParts = new ArrayList<>();
                feedbackParts.add("[Apache POI - " + eval.getFileType() + "] " + eval.getSummary());
                if (!eval.getDetails().isEmpty()) feedbackParts.addAll(eval.getDetails());
                if (!eval.getWarnings().isEmpty()) feedbackParts.addAll(eval.getWarnings());
                feedback = String.join(" | ", feedbackParts);
            }

            if (feedback.length() > 950) {
                feedback = feedback.substring(0, 947) + "...";
            }

            boolean saveImmediately = body == null || !Boolean.FALSE.equals(body.get("save"));
            if (saveImmediately) {
                sub.setScore(finalScore);
                sub.setFeedback(feedback);
                sub.setStatus("GRADED");
                String graderName = session.getAttribute("userFullName") != null
                        ? session.getAttribute("userFullName").toString() : "Giảng viên";
                sub.setGradedBy(graderName + (aiUsed ? " (Apache POI + AI)" : " (Apache POI)"));
                sub.setGradedAt(LocalDateTime.now());
                classroomSubmissionRepository.saveAndFlush(sub);

                if (sub.getUserId() != null) {
                    notificationService.sendNotification(
                            sub.getUserId(),
                            "🤖 Bài tập của bạn đã được chấm tự động (" + (aiUsed ? "Apache POI + AI" : "Apache POI") + "): " + finalScore + "/" + (int) maxScore + " điểm",
                            feedback,
                            "ASSIGNMENT_GRADED",
                            "/classrooms/" + id
                    );
                }
            }

            Map<String, Object> res = new LinkedHashMap<>();
            res.put("success", true);
            res.put("score", finalScore);
            res.put("maxScore", maxScore);
            res.put("poiScore100", eval.getScore());
            res.put("poiScaledScore", poiScaledScore);
            res.put("fileType", eval.getFileType());
            res.put("passed", eval.isPassed());
            res.put("summary", eval.getSummary());
            res.put("details", eval.getDetails());
            res.put("warnings", eval.getWarnings());
            res.put("detectedFormulas", eval.getDetectedFormulas());
            res.put("aiUsed", aiUsed);
            res.put("aiFallbackReason", aiFallbackReason);
            res.put("aiStrengths", aiStrengths);
            res.put("aiImprovements", aiImprovements);
            res.put("feedback", feedback);
            res.put("submission", toSubmissionDto(sub));
            res.put("message", "Đã chấm tự động bằng " + (aiUsed ? "Apache POI + AI" : "Apache POI")
                    + " cho " + sub.getUserFullName() + ": " + finalScore + "/" + (int) maxScore + " điểm!");
            return ResponseEntity.ok(res);
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi chấm tự động bằng Apache POI: " + e.getMessage());
        }
    }

    // ==================== MEMBER MANAGEMENT (ADD / REMOVE STUDENT) ====================

    @PostMapping("/classrooms/{id}/members")
    @Transactional
    public ResponseEntity<Map<String, Object>> addMember(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền thêm học viên vào lớp học khác!");
        }

        String identifier = getString(body, "identifier");
        if (identifier == null || identifier.isBlank()) {
            identifier = getString(body, "email");
        }
        if (identifier == null || identifier.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng nhập email hoặc tên đăng nhập của học viên!");
        }

        String target = identifier.trim().toLowerCase();
        User found = userRepository.findAll().stream()
                .filter(u -> (u.getEmail() != null && u.getEmail().trim().equalsIgnoreCase(target))
                        || (u.getUserName() != null && u.getUserName().trim().equalsIgnoreCase(target)))
                .findFirst()
                .orElse(null);

        if (found == null) {
            return WebApiHelper.notFound("Không tìm thấy tài khoản với email / tên đăng nhập: " + identifier);
        }

        if (classroomAttendanceRepository.existsByClassroomIdAndUserId(id, found.getId())) {
            return WebApiHelper.badRequest("Học viên này đã có trong danh sách lớp học!");
        }

        String fullName = (found.getFullName() != null && !found.getFullName().isBlank())
                ? found.getFullName().trim() : found.getUserName();
        ClassroomAttendance att = ClassroomAttendance.builder()
                .classroomId(id)
                .userId(found.getId())
                .userName(found.getUserName())
                .userFullName(fullName)
                .userEmail(found.getEmail())
                .joinedAt(LocalDateTime.now())
                .build();
        classroomAttendanceRepository.save(att);

        OnlineClassroom targetCls = clsOpt.get();
        String codeNote = (targetCls.getMeetingCode() != null && !targetCls.getMeetingCode().isBlank())
                ? "Mã phòng học: " + targetCls.getMeetingCode().trim() + ". "
                : "";
        notificationService.sendNotification(
                found.getId(),
                "🎓 Bạn đã được thêm vào lớp học: " + targetCls.getTitle(),
                codeNote + "Truy cập trang lớp học để xem tài liệu, bài tập và tham gia buổi học trực tuyến.",
                "CLASSROOM_INVITE",
                "/classrooms/" + id
        );

        boolean emailSent = false;
        if (mailService != null && found.getEmail() != null && !found.getEmail().isBlank()) {
            emailSent = mailService.sendClassroomInviteEmail(
                    found.getEmail(),
                    fullName,
                    targetCls.getTitle(),
                    targetCls.getInstructorName(),
                    targetCls.getScheduleText(),
                    targetCls.getMeetingCode(),
                    "/classrooms/" + id
            );
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "member", toAttendanceDto(att),
                "emailSent", emailSent,
                "message", "Đã thêm học viên " + fullName + " vào lớp học" + (emailSent ? " và gửi mã qua email!" : "!")
        ));
    }

    @PostMapping("/classrooms/{id}/invite-email")
    public ResponseEntity<Map<String, Object>> sendClassroomCodeByEmail(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có quyền gửi mã phòng học.");
        }
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        OnlineClassroom cls = clsOpt.get();
        if (!canModifyClassroom(cls, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền gửi lời mời cho lớp học này.");
        }

        String rawEmails = getString(body, "emails");
        if (rawEmails == null || rawEmails.isBlank()) {
            rawEmails = getString(body, "email");
        }
        if (rawEmails == null || rawEmails.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng nhập ít nhất 1 địa chỉ email người nhận.");
        }

        String[] parts = rawEmails.split("[,;\\s]+");
        int totalValid = 0;
        int sentCount = 0;
        for (String p : parts) {
            String em = p.trim();
            if (em.isEmpty() || !em.contains("@")) continue;
            totalValid++;
            if (mailService != null) {
                boolean ok = mailService.sendClassroomInviteEmail(
                        em,
                        "",
                        cls.getTitle(),
                        cls.getInstructorName(),
                        cls.getScheduleText(),
                        cls.getMeetingCode(),
                        "/classrooms/" + id
                );
                if (ok) sentCount++;
            }
        }
        if (totalValid == 0) {
            return WebApiHelper.badRequest("Địa chỉ email không hợp lệ.");
        }

        String msg = sentCount > 0
                ? "Đã gửi mã phòng qua email tới " + sentCount + "/" + totalValid + " địa chỉ!"
                : "Đã xử lý " + totalValid + " email (chưa cấu hình SMTP nên mã phòng được ghi ra console Backend).";
        return ResponseEntity.ok(Map.of(
                "success", true,
                "sentCount", sentCount,
                "total", totalValid,
                "message", msg
        ));
    }

    @PostMapping("/classrooms/{id}/request-join")
    @Transactional
    public ResponseEntity<Map<String, Object>> requestJoinClassroom(
            @PathVariable("id") Long id,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty() || !Boolean.TRUE.equals(clsOpt.get().getIsActive())) {
            return WebApiHelper.notFound("Lớp học không tồn tại!");
        }
        OnlineClassroom cls = clsOpt.get();

        List<ClassroomAttendance> existing = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(id);
        for (ClassroomAttendance a : existing) {
            if (userId.equals(a.getUserId())) {
                if ("PENDING".equalsIgnoreCase(a.getApprovalStatus())) {
                    return ResponseEntity.ok(Map.of("success", true, "message", "Bạn đã gửi yêu cầu tham gia lớp học này rồi. Vui lòng chờ giảng viên duyệt!"));
                }
                return ResponseEntity.ok(Map.of("success", true, "message", "Bạn đã là thành viên của lớp học này!"));
            }
        }

        User student = userRepository.findById(userId).orElse(null);
        String fullName = (student != null && student.getFullName() != null && !student.getFullName().isBlank())
                ? student.getFullName().trim()
                : (session.getAttribute("userFullName") != null ? session.getAttribute("userFullName").toString() : "Học viên");
        String userName = student != null ? student.getUserName() : String.valueOf(session.getAttribute("userName"));
        String email = student != null ? student.getEmail() : (session.getAttribute("userEmail") != null ? session.getAttribute("userEmail").toString() : "");

        ClassroomAttendance req = ClassroomAttendance.builder()
                .classroomId(id)
                .userId(userId)
                .userName(userName)
                .userFullName(fullName)
                .userEmail(email)
                .approvalStatus("PENDING")
                .joinedAt(LocalDateTime.now())
                .build();
        classroomAttendanceRepository.save(req);

        if (cls.getCreatedByUserId() != null) {
            notificationService.sendNotification(
                    cls.getCreatedByUserId(),
                    "📩 Yêu cầu tham gia lớp: " + cls.getTitle(),
                    fullName + " (" + email + ") đã gửi yêu cầu tham gia lớp học. Vào tab Thành viên để duyệt.",
                    "CLASSROOM_JOIN_REQUEST",
                    "/classrooms/" + id
            );
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "pendingRequest", true,
                "message", "Đã gửi yêu cầu tham gia lớp học! Vui lòng chờ giảng viên duyệt."
        ));
    }

    @PostMapping("/classrooms/{id}/members/{attendanceId}/approve")
    @Transactional
    public ResponseEntity<Map<String, Object>> approveMember(
            @PathVariable("id") Long id,
            @PathVariable("attendanceId") Long attendanceId,
            HttpSession session) {
        if (WebApiHelper.getUserId(session) == null) return WebApiHelper.unauthorized();
        if (!WebApiHelper.isInstructorOrAdmin(session)) {
            return WebApiHelper.forbidden("Chỉ Giảng viên hoặc Quản trị viên mới có quyền duyệt học viên!");
        }
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        OnlineClassroom cls = clsOpt.get();
        if (!canModifyClassroom(cls, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền duyệt học viên cho lớp học này!");
        }

        Optional<ClassroomAttendance> attOpt = classroomAttendanceRepository.findById(attendanceId);
        if (attOpt.isEmpty() || !id.equals(attOpt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy yêu cầu tham gia này!");
        }

        ClassroomAttendance att = attOpt.get();
        att.setApprovalStatus("APPROVED");
        att.setJoinedAt(LocalDateTime.now());
        classroomAttendanceRepository.save(att);

        notificationService.sendNotification(
                att.getUserId(),
                "✅ Yêu cầu tham gia lớp đã được duyệt: " + cls.getTitle(),
                "Bạn đã được duyệt vào lớp học trực tuyến và có thể xem đầy đủ tài liệu, bài tập.",
                "CLASSROOM_APPROVED",
                "/classrooms/" + id
        );

        String studentEmail = att.getUserEmail();
        if ((studentEmail == null || studentEmail.isBlank()) && att.getUserId() != null) {
            studentEmail = userRepository.findById(att.getUserId()).map(User::getEmail).orElse("");
        }
        boolean emailSent = false;
        if (mailService != null && studentEmail != null && !studentEmail.isBlank()) {
            emailSent = mailService.sendClassroomInviteEmail(
                    studentEmail,
                    att.getUserFullName(),
                    cls.getTitle(),
                    cls.getInstructorName(),
                    cls.getScheduleText(),
                    "",
                    "/classrooms/" + id
            );
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "emailSent", emailSent,
                "message", "Đã duyệt học viên " + att.getUserFullName() + " vào lớp học!"
        ));
    }

    @DeleteMapping("/classrooms/{id}/members/{attendanceId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> removeMember(
            @PathVariable("id") Long id,
            @PathVariable("attendanceId") Long attendanceId,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> clsOpt = onlineClassroomRepository.findById(id);
        if (clsOpt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");
        if (!canModifyClassroom(clsOpt.get(), session)) {
            return WebApiHelper.forbidden("Bạn không có quyền xóa học viên của lớp học khác!");
        }
        Optional<ClassroomAttendance> opt = classroomAttendanceRepository.findById(attendanceId);
        if (opt.isEmpty() || !id.equals(opt.get().getClassroomId())) {
            return WebApiHelper.notFound("Không tìm thấy thành viên trong lớp học này!");
        }
        classroomAttendanceRepository.delete(opt.get());
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa học viên khỏi danh sách lớp!"));
    }

    // ==================== FEEDBACK & RECORDING & REMINDER ====================

    @PostMapping("/classrooms/{id}/feedback")
    @Transactional
    public ResponseEntity<Map<String, Object>> submitFeedback(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");

        int rating = Math.max(1, Math.min(5, parseInt(body != null ? body.get("rating") : null, 5)));
        String comment = body != null ? getString(body, "comment") : "";

        User user = userRepository.findById(userId).orElse(null);
        String fullName = resolveUserDisplayName(user, session);

        ClassroomFeedback fb = classroomFeedbackRepository.findByClassroomIdAndUserId(id, userId)
                .orElseGet(() -> ClassroomFeedback.builder()
                        .classroomId(id)
                        .userId(userId)
                        .userName(user != null ? user.getUserName() : "student")
                        .userFullName(fullName)
                        .build());
        fb.setRating(rating);
        fb.setComment(comment != null ? comment.trim() : "");
        fb.setCreatedAt(LocalDateTime.now());
        classroomFeedbackRepository.save(fb);

        OnlineClassroom classroom = opt.get();
        List<ClassroomFeedback> allFbs = classroomFeedbackRepository.findByClassroomIdOrderByCreatedAtDesc(id);
        double avg = allFbs.stream().mapToInt(ClassroomFeedback::getRating).average().orElse(5.0);
        classroom.setRating(Math.round(avg * 10.0) / 10.0);
        classroom.setRatingCount(allFbs.size());
        onlineClassroomRepository.save(classroom);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "feedback", toFeedbackDto(fb),
                "rating", classroom.getRating(),
                "ratingCount", classroom.getRatingCount(),
                "message", "Cảm ơn bạn đã đánh giá buổi học!"
        ));
    }

    @PostMapping("/classrooms/{id}/recording")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateRecording(
            @PathVariable("id") Long id,
            @RequestParam(value = "recordingUrl", required = false) String recordingUrl,
            @RequestParam(value = "recordingFile", required = false) MultipartFile recordingFile,
            HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireInstructorOrAdmin(session);
        if (authErr != null) return authErr;
        Optional<OnlineClassroom> opt = onlineClassroomRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Lớp học không tồn tại!");

        OnlineClassroom cls = opt.get();
        if (!canModifyClassroom(cls, session)) {
            return WebApiHelper.forbidden("Bạn không có quyền cập nhật bản ghi của lớp học khác!");
        }
        try {
            if (recordingFile != null && !recordingFile.isEmpty()) {
                cls.setRecordingUrl(storeClassroomFile(recordingFile, "recordings"));
            } else if (recordingUrl != null && !recordingUrl.isBlank()) {
                cls.setRecordingUrl(recordingUrl.trim());
            } else {
                cls.setRecordingUrl(null);
            }
            onlineClassroomRepository.saveAndFlush(cls);
            return ResponseEntity.ok(Map.of(
                    "success", true,
                    "recordingUrl", cls.getRecordingUrl() != null ? cls.getRecordingUrl() : "",
                    "classroom", toClassroomDto(cls, session),
                    "message", "Đã cập nhật bản ghi buổi học!"
            ));
        } catch (Exception e) {
            return WebApiHelper.badRequest("Lỗi lưu bản ghi buổi học: " + e.getMessage());
        }
    }

    // ==================== COMMUNITY API ====================

    @GetMapping("/community")
    public ResponseEntity<Map<String, Object>> listCommunityPosts(
            @RequestParam(value = "category", required = false) String category,
            @RequestParam(value = "search", required = false) String search,
            @RequestParam(value = "q", required = false) String q,
            @RequestParam(value = "sort", defaultValue = "latest") String sort,
            @RequestParam(value = "mine", required = false, defaultValue = "false") boolean mine,
            @RequestParam(value = "page", required = false, defaultValue = "0") int page,
            @RequestParam(value = "size", required = false, defaultValue = "10") int size,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        List<DiscussionPost> allPosts = discussionPostRepository.findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc();

        List<String> categories = List.of(
                "Tất cả",
                "💡 Mẹo & Thủ thuật",
                "Microsoft Excel",
                "Microsoft Word",
                "Microsoft PowerPoint",
                "CNTT & Khác"
        );

        // Compute real category counts across all visible posts
        Map<String, Long> categoryCounts = new LinkedHashMap<>();
        categoryCounts.put("Tất cả", (long) allPosts.size());
        for (String cat : categories) {
            if ("Tất cả".equals(cat)) continue;
            String normalizedTarget = normalizeCategoryKey(cat);
            long cnt = allPosts.stream()
                    .filter(p -> p.getCategory() != null && normalizeCategoryKey(p.getCategory()).contains(normalizedTarget))
                    .count();
            categoryCounts.put(cat, cnt);
        }
        long myPostsCount = allPosts.stream()
                .filter(p -> WebApiHelper.isOwner(userId, p.getUserId()))
                .count();
        categoryCounts.put("MINE", myPostsCount);

        boolean filterMine = mine || "MINE".equalsIgnoreCase(category) || "Bài viết của tôi".equalsIgnoreCase(category);
        List<DiscussionPost> filtered = allPosts;
        if (filterMine) {
            filtered = filtered.stream()
                    .filter(p -> WebApiHelper.isOwner(userId, p.getUserId()))
                    .collect(Collectors.toList());
        } else if (category != null && !category.trim().isEmpty() && !"Tất cả".equalsIgnoreCase(category.trim())) {
            String catTrim = normalizeCategoryKey(category);
            filtered = filtered.stream()
                    .filter(p -> p.getCategory() != null
                            && (normalizeCategoryKey(p.getCategory()).contains(catTrim) || catTrim.contains(normalizeCategoryKey(p.getCategory()))))
                    .collect(Collectors.toList());
        }

        String keyword = (search != null && !search.isBlank()) ? search.trim().toLowerCase()
                : ((q != null && !q.isBlank()) ? q.trim().toLowerCase() : "");
        if (!keyword.isEmpty()) {
            filtered = filtered.stream()
                    .filter(p -> (p.getTitle() != null && p.getTitle().toLowerCase().contains(keyword))
                            || (p.getContent() != null && p.getContent().toLowerCase().contains(keyword))
                            || (p.getAuthorName() != null && p.getAuthorName().toLowerCase().contains(keyword)))
                    .collect(Collectors.toList());
        }

        if ("unanswered".equalsIgnoreCase(sort)) {
            filtered = filtered.stream()
                    .filter(p -> p.getCommentCount() == null || p.getCommentCount() == 0)
                    .sorted(Comparator
                            .comparing((DiscussionPost p) -> Boolean.TRUE.equals(p.getIsPinned())).reversed()
                            .thenComparing(DiscussionPost::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                    .collect(Collectors.toList());
        } else if ("oldest".equalsIgnoreCase(sort)) {
            filtered = filtered.stream()
                    .sorted(Comparator
                            .comparing((DiscussionPost p) -> Boolean.TRUE.equals(p.getIsPinned())).reversed()
                            .thenComparing(DiscussionPost::getCreatedAt, Comparator.nullsLast(Comparator.naturalOrder())))
                    .collect(Collectors.toList());
        } else if ("popular".equalsIgnoreCase(sort)) {
            filtered = filtered.stream()
                    .sorted(Comparator
                            .comparing((DiscussionPost p) -> Boolean.TRUE.equals(p.getIsPinned())).reversed()
                            .thenComparingInt(p -> p.getVoteCount() != null ? -p.getVoteCount() : 0)
                            .thenComparing(DiscussionPost::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                    .collect(Collectors.toList());
        } else if ("mostCommented".equalsIgnoreCase(sort) || "comments".equalsIgnoreCase(sort)) {
            filtered = filtered.stream()
                    .sorted(Comparator
                            .comparing((DiscussionPost p) -> Boolean.TRUE.equals(p.getIsPinned())).reversed()
                            .thenComparingInt(p -> p.getCommentCount() != null ? -p.getCommentCount() : 0)
                            .thenComparing(DiscussionPost::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                    .collect(Collectors.toList());
        }

        int safePage = Math.max(0, page);
        int safeSize = Math.max(1, Math.min(50, size));
        int totalFiltered = filtered.size();
        int fromIdx = Math.min(safePage * safeSize, totalFiltered);
        int toIdx = Math.min(fromIdx + safeSize, totalFiltered);
        List<DiscussionPost> pageSlice = filtered.subList(fromIdx, toIdx);

        // Trending discussions (top 5 by engagement: likes + 2*comments)
        List<DiscussionPost> trendingEntities = allPosts.stream()
                .sorted(Comparator
                        .comparingInt((DiscussionPost p) -> (p.getVoteCount() != null ? p.getVoteCount() : 0)
                                + 2 * (p.getCommentCount() != null ? p.getCommentCount() : 0)).reversed()
                        .thenComparing(DiscussionPost::getCreatedAt, Comparator.nullsLast(Comparator.reverseOrder())))
                .limit(5)
                .collect(Collectors.toList());

        // Batch-load real avatars for posts in pageSlice + trendingEntities
        Set<Long> authorIds = new HashSet<>();
        pageSlice.forEach(p -> { if (p.getUserId() != null) authorIds.add(p.getUserId()); });
        trendingEntities.forEach(p -> { if (p.getUserId() != null) authorIds.add(p.getUserId()); });
        Map<Long, String> avatarMap = loadUserAvatarMap(authorIds);

        Set<Long> likedIds = getSessionLikedPostIds(session);
        boolean isAdmin = WebApiHelper.isAdmin(session);

        List<Map<String, Object>> postDtos = pageSlice.stream()
                .map(p -> toPostDto(p, userId, isAdmin, likedIds.contains(p.getId()), avatarMap.get(p.getUserId())))
                .collect(Collectors.toList());

        List<Map<String, Object>> trendingDtos = trendingEntities.stream()
                .map(p -> toPostDto(p, userId, isAdmin, likedIds.contains(p.getId()), avatarMap.get(p.getUserId())))
                .collect(Collectors.toList());

        Map<String, Object> stats = new LinkedHashMap<>();
        stats.put("totalPosts", allPosts.size());
        stats.put("totalComments", discussionCommentRepository.count());
        stats.put("totalMembers", userRepository.count());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("posts", postDtos);
        res.put("totalCount", totalFiltered);
        res.put("page", safePage);
        res.put("size", safeSize);
        res.put("hasMore", toIdx < totalFiltered);
        res.put("categories", categories);
        res.put("categoryCounts", categoryCounts);
        res.put("selectedCategory", filterMine ? "MINE" : ((category != null && !category.isBlank()) ? category.trim() : "Tất cả"));
        res.put("likedPostIds", new ArrayList<>(likedIds));
        res.put("stats", stats);
        res.put("trendingPosts", trendingDtos);
        return ResponseEntity.ok(res);
    }

    private String normalizeCategoryKey(String raw) {
        if (raw == null) return "";
        return raw.replaceAll("^[^\\p{L}\\p{N}]+", "").trim().toLowerCase();
    }

    private Map<Long, String> loadUserAvatarMap(Collection<Long> userIds) {
        Map<Long, String> map = new HashMap<>();
        if (userIds == null || userIds.isEmpty()) return map;
        try {
            userRepository.findAllById(userIds).forEach(u -> {
                if (u.getId() != null && u.getAvatarUrl() != null && !u.getAvatarUrl().isBlank()) {
                    map.put(u.getId(), u.getAvatarUrl().trim());
                }
            });
        } catch (Exception ignored) {}
        return map;
    }

    @GetMapping("/community/posts/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> getCommunityPostDetail(
            @PathVariable("id") Long id,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        Optional<DiscussionPost> postOpt = discussionPostRepository.findById(id);
        if (postOpt.isEmpty()) {
            return WebApiHelper.notFound("Bài viết không tồn tại hoặc đã bị xóa!");
        }

        DiscussionPost post = postOpt.get();
        boolean isAdmin = WebApiHelper.isAdmin(session);
        if (Boolean.TRUE.equals(post.getIsHidden()) && !isAdmin && !userId.equals(post.getUserId())) {
            return WebApiHelper.notFound("Bài viết này đã bị ẩn!");
        }

        List<DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(id);
        if (post.getCommentCount() == null || post.getCommentCount() != comments.size()) {
            post.setCommentCount(comments.size());
            discussionPostRepository.save(post);
        }

        Set<Long> likedIds = getSessionLikedPostIds(session);
        boolean liked = likedIds.contains(id);

        Set<Long> detailAuthorIds = new HashSet<>();
        if (post.getUserId() != null) detailAuthorIds.add(post.getUserId());
        comments.forEach(c -> { if (c.getUserId() != null) detailAuthorIds.add(c.getUserId()); });
        Map<Long, String> avatarMap = loadUserAvatarMap(detailAuthorIds);

        List<Map<String, Object>> commentDtos = comments.stream()
                .map(c -> toCommentDto(c, userId, isAdmin, avatarMap.get(c.getUserId())))
                .collect(Collectors.toList());

        List<Map<String, Object>> relatedPosts = discussionPostRepository
                .findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc().stream()
                .filter(p -> p.getId() != null && !p.getId().equals(id))
                .filter(p -> post.getCategory() != null && p.getCategory() != null
                        && post.getCategory().trim().equalsIgnoreCase(p.getCategory().trim()))
                .limit(5)
                .map(p -> toPostDto(p, userId, isAdmin, likedIds.contains(p.getId()), avatarMap.get(p.getUserId())))
                .collect(Collectors.toList());

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("post", toPostDto(post, userId, isAdmin, liked, avatarMap.get(post.getUserId())));
        res.put("comments", commentDtos);
        res.put("relatedPosts", relatedPosts);
        res.put("liked", liked);
        boolean canModPost = WebApiHelper.isOwner(userId, post.getUserId());
        res.put("canEdit", canModPost);
        res.put("canDelete", canModPost);
        return ResponseEntity.ok(res);
    }

    @PostMapping("/community/posts")
    @Transactional
    public ResponseEntity<Map<String, Object>> createCommunityPost(
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) {
            return WebApiHelper.unauthorized();
        }

        String title = getString(body, "title");
        String content = getString(body, "content");
        String category = getString(body, "category");

        if (title == null || title.trim().length() < 3) {
            return WebApiHelper.badRequest("Tiêu đề bài viết phải có ít nhất 3 ký tự!");
        }
        if (content == null || content.trim().isEmpty()) {
            return WebApiHelper.badRequest("Nội dung bài viết không được để trống!");
        }

        String userFullName = session.getAttribute("userFullName") != null
                ? session.getAttribute("userFullName").toString() : "Học viên";
        String userRole = WebApiHelper.getUserRole(session);

        DiscussionPost post = new DiscussionPost();
        post.setUserId(userId);
        post.setAuthorName(userFullName);
        post.setAuthorRole(userRole != null ? userRole : "STUDENT");
        post.setTitle(title.trim());
        post.setContent(content.trim());
        post.setCategory((category != null && !category.isBlank()) ? category.trim() : "Microsoft Excel");
        post.setVoteCount(0);
        post.setCommentCount(0);
        post.setIsHidden(false);
        post.setIsPinned(false);
        post.setCreatedAt(LocalDateTime.now());
        post.setUpdatedAt(LocalDateTime.now());
        discussionPostRepository.save(post);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "post", toPostDto(post, userId, WebApiHelper.isAdmin(session), false),
                "message", "Đăng bài viết thảo luận thành công!"
        ));
    }

    @PutMapping("/community/posts/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateCommunityPost(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bài viết không tồn tại!");

        DiscussionPost post = opt.get();
        boolean isAdmin = WebApiHelper.isAdmin(session);
        if (!WebApiHelper.isOwner(userId, post.getUserId())) {
            return WebApiHelper.forbidden("Bạn chỉ có thể chỉnh sửa bài viết do chính mình tạo!");
        }

        String title = getString(body, "title");
        String content = getString(body, "content");
        String category = getString(body, "category");

        if (title == null || title.trim().length() < 3) {
            return WebApiHelper.badRequest("Tiêu đề bài viết phải có ít nhất 3 ký tự!");
        }
        if (content == null || content.trim().isEmpty()) {
            return WebApiHelper.badRequest("Nội dung bài viết không được để trống!");
        }

        post.setTitle(title.trim());
        post.setContent(content.trim());
        if (category != null && !category.isBlank()) {
            post.setCategory(category.trim());
        }
        post.setUpdatedAt(LocalDateTime.now());
        discussionPostRepository.save(post);

        boolean liked = getSessionLikedPostIds(session).contains(id);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "post", toPostDto(post, userId, isAdmin, liked),
                "message", "Cập nhật bài viết thành công!"
        ));
    }

    @DeleteMapping("/community/posts/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCommunityPost(
            @PathVariable("id") Long id,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bài viết không tồn tại hoặc đã bị xóa!");

        DiscussionPost post = opt.get();
        if (!WebApiHelper.isOwner(userId, post.getUserId())) {
            return WebApiHelper.forbidden("Bạn chỉ có thể xóa bài viết do chính mình tạo!");
        }

        List<DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(id);
        if (comments != null && !comments.isEmpty()) {
            discussionCommentRepository.deleteAll(comments);
        }
        discussionPostRepository.delete(post);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài viết thành công!"));
    }

    @PostMapping("/community/posts/{id}/like")
    @Transactional
    public ResponseEntity<Map<String, Object>> toggleLikePost(
            @PathVariable("id") Long id,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bài viết không tồn tại!");

        DiscussionPost post = opt.get();
        Set<Long> likedIds = getSessionLikedPostIds(session);
        int currentVotes = post.getVoteCount() != null ? post.getVoteCount() : 0;
        boolean liked;
        if (likedIds.contains(id)) {
            likedIds.remove(id);
            currentVotes = Math.max(0, currentVotes - 1);
            liked = false;
        } else {
            likedIds.add(id);
            currentVotes = currentVotes + 1;
            liked = true;
        }
        session.setAttribute(LIKED_POSTS_SESSION_KEY, likedIds);
        post.setVoteCount(currentVotes);
        discussionPostRepository.save(post);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "liked", liked,
                "likeCount", currentVotes,
                "voteCount", currentVotes
        ));
    }

    @PostMapping("/community/posts/{id}/comments")
    @Transactional
    public ResponseEntity<Map<String, Object>> addCommunityComment(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionPost> postOpt = discussionPostRepository.findById(id);
        if (postOpt.isEmpty()) return WebApiHelper.notFound("Bài viết không tồn tại!");

        String content = getString(body, "content");
        if (content == null || content.trim().isEmpty()) {
            return WebApiHelper.badRequest("Nội dung bình luận không được để trống!");
        }

        Long parentId = parseLong(body.get("parentId"));
        DiscussionComment parentComment = null;
        if (parentId != null) {
            Optional<DiscussionComment> parentOpt = discussionCommentRepository.findById(parentId);
            if (parentOpt.isEmpty() || !id.equals(parentOpt.get().getPostId())) {
                return WebApiHelper.badRequest("Bình luận gốc không hợp lệ hoặc không thuộc bài viết này!");
            }
            parentComment = parentOpt.get();
        }

        String userFullName = session.getAttribute("userFullName") != null
                ? session.getAttribute("userFullName").toString() : "Học viên";
        String userRole = WebApiHelper.getUserRole(session);

        DiscussionComment comment = new DiscussionComment();
        comment.setPostId(id);
        comment.setParentId(parentId);
        comment.setUserId(userId);
        comment.setAuthorName(userFullName);
        comment.setAuthorRole(userRole != null ? userRole : "STUDENT");
        comment.setContent(content.trim());
        comment.setCreatedAt(LocalDateTime.now());
        discussionCommentRepository.save(comment);

        DiscussionPost post = postOpt.get();
        long count = discussionCommentRepository.countByPostId(id);
        post.setCommentCount((int) count);
        discussionPostRepository.save(post);

        if (parentComment != null && parentComment.getUserId() != null && !parentComment.getUserId().equals(userId)) {
            notificationService.sendNotification(
                    parentComment.getUserId(),
                    "💬 " + userFullName + " đã trả lời bình luận của bạn",
                    content.trim().length() > 120 ? content.trim().substring(0, 120) + "..." : content.trim(),
                    "COMMUNITY_COMMENT",
                    "/community/post/" + id
            );
        } else if (post.getUserId() != null && !post.getUserId().equals(userId)) {
            notificationService.sendNotification(
                    post.getUserId(),
                    "💬 " + userFullName + " đã bình luận bài viết của bạn",
                    content.trim().length() > 120 ? content.trim().substring(0, 120) + "..." : content.trim(),
                    "COMMUNITY_COMMENT",
                    "/community/post/" + id
            );
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "comment", toCommentDto(comment, userId, WebApiHelper.isAdmin(session)),
                "commentCount", post.getCommentCount(),
                "message", "Đã đăng bình luận thành công!"
        ));
    }

    @PutMapping("/community/comments/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateCommunityComment(
            @PathVariable("id") Long id,
            @RequestBody Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionComment> opt = discussionCommentRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bình luận không tồn tại!");

        DiscussionComment comment = opt.get();
        boolean isAdmin = WebApiHelper.isAdmin(session);
        if (!WebApiHelper.isOwner(userId, comment.getUserId())) {
            return WebApiHelper.forbidden("Bạn chỉ có thể chỉnh sửa bình luận do chính mình tạo!");
        }

        String content = getString(body, "content");
        if (content == null || content.trim().isEmpty()) {
            return WebApiHelper.badRequest("Nội dung bình luận không được để trống!");
        }

        comment.setContent(content.trim());
        comment.setUpdatedAt(LocalDateTime.now());
        discussionCommentRepository.save(comment);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "comment", toCommentDto(comment, userId, isAdmin),
                "message", "Đã cập nhật bình luận thành công!"
        ));
    }

    @DeleteMapping("/community/comments/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteCommunityComment(
            @PathVariable("id") Long id,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionComment> opt = discussionCommentRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bình luận không tồn tại!");

        DiscussionComment comment = opt.get();
        if (!WebApiHelper.isOwner(userId, comment.getUserId())) {
            return WebApiHelper.forbidden("Bạn chỉ có thể xóa bình luận do chính mình tạo!");
        }

        Long postId = comment.getPostId();
        discussionCommentRepository.deleteByParentId(id);
        discussionCommentRepository.delete(comment);

        int newCount = 0;
        if (postId != null) {
            Optional<DiscussionPost> postOpt = discussionPostRepository.findById(postId);
            if (postOpt.isPresent()) {
                DiscussionPost post = postOpt.get();
                newCount = (int) discussionCommentRepository.countByPostId(postId);
                post.setCommentCount(newCount);
                discussionPostRepository.save(post);
            }
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "commentCount", newCount,
                "message", "Đã xóa bình luận!"
        ));
    }

    @PostMapping("/community/posts/{id}/pin")
    @Transactional
    public ResponseEntity<Map<String, Object>> togglePinPost(@PathVariable("id") Long id, HttpSession session) {
        ResponseEntity<Map<String, Object>> authErr = WebApiHelper.requireAdmin(session);
        if (authErr != null) {
            return authErr;
        }
        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bài viết không tồn tại!");
        DiscussionPost post = opt.get();
        boolean pinned = !Boolean.TRUE.equals(post.getIsPinned());
        post.setIsPinned(pinned);
        discussionPostRepository.save(post);
        return ResponseEntity.ok(Map.of("success", true, "isPinned", pinned, "message", pinned ? "Đã ghim bài viết!" : "Đã bỏ ghim bài viết!"));
    }

    @GetMapping("/community/my-posts")
    public ResponseEntity<Map<String, Object>> getMyCommunityPosts(
            @RequestParam(value = "search", required = false) String search,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Set<Long> likedIds = getSessionLikedPostIds(session);
        boolean isAdmin = WebApiHelper.isAdmin(session);
        String kw = search != null ? search.trim().toLowerCase() : "";

        List<Map<String, Object>> myPosts = discussionPostRepository.findAll().stream()
                .filter(p -> WebApiHelper.isOwner(userId, p.getUserId()))
                .filter(p -> kw.isEmpty()
                        || (p.getTitle() != null && p.getTitle().toLowerCase().contains(kw))
                        || (p.getContent() != null && p.getContent().toLowerCase().contains(kw)))
                .sorted((a, b) -> {
                    if (a.getCreatedAt() == null) return 1;
                    if (b.getCreatedAt() == null) return -1;
                    return b.getCreatedAt().compareTo(a.getCreatedAt());
                })
                .map(p -> toPostDto(p, userId, isAdmin, likedIds.contains(p.getId())))
                .collect(Collectors.toList());

        return ResponseEntity.ok(Map.of(
                "success", true,
                "posts", myPosts,
                "total", myPosts.size()
        ));
    }

    @PostMapping("/community/posts/{id}/report")
    @Transactional
    public ResponseEntity<Map<String, Object>> reportCommunityPost(
            @PathVariable("id") Long id,
            @RequestBody(required = false) Map<String, Object> body,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        Optional<DiscussionPost> opt = discussionPostRepository.findById(id);
        if (opt.isEmpty()) return WebApiHelper.notFound("Bài viết không tồn tại!");

        DiscussionPost post = opt.get();
        String reason = body != null ? getString(body, "reason") : null;
        post.setReportCount((post.getReportCount() != null ? post.getReportCount() : 0) + 1);
        if (reason != null && !reason.isBlank()) {
            post.setModerationReason("Báo cáo: " + reason.trim());
        }
        discussionPostRepository.save(post);
        return ResponseEntity.ok(Map.of(
                "success", true,
                "reportCount", post.getReportCount(),
                "message", "Đã gửi báo cáo vi phạm tới Quản trị viên. Cảm ơn bạn đã đóng góp!"
        ));
    }

    // ==================== DTO MAPPERS & HELPERS ====================

    private Map<String, Object> toClassroomDto(OnlineClassroom c, HttpSession session) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", c.getId());
        m.put("title", c.getTitle());
        m.put("description", c.getDescription());
        m.put("subject", c.getSubject());
        boolean isPrivate = isPrivateClassroom(c);
        boolean canBypass = canModifyClassroom(c, session);
        Long viewerUserId = WebApiHelper.getUserId(session);
        List<ClassroomAttendance> viewerAtts = viewerUserId != null
                ? classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(c.getId())
                : Collections.emptyList();
        boolean isApprovedMember = viewerUserId != null && viewerAtts.stream()
                .anyMatch(a -> viewerUserId.equals(a.getUserId()) && !"PENDING".equalsIgnoreCase(a.getApprovalStatus()));
        boolean hasPendingRequest = viewerUserId != null && viewerAtts.stream()
                .anyMatch(a -> viewerUserId.equals(a.getUserId()) && "PENDING".equalsIgnoreCase(a.getApprovalStatus()));
        boolean canEnter = !isPrivate || canBypass || isApprovedMember;

        m.put("platform", c.getPlatform());
        m.put("meetingUrl", canEnter ? c.getMeetingUrl() : null);
        m.put("meetingCode", null);
        m.put("hasMeetingCode", false);
        m.put("isPrivate", isPrivate);
        m.put("accessType", isPrivate ? "PRIVATE" : "PUBLIC");
        m.put("requireApproval", isPrivate);
        m.put("canBypassCode", canBypass);
        m.put("canEnter", canEnter);
        m.put("pendingRequest", hasPendingRequest);
        m.put("isApprovedMember", isApprovedMember);
        m.put("instructorName", c.getInstructorName());
        m.put("createdByUserId", c.getCreatedByUserId());
        m.put("courseId", c.getCourseId());
        m.put("courseTitle", c.getCourseTitle());
        m.put("recordingUrl", c.getRecordingUrl());
        m.put("materialsUrl", c.getMaterialsUrl());
        m.put("thumbnailUrl", c.getThumbnailUrl());
        m.put("scheduleText", c.getScheduleText());
        m.put("startTime", c.getStartTime());
        m.put("endTime", c.getEndTime());
        m.put("status", c.getStatus());
        m.put("maxParticipants", c.getMaxParticipants());
        m.put("isActive", c.getIsActive());
        m.put("isLocked", Boolean.TRUE.equals(c.getIsLocked()));
        m.put("rating", c.getRating());
        m.put("ratingCount", c.getRatingCount());
        m.put("attendeeCount", c.getAttendeeCount());
        m.put("questionCount", c.getQuestionCount());
        m.put("materialCount", c.getMaterialCount());
        m.put("assignmentCount", c.getAssignmentCount());
        m.put("isAttended", isApprovedMember);
        m.put("isEnrolled", Boolean.TRUE.equals(c.getIsEnrolled()));
        m.put("createdAt", c.getCreatedAt());
        m.put("googleCalendarLink", c.getGoogleCalendarLink());
        m.put("isAudioRecording", c.isAudioRecording());
        m.put("isDirectVideoFile", c.isDirectVideoFile());
        m.put("embeddedRecordingUrl", c.getEmbeddedRecordingUrl());
        m.put("canModify", canModifyClassroom(c, session));
        return m;
    }

    private Map<String, Object> toMaterialDto(ClassroomMaterial mat) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", mat.getId());
        m.put("classroomId", mat.getClassroomId());
        m.put("title", mat.getTitle());
        m.put("description", mat.getDescription());
        m.put("fileUrl", mat.getFileUrl());
        m.put("fileName", mat.getFileName());
        m.put("fileType", mat.getFileType());
        m.put("fileSize", mat.getFileSize());
        m.put("formattedSize", mat.getFormattedSize());
        m.put("uploadedBy", mat.getUploadedBy());
        m.put("createdAt", mat.getCreatedAt());
        return m;
    }

    private Map<String, Object> toAssignmentDto(ClassroomAssignment a, long submissionCount, ClassroomSubmission mySub, List<Map<String, Object>> submissions) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("classroomId", a.getClassroomId());
        m.put("title", a.getTitle());
        m.put("description", a.getDescription());
        m.put("assignmentType", a.getAssignmentType());
        m.put("attachmentUrl", a.getAttachmentUrl());
        m.put("attachmentName", a.getAttachmentName());
        m.put("examId", a.getExamId());
        m.put("dueDate", a.getDueDate());
        m.put("maxScore", a.getMaxScore());
        m.put("createdBy", a.getCreatedBy());
        m.put("createdAt", a.getCreatedAt());
        m.put("isOverdue", a.isOverdue());
        m.put("submissionCount", submissionCount);
        m.put("mySubmission", mySub != null ? toSubmissionDto(mySub) : null);
        if (submissions != null) {
            m.put("submissions", submissions);
        }
        return m;
    }

    private Map<String, Object> toSubmissionDto(ClassroomSubmission s) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("assignmentId", s.getAssignmentId());
        m.put("classroomId", s.getClassroomId());
        m.put("userId", s.getUserId());
        m.put("userName", s.getUserName());
        m.put("userFullName", s.getUserFullName());
        m.put("submissionUrl", s.getSubmissionUrl());
        m.put("fileName", s.getFileName());
        m.put("note", s.getNote());
        m.put("score", s.getScore());
        m.put("feedback", s.getFeedback());
        m.put("gradedBy", s.getGradedBy());
        m.put("status", s.getStatus());
        m.put("submittedAt", s.getSubmittedAt());
        m.put("gradedAt", s.getGradedAt());
        return m;
    }

    private Map<String, Object> toQuestionDto(ClassroomQuestion q, List<ClassroomQuestion> replies) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", q.getId());
        m.put("classroomId", q.getClassroomId());
        m.put("parentId", q.getParentId());
        m.put("userId", q.getUserId());
        m.put("userName", q.getUserName());
        m.put("userFullName", q.getUserFullName());
        m.put("userRole", q.getUserRole());
        m.put("content", q.getContent());
        m.put("reply", q.getReply());
        m.put("repliedBy", q.getRepliedBy());
        m.put("repliedAt", q.getRepliedAt());
        m.put("reactionsData", q.getReactionsData());
        m.put("createdAt", q.getCreatedAt());
        List<Map<String, Object>> replyDtos = replies != null
                ? replies.stream().map(r -> toQuestionDto(r, Collections.emptyList())).collect(Collectors.toList())
                : Collections.emptyList();
        m.put("replies", replyDtos);
        return m;
    }

    private Map<String, Object> toAttendanceDto(ClassroomAttendance a) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", a.getId());
        m.put("classroomId", a.getClassroomId());
        m.put("userId", a.getUserId());
        m.put("userName", a.getUserName());
        m.put("userFullName", a.getUserFullName());
        m.put("userEmail", a.getUserEmail());
        m.put("joinedAt", a.getJoinedAt());
        return m;
    }

    private Map<String, Object> toFeedbackDto(ClassroomFeedback f) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", f.getId());
        m.put("classroomId", f.getClassroomId());
        m.put("userId", f.getUserId());
        m.put("userName", f.getUserName());
        m.put("userFullName", f.getUserFullName());
        m.put("rating", f.getRating());
        m.put("comment", f.getComment());
        m.put("createdAt", f.getCreatedAt());
        return m;
    }

    private Map<String, Object> toPostDto(DiscussionPost p, Long currentUserId, boolean isAdmin, boolean liked) {
        return toPostDto(p, currentUserId, isAdmin, liked, null);
    }

    private Map<String, Object> toPostDto(DiscussionPost p, Long currentUserId, boolean isAdmin, boolean liked, String authorAvatar) {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean isOwner = WebApiHelper.isOwner(currentUserId, p.getUserId());
        m.put("id", p.getId());
        m.put("title", p.getTitle());
        m.put("content", p.getContent());
        m.put("category", p.getCategory() != null ? p.getCategory() : "Microsoft Excel");
        m.put("userId", p.getUserId());
        m.put("authorId", p.getUserId());
        m.put("authorName", p.getAuthorName() != null ? p.getAuthorName() : "Học viên");
        m.put("authorRole", p.getAuthorRole() != null ? p.getAuthorRole() : "STUDENT");
        m.put("authorAvatar", authorAvatar);
        m.put("voteCount", p.getVoteCount() != null ? p.getVoteCount() : 0);
        m.put("likeCount", p.getVoteCount() != null ? p.getVoteCount() : 0);
        m.put("commentCount", p.getCommentCount() != null ? p.getCommentCount() : 0);
        m.put("isHidden", Boolean.TRUE.equals(p.getIsHidden()));
        m.put("isPinned", Boolean.TRUE.equals(p.getIsPinned()));
        m.put("createdAt", p.getCreatedAt());
        m.put("updatedAt", p.getUpdatedAt());
        m.put("liked", liked);
        m.put("canEdit", isOwner);
        m.put("canDelete", isOwner);
        return m;
    }

    private Map<String, Object> toCommentDto(DiscussionComment c, Long currentUserId, boolean isAdmin) {
        return toCommentDto(c, currentUserId, isAdmin, null);
    }

    private Map<String, Object> toCommentDto(DiscussionComment c, Long currentUserId, boolean isAdmin, String authorAvatar) {
        Map<String, Object> m = new LinkedHashMap<>();
        boolean isOwner = WebApiHelper.isOwner(currentUserId, c.getUserId());
        m.put("id", c.getId());
        m.put("postId", c.getPostId());
        m.put("parentId", c.getParentId());
        m.put("userId", c.getUserId());
        m.put("authorId", c.getUserId());
        m.put("authorName", c.getAuthorName() != null ? c.getAuthorName() : "Học viên");
        m.put("authorRole", c.getAuthorRole() != null ? c.getAuthorRole() : "STUDENT");
        m.put("authorAvatar", authorAvatar);
        m.put("content", c.getContent());
        m.put("createdAt", c.getCreatedAt());
        m.put("updatedAt", c.getUpdatedAt());
        m.put("canEdit", isOwner);
        m.put("canDelete", isOwner);
        return m;
    }

    @SuppressWarnings("unchecked")
    private Set<Long> getSessionLikedPostIds(HttpSession session) {
        Object attr = session.getAttribute(LIKED_POSTS_SESSION_KEY);
        if (attr instanceof Set) {
            return (Set<Long>) attr;
        }
        Set<Long> set = new HashSet<>();
        session.setAttribute(LIKED_POSTS_SESSION_KEY, set);
        return set;
    }

    private void populateTaxonomyMap(Map<String, Object> res, HttpSession session) {
        List<Map<String, Object>> categories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                .map(WebApiHelper::toCategoryDto)
                .collect(Collectors.toList());
        List<Map<String, Object>> tags = tagRepository.findAll().stream()
                .map(WebApiHelper::toTagDto)
                .collect(Collectors.toList());
        List<User> instructorEntities = getActiveInstructors();
        List<Map<String, Object>> instructors = instructorEntities.stream()
                .map(WebApiHelper::toUserDto)
                .collect(Collectors.toList());
        List<Map<String, Object>> courses = courseRepository.findByIsActiveTrueOrderByIdDesc().stream()
                .map(WebApiHelper::toCourseDto)
                .collect(Collectors.toList());

        String sessionFullName = session.getAttribute("userFullName") != null
                ? session.getAttribute("userFullName").toString() : null;
        String defaultInstructor = resolveValidInstructorName(sessionFullName);
        if (defaultInstructor == null && !instructorEntities.isEmpty()) {
            User first = instructorEntities.get(0);
            defaultInstructor = (first.getFullName() != null && !first.getFullName().isBlank())
                    ? first.getFullName().trim() : first.getUserName();
        }

        res.put("categories", categories);
        res.put("tags", tags);
        res.put("instructors", instructors);
        res.put("courses", courses);
        res.put("defaultInstructor", defaultInstructor != null ? defaultInstructor : "");
    }

    private void recordAttendanceIfAbsent(Long classroomId, Long userId, HttpSession session) {
        if (userId == null) {
            return;
        }
        List<ClassroomAttendance> existingList = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(classroomId);
        for (ClassroomAttendance existing : existingList) {
            if (userId.equals(existing.getUserId())) {
                if ("PENDING".equalsIgnoreCase(existing.getApprovalStatus())) {
                    existing.setApprovalStatus("APPROVED");
                    existing.setJoinedAt(LocalDateTime.now());
                    classroomAttendanceRepository.saveAndFlush(existing);
                }
                return;
            }
        }
        User user = userRepository.findById(userId).orElse(null);
        String fullName = resolveUserDisplayName(user, session);
        ClassroomAttendance att = ClassroomAttendance.builder()
                .classroomId(classroomId)
                .userId(userId)
                .userName(user != null ? user.getUserName() : "student")
                .userFullName(fullName)
                .userEmail(user != null ? user.getEmail() : "")
                .joinedAt(LocalDateTime.now())
                .approvalStatus("APPROVED")
                .build();
        classroomAttendanceRepository.saveAndFlush(att);
    }

    private int sendBroadcastToClassroom(OnlineClassroom c, String message) {
        Set<Long> recipientUserIds = new HashSet<>();
        if (c.getCourseId() != null) {
            List<Enrollment> enrollments = enrollmentRepository.findByCourseId(c.getCourseId());
            for (Enrollment en : enrollments) {
                if (en.getUserId() != null) recipientUserIds.add(en.getUserId());
            }
        }
        List<ClassroomAttendance> attendances = classroomAttendanceRepository.findByClassroomIdOrderByJoinedAtDesc(c.getId());
        for (ClassroomAttendance att : attendances) {
            if (att.getUserId() != null) recipientUserIds.add(att.getUserId());
        }
        String title = "📢 Thông báo từ lớp: " + c.getTitle();
        int sentCount = 0;
        for (Long uid : recipientUserIds) {
            notificationService.sendNotification(uid, title, message, "CLASSROOM_BROADCAST", "/classrooms/" + c.getId());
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
                                message,
                                "/classrooms/" + c.getId()
                        );
                    }
                });
            }
            sentCount++;
        }
        return sentCount;
    }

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
        if (requestedName == null || requestedName.trim().isEmpty()) return null;
        String target = requestedName.trim();
        for (User u : getActiveInstructors()) {
            String fullName = (u.getFullName() != null && !u.getFullName().trim().isEmpty())
                    ? u.getFullName().trim() : u.getUserName();
            if (target.equalsIgnoreCase(fullName) || (u.getUserName() != null && target.equalsIgnoreCase(u.getUserName().trim()))) {
                return fullName;
            }
        }
        return null;
    }

    private String resolveValidSubject(String requestedSubject) {
        if (requestedSubject == null || requestedSubject.trim().isEmpty()) return null;
        String target = requestedSubject.trim();
        for (Category c : categoryRepository.findAllByOrderByDisplayOrderAsc()) {
            if (!Boolean.FALSE.equals(c.getIsActive()) && c.getName() != null && target.equalsIgnoreCase(c.getName().trim())) {
                return c.getName().trim();
            }
        }
        for (Tag t : tagRepository.findAll()) {
            if (t.getName() != null && target.equalsIgnoreCase(t.getName().trim())) {
                return t.getName().trim();
            }
        }
        return null;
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
        List<Long> enrolledCourseIds = Collections.emptyList();
        if (userId != null) {
            try {
                enrolledCourseIds = enrollmentRepository.findByUserId(userId).stream()
                        .map(Enrollment::getCourseId)
                        .filter(Objects::nonNull)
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
                c.setIsEnrolled(c.getCourseId() != null && enrolledCourseIds.contains(c.getCourseId()));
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
        DateTimeFormatter timeFmt = DateTimeFormatter.ofPattern("HH:mm dd/MM/yyyy");
        for (OnlineClassroom oc : instructorClasses) {
            if (start.isBefore(oc.getEndTime()) && end.isAfter(oc.getStartTime())) {
                return "Giảng viên " + instructorName + " đã có lớp \"" + oc.getTitle()
                        + "\" diễn ra từ " + oc.getStartTime().format(timeFmt)
                        + " đến " + oc.getEndTime().format(timeFmt) + "!";
            }
        }
        return null;
    }

    private boolean canModifyClassroom(OnlineClassroom classroom, HttpSession session) {
        if (classroom == null || session == null) return false;
        return WebApiHelper.canModifyInstructorResource(session, classroom.getCreatedByUserId());
    }

    private String storeClassroomFile(MultipartFile file, String subFolder) throws Exception {
        String orig = file.getOriginalFilename();
        String safeName = (orig != null ? orig.replaceAll("[^a-zA-Z0-9._-]", "_") : "file.bin");
        String lowerName = safeName.toLowerCase();
        for (String blocked : List.of(".html", ".htm", ".svg", ".js", ".mjs", ".jsp", ".jspx", ".php", ".asp", ".aspx", ".exe", ".bat", ".cmd", ".ps1", ".sh", ".vbs")) {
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

    private boolean isValidMeetingUrl(String rawUrl) {
        if (rawUrl == null || rawUrl.trim().isEmpty()) return false;
        String lower = rawUrl.trim().toLowerCase();
        return (lower.contains("meet.google.com/") || lower.contains("teams.microsoft.com/") || lower.contains("teams.live.com/"))
                && lower.length() <= 500;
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
            if ("MS_TEAMS".equals(p) || "TEAMS".equals(p) || "MICROSOFT_TEAMS".equals(p)) return "MS_TEAMS";
            if ("GOOGLE_MEET".equals(p) || "MEET".equals(p)) return "GOOGLE_MEET";
        }
        if (url != null && (url.toLowerCase().contains("teams.microsoft.com") || url.toLowerCase().contains("teams.live.com"))) {
            return "MS_TEAMS";
        }
        return "GOOGLE_MEET";
    }

    private String normalizeStatus(String status) {
        if (status == null) return "LIVE";
        String s = status.trim().toUpperCase();
        if ("UPCOMING".equals(s) || "ENDED".equals(s)) return s;
        return "LIVE";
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
        return "UPCOMING".equalsIgnoreCase(status) ? "Sắp diễn ra theo lịch" : "Đang diễn ra trực tuyến";
    }

    private String resolveUserDisplayName(User user, HttpSession session) {
        if (user != null && user.getFullName() != null && !user.getFullName().isBlank()) {
            return user.getFullName().trim();
        }
        if (session.getAttribute("userFullName") != null) {
            return session.getAttribute("userFullName").toString();
        }
        return user != null && user.getUserName() != null ? user.getUserName() : "Học viên";
    }

    private LocalDateTime parseDateTime(String raw) {
        if (raw == null || raw.trim().isEmpty()) return null;
        try {
            return LocalDateTime.parse(raw.trim());
        } catch (Exception ignored) {
            return null;
        }
    }

    private String getString(Map<String, Object> body, String key) {
        if (body == null || !body.containsKey(key) || body.get(key) == null) return null;
        return body.get(key).toString();
    }

    private Long parseLong(Object val) {
        if (val == null) return null;
        if (val instanceof Number) return ((Number) val).longValue();
        String s = val.toString().trim();
        if (s.isEmpty()) return null;
        try {
            return Long.parseLong(s);
        } catch (NumberFormatException e) {
            return null;
        }
    }

    private Integer parseInt(Object val, int defaultValue) {
        if (val == null) return defaultValue;
        if (val instanceof Number) return ((Number) val).intValue();
        try {
            return Integer.parseInt(val.toString().trim());
        } catch (NumberFormatException e) {
            return defaultValue;
        }
    }

    private Double parseDouble(Object val) {
        if (val == null) return null;
        if (val instanceof Number) return ((Number) val).doubleValue();
        try {
            return Double.parseDouble(val.toString().trim());
        } catch (NumberFormatException e) {
            return null;
        }
    }
}
