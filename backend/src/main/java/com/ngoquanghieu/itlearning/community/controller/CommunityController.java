package com.ngoquanghieu.itlearning.community.controller;

import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.time.LocalDateTime;
import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Controller
@RequestMapping("/community")
public class CommunityController {

    @org.springframework.beans.factory.annotation.Autowired
    private com.ngoquanghieu.itlearning.community.repository.DiscussionPostRepository discussionPostRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private com.ngoquanghieu.itlearning.auth.repository.UserRepository userRepository;

    @org.springframework.beans.factory.annotation.Autowired
    private com.ngoquanghieu.itlearning.community.repository.DiscussionCommentRepository discussionCommentRepository;

    // GET - Trang thảo luận
    @GetMapping
    public String communityPage(@RequestParam(value = "category", required = false) String category, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        List<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> allDiscussions =
                discussionPostRepository.findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc();

        List<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> discussions;
        if (category != null && !category.trim().isEmpty() && !"Tất cả".equalsIgnoreCase(category.trim())) {
            String catTrim = category.trim().toLowerCase();
            discussions = allDiscussions.stream()
                    .filter(p -> p.getCategory() != null && (p.getCategory().toLowerCase().contains(catTrim) || catTrim.contains(p.getCategory().toLowerCase())))
                    .collect(java.util.stream.Collectors.toList());
        } else {
            discussions = allDiscussions;
        }

        model.addAttribute("discussions", discussions);
        model.addAttribute("selectedCategory", (category != null && !category.trim().isEmpty()) ? category.trim() : "Tất cả");
        model.addAttribute("pageTitle", "Diễn đàn thảo luận");
        model.addAttribute("active", "community");

        return "community/index";
    }

    // GET - Danh sách bài viết
    @GetMapping("/posts")
    public String listPosts(@RequestParam(value = "page", defaultValue = "0") int page,
                           @RequestParam(value = "sort", defaultValue = "latest") String sort,
                           Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        List<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> discussions =
                discussionPostRepository.findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc();

        model.addAttribute("discussions", discussions);
        model.addAttribute("pageTitle", "Bài viết thảo luận");
        model.addAttribute("active", "community");
        model.addAttribute("currentPage", page);
        model.addAttribute("sortBy", sort);

        return "community/posts";
    }

    // GET - Chi tiết bài viết
    @GetMapping("/post/{postId}")
    public String getPostDetail(@PathVariable("postId") Long postId, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        java.util.Optional<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> postOpt = discussionPostRepository.findById(postId);
        if (postOpt.isEmpty()) {
            return "redirect:/community";
        }

        com.ngoquanghieu.itlearning.community.entity.DiscussionPost post = postOpt.get();

        // Lấy danh sách bình luận của bài viết
        List<com.ngoquanghieu.itlearning.community.entity.DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(postId);
        post.setCommentCount(comments.size());
        discussionPostRepository.save(post);

        // Lấy bài viết liên quan cùng chuyên mục (loại trừ bài hiện tại)
        List<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> relatedPosts = discussionPostRepository
                .findByIsHiddenFalseOrderByIsPinnedDescCreatedAtDesc()
                .stream()
                .filter(p -> p.getId() != null && !p.getId().equals(postId))
                .filter(p -> post.getCategory() != null && p.getCategory() != null && post.getCategory().trim().equalsIgnoreCase(p.getCategory().trim()))
                .limit(5)
                .collect(java.util.stream.Collectors.toList());

        model.addAttribute("post", post);
        model.addAttribute("comments", comments);
        model.addAttribute("relatedPosts", relatedPosts);
        model.addAttribute("postId", postId);
        model.addAttribute("pageTitle", post.getTitle());
        model.addAttribute("active", "community");

        return "community/post";
    }

