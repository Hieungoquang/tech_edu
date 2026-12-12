package com.ngoquanghieu.itlearning.course.controller;

import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonComment;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.course.repository.LessonCommentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.bind.annotation.*;

import java.time.Duration;
import java.time.LocalDateTime;
import java.time.format.DateTimeFormatter;
import java.util.*;

@RestController
@RequestMapping("/api/lesson-comments")
public class LessonCommentApiController {

    @Autowired
    private LessonCommentRepository lessonCommentRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private com.ngoquanghieu.itlearning.gamification.service.GamificationService gamificationService;

    // Helper: format relative time
    private String formatRelativeTime(LocalDateTime dateTime) {
        if (dateTime == null) return "";
        Duration duration = Duration.between(dateTime, LocalDateTime.now());
        long seconds = Math.max(0, duration.getSeconds());
        if (seconds < 60) {
            return "Vừa xong";
        }
        long minutes = duration.toMinutes();
        if (minutes < 60) {
            return minutes + " phút trước";
        }
        long hours = duration.toHours();
        if (hours < 24) {
            return hours + " giờ trước";
        }
        long days = duration.toDays();
        if (days < 7) {
            return days + " ngày trước";
        }
        return dateTime.format(DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm"));
    }

    private Map<String, Object> mapCommentToDto(LessonComment comment, Long currentUserId, String currentUserRole) {
        Map<String, Object> map = new HashMap<>();
        map.put("id", comment.getId());
        map.put("lessonId", comment.getLessonId());
        map.put("userId", comment.getUserId());
        map.put("authorId", comment.getUserId());
        map.put("authorName", comment.getAuthorName() != null ? comment.getAuthorName() : "Người dùng");
        map.put("authorAvatar", comment.getAuthorAvatar());
        map.put("authorRole", comment.getAuthorRole() != null ? comment.getAuthorRole() : "STUDENT");
        map.put("parentId", comment.getParentId());
        map.put("content", comment.getContent());
        map.put("likesCount", comment.getLikesCount() != null ? comment.getLikesCount() : 0);
        map.put("createdAt", comment.getCreatedAt() != null ? comment.getCreatedAt().toString() : "");
        map.put("timeAgo", formatRelativeTime(comment.getCreatedAt()));

        // Check if liked by current user
        boolean isLiked = false;
        if (currentUserId != null && comment.getLikedUserIds() != null) {
            isLiked = comment.getLikedUserIds().contains("," + currentUserId + ",");
        }
        map.put("isLiked", isLiked);

        // Strict ownership-based permission: ONLY comment author can edit; author or ADMIN (moderation) can remove
        boolean isAuthor = currentUserId != null && comment.getUserId() != null && comment.getUserId().equals(currentUserId);
        boolean isAdmin = "ADMIN".equalsIgnoreCase(currentUserRole);
        map.put("canEdit", isAuthor);
        map.put("canDelete", isAuthor || isAdmin);

        return map;
    }

    // GET /api/lesson-comments/lesson/{lessonId}
    @GetMapping("/lesson/{lessonId}")
    public ResponseEntity<Map<String, Object>> getLessonComments(
            @PathVariable("lessonId") Long lessonId,
            HttpSession session) {
        Map<String, Object> response = new HashMap<>();
        Long currentUserId = (Long) session.getAttribute("userId");
        String currentUserRole = (String) session.getAttribute("userRole");

        // Top-level comments
        List<LessonComment> parentComments = lessonCommentRepository.findByLessonIdAndParentIdIsNullOrderByCreatedAtDesc(lessonId);
        // All child comments for this lesson
        List<LessonComment> childComments = lessonCommentRepository.findByLessonIdAndParentIdIsNotNullOrderByCreatedAtAsc(lessonId);

        // Group child comments by parentId
        Map<Long, List<Map<String, Object>>> repliesByParent = new HashMap<>();
        for (LessonComment child : childComments) {
            if (child.getParentId() != null) {
                repliesByParent.computeIfAbsent(child.getParentId(), k -> new ArrayList<>())
                        .add(mapCommentToDto(child, currentUserId, currentUserRole));
            }
        }

        List<Map<String, Object>> commentDtos = new ArrayList<>();
        int totalCommentsCount = parentComments.size() + childComments.size();

        for (LessonComment parent : parentComments) {
            Map<String, Object> parentDto = mapCommentToDto(parent, currentUserId, currentUserRole);
            List<Map<String, Object>> replies = repliesByParent.getOrDefault(parent.getId(), Collections.emptyList());
            parentDto.put("replies", replies);
            parentDto.put("repliesCount", replies.size());
            commentDtos.add(parentDto);
        }

        response.put("success", true);
        response.put("totalCount", totalCommentsCount);
        response.put("comments", commentDtos);

        // Current logged-in user info
        if (currentUserId != null) {
            Map<String, Object> userInfo = new HashMap<>();
            userInfo.put("id", currentUserId);
            userInfo.put("name", session.getAttribute("userFullName") != null ? session.getAttribute("userFullName") : session.getAttribute("userName"));
            userInfo.put("avatar", session.getAttribute("userAvatar"));
            userInfo.put("role", currentUserRole != null ? currentUserRole : "STUDENT");
            response.put("currentUser", userInfo);
        } else {
            response.put("currentUser", null);
        }

        return ResponseEntity.ok(response);
    }

    public static class PostCommentRequest {
        private String content;
        private Long parentId;

        public String getContent() { return content; }
        public void setContent(String content) { this.content = content; }
        public Long getParentId() { return parentId; }
        public void setParentId(Long parentId) { this.parentId = parentId; }
    }

    // POST /api/lesson-comments/lesson/{lessonId}
    @PostMapping("/lesson/{lessonId}")
    public ResponseEntity<Map<String, Object>> postComment(
            @PathVariable("lessonId") Long lessonId,
            @RequestBody PostCommentRequest request,
            HttpSession session) {
        Map<String, Object> response = new HashMap<>();
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            response.put("success", false);
            response.put("message", "Vui lòng đăng nhập để gửi bình luận");
            return ResponseEntity.status(401).body(response);
        }

        String content = request != null && request.getContent() != null ? request.getContent().trim() : "";
        if (content.isEmpty()) {
            response.put("success", false);
            response.put("message", "Nội dung bình luận không được để trống");
            return ResponseEntity.badRequest().body(response);
        }

        Optional<Lesson> lessonOpt = lessonRepository.findById(lessonId);
        if (lessonOpt.isEmpty()) {
            response.put("success", false);
            response.put("message", "Bài học không tồn tại");
            return ResponseEntity.status(404).body(response);
        }
        Lesson lesson = lessonOpt.get();

        if (request.getParentId() != null) {
            Optional<LessonComment> parentOpt = lessonCommentRepository.findById(request.getParentId());
            if (parentOpt.isEmpty() || !lessonId.equals(parentOpt.get().getLessonId())) {
                response.put("success", false);
                response.put("message", "Bình luận gốc không hợp lệ hoặc không thuộc bài học này");
                return ResponseEntity.badRequest().body(response);
            }
        }

        // Fetch fresh user details
        Optional<User> userOpt = userRepository.findById(currentUserId);
        String authorName = (String) session.getAttribute("userFullName");
        String authorAvatar = (String) session.getAttribute("userAvatar");
        String authorRole = (String) session.getAttribute("userRole");

        if (userOpt.isPresent()) {
            User user = userOpt.get();
            if (user.getFullName() != null && !user.getFullName().trim().isEmpty()) {
                authorName = user.getFullName().trim();
            } else if (user.getUserName() != null) {
                authorName = user.getUserName();
            }
            if (user.getAvatarUrl() != null && !user.getAvatarUrl().trim().isEmpty()) {
                authorAvatar = user.getAvatarUrl().trim();
            }
            if (user.getRole() != null) {
                authorRole = user.getRole().toUpperCase();
            }
        }

        if (authorName == null || authorName.trim().isEmpty()) {
            authorName = "Học viên";
        }
        if (authorRole == null || authorRole.trim().isEmpty()) {
            authorRole = "STUDENT";
        }

        LessonComment comment = new LessonComment();
        comment.setLessonId(lessonId);
        comment.setUserId(currentUserId);
        comment.setAuthorName(authorName);
        comment.setAuthorAvatar(authorAvatar);
        comment.setAuthorRole(authorRole);
        comment.setContent(content);
        comment.setParentId(request.getParentId());
        comment.setLikesCount(0);
        comment.setLikedUserIds("");
        comment.setCreatedAt(LocalDateTime.now());

        LessonComment saved = lessonCommentRepository.save(comment);

        // Trigger gamification (badge for first comment)
        try {
            gamificationService.onCommentPosted(currentUserId);
        } catch (Exception ignored) {}

        // Notify parent comment's author if it's a reply
        if (request.getParentId() != null) {
            final String finalAuthorName = authorName;
            lessonCommentRepository.findById(request.getParentId()).ifPresent(parentComment -> {
                if (parentComment.getUserId() != null && !parentComment.getUserId().equals(currentUserId)) {
                    String title = finalAuthorName + " đã trả lời bình luận của bạn";
                    String preview = content.length() > 60 ? content.substring(0, 60) + "..." : content;
                    String linkUrl = "/courses/lesson?courseId=" + lesson.getCourseId() + "&lessonId=" + lesson.getId();
                    notificationService.sendNotification(parentComment.getUserId(), title, preview, "COMMENT_REPLY", linkUrl);
                }
            });
        }

        Map<String, Object> commentDto = mapCommentToDto(saved, currentUserId, authorRole);
        commentDto.put("replies", Collections.emptyList());
        commentDto.put("repliesCount", 0);

        response.put("success", true);
        response.put("message", "Đã gửi bình luận thành công");
        response.put("comment", commentDto);
        return ResponseEntity.ok(response);
    }

