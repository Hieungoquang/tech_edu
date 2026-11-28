package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.entity.Course;
import com.ngoquanghieu.itlearning.entity.Lesson;
import com.ngoquanghieu.itlearning.entity.Question;
import com.ngoquanghieu.itlearning.repository.CourseRepository;
import com.ngoquanghieu.itlearning.repository.LessonRepository;
import com.ngoquanghieu.itlearning.repository.QuestionRepository;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.mock.web.MockHttpSession;
import org.springframework.test.web.servlet.MockMvc;
import org.springframework.test.web.servlet.setup.MockMvcBuilders;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.context.WebApplicationContext;

import static org.junit.jupiter.api.Assertions.*;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.get;
import static org.springframework.test.web.servlet.request.MockMvcRequestBuilders.post;
import static org.springframework.test.web.servlet.result.MockMvcResultMatchers.*;
import static org.hamcrest.Matchers.is;

@SpringBootTest
@Transactional
public class ContentFlowTest {

    @Autowired
    private WebApplicationContext webApplicationContext;

    @Autowired
    private CourseRepository courseRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired
    private QuestionRepository questionRepository;

    private MockMvc mockMvc;

    @BeforeEach
    public void setup() {
        this.mockMvc = MockMvcBuilders.webAppContextSetup(webApplicationContext).build();
    }

    @Test
    public void testUserApiReturnsUnauthorizedWhenSessionMissing() throws Exception {
        mockMvc.perform(get("/user/api/info"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Người dùng chưa đăng nhập")));
    }

    @Test
    public void testFlashcardMarkWithoutSessionReturnsUnauthorizedResponse() throws Exception {
        mockMvc.perform(post("/flashcards/card/1/mark"))
                .andExpect(status().isOk())
                .andExpect(jsonPath("$.success", is(false)))
                .andExpect(jsonPath("$.message", is("Người dùng chưa đăng nhập")));
    }

    @Test
    public void testCourseLessonAndPracticeFlow() throws Exception {
        MockHttpSession adminSession = new MockHttpSession();
        adminSession.setAttribute("userId", 1L);
        adminSession.setAttribute("userName", "admin");
        adminSession.setAttribute("userFullName", "Quản trị viên");
        adminSession.setAttribute("userRole", "ADMIN");

        // 1. Check /courses page loads
        mockMvc.perform(get("/courses").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(view().name("courses/index"))
                .andExpect(model().attributeExists("courses"));

        // 2. Admin creates a new course
        Course course = new Course();
        course.setTitle("Khóa học Kiểm thử Tự động");
        course.setDescription("Nội dung bài học kiểm thử hệ thống");
        course.setCategory("CNTT");
        course.setLevel("Cơ bản");
        course.setInstructor("Quản trị viên");
        course.setTotalLessons(1);
        course.setIsActive(true);

        mockMvc.perform(post("/courses/create")
                .session(adminSession)
                .flashAttr("course", course))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/courses?success=T%E1%BA%A1o+kh%C3%B3a+h%E1%BB%8Dc+th%C3%A0nh+c%C3%B4ng"));

        // Verify course persisted
        Course savedCourse = courseRepository.findByCategory("CNTT").stream()
                .filter(c -> "Khóa học Kiểm thử Tự động".equals(c.getTitle()))
                .findFirst()
                .orElse(null);
        assertNotNull(savedCourse);

        // 3. Admin creates a lesson for the course
        Lesson lesson = new Lesson();
        lesson.setCourseId(savedCourse.getId());
        lesson.setTitle("Bài 1: Giới thiệu chung");
        lesson.setDescription("Mục tiêu bài học đầu tiên");
        lesson.setContent("<p>Nội dung chi tiết bài học đầu tiên</p>");
        lesson.setOrderIndex(1);
        lesson.setDuration(20);

        mockMvc.perform(post("/lessons/create")
                .session(adminSession)
                .flashAttr("lesson", lesson))
                .andExpect(status().is3xxRedirection());

        // Verify lesson persisted
        var lessons = lessonRepository.findByCourseId(savedCourse.getId());
        assertFalse(lessons.isEmpty());
        assertEquals("Bài 1: Giới thiệu chung", lessons.get(0).getTitle());

        // 4. View lesson page
        mockMvc.perform(get("/courses/lesson")
                .param("courseId", savedCourse.getId().toString())
                .session(adminSession))
                .andExpect(status().isOk())
                .andExpect(view().name("courses/lesson"))
                .andExpect(model().attributeExists("lesson"))
                .andExpect(model().attributeExists("lessons"));

        // 5. Admin creates a practice question
        Question question = new Question();
        question.setQuizId(1L);
        question.setQuestionText("Đâu là phím tắt lưu văn bản trong Microsoft Word?");
        question.setOptionA("Ctrl + S");
        question.setOptionB("Ctrl + P");
        question.setOptionC("Ctrl + C");
        question.setOptionD("Ctrl + V");
        question.setCorrectAnswer("A");
        question.setExplanation("Ctrl + S (Save) là phím tắt lưu văn bản.");
        question.setDifficulty(1);
        question.setPoints(1);

        mockMvc.perform(post("/practice/create")
                .session(adminSession)
                .flashAttr("question", question))
                .andExpect(status().is3xxRedirection())
                .andExpect(redirectedUrl("/practice?success=T%E1%BA%A1o+c%C3%A2u+h%E1%BB%8Fi+tr%E1%BA%AFc+nghi%E1%BB%87m+th%C3%A0nh+c%C3%B4ng"));

        // 6. Check practice page
        mockMvc.perform(get("/practice").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(view().name("practice/index"))
                .andExpect(model().attributeExists("questions"));

        // 7. Check practice quiz page
        mockMvc.perform(get("/practice/quiz").session(adminSession))
                .andExpect(status().isOk())
                .andExpect(view().name("practice/quiz"))
                .andExpect(model().attributeExists("questions"));
    }
}