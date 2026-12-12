package com.ngoquanghieu.itlearning.common.util;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

import java.nio.charset.StandardCharsets;
import java.security.MessageDigest;
import java.time.LocalDateTime;
import java.util.Base64;
import java.util.Optional;
import com.ngoquanghieu.itlearning.auth.entity.User;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.codingchallenge.entity.ChallengeTestCase;
import com.ngoquanghieu.itlearning.codingchallenge.entity.CodingChallenge;
import com.ngoquanghieu.itlearning.codingchallenge.repository.ChallengeTestCaseRepository;
import com.ngoquanghieu.itlearning.codingchallenge.repository.CodingChallengeRepository;
import com.ngoquanghieu.itlearning.course.entity.Category;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Enrollment;
import com.ngoquanghieu.itlearning.course.entity.Tag;
import com.ngoquanghieu.itlearning.course.repository.CategoryRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.TagRepository;
import com.ngoquanghieu.itlearning.exam.entity.ExamResult;
import com.ngoquanghieu.itlearning.exam.entity.MockExam;
import com.ngoquanghieu.itlearning.exam.repository.ExamResultRepository;
import com.ngoquanghieu.itlearning.exam.repository.MockExamRepository;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import com.ngoquanghieu.itlearning.practice.repository.QuestionRepository;

@Component
public class DemoDataSeeder implements CommandLineRunner {

    private final UserRepository userRepository;
    private final CategoryRepository categoryRepository;
    private final TagRepository tagRepository;
    private final CourseRepository courseRepository;
    private final MockExamRepository mockExamRepository;
    private final QuestionRepository questionRepository;
    private final EnrollmentRepository enrollmentRepository;
    private final ExamResultRepository examResultRepository;
    private final CodingChallengeRepository codingChallengeRepository;
    private final ChallengeTestCaseRepository challengeTestCaseRepository;
    private final JdbcTemplate jdbcTemplate;

    @Autowired(required = false)
    private com.ngoquanghieu.itlearning.AI.service.PythonRagClientService pythonRagClient;

    @Autowired(required = false)
    private com.ngoquanghieu.itlearning.AI.repository.DocumentChunkRepository chunkRepository;

    public DemoDataSeeder(UserRepository userRepository,
                            CategoryRepository categoryRepository,
                            TagRepository tagRepository,
                            CourseRepository courseRepository,
                            MockExamRepository mockExamRepository,
                            QuestionRepository questionRepository,
                            EnrollmentRepository enrollmentRepository,
                            ExamResultRepository examResultRepository,
                            CodingChallengeRepository codingChallengeRepository,
                            ChallengeTestCaseRepository challengeTestCaseRepository,
                            @Autowired(required = false) JdbcTemplate jdbcTemplate) {
        this.userRepository = userRepository;
        this.categoryRepository = categoryRepository;
        this.tagRepository = tagRepository;
        this.courseRepository = courseRepository;
        this.mockExamRepository = mockExamRepository;
        this.questionRepository = questionRepository;
        this.enrollmentRepository = enrollmentRepository;
        this.examResultRepository = examResultRepository;
        this.codingChallengeRepository = codingChallengeRepository;
        this.challengeTestCaseRepository = challengeTestCaseRepository;
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) throws Exception {
        // Tự động bổ sung cột category cho bảng mock_exams nếu CSDL PostgreSQL chưa có
        autoMigrateDatabaseSchema();

        boolean isFirstRun = (userRepository.count() == 0);

        // Khởi tạo tài khoản hieuadmin nếu chưa có
        createAdminIfAbsent();

        // Khởi tạo danh mục & tag mặc định
        seedCategoriesAndTagsIfAbsent();

        // Khởi tạo một số bài tập lập trình mẫu (Coding Challenges kiểu CodeLearn)
        seedCodingChallengesIfAbsent();

        // Chỉ tạo dữ liệu mẫu lần đầu tiên hệ thống mới tinh
        if (isFirstRun) {
            seedSampleStudentsIfAbsent();
            seedCoursesAndExamsIfAbsent();
            seedEnrollmentsAndResultsIfAbsent();
        }

        if (pythonRagClient != null && chunkRepository != null && chunkRepository.count() == 0) {
            try {
                System.out.println("[AI-RAG] Gửi yêu cầu khởi tạo Vector RAG ban đầu sang Python RAG Service...");
                pythonRagClient.indexAll();
            } catch (Exception e) {
                System.err.println("[AI-RAG] Lưu ý (Python RAG Service chưa chạy): " + e.getMessage());
            }
        }
    }

