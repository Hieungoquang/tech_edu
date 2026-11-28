package com.ngoquanghieu.itlearning.controller;

import jakarta.servlet.http.HttpSession;
import org.springframework.stereotype.Controller;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;

import com.ngoquanghieu.itlearning.repository.CourseRepository;
import com.ngoquanghieu.itlearning.repository.LessonRepository;
import com.ngoquanghieu.itlearning.util.DemoDataSeeder;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.annotation.Profile;

// Temporary development helper: only active when Spring profile "dev" is explicitly enabled.
@Controller
@Profile("dev")
@RequestMapping("/dev")
public class DevController {

    @Autowired
    private DemoDataSeeder demoDataSeeder;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.repository.EnrollmentRepository enrollmentRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.repository.LessonCompletionRepository lessonCompletionRepository;


    @GetMapping("/clear-courses")
    public String clearCourses() {
        lessonCompletionRepository.deleteAll();
        enrollmentRepository.deleteAll();
        lessonRepository.deleteAll();
        courseRepository.deleteAll();
        return "redirect:/courses?success=Xóa+thành+công";
    }

    @GetMapping("/login-as")
    public String loginAsDemo(@RequestParam(name = "id", required = false, defaultValue = "1") Long id,
                              @RequestParam(name = "name", required = false, defaultValue = "demo.user") String name,
                              HttpSession session) {
        session.setAttribute("userId", id);
        session.setAttribute("userName", name);
        session.setAttribute("userFullName", "Người Dùng Demo");
        session.setAttribute("userRole", "STUDENT");
        return "redirect:/"; // go to home so you can navigate
    }

    @GetMapping("/logout")
    public String logoutDev(HttpSession session) {
        session.invalidate();
        return "redirect:/";
    }
}
