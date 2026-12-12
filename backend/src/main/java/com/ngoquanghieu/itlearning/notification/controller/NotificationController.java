package com.ngoquanghieu.itlearning.notification.controller;

import com.ngoquanghieu.itlearning.notification.entity.Notification;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.HashMap;
import java.util.List;
import java.util.Map;

@Controller
@RequestMapping("/notifications")
public class NotificationController {

    @Autowired
    private NotificationService notificationService;

    // GET - Trang danh sách thông báo
    @GetMapping
    public String index(Model model, HttpSession session) {
        if (session.getAttribute("userId") == null) {
            return "redirect:/auth/login";
        }

        Long userId = (Long) session.getAttribute("userId");
        List<Notification> notifications = notificationService.getUserNotifications(userId);
        long unreadCount = notificationService.getUnreadCount(userId);

        model.addAttribute("notifications", notifications);
        model.addAttribute("unreadCount", unreadCount);
        model.addAttribute("pageTitle", "Thông Báo Của Bạn");
        model.addAttribute("active", "notifications");

        return "notifications/index";
    }

    // GET - API đếm số thông báo chưa đọc
    @GetMapping("/api/unread-count")
    @ResponseBody
    public Map<String, Object> getUnreadCount(HttpSession session) {
        Map<String, Object> res = new HashMap<>();
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            res.put("success", false);
            res.put("count", 0);
            return res;
        }

        long count = notificationService.getUnreadCount(userId);
        res.put("success", true);
        res.put("count", count);
        return res;
    }

    // GET - API lấy danh sách thông báo mới nhất cho Header Popup Dropdown
    @GetMapping("/api/list")
    @ResponseBody
    public Map<String, Object> getNotificationsList(HttpSession session) {
        Map<String, Object> res = new HashMap<>();
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            res.put("success", false);
            res.put("notifications", List.of());
            return res;
        }

        List<Notification> list = notificationService.getUserNotifications(userId);
        if (list.size() > 8) {
            list = list.subList(0, 8);
        }

        res.put("success", true);
        res.put("unreadCount", notificationService.getUnreadCount(userId));
        res.put("notifications", list);
        return res;
    }

    // POST - API đánh dấu 1 thông báo là đã đọc
    @PostMapping("/api/{id}/read")
    @ResponseBody
    public Map<String, Object> markAsRead(@PathVariable("id") Long id, HttpSession session) {
        Map<String, Object> res = new HashMap<>();
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            res.put("success", false);
            return res;
        }

        boolean updated = notificationService.markAsRead(id, userId);
        res.put("success", updated);
        res.put("unreadCount", notificationService.getUnreadCount(userId));
        return res;
    }

    // POST - API đánh dấu tất cả là đã đọc
    @PostMapping("/api/mark-all-read")
    @ResponseBody
    public Map<String, Object> markAllRead(HttpSession session) {
        Map<String, Object> res = new HashMap<>();
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            res.put("success", false);
            return res;
        }

        notificationService.markAllAsRead(userId);
        res.put("success", true);
        res.put("unreadCount", 0);
        return res;
    }
}
