package com.ngoquanghieu.itlearning.common.controller;

import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.*;

import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.notification.entity.Notification;

@RestController
@RequestMapping("/api/web")
public class WebBootstrapApiController {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TagRepository tagRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @GetMapping("/me")
    public ResponseEntity<Map<String, Object>> getCurrentSession(HttpSession session) {
        Map<String, Object> res = new LinkedHashMap<>();

        Map<String, Object> global = new LinkedHashMap<>();
        try {
            List<Map<String, Object>> categories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                    .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                    .map(WebApiHelper::toCategoryDto)
                    .collect(Collectors.toList());
            List<Map<String, Object>> tags = tagRepository.findAll().stream()
                    .map(WebApiHelper::toTagDto)
                    .collect(Collectors.toList());
            List<Map<String, Object>> instructors = userRepository.findAll().stream()
                    .filter(u -> !Boolean.FALSE.equals(u.getIsActive()) &&
                            ("INSTRUCTOR".equalsIgnoreCase(u.getRole()) || "ADMIN".equalsIgnoreCase(u.getRole())))
                    .map(WebApiHelper::toUserDto)
                    .collect(Collectors.toList());
            global.put("categories", categories);
            global.put("tags", tags);
            global.put("instructors", instructors);
        } catch (Exception ignored) {}
        res.put("global", global);

        Long userId = WebApiHelper.getUserId(session);
        if (userId != null) {
            Optional<User> opt = userRepository.findById(userId);
            if (opt.isPresent() && !Boolean.FALSE.equals(opt.get().getIsActive())) {
                User user = opt.get();
                WebApiHelper.establishUserSession(user, session);
                res.put("authenticated", true);
                res.put("user", WebApiHelper.toUserDto(user));
                res.put("unreadNotifications", notificationService.getUnreadCount(userId));
                return ResponseEntity.ok(res);
            } else {
                session.invalidate();
            }
        }

        res.put("authenticated", false);
        res.put("user", null);
        res.put("unreadNotifications", 0);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/search")
    public ResponseEntity<Map<String, Object>> globalSearch(@RequestParam(defaultValue = "") String q) {
        String keyword = q.trim().toLowerCase();
        Map<String, Object> res = new LinkedHashMap<>();
        if (keyword.isEmpty()) {
            res.put("courses", List.of());
            res.put("lessons", List.of());
            return ResponseEntity.ok(res);
        }

        List<Course> allCourses = courseRepository.findAll();
        Map<Long, String> courseTitles = allCourses.stream()
                .collect(Collectors.toMap(Course::getId, Course::getTitle, (a, b) -> a));

        List<Map<String, Object>> courses = allCourses.stream()
                .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                .filter(c -> (c.getTitle() != null && c.getTitle().toLowerCase().contains(keyword))
                        || (c.getDescription() != null && c.getDescription().toLowerCase().contains(keyword))
                        || (c.getCategory() != null && c.getCategory().toLowerCase().contains(keyword)))
                .limit(8)
                .map(WebApiHelper::toCourseDto)
                .collect(Collectors.toList());

        List<Map<String, Object>> lessons = lessonRepository.findAll().stream()
                .filter(l -> l.getTitle() != null && l.getTitle().toLowerCase().contains(keyword))
                .limit(8)
                .map(l -> {
                    Map<String, Object> m = new LinkedHashMap<>();
                    m.put("id", l.getId());
                    m.put("title", l.getTitle());
                    m.put("courseId", l.getCourseId());
                    m.put("courseTitle", courseTitles.getOrDefault(l.getCourseId(), ""));
                    return m;
                })
                .collect(Collectors.toList());

        res.put("courses", courses);
        res.put("lessons", lessons);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/notifications")
    public ResponseEntity<Map<String, Object>> getNotifications(
            @RequestParam(defaultValue = "false") boolean limitHeader,
            HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();

        List<Notification> list = notificationService.getUserNotifications(userId);
        if (limitHeader && list.size() > 8) {
            list = list.subList(0, 8);
        }
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("unreadCount", notificationService.getUnreadCount(userId));
        res.put("notifications", list.stream().map(WebApiHelper::toNotificationDto).collect(Collectors.toList()));
        return ResponseEntity.ok(res);
    }

    @PostMapping("/notifications/{id}/read")
    public ResponseEntity<Map<String, Object>> markNotificationRead(@PathVariable Long id, HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        notificationService.markAsRead(id, userId);
        return ResponseEntity.ok(Map.of("success", true, "unreadCount", notificationService.getUnreadCount(userId)));
    }

    @PostMapping("/notifications/read-all")
    public ResponseEntity<Map<String, Object>> markAllNotificationsRead(HttpSession session) {
        Long userId = WebApiHelper.getUserId(session);
        if (userId == null) return WebApiHelper.unauthorized();
        notificationService.markAllAsRead(userId);
        return ResponseEntity.ok(Map.of("success", true, "unreadCount", 0));
    }
}
