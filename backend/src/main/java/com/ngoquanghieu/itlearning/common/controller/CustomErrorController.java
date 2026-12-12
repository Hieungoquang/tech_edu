package com.ngoquanghieu.itlearning.common.controller;

import jakarta.servlet.RequestDispatcher;
import jakarta.servlet.http.HttpServletRequest;
import org.springframework.boot.webmvc.error.ErrorController;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.ResponseBody;

@Controller
public class CustomErrorController implements ErrorController {

    @RequestMapping("/error")
    public String handleError(HttpServletRequest request, Model model) {
        Object status = request.getAttribute(RequestDispatcher.ERROR_STATUS_CODE);
        Object message = request.getAttribute(RequestDispatcher.ERROR_MESSAGE);
        Object uri = request.getAttribute(RequestDispatcher.ERROR_REQUEST_URI);

        model.addAttribute("pageTitle", "404 - Không tìm thấy trang | TechEdu");
        model.addAttribute("requestedUri", uri != null ? uri.toString() : "");
        model.addAttribute("active", "error");

        if (status != null) {
            try {
                int statusCode = Integer.parseInt(status.toString());
                model.addAttribute("status", statusCode);

                if (statusCode == HttpStatus.NOT_FOUND.value()) {
                    return "error/404";
                }
                if (statusCode == HttpStatus.FORBIDDEN.value()) {
                    model.addAttribute("message", "Bạn không có quyền truy cập vào khu vực này.");
                    return "error/404";
                }
            } catch (Exception ignored) {
            }
        }

        return "error/404";
    }

    @GetMapping("/404")
    public String get404Page(Model model) {
        model.addAttribute("pageTitle", "404 - Không tìm thấy trang | TechEdu");
        model.addAttribute("active", "error");
        return "error/404";
    }

    // Handlers for browser favicon request to prevent NoResourceFoundException
    @GetMapping("/favicon.ico")
    @ResponseBody
    public ResponseEntity<Void> returnNoFavicon() {
        return ResponseEntity.noContent().build();
    }
}