    // GET - Tạo bài viết (chuyển về trang cộng đồng mở form tạo bài)
    @GetMapping("/post/create")
    public String showCreatePostForm(HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }
        return "redirect:/community?create=true";
    }

    // POST - Tạo bài viết
    @PostMapping({"/post/create", "/create"})
    public String createPost(@RequestParam("title") String title,
                            @RequestParam("content") String content,
                            @RequestParam(value = "category", required = false, defaultValue = "Excel") String category,
                            HttpSession session,
                            org.springframework.web.servlet.mvc.support.RedirectAttributes redirectAttributes) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        String userFullName = (String) session.getAttribute("userFullName");
        String userRole = (String) session.getAttribute("userRole");

        try {
            com.ngoquanghieu.itlearning.community.entity.DiscussionPost p = new com.ngoquanghieu.itlearning.community.entity.DiscussionPost();
            p.setUserId(userId);
            p.setAuthorName(userFullName != null ? userFullName : "Học viên");
            p.setAuthorRole(userRole != null ? userRole : "STUDENT");
            p.setTitle(title.trim());
            p.setContent(content.trim());
            p.setCategory(category);
            p.setVoteCount(0);
            p.setCommentCount(0);
            p.setIsHidden(false);
            p.setIsPinned(false);
            p.setCreatedAt(LocalDateTime.now());
            p.setUpdatedAt(LocalDateTime.now());
            discussionPostRepository.save(p);

            return "redirect:/community?success=Đăng bài viết thành công";
        } catch (Exception e) {
            return "redirect:/community?error=" + e.getMessage();
        }
    }


    // GET - Chỉnh sửa bài viết
    @GetMapping("/post/{postId}/edit")
    public String showEditPostForm(@PathVariable("postId") Long postId, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        String userRole = (String) session.getAttribute("userRole");

        java.util.Optional<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> postOpt = discussionPostRepository.findById(postId);
        if (postOpt.isEmpty()) {
            return "redirect:/community?error=Bài viết không tồn tại";
        }

        com.ngoquanghieu.itlearning.community.entity.DiscussionPost post = postOpt.get();
        boolean isAdmin = "ADMIN".equalsIgnoreCase(userRole);
        boolean isAuthor = post.getUserId() != null && post.getUserId().equals(userId);

        if (!isAdmin && !isAuthor) {
            return "redirect:/community?error=Bạn không có quyền chỉnh sửa bài viết này";
        }

        model.addAttribute("post", post);
        model.addAttribute("postId", postId);
        model.addAttribute("pageTitle", "Chỉnh sửa bài viết");
        model.addAttribute("active", "community");

        return "community/edit-post";
    }

    // POST - Cập nhật bài viết
    @PostMapping("/post/{postId}/edit")
    public String updatePost(@PathVariable("postId") Long postId,
                            @RequestParam("title") String title,
                            @RequestParam("content") String content,
                            @RequestParam(value = "category", required = false) String category,
                            HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        String userRole = (String) session.getAttribute("userRole");

        try {
            java.util.Optional<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> postOpt = discussionPostRepository.findById(postId);
            if (postOpt.isEmpty()) {
                return "redirect:/community?error=Bài viết không tồn tại";
            }

            com.ngoquanghieu.itlearning.community.entity.DiscussionPost post = postOpt.get();
            boolean isAdmin = "ADMIN".equalsIgnoreCase(userRole);
            boolean isAuthor = post.getUserId() != null && post.getUserId().equals(userId);

            if (!isAdmin && !isAuthor) {
                return "redirect:/community?error=Bạn không có quyền chỉnh sửa bài viết này";
            }

            post.setTitle(title);
            post.setContent(content);
            if (category != null && !category.trim().isEmpty()) {
                post.setCategory(category);
            }
            post.setUpdatedAt(LocalDateTime.now());
            discussionPostRepository.save(post);

            return "redirect:/community/post/" + postId + "?success=Cập nhật bài viết thành công";
        } catch (Exception e) {
            return "redirect:/community/post/" + postId + "/edit?error=" + e.getMessage();
        }
    }

    // POST - Xóa bài viết
    @PostMapping("/post/{postId}/delete")
    public String deletePost(@PathVariable("postId") Long postId, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        String userRole = (String) session.getAttribute("userRole");

        try {
            java.util.Optional<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> postOpt = discussionPostRepository.findById(postId);
            if (postOpt.isPresent()) {
                com.ngoquanghieu.itlearning.community.entity.DiscussionPost post = postOpt.get();
                boolean isAdmin = "ADMIN".equalsIgnoreCase(userRole);
                boolean isAuthor = post.getUserId() != null && post.getUserId().equals(userId);

                if (isAdmin || isAuthor) {
                    List<com.ngoquanghieu.itlearning.community.entity.DiscussionComment> comments = discussionCommentRepository.findByPostIdOrderByCreatedAtAsc(postId);
                    if (comments != null && !comments.isEmpty()) {
                        discussionCommentRepository.deleteAll(comments);
                    }
                    discussionPostRepository.delete(post);
                    return "redirect:/community?success=Xóa bài viết thành công";
                } else {
                    return "redirect:/community?error=Bạn không có quyền xóa bài viết này";
                }
            } else {
                return "redirect:/community?error=Bài viết không tồn tại hoặc đã bị xóa";
            }
        } catch (Exception e) {
            return "redirect:/community?error=" + e.getMessage();
        }
    }

    // POST - Bình luận
    @PostMapping("/post/{postId}/comment")
    public String addComment(@PathVariable("postId") Long postId,
                            @RequestParam("content") String content,
                            HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        String userFullName = (String) session.getAttribute("userFullName");
        String userRole = (String) session.getAttribute("userRole");

        try {
            if (content != null && !content.trim().isEmpty()) {
                com.ngoquanghieu.itlearning.community.entity.DiscussionComment c = new com.ngoquanghieu.itlearning.community.entity.DiscussionComment();
                c.setPostId(postId);
                c.setUserId(userId);
                c.setAuthorName(userFullName != null ? userFullName : "Học viên");
                c.setAuthorRole(userRole != null ? userRole : "STUDENT");
                c.setContent(content.trim());
                c.setCreatedAt(LocalDateTime.now());
                discussionCommentRepository.save(c);

                java.util.Optional<com.ngoquanghieu.itlearning.community.entity.DiscussionPost> postOpt = discussionPostRepository.findById(postId);
                if (postOpt.isPresent()) {
                    com.ngoquanghieu.itlearning.community.entity.DiscussionPost post = postOpt.get();
                    long count = discussionCommentRepository.countByPostId(postId);
                    post.setCommentCount((int) count);
                    discussionPostRepository.save(post);
                }
            }
            return "redirect:/community/post/" + postId + "?success=Đăng+bình+luận+thành+công#commentsSection";
        } catch (Exception e) {
            return "redirect:/community/post/" + postId + "?error=" + e.getMessage();
        }
    }

    // POST - Thích bài viết
    @PostMapping("/post/{postId}/like")
    @ResponseBody
    public Map<String, Object> likePost(@PathVariable("postId") Long postId, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");

        Map<String, Object> response = new HashMap<>();
        try {
            // TODO: Lưu like vào database hoặc xóa nếu đã like trước đó
            response.put("success", true);
            response.put("liked", true);
            response.put("likeCount", 42); // TODO: Lấy số lượt like thực tế
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", e.getMessage());
        }

        return response;
    }

    // POST - Thích bình luận
    @PostMapping("/comment/{commentId}/like")
    @ResponseBody
    public Map<String, Object> likeComment(@PathVariable("commentId") Long commentId, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");

        Map<String, Object> response = new HashMap<>();
        try {
            // TODO: Lưu like bình luận vào database
            response.put("success", true);
            response.put("liked", true);
            response.put("likeCount", 5);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", e.getMessage());
        }

        return response;
    }

    // GET - Tìm kiếm bài viết
    @GetMapping("/search")
    public String searchPosts(@RequestParam("q") String q,
                             @RequestParam(value = "page", defaultValue = "0") int page,
                             Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        // TODO: Tìm kiếm bài viết theo từ khóa
        model.addAttribute("query", q);
        model.addAttribute("pageTitle", "Kết quả tìm kiếm");
        model.addAttribute("active", "community");

        return "community/search-results";
    }

    // GET - Các chủ đề/Category
    @GetMapping("/categories")
    public String listCategories(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        // TODO: Lấy danh sách các category
        model.addAttribute("pageTitle", "Các chủ đề");
        model.addAttribute("active", "community");

        return "community/categories";
    }

    // GET - Bài viết theo category
    @GetMapping("/category/{categoryId}")
    public String getPostsByCategory(@PathVariable("categoryId") Long categoryId, Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        // TODO: Lấy bài viết theo category
        model.addAttribute("categoryId", categoryId);
        model.addAttribute("pageTitle", "Bài viết theo chủ đề");
        model.addAttribute("active", "community");

        return "community/category-posts";
    }

    // GET - Hồ sơ người dùng
    @GetMapping("/user/{userId}")
    public String getUserProfile(@PathVariable("userId") Long userId, Model model, HttpSession session) {
        // TODO: Lấy thông tin hồ sơ người dùng
        model.addAttribute("userId", userId);
        model.addAttribute("pageTitle", "Hồ sơ người dùng");

        return "community/user-profile";
    }

    // POST - Theo dõi người dùng
    @PostMapping("/user/{userId}/follow")
    @ResponseBody
    public Map<String, Object> followUser(@PathVariable("userId") Long userId, HttpSession session) {
        Long currentUserId = (Long) session.getAttribute("userId");

        Map<String, Object> response = new HashMap<>();
        try {
            // TODO: Lưu follow vào database
            response.put("success", true);
            response.put("following", true);
        } catch (Exception e) {
            response.put("success", false);
            response.put("message", e.getMessage());
        }

        return response;
    }

    // GET - Bài viết được theo dõi
    @GetMapping("/following")
    public String followingPosts(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");

        // TODO: Lấy bài viết từ những người đang theo dõi
        model.addAttribute("pageTitle", "Bài viết từ những người bạn theo dõi");
        model.addAttribute("active", "community");

        return "community/following";
    }
}
