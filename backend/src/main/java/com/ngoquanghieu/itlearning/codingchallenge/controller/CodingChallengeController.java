package com.ngoquanghieu.itlearning.codingchallenge.controller;

import com.ngoquanghieu.itlearning.codingchallenge.entity.ChallengeTestCase;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodeRunnerService;
import com.ngoquanghieu.itlearning.codingchallenge.service.CodingChallengeService;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Controller;
import org.springframework.ui.Model;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import java.util.*;

/**
 * Điều hướng bài tập lập trình: Gộp trang danh sách về /practice?tab=challenges,
 * và hiển thị màn hình giải bài code (/challenges/{id}).
 */
@Controller
@RequestMapping("/challenges")
public class CodingChallengeController {

    @Autowired private CodingChallengeService service;
    @Autowired private CodeRunnerService runner;
    @Autowired private CourseRepository courseRepository;

    /**
     * Gộp trang danh sách luyện code vào trang Luyện tập (/practice)
     */
    @GetMapping
    public String list(@RequestParam(required = false) Long courseId,
                       @RequestParam(required = false) String difficulty) {
        StringBuilder url = new StringBuilder("redirect:/practice?tab=challenges");
        if (courseId != null) {
            url.append("&courseId=").append(courseId);
        }
        if (difficulty != null && !difficulty.isBlank()) {
            url.append("&difficulty=").append(difficulty);
        }
        return url.toString();
    }

    @GetMapping("/{id}")
    public String solve(@PathVariable Long id, Model model, HttpSession session) {
        Long userId = (Long) session.getAttribute("userId");
        if (userId == null) return "redirect:/auth/login";

        Optional<CodingChallenge> opt;
        try {
            opt = Optional.of(service.getOrThrow(id));
        } catch (NoSuchElementException e) {
            opt = Optional.empty();
        }
        String role = String.valueOf(session.getAttribute("userRole")).toUpperCase(Locale.ROOT);
        boolean manager = role.equals("ADMIN") || role.equals("INSTRUCTOR");
        if (opt.isEmpty() || (!Boolean.TRUE.equals(opt.get().getIsPublished()) && !manager)) {
            return "redirect:/practice?tab=challenges";
        }
        CodingChallenge c = opt.get();

        List<ChallengeTestCase> publicTests = service.getPublicTestCases(id);
        Map<String, Object> langs = new LinkedHashMap<>();
        for (String l : service.getAllowedLanguages(c)) {
            CodeRunnerService.Language lang = CodeRunnerService.Language.valueOf(l);
            langs.put(l, Map.of("name", lang.displayName, "available", runner.isAvailable(lang)));
        }

        model.addAttribute("challenge", c);
        model.addAttribute("publicTests", publicTests);
        model.addAttribute("languages", langs);
        model.addAttribute("starterCodes", service.getStarterCodes(c));
        model.addAttribute("stats", service.stats(c));
        model.addAttribute("isSolved", service.solvedIds(userId).contains(id));
        model.addAttribute("pageTitle", c.getTitle() + " | Luyện tập");
        model.addAttribute("active", "practice");
        return "challenges/solve";
    }
}
