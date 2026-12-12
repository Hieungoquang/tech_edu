package com.ngoquanghieu.itlearning.learningpath.service;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathTemplate;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathTemplateRepository;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.*;

@Component
@RequiredArgsConstructor
@Slf4j
public class LearningPathTemplateSeeder implements CommandLineRunner {

    private final LearningPathTemplateRepository templateRepository;
    private final CourseRepository courseRepository;
    private final LessonRepository lessonRepository;
    private final PracticalTaskRepository practicalTaskRepository;
    private final CodingProblemRepository codingProblemRepository;
    private final CertExamRepository certExamRepository;
    private final ObjectMapper objectMapper = new ObjectMapper();

    @Override
    public void run(String... args) {
        if (templateRepository.count() > 0) {
            return;
        }
        try {
            List<Course> courses = courseRepository.findByIsActiveTrueOrderByIdDesc();
            List<Lesson> lessons = lessonRepository.findByIsPublishedTrue();
            List<PracticalTask> tasks = practicalTaskRepository.findByStatusNotOrderByIdDesc("ARCHIVED");
            List<CodingProblem> problems = codingProblemRepository.findByStatusOrderByDisplayOrderAscIdAsc("PUBLISHED");
            List<CertExam> exams = certExamRepository.findByStatusOrderByPublishedAtDesc("PUBLISHED");

            seedTemplate(
                    "Lộ trình mẫu: Tin học cơ bản chuẩn TDMU",
                    "Lộ trình chuẩn gồm kiến thức CNTT cơ bản, Word, Excel, PowerPoint cơ bản và bài đánh giá tổng hợp.",
                    "TIN_HOC_CO_BAN",
                    "BEGINNER",
                    true,
                    buildOfficeStages(courses, lessons, tasks, exams, false)
            );
            seedTemplate(
                    "Lộ trình mẫu: Tin học nâng cao (Word, Excel, PowerPoint)",
                    "Tập trung 3 mô đun nâng cao: Xử lý văn bản, Bảng tính nâng cao và Trình chiếu chuyên nghiệp.",
                    "TIN_HOC_NANG_CAO",
                    "INTERMEDIATE",
                    true,
                    buildOfficeStages(courses, lessons, tasks, exams, true)
            );
            seedTemplate(
                    "Lộ trình mẫu: Lập trình Python từ cơ bản đến thực chiến",
                    "Xây dựng nền tảng cú pháp Python, cấu trúc điều khiển, hàm và luyện tập giải thuật thực tế.",
                    "PYTHON",
                    "BEGINNER",
                    true,
                    buildCodingStages(courses, lessons, problems, "python")
            );
            seedTemplate(
                    "Lộ trình mẫu: Lập trình Java hướng đối tượng",
                    "Nắm vững cú pháp Java, OOP, cấu trúc dữ liệu cơ bản và luyện tập bài toán thực hành.",
                    "JAVA",
                    "BEGINNER",
                    true,
                    buildCodingStages(courses, lessons, problems, "java")
            );
            seedTemplate(
                    "Lộ trình mẫu: Cải thiện kỹ năng trọng tâm",
                    "Lộ trình ôn tập linh hoạt kết hợp bài giảng lý thuyết, thực hành và đánh giá kiểm chứng.",
                    "SKILL_IMPROVEMENT",
                    "BASIC",
                    true,
                    buildOfficeStages(courses, lessons, tasks, exams, false)
            );
            log.info("Seeded default learning path templates.");
        } catch (Exception e) {
            log.warn("LearningPathTemplateSeeder skipped/partial: {}", e.getMessage());
        }
    }

    private void seedTemplate(String title, String desc, String goalType, String level, boolean isDefault, List<Map<String, Object>> stages) throws Exception {
        int totalMin = stages.stream()
                .mapToInt(s -> ((Number) s.getOrDefault("estimatedMinutes", 60)).intValue())
                .sum();
        LearningPathTemplate tpl = new LearningPathTemplate();
        tpl.setTitle(title);
        tpl.setDescription(desc);
        tpl.setGoalType(goalType);
        tpl.setTargetLevel(level);
        tpl.setEstimatedTotalMinutes(totalMin);
        tpl.setStagesJson(objectMapper.writeValueAsString(stages));
        tpl.setIsActive(true);
        tpl.setIsDefaultFallback(isDefault);
        tpl.setCreatedByName("Hệ thống ITLearning");
        templateRepository.save(tpl);
    }

