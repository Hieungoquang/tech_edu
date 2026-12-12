package com.ngoquanghieu.itlearning.config;

import com.ngoquanghieu.itlearning.course.entity.Category;
import com.ngoquanghieu.itlearning.course.entity.Tag;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ModelAttribute;

import java.util.List;
import java.util.Optional;
import java.util.stream.Collectors;

@ControllerAdvice
public class GlobalUserSessionAdvice {

    @Autowired
    private UserRepository userRepository;

    @Autowired
    private CategoryRepository categoryRepository;

    @Autowired
    private TagRepository tagRepository;

    @ModelAttribute
    public void syncUserSession(HttpSession session, Model model) {
        try {
            if (!model.containsAttribute("categories")) {
                List<Category> activeCategories = categoryRepository.findAllByOrderByDisplayOrderAsc().stream()
                        .filter(c -> !Boolean.FALSE.equals(c.getIsActive()))
                        .collect(Collectors.toList());
                model.addAttribute("categories", activeCategories);
            }
            if (!model.containsAttribute("tags")) {
                List<Tag> allTags = tagRepository.findAll();
                model.addAttribute("tags", allTags);
            }
            if (!model.containsAttribute("instructors")) {
                List<User> instructors = userRepository.findAll().stream()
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
                model.addAttribute("instructors", instructors);
            }
        } catch (Exception ignored) {
        }

        if (session != null && session.getAttribute("userId") != null) {
            Long userId = (Long) session.getAttribute("userId");
            Optional<User> userOpt = userRepository.findById(userId);
            if (userOpt.isPresent()) {
                User user = userOpt.get();
                
                // Nếu tài khoản bị khóa thì hủy session
                if (Boolean.FALSE.equals(user.getIsActive())) {
                    session.invalidate();
                    return;
                }

                String fullName = (user.getFullName() != null && !user.getFullName().trim().isEmpty())
                        ? user.getFullName().trim()
                        : user.getUserName();
                String role = user.getRole() != null ? user.getRole().toUpperCase() : "STUDENT";

                String avatar = (user.getAvatarUrl() != null && !user.getAvatarUrl().trim().isEmpty())
                        ? user.getAvatarUrl().trim() : null;

                // Đồng bộ thông tin mới nhất vào Session
                session.setAttribute("userName", user.getUserName());
                session.setAttribute("userFullName", fullName);
                session.setAttribute("userEmail", user.getEmail());
                session.setAttribute("userRole", role);
                session.setAttribute("userAvatar", avatar);

                // Đồng bộ trực tiếp vào Model cho tất cả Thymeleaf template
                model.addAttribute("currentUserId", user.getId());
                model.addAttribute("userName", user.getUserName());
                model.addAttribute("userFullName", fullName);
                model.addAttribute("userEmail", user.getEmail());
                model.addAttribute("userRole", role);
                model.addAttribute("userAvatar", avatar);
            }
        }
    }
}