    private void autoMigrateDatabaseSchema() {
        if (jdbcTemplate != null) {
            try {
                jdbcTemplate.execute("ALTER TABLE users ADD COLUMN IF NOT EXISTS must_change_password BOOLEAN DEFAULT false;");
                jdbcTemplate.execute("ALTER TABLE courses ADD COLUMN IF NOT EXISTS password VARCHAR(255);");
                
                // mock_exams table migrations
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS category VARCHAR(255) DEFAULT 'Microsoft Word';");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS is_contest BOOLEAN DEFAULT false;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS start_time TIMESTAMP;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS end_time TIMESTAMP;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS max_attempts INT DEFAULT 0;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS prize_info VARCHAR(255);");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS pass_mark INT DEFAULT 70;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS shuffle_questions BOOLEAN DEFAULT false;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS shuffle_options BOOLEAN DEFAULT false;");
                jdbcTemplate.execute("ALTER TABLE mock_exams ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'PUBLISHED';");

                // questions table migrations
                jdbcTemplate.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS quiz_id BIGINT;");
                jdbcTemplate.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS category VARCHAR(255) DEFAULT 'Microsoft Word';");
                jdbcTemplate.execute("ALTER TABLE questions ADD COLUMN IF NOT EXISTS difficulty INT DEFAULT 1;");

                // exam_results table migrations
                jdbcTemplate.execute("ALTER TABLE exam_results ADD COLUMN IF NOT EXISTS pass_mark INT DEFAULT 70;");
                jdbcTemplate.execute("ALTER TABLE exam_results ADD COLUMN IF NOT EXISTS is_passed BOOLEAN DEFAULT false;");
                jdbcTemplate.execute("ALTER TABLE exam_results ADD COLUMN IF NOT EXISTS status VARCHAR(50) DEFAULT 'COMPLETED';");
                jdbcTemplate.execute("ALTER TABLE exam_results ADD COLUMN IF NOT EXISTS user_answers_json TEXT;");
                jdbcTemplate.execute("ALTER TABLE exam_results ADD COLUMN IF NOT EXISTS started_at TIMESTAMP DEFAULT CURRENT_TIMESTAMP;");

                System.out.println("[DataSeeder] >>> Đã tự động cập nhật CSDL PostgreSQL thành công!");
            } catch (Exception e) {
                System.out.println("[DataSeeder] Tự động bổ sung cột mới cho DB: " + e.getMessage());
            }
        }
    }

    private void createAdminIfAbsent() {
        try {
            String username = "hieuadmin";
            String email = "hieuadmin@itlearning.edu.vn";
            String rawPassword = "hieu@1234";

            MessageDigest md = MessageDigest.getInstance("SHA-256");
            byte[] hash = md.digest(rawPassword.getBytes(StandardCharsets.UTF_8));
            String passwordHash = Base64.getEncoder().encodeToString(hash);

            User user = userRepository.findByUserName(username)
                    .orElseGet(() -> userRepository.findByEmailIgnoreCase(email).orElse(null));

            if (user == null) {
                user = new User();
                user.setUserName(username);
                user.setEmail(email);
                user.setFullName("Ngô Quang Hiếu (Admin)");
                user.setPasswordHash(passwordHash);
                user.setRole("ADMIN");
                user.setIsActive(true);
                userRepository.save(user);
                System.out.println("[DataSeeder] >>> Đã tạo thành công tài khoản ADMIN: " + username);
            } else {
                user.setPasswordHash(passwordHash);
                user.setRole("ADMIN");
                user.setIsActive(true);
                userRepository.save(user);
                System.out.println("[DataSeeder] >>> Đã cập nhật mật khẩu và vai trò ADMIN cho: " + username);
            }
        } catch (Exception e) {
            System.err.println("[DataSeeder] Lỗi khi tạo tài khoản admin: " + e.getMessage());
        }
    }

    private void seedSampleStudentsIfAbsent() {
        try {
            if (userRepository.count() <= 1) {
                createStudent("hocvien01", "hocvien1@gmail.com", "Trần Văn An", "12345678");
                createStudent("hocvien02", "hocvien2@gmail.com", "Nguyễn Thị Bình", "12345678");
                createStudent("hocvien03", "hocvien3@gmail.com", "Lê Hoàng Nam", "12345678");
                System.out.println("[DataSeeder] >>> Đã tạo các học viên mẫu để kiểm thử báo cáo!");
            }
        } catch (Exception e) {
            System.err.println("[DataSeeder] Lỗi khởi tạo học viên mẫu: " + e.getMessage());
        }
    }

    private void createStudent(String username, String email, String fullName, String rawPass) throws Exception {
        MessageDigest md = MessageDigest.getInstance("SHA-256");
        byte[] hash = md.digest(rawPass.getBytes(StandardCharsets.UTF_8));
        String passHash = Base64.getEncoder().encodeToString(hash);

        User u = new User();
        u.setUserName(username);
        u.setEmail(email);
        u.setFullName(fullName);
        u.setPasswordHash(passHash);
        u.setRole("STUDENT");
        u.setIsActive(true);
        userRepository.save(u);
    }

    private void seedCategoriesAndTagsIfAbsent() {
        try {
            if (categoryRepository.count() == 0) {
                createCategory("Microsoft Word", "microsoft-word", "fa-file-word", "Khóa học & ôn thi chứng chỉ chuẩn tin học văn phòng MOS Word.", 1);
                createCategory("Microsoft Excel", "microsoft-excel", "fa-file-excel", "Luyện tập kỹ năng tính toán, quản lý dữ liệu và hàm Excel nâng cao.", 2);
                createCategory("Microsoft PowerPoint", "microsoft-powerpoint", "fa-file-powerpoint", "Thuyết trình chuyên nghiệp, thiết kế slide chuẩn quốc tế MOS.", 3);
                createCategory("CNTT Cơ bản", "cntt-co-ban", "fa-desktop", "Kiến thức nền tảng máy tính, hệ điều hành và an toàn thông tin số.", 4);
                createCategory("Lập trình Java", "lap-trinh-java", "fa-java", "Lập trình hướng đối tượng Java, cấu trúc dữ liệu và giải thuật.", 5);
                createCategory("Lập trình Python", "lap-trinh-python", "fa-python", "Lập trình Python từ cơ bản đến nâng cao, tự động hóa & AI.", 6);
                createCategory("Cơ sở Dữ liệu SQL", "database-sql", "fa-database", "Thiết kế CSDL, truy vấn SQL và quản trị cơ sở dữ liệu.", 7);
                createCategory("Lập trình C/C++", "lap-trinh-cpp", "fa-code", "Lập trình C/C++, tối ưu thuật toán và quản lý bộ nhớ.", 8);
                System.out.println("[DataSeeder] >>> Đã tạo thành công các Danh mục chuyên môn mặc định!");
            }

            if (tagRepository.count() == 0) {
                createTag("MOS Word 2019", "mos-word-2019", "#059669");
                createTag("MOS Excel 2019", "mos-excel-2019", "#0284c7");
                createTag("MOS PowerPoint", "mos-powerpoint", "#ea580c");
                createTag("Hàm VLOOKUP", "ham-vlookup", "#10b981");
                createTag("Thi Thử Mô Phỏng", "thi-thu-mo-phong", "#8b5cf6");
                createTag("Kỹ Năng Văn Phòng", "ky-nang-van-phong", "#0369a1");
                createTag("Java OOP", "java-oop", "#d97706");
                createTag("Chuẩn Quốc Tế", "chuan-quoc-te", "#ec4899");
                System.out.println("[DataSeeder] >>> Đã tạo thành công các Thẻ nhãn Tags mặc định!");
            }
        } catch (Exception e) {
            System.err.println("[DataSeeder] Lỗi khởi tạo danh mục và tags: " + e.getMessage());
        }
    }

    private void seedCoursesAndExamsIfAbsent() {
        try {
            if (courseRepository.count() == 0) {
                createCourse("MOS Word 2019 Chuyên Sâu", "Microsoft Word", "ThS. Nguyễn Văn A", "Cơ bản", 12, 120, 4.9);
                createCourse("MOS Excel 2019 từ Cơ bản đến Nâng cao", "Microsoft Excel", "Đỗ Minh Quân", "Trung cấp", 15, 250, 4.85);
                createCourse("Luyện thi MOS PowerPoint 2019", "Microsoft PowerPoint", "Trần Hoàng", "Cơ bản", 8, 95, 4.95);
                createCourse("Lập trình Java OOP & Spring Boot", "Lập trình Java", "Ngô Quang Hiếu", "Chuyên sâu", 20, 180, 5.0);
                System.out.println("[DataSeeder] >>> Đã tạo các Khóa học chuẩn!");
            }

            if (mockExamRepository.count() == 0) {
                createExam("Đề thi thử MOS Word 2019 Full Test", 60, 40, "Đề thi thử");
                createExam("Đề thi thử MOS Excel 2019 Specialist", 60, 35, "Đề thi thử");
                createExam("Kiểm tra Kiến thức CNTT & Tin học Văn phòng", 30, 20, "Kiểm tra nhanh");
                System.out.println("[DataSeeder] >>> Đã tạo các Bộ đề thi thử!");
            }

            if (questionRepository.count() == 0) {
                seedQuestionBank();
                System.out.println("[DataSeeder] >>> Đã tạo Ngân hàng câu hỏi mẫu!");
            }
        } catch (Exception e) {
            System.err.println("[DataSeeder] Lỗi khởi tạo khóa học & đề thi: " + e.getMessage());
        }
    }

    private void seedQuestionBank() {
        // Microsoft Word Questions
        createBankQuestion("Phím tắt nào dùng để sao chép văn bản được chọn trong Microsoft Word?", "Ctrl + C", "Ctrl + V", "Ctrl + X", "Ctrl + Z", "A", "Ctrl + C là phím tắt tiêu chuẩn để Sao chép (Copy).", "Microsoft Word", 1);
        createBankQuestion("Tính năng nào trong MS Word cho phép tạo thư hàng loạt dựa trên danh sách khách hàng?", "Mail Merge", "Track Changes", "WordArt", "Table of Contents", "A", "Mail Merge (Trộn thư) giúp tạo thư hàng loạt tự động.", "Microsoft Word", 2);
        createBankQuestion("Để ngắt trang bắt đầu một Section mới với định dạng xoay ngang độc lập, ta dùng tùy chọn nào?", "Page Break", "Section Break (Next Page)", "Column Break", "Text Wrapping Break", "B", "Section Break (Next Page) giúp tách phân đoạn để đổi hướng trang độc lập.", "Microsoft Word", 3);

        // Microsoft Excel Questions
        createBankQuestion("Hàm nào trong Excel dùng để tính tổng các giá trị thỏa mãn một điều kiện cho trước?", "SUM", "SUMIF", "COUNTIF", "AVERAGEIF", "B", "Cú pháp SUMIF(range, criteria, [sum_range]) tính tổng theo điều kiện.", "Microsoft Excel", 1);
        createBankQuestion("Ký tự nào được sử dụng để cố định dòng hoặc cột trong tham chiếu ô (Tham chiếu tuyệt đối)?", "$", "#", "&", "@", "A", "Dấu $ dùng để cố định dòng/cột trong Excel (ví dụ $A$1).", "Microsoft Excel", 1);
        createBankQuestion("Trong hàm VLOOKUP(lookup_value, table_array, col_index_num, [range_lookup]), giá trị range_lookup = 0 có ý nghĩa gì?", "Tìm kiếm tương đối", "Tìm kiếm chính xác 100%", "Tìm kiếm tự động", "Bỏ qua lỗi #N/A", "B", "Giá trị FALSE hoặc 0 đại diện cho tìm kiếm chính xác tuyệt đối.", "Microsoft Excel", 2);

        // Microsoft PowerPoint Questions
        createBankQuestion("Phím tắt nào để bắt đầu trình chiếu Slide show từ slide đầu tiên?", "F5", "Shift + F5", "Ctrl + F5", "Alt + F5", "A", "F5 bắt đầu trình chiếu từ Slide đầu tiên, Shift + F5 trình chiếu từ Slide hiện tại.", "Microsoft PowerPoint", 1);
        createBankQuestion("Chế độ xem nào cho phép chỉnh sửa cấu hình định dạng chung cho toàn bộ các Slide trong bài thuyết trình?", "Slide Master", "Slide Sorter", "Notes Page", "Reading View", "A", "Slide Master quyết định layout, font, màu sắc và logo chung của bài chiếu.", "Microsoft PowerPoint", 2);

        // Lập trình Java Questions
        createBankQuestion("Trong Java, từ khóa nào được sử dụng để khai báo một hằng số không thể thay đổi giá trị?", "static", "final", "const", "abstract", "B", "Từ khóa final đánh dấu biến là hằng số sau khi gán giá trị.", "Lập trình Java", 1);
        createBankQuestion("Kỹ thuật Đa hình (Polymorphism) trong Java được thể hiện qua tính năng nào?", "Method Overloading & Overriding", "Encapsulation", "Garbage Collection", "Multi-threading", "A", "Đa hình gồm nạp chồng (Overloading) và ghi đè (Overriding) phương thức.", "Lập trình Java", 2);
    }

    private void createBankQuestion(String text, String optA, String optB, String optC, String optD, String correct, String exp, String category, int diff) {
        Question q = new Question();
        q.setQuizId(null); // Free question in Question Bank
        q.setQuestionText(text);
        q.setOptionA(optA);
        q.setOptionB(optB);
        q.setOptionC(optC);
        q.setOptionD(optD);
        q.setCorrectAnswer(correct);
        q.setExplanation(exp);
        q.setCategory(category);
        q.setDifficulty(diff);
        q.setType("MULTIPLE_CHOICE");
        q.setPoints(1);
        questionRepository.save(q);
    }

    private void seedEnrollmentsAndResultsIfAbsent() {
        try {
            if (enrollmentRepository.count() == 0) {
                userRepository.findByUserName("hocvien01").ifPresent(u -> {
                    courseRepository.findAll().forEach(c -> createEnrollment(u.getId(), c.getId()));
                });
                userRepository.findByUserName("hocvien02").ifPresent(u -> {
                    courseRepository.findAll().stream().limit(2).forEach(c -> createEnrollment(u.getId(), c.getId()));
                });
            }

            if (examResultRepository.count() == 0) {
                Optional<User> u1 = userRepository.findByUserName("hocvien01");
                Optional<User> u2 = userRepository.findByUserName("hocvien02");
                Optional<MockExam> e1 = mockExamRepository.findAll().stream().findFirst();

                if (u1.isPresent() && e1.isPresent()) {
                    createResult(u1.get().getId(), e1.get().getId(), e1.get().getTitle(), 92, 37, 40);
                }
                if (u2.isPresent() && e1.isPresent()) {
                    createResult(u2.get().getId(), e1.get().getId(), e1.get().getTitle(), 85, 34, 40);
                }
            }
        } catch (Exception e) {
            System.err.println("[DataSeeder] Lỗi khởi tạo lượt đăng ký & kết quả thi: " + e.getMessage());
        }
    }

    private void createCategory(String name, String slug, String icon, String description, int order) {
        Category c = new Category();
        c.setName(name);
        c.setSlug(slug);
        c.setIcon(icon);
        c.setDescription(description);
        c.setDisplayOrder(order);
        c.setIsActive(true);
        categoryRepository.save(c);
    }

    private void createTag(String name, String slug, String color) {
        Tag t = new Tag();
        t.setName(name);
        t.setSlug(slug);
        t.setColor(color);
        tagRepository.save(t);
    }

    private void createCourse(String title, String category, String instructor, String level, int lessons, int enrolled, double rating) {
        Course c = new Course();
        c.setTitle(title);
        c.setCategory(category);
        c.setInstructor(instructor);
        c.setLevel(level);
        c.setTotalLessons(lessons);
        c.setEnrolledCount(enrolled);
        c.setRating(rating);
        c.setIsActive(true);
        c.setDescription("Khóa học chuẩn kỹ năng tin học văn phòng & chứng chỉ quốc tế TechEdu.");
        courseRepository.save(c);
    }

    private void createExam(String title, int duration, int questions, String type) {
        MockExam m = new MockExam();
        m.setTitle(title);
        m.setDurationMinutes(duration);
        m.setTotalQuestions(questions);
        m.setType(type);
        m.setCreatedBy("Admin");
        m.setCreatedByRole("ADMIN");
        m.setIsActive(true);
        mockExamRepository.save(m);
    }

    private void createEnrollment(Long userId, Long courseId) {
        Enrollment e = new Enrollment();
        e.setUserId(userId);
        e.setCourseId(courseId);
        e.setEnrolledAt(LocalDateTime.now().minusDays((long) (Math.random() * 30)));
        enrollmentRepository.save(e);
    }

    private void createResult(Long userId, Long examId, String examTitle, int score, int correct, int total) {
        ExamResult r = new ExamResult();
        r.setUserId(userId);
        r.setExamId(examId);
        r.setExamTitle(examTitle);
        r.setScore(score);
        r.setCorrectAnswers(correct);
        r.setTotalQuestions(total);
        r.setCompletedAt(LocalDateTime.now().minusHours((long) (Math.random() * 48)));
        examResultRepository.save(r);
    }

    private void seedCodingChallengesIfAbsent() {
        if (codingChallengeRepository.count() > 0) return;

        // Challenge 1: Tính tổng 2 số (A + B)
        CodingChallenge c1 = new CodingChallenge();
        c1.setTitle("Tính tổng hai số nguyên (A + B)");
        c1.setDescription("Cho hai số nguyên A và B từ bàn phím. Hãy tính và in ra tổng A + B.");
        c1.setInputFormat("Một dòng duy nhất chứa hai số nguyên A và B cách nhau bởi dấu cách.");
        c1.setOutputFormat("Một số nguyên duy nhất là kết quả của phép cộng A + B.");
        c1.setConstraintsText("-10^9 <= A, B <= 10^9");
        c1.setDifficulty("EASY");
        c1.setAllowedLanguages("PYTHON,JAVA,JAVASCRIPT,CPP");
        c1.setTimeLimitMs(2000);
        c1.setPoints(50);
        c1.setTags("basic, math, io");
        c1.setIsPublished(true);
        c1.setCreatedByName("Admin");
        c1 = codingChallengeRepository.save(c1);

        createTestCase(c1.getId(), "3 5", "8", false, 0);
        createTestCase(c1.getId(), "10 20", "30", false, 1);
        createTestCase(c1.getId(), "-15 25", "10", true, 2);
        createTestCase(c1.getId(), "0 0", "0", true, 3);
        createTestCase(c1.getId(), "1000000000 1000000000", "2000000000", true, 4);

        // Challenge 2: Đảo ngược chuỗi (Reverse String)
        CodingChallenge c2 = new CodingChallenge();
        c2.setTitle("Đảo ngược chuỗi ký tự (Reverse String)");
        c2.setDescription("Cho một chuỗi ký tự s. Hãy in ra chuỗi đảo ngược của s.");
        c2.setInputFormat("Một dòng duy nhất chứa chuỗi ký tự s.");
        c2.setOutputFormat("In ra chuỗi đã được đảo ngược các ký tự.");
        c2.setConstraintsText("Độ dài chuỗi s từ 1 đến 10^5 ký tự.");
        c2.setDifficulty("EASY");
        c2.setAllowedLanguages("PYTHON,JAVA,JAVASCRIPT,CPP");
        c2.setTimeLimitMs(2000);
        c2.setPoints(100);
        c2.setTags("string, basic");
        c2.setIsPublished(true);
        c2.setCreatedByName("Admin");
        c2 = codingChallengeRepository.save(c2);

        createTestCase(c2.getId(), "hello", "olleh", false, 0);
        createTestCase(c2.getId(), "codelearn", "nraeledoc", false, 1);
        createTestCase(c2.getId(), "a", "a", true, 2);
        createTestCase(c2.getId(), "RaceCar", "raCecaR", true, 3);

        // Challenge 3: Tìm số lớn nhất trong mảng
        CodingChallenge c3 = new CodingChallenge();
        c3.setTitle("Tìm phần tử lớn nhất trong mảng");
        c3.setDescription("Cho số nguyên N và dãy số gồm N phần tử. Hãy tìm giá trị lớn nhất trong dãy.");
        c3.setInputFormat("Dòng đầu tiên là số nguyên N.\nDòng thứ hai gồm N số nguyên cách nhau một khoảng trắng.");
        c3.setOutputFormat("In ra một số nguyên duy nhất là giá trị lớn nhất.");
        c3.setConstraintsText("1 <= N <= 10^5\n-10^9 <= a[i] <= 10^9");
        c3.setDifficulty("MEDIUM");
        c3.setAllowedLanguages("PYTHON,JAVA,JAVASCRIPT,CPP");
        c3.setTimeLimitMs(2000);
        c3.setPoints(150);
        c3.setTags("array, math");
        c3.setIsPublished(true);
        c3.setCreatedByName("Admin");
        c3 = codingChallengeRepository.save(c3);

        createTestCase(c3.getId(), "5\n1 5 3 9 2", "9", false, 0);
        createTestCase(c3.getId(), "4\n-1 -5 -2 -9", "-1", false, 1);
        createTestCase(c3.getId(), "1\n42", "42", true, 2);

        System.out.println("[DataSeeder] >>> Đã tạo thành công dữ liệu mẫu Coding Challenges!");
    }

    private void createTestCase(Long challengeId, String in, String out, boolean hidden, int order) {
        ChallengeTestCase tc = new ChallengeTestCase();
        tc.setChallengeId(challengeId);
        tc.setInput(in);
        tc.setExpectedOutput(out);
        tc.setHidden(hidden);
        tc.setOrderIndex(order);
        challengeTestCaseRepository.save(tc);
    }
}