    private List<Map<String, Object>> buildOfficeStages(List<Course> courses, List<Lesson> lessons,
                                                        List<PracticalTask> tasks, List<CertExam> exams, boolean advanced) {
        List<Map<String, Object>> stages = new ArrayList<>();
        List<Map<String, Object>> stage1Items = new ArrayList<>();
        lessons.stream().limit(3).forEach(l -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("itemType", "VIDEO".equalsIgnoreCase(l.getLessonType()) ? "VIDEO" : "THEORY_LESSON");
            item.put("title", l.getTitle());
            item.put("reason", "Củng cố nền tảng kiến thức trọng tâm theo lộ trình chuẩn.");
            item.put("courseId", l.getCourseId());
            item.put("lessonId", l.getId());
            item.put("estimatedMinutes", l.getDuration() != null && l.getDuration() > 0 ? l.getDuration() : 25);
            item.put("completionRule", "Hoàn thành bài giảng");
            item.put("requiredItem", true);
            stage1Items.add(item);
        });
        if (stage1Items.isEmpty() && !courses.isEmpty()) {
            Course c = courses.get(0);
            stage1Items.add(Map.of(
                    "itemType", "THEORY_LESSON",
                    "title", c.getTitle(),
                    "reason", "Khóa học nền tảng phù hợp với mục tiêu đã chọn.",
                    "courseId", c.getId(),
                    "estimatedMinutes", 45,
                    "completionRule", "Hoàn thành bài học trong khóa",
                    "requiredItem", true
            ));
        }

        Map<String, Object> st1 = new LinkedHashMap<>();
        st1.put("stageOrder", 1);
        st1.put("title", advanced ? "Chặng 1: Ôn tập & Nâng cao kiến thức cốt lõi" : "Chặng 1: Kiến thức nền tảng Tin học");
        st1.put("description", "Nắm vững các khái niệm và thao tác chuẩn trước khi bước vào bài thực hành.");
        st1.put("skillGroup", "Lý thuyết & Nền tảng");
        st1.put("reason", "Giúp học viên hệ thống hóa kiến thức bài bản.");
        st1.put("estimatedMinutes", Math.max(45, stage1Items.size() * 25));
        st1.put("completionCriteria", "Hoàn thành tất cả bài giảng bắt buộc trong chặng");
        st1.put("optionalStage", false);
        st1.put("items", stage1Items);
        stages.add(st1);