    // POST /api/lesson-comments/{commentId}/like
    @PostMapping("/{commentId}/like")
    public ResponseEntity<Map<String, Object>> toggleLike(
            @PathVariable("commentId") Long commentId,
            HttpSession session) {
        Map<String, Object> response = new HashMap<>();
        Long currentUserId = (Long) session.getAttribute("userId");
        if (currentUserId == null) {
            response.put("success", false);
            response.put("message", "Vui lòng đăng nhập để thích bình luận");
            return ResponseEntity.status(401).body(response);
        }

        Optional<LessonComment> commentOpt = lessonCommentRepository.findById(commentId);
        if (commentOpt.isEmpty()) {
            response.put("success", false);
            response.put("message", "Bình luận không tồn tại");
            return ResponseEntity.badRequest().body(response);
        }

        LessonComment comment = commentOpt.get();
        String likedIds = comment.getLikedUserIds() != null ? comment.getLikedUserIds() : "";
        String userToken = "," + currentUserId + ",";

        boolean isLiked;
        if (likedIds.contains(userToken)) {
            // Unlike
            likedIds = likedIds.replace(userToken, ",");
            if (",".equals(likedIds)) likedIds = "";
            int newCount = Math.max(0, (comment.getLikesCount() != null ? comment.getLikesCount() : 1) - 1);
            comment.setLikesCount(newCount);
            isLiked = false;
        } else {
            // Like
            if (likedIds.isEmpty()) {
                likedIds = "," + currentUserId + ",";
            } else {
                likedIds += currentUserId + ",";
            }
            int newCount = (comment.getLikesCount() != null ? comment.getLikesCount() : 0) + 1;
            comment.setLikesCount(newCount);
            isLiked = true;
        }

        comment.setLikedUserIds(likedIds);
        lessonCommentRepository.save(comment);

        response.put("success", true);
        response.put("isLiked", isLiked);
        response.put("likesCount", comment.getLikesCount());
        return ResponseEntity.ok(response);
    }

