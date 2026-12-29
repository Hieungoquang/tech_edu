package com.ngoquanghieu.itlearning.config;

import jakarta.servlet.http.HttpServletRequest;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.ControllerAdvice;
import org.springframework.web.bind.annotation.ExceptionHandler;
import org.springframework.web.multipart.MaxUploadSizeExceededException;
import org.springframework.web.server.ResponseStatusException;
import org.springframework.web.servlet.mvc.support.RedirectAttributes;

import java.util.Map;

@ControllerAdvice
public class GlobalExceptionHandler {

    @ExceptionHandler(ResponseStatusException.class)
    public ResponseEntity<Map<String, Object>> handleResponseStatusException(ResponseStatusException ex) {
        return ResponseEntity.status(ex.getStatusCode())
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "success", false,
                        "error", ex.getReason() != null ? ex.getReason() : "Yêu cầu không hợp lệ."
                ));
    }

    @ExceptionHandler(MaxUploadSizeExceededException.class)
    public ResponseEntity<Map<String, Object>> handleMaxUploadSizeExceeded(MaxUploadSizeExceededException ex) {
        String msg = "Tệp tải lên vượt quá dung lượng tối đa cho phép (50MB).";
        return ResponseEntity.status(HttpStatus.PAYLOAD_TOO_LARGE)
                .contentType(MediaType.APPLICATION_JSON)
                .body(Map.of(
                        "success", false,
                        "error", msg,
                        "message", msg
                ));
    }

    @ExceptionHandler(Exception.class)
    public Object handleException(Exception ex, HttpServletRequest request, org.springframework.ui.Model model, RedirectAttributes redirectAttributes) {
        String uri = request.getRequestURI();
        String referer = request.getHeader("Referer");
        String accept = request.getHeader("Accept");
        String requestedWith = request.getHeader("X-Requested-With");

        // Log the error
        System.err.println("GLOBAL EXCEPTION caught on URI [" + uri + "]: " + ex.getMessage());
        ex.printStackTrace();

        boolean isApiRequest = (uri != null && (uri.startsWith("/api/") || uri.contains("/api/")))
                || (accept != null && accept.contains(MediaType.APPLICATION_JSON_VALUE))
                || "XMLHttpRequest".equalsIgnoreCase(requestedWith);

        if (isApiRequest) {
            String msg = ex.getMessage() != null ? ex.getMessage() : "Lỗi hệ thống";
            return ResponseEntity.status(HttpStatus.INTERNAL_SERVER_ERROR)
                    .contentType(MediaType.APPLICATION_JSON)
                    .body(Map.of(
                            "success", false,
                            "error", msg,
                            "message", msg
                    ));
        }

        if (uri != null && (uri.startsWith("/admin") || uri.startsWith("/instructor") || uri.startsWith("/courses") || uri.startsWith("/lessons"))) {
            redirectAttributes.addFlashAttribute("error", "Thao tác không thành công: " + (ex.getMessage() != null ? ex.getMessage() : "Lỗi hệ thống"));
            if (referer != null && !referer.trim().isEmpty() && !referer.endsWith(uri)) {
                try {
                    java.net.URI refUri = java.net.URI.create(referer.trim());
                    String refHost = refUri.getHost();
                    if (refHost == null || refHost.equalsIgnoreCase(request.getServerName())) {
                        String safePath = refUri.getRawPath();
                        if (safePath != null && safePath.startsWith("/") && !safePath.startsWith("//")) {
                            String query = refUri.getRawQuery();
                            return "redirect:" + safePath + (query != null ? "?" + query : "");
                        }
                    }
                } catch (Exception ignored) {
                    // Fall through to safe default redirect
                }
            }
            if (uri.startsWith("/admin")) {
                return "redirect:/admin/dashboard";
            }
            if (uri.startsWith("/instructor")) {
                return "redirect:/instructor/dashboard";
            }
            return "redirect:/courses";
        }

        if (model != null && ex.getMessage() != null && !ex.getMessage().isBlank()) {
            model.addAttribute("message", "Chi tiết lỗi: " + ex.getMessage());
        }
        return "error";
    }
}