        List<Map<String, Object>> stage2Items = new ArrayList<>();
        tasks.stream().limit(3).forEach(t -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("itemType", "OFFICE_PRACTICE");
            item.put("title", t.getTitle());
            item.put("reason", "Thực hành trực tiếp trên tệp Word/Excel/PowerPoint để rèn kỹ năng thao tác.");
            item.put("practiceTaskId", t.getId());
            item.put("estimatedMinutes", t.getDuration() != null ? t.getDuration() : 30);
            item.put("completionRule", "Nộp bài và đạt >= 5.0/10 điểm");
            item.put("requiredItem", true);
            stage2Items.add(item);
        });
        Map<String, Object> st2 = new LinkedHashMap<>();
        st2.put("stageOrder", 2);
        st2.put("title", advanced ? "Chặng 2: Thực hành Office nâng cao" : "Chặng 2: Thực hành Word, Excel, PowerPoint");
        st2.put("description", "Luyện tập xử lý văn bản, bảng tính và trình chiếu theo bộ tiêu chí chấm điểm.");
        st2.put("skillGroup", "Tin học văn phòng");
        st2.put("reason", "Thực hành giúp ghi nhớ thao tác và chuẩn bị cho kỳ đánh giá.");
        st2.put("estimatedMinutes", Math.max(45, stage2Items.size() * 30));
        st2.put("completionCriteria", "Đạt tối thiểu 5.0/10 ở các bài thực hành");
        st2.put("optionalStage", false);
        st2.put("items", stage2Items);
        stages.add(st2);

        List<Map<String, Object>> stage3Items = new ArrayList<>();
        exams.stream().limit(2).forEach(e -> {
            Map<String, Object> item = new LinkedHashMap<>();
            item.put("itemType", "ASSESSMENT");
            item.put("title", e.getTitle());
            item.put("reason", "Kiểm chứng năng lực tổng hợp Lý thuyết và Thực hành.");
            item.put("assessmentExamId", e.getId());
            item.put("estimatedMinutes", e.getDurationMinutes() != null ? e.getDurationMinutes() : 45);
            item.put("completionRule", "Hoàn thành bài đánh giá năng lực");
            item.put("requiredItem", true);
            stage3Items.add(item);
        });
        Map<String, Object> st3 = new LinkedHashMap<>();
        st3.put("stageOrder", 3);
        st3.put("title", "Chặng 3: Đánh giá năng lực tổng hợp");
        st3.put("description", "Làm bài thi mô phỏng Lý thuyết & Thực hành để kiểm tra mức độ sẵn sàng.");
        st3.put("skillGroup", "Đánh giá năng lực");
        st3.put("reason", "Xác nhận mức độ đạt mục tiêu học tập.");
        st3.put("estimatedMinutes", Math.max(45, stage3Items.size() * 45));
        st3.put("completionCriteria", "Hoàn thành bài đánh giá năng lực");
        st3.put("optionalStage", false);
        st3.put("items", stage3Items);
        stages.add(st3);

        return stages;
    }

    private List<Map<String, Object>> buildCodingStages(List<Course> courses, List<Lesson> lessons,
                                                        List<CodingProblem> problems, String lang) {
        List<Map<String, Object>> stages = new ArrayList<>();
        List<Map<String, Object>> st1Items = new ArrayList<>();
        lessons.stream()
                .filter(l -> l.getTitle() != null && l.getTitle().toLowerCase(Locale.ROOT).contains(lang))
                .limit(3)
                .forEach(l -> st1Items.add(Map.of(
                        "itemType", "THEORY_LESSON",
                        "title", l.getTitle(),
                        "reason", "Nắm vững cú pháp và khái niệm cốt lõi " + lang.toUpperCase(Locale.ROOT) + ".",
                        "courseId", l.getCourseId(),
                        "lessonId", l.getId(),
                        "estimatedMinutes", l.getDuration() != null && l.getDuration() > 0 ? l.getDuration() : 25,
                        "completionRule", "Hoàn thành bài giảng",
                        "requiredItem", true
                )));
        if (st1Items.isEmpty() && !lessons.isEmpty()) {
            Lesson l = lessons.get(0);
            st1Items.add(Map.of(
                    "itemType", "THEORY_LESSON",
                    "title", l.getTitle(),
                    "reason", "Bài giảng nền tảng khởi đầu lộ trình.",
                    "courseId", l.getCourseId(),
                    "lessonId", l.getId(),
                    "estimatedMinutes", 25,
                    "completionRule", "Hoàn thành bài giảng",
                    "requiredItem", true
            ));
        }

        Map<String, Object> st1 = new LinkedHashMap<>();
        st1.put("stageOrder", 1);
        st1.put("title", "Chặng 1: Cú pháp & Tư duy lập trình " + lang.toUpperCase(Locale.ROOT));
        st1.put("description", "Làm quen biến, kiểu dữ liệu, cấu trúc rẽ nhánh và vòng lặp.");
        st1.put("skillGroup", "Lập trình " + lang.toUpperCase(Locale.ROOT));
        st1.put("reason", "Xây dựng nền tảng vững chắc trước khi giải bài tập Judge.");
        st1.put("estimatedMinutes", Math.max(40, st1Items.size() * 25));
        st1.put("completionCriteria", "Hoàn thành bài giảng lý thuyết");
        st1.put("optionalStage", false);
        st1.put("items", st1Items);
        stages.add(st1);

        List<Map<String, Object>> st2Items = new ArrayList<>();
        problems.stream().limit(4).forEach(p -> st2Items.add(Map.of(
                "itemType", "CODING_PRACTICE",
                "title", p.getTitle(),
                "reason", "Luyện tập viết code và vượt qua toàn bộ test case tự động.",
                "codingProblemId", p.getId(),
                "estimatedMinutes", 30,
                "completionRule", "Đạt trạng thái SOLVED",
                "requiredItem", true
        )));
        Map<String, Object> st2 = new LinkedHashMap<>();
        st2.put("stageOrder", 2);
        st2.put("title", "Chặng 2: Thực hành giải thuật " + lang.toUpperCase(Locale.ROOT));
        st2.put("description", "Giải các bài tập thực hành trên trình chấm tự động Judge0.");
        st2.put("skillGroup", "Thực hành lập trình");
        st2.put("reason", "Rèn kỹ năng cài đặt thuật toán và xử lý test case biên.");
        st2.put("estimatedMinutes", Math.max(60, st2Items.size() * 30));
        st2.put("completionCriteria", "Giải thành công các bài tập lập trình");
        st2.put("optionalStage", false);
        st2.put("items", st2Items);
        stages.add(st2);

        return stages;
    }
}