    // PUT /api/lesson-comments/{commentId}
    @PutMapping("/{commentId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateComment(
            @PathVariable("commentId") Long commentId,
            @RequestBody PostCommentRequest request,
            HttpSession session) {
        Map<String, Object> response = new HashMap<>();
        Long currentUserId = (Long) session.getAttribute("userId");
        String currentUserRole = (String) session.getAttribute("userRole");

        if (currentUserId == null) {
            response.put("success", false);
            response.put("message", "Vui lòng đăng nhập");
            return ResponseEntity.status(401).body(response);
        }

        Optional<LessonComment> commentOpt = lessonCommentRepository.findById(commentId);
        if (commentOpt.isEmpty()) {
            response.put("success", false);
            response.put("message", "Bình luận không tồn tại");
            return ResponseEntity.status(404).body(response);
        }

        LessonComment comment = commentOpt.get();
        boolean isAuthor = comment.getUserId() != null && comment.getUserId().equals(currentUserId);

        if (!isAuthor) {
            response.put("success", false);
            response.put("message", "Chỉ tác giả bình luận mới có quyền chỉnh sửa nội dung bình luận này");
            return ResponseEntity.status(403).body(response);
        }

        String content = request != null && request.getContent() != null ? request.getContent().trim() : "";
        if (content.isEmpty()) {
            response.put("success", false);
            response.put("message", "Nội dung bình luận không được để trống");
            return ResponseEntity.badRequest().body(response);
        }

        comment.setContent(content);
        LessonComment saved = lessonCommentRepository.save(comment);

        response.put("success", true);
        response.put("message", "Đã cập nhật bình luận thành công");
        response.put("comment", mapCommentToDto(saved, currentUserId, currentUserRole));
        return ResponseEntity.ok(response);
    }

    // DELETE /api/lesson-comments/{commentId}
    @DeleteMapping("/{commentId}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteComment(
            @PathVariable("commentId") Long commentId,
            HttpSession session) {
        Map<String, Object> response = new HashMap<>();
        Long currentUserId = (Long) session.getAttribute("userId");
        String currentUserRole = (String) session.getAttribute("userRole");

        if (currentUserId == null) {
            response.put("success", false);
            response.put("message", "Vui lòng đăng nhập");
            return ResponseEntity.status(401).body(response);
        }

        Optional<LessonComment> commentOpt = lessonCommentRepository.findById(commentId);
        if (commentOpt.isEmpty()) {
            response.put("success", false);
            response.put("message", "Bình luận không tồn tại");
            return ResponseEntity.status(404).body(response);
        }

        LessonComment comment = commentOpt.get();
        boolean isAuthor = comment.getUserId() != null && comment.getUserId().equals(currentUserId);
        boolean isAdmin = "ADMIN".equalsIgnoreCase(currentUserRole);

        if (!isAuthor && !isAdmin) {
            response.put("success", false);
            response.put("message", "Bạn không có quyền xóa bình luận này");
            return ResponseEntity.status(403).body(response);
        }

        // Delete child replies if this is a parent comment
        lessonCommentRepository.deleteByParentId(commentId);
        lessonCommentRepository.delete(comment);

        response.put("success", true);
        response.put("message", "Đã xóa bình luận thành công");
        return ResponseEntity.ok(response);
    }
}
