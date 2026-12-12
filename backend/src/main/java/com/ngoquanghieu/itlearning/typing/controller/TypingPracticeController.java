package com.ngoquanghieu.itlearning.typing.controller;

import com.ngoquanghieu.itlearning.typing.entity.TypingTestResult;
import com.ngoquanghieu.itlearning.typing.service.TypingPracticeService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.http.ResponseEntity;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.*;

import java.util.*;

@Controller
@RequestMapping("/practice/typing")
public class TypingPracticeController {

    @Autowired
    private TypingPracticeService typingPracticeService;

    @GetMapping
    public String typingPage(Model model, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");

        List<TypingPracticeService.TypingSample> samples = typingPracticeService.getAllSamples();
        List<Map<String, Object>> leaderboard = typingPracticeService.getLeaderboard();

        Optional<TypingTestResult> personalBest = Optional.empty();
        List<TypingTestResult> userHistory = List.of();
        if (userId != null) {
            personalBest = typingPracticeService.getUserPersonalBest(userId);
            userHistory = typingPracticeService.getUserHistory(userId);
            if (userHistory.size() > 5) {
                userHistory = userHistory.subList(0, 5);
            }
        }

        model.addAttribute("samples", samples);
        model.addAttribute("leaderboard", leaderboard);
        model.addAttribute("personalBest", personalBest.orElse(null));
        model.addAttribute("userHistory", userHistory);
        model.addAttribute("active", "practice");
        model.addAttribute("pageTitle", "Thử thách Gõ phím & Soạn thảo Chuẩn thể thức Văn bản");

        return "practice/typing";
    }

    @PostMapping("/api/submit")
    @ResponseBody
    public ResponseEntity<Map<String, Object>> submitTestResult(@RequestBody Map<String, Object> payload, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) {
            return ResponseEntity.status(401).body(Map.of("success", false, "message", "Vui lòng đăng nhập để lưu kết quả và nhận điểm kinh nghiệm!"));
        }

        int wpm = parseInteger(payload.get("wpm"), 0);
        int rawWpm = parseInteger(payload.get("rawWpm"), 0);
        double accuracy = parseDouble(payload.get("accuracy"), 0.0);
        int cpm = parseInteger(payload.get("cpm"), 0);
        int correctChars = parseInteger(payload.get("correctChars"), 0);
        int errorChars = parseInteger(payload.get("errorChars"), 0);
        int totalChars = parseInteger(payload.get("totalChars"), 0);
        int timeSpentSeconds = parseInteger(payload.get("timeSpentSeconds"), 60);
        String category = (String) payload.getOrDefault("documentCategory", "HÀNH CHÍNH");
        String title = (String) payload.getOrDefault("documentTitle", "Soạn thảo văn bản");

        Optional<TypingTestResult> oldBest = typingPracticeService.getUserPersonalBest(userId);
        boolean isNewRecord = oldBest.isEmpty() || wpm > oldBest.get().getWpm();

        TypingTestResult saved = typingPracticeService.saveResult(
                userId, wpm, rawWpm, accuracy, cpm, correctChars, errorChars, totalChars,
                timeSpentSeconds, category, title
        );

        Map<String, Object> response = new HashMap<>();
        response.put("success", true);
        response.put("wpm", saved.getWpm());
        response.put("accuracy", saved.getAccuracy());
        response.put("cpm", saved.getCpm());
        response.put("rankTitle", saved.getRankTitle());
        response.put("xpEarned", saved.getXpEarned());
        response.put("isNewRecord", isNewRecord);

        return ResponseEntity.ok(response);
    }

    @GetMapping("/api/samples")
    @ResponseBody
    public List<TypingPracticeService.TypingSample> getSamples(@RequestParam(value = "category", required = false) String category) {
        return typingPracticeService.getSamplesByCategory(category);
    }

    @GetMapping("/api/leaderboard")
    @ResponseBody
    public List<Map<String, Object>> getLeaderboard() {
        return typingPracticeService.getLeaderboard();
    }

    private int parseInteger(Object obj, int defaultVal) {
        if (obj == null) return defaultVal;
        if (obj instanceof Number num) return num.intValue();
        try {
            return Integer.parseInt(obj.toString());
        } catch (Exception e) {
            return defaultVal;
        }
    }

    private double parseDouble(Object obj, double defaultVal) {
        if (obj == null) return defaultVal;
        if (obj instanceof Number num) return num.doubleValue();
        try {
            return Double.parseDouble(obj.toString());
        } catch (Exception e) {
            return defaultVal;
        }
    }
}
