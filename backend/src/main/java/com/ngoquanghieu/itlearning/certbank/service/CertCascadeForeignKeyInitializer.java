package com.ngoquanghieu.itlearning.certbank.service;

import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;

/**
 * Tự động đảm bảo các khóa ngoại giữa các bảng certbank luôn có ON DELETE CASCADE
 * để khi xóa câu hỏi hoặc bài thực hành không bị vi phạm foreign key constraint.
 */
@Component
@Order(1)
public class CertCascadeForeignKeyInitializer implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(CertCascadeForeignKeyInitializer.class);

    private final JdbcTemplate jdbcTemplate;

    public CertCascadeForeignKeyInitializer(JdbcTemplate jdbcTemplate) {
        this.jdbcTemplate = jdbcTemplate;
    }

    @Override
    public void run(String... args) {
        applyCascadeConstraints();
    }

    private void applyCascadeConstraints() {
        String[] alterSqls = new String[] {
            // 1. exam_questions -> bank_questions
            "ALTER TABLE exam_questions DROP CONSTRAINT IF EXISTS fkdyohq17e7gqvdilfvh1ntiw9o",
            "ALTER TABLE exam_questions ADD CONSTRAINT fkdyohq17e7gqvdilfvh1ntiw9o FOREIGN KEY (question_id) REFERENCES bank_questions(id) ON DELETE CASCADE",

            // 2. student_answers -> bank_questions
            "ALTER TABLE student_answers DROP CONSTRAINT IF EXISTS fk4f0i0uurrv84l90r4e0u5bgpc",
            "ALTER TABLE student_answers ADD CONSTRAINT fk4f0i0uurrv84l90r4e0u5bgpc FOREIGN KEY (question_id) REFERENCES bank_questions(id) ON DELETE CASCADE",

            // 3. question_options -> bank_questions
            "ALTER TABLE question_options DROP CONSTRAINT IF EXISTS fk8xa6wo71kictinskp302diibw",
            "ALTER TABLE question_options ADD CONSTRAINT fk8xa6wo71kictinskp302diibw FOREIGN KEY (question_id) REFERENCES bank_questions(id) ON DELETE CASCADE",

            // 4. exam_practical_tasks -> practical_tasks
            "ALTER TABLE exam_practical_tasks DROP CONSTRAINT IF EXISTS fkp07ju02y6by4hoxf35i3u5i97",
            "ALTER TABLE exam_practical_tasks ADD CONSTRAINT fkp07ju02y6by4hoxf35i3u5i97 FOREIGN KEY (practical_task_id) REFERENCES practical_tasks(id) ON DELETE CASCADE",

            // 5. grading_criteria -> practical_tasks
            "ALTER TABLE grading_criteria DROP CONSTRAINT IF EXISTS fk6mccf7i0lwvt2asqcnsln6bxk",
            "ALTER TABLE grading_criteria ADD CONSTRAINT fk6mccf7i0lwvt2asqcnsln6bxk FOREIGN KEY (practical_task_id) REFERENCES practical_tasks(id) ON DELETE CASCADE",

            // 6. task_submissions -> practical_tasks
            "ALTER TABLE task_submissions DROP CONSTRAINT IF EXISTS fk6c5c1o94wcand9bk3li44jta9",
            "ALTER TABLE task_submissions ADD CONSTRAINT fk6c5c1o94wcand9bk3li44jta9 FOREIGN KEY (practical_task_id) REFERENCES practical_tasks(id) ON DELETE CASCADE",

            // 7. submission_grading_results -> task_submissions
            "ALTER TABLE submission_grading_results DROP CONSTRAINT IF EXISTS fkqoisdp1h6qn48gyg0egoexls6",
            "ALTER TABLE submission_grading_results ADD CONSTRAINT fkqoisdp1h6qn48gyg0egoexls6 FOREIGN KEY (submission_id) REFERENCES task_submissions(id) ON DELETE CASCADE"
        };

        for (String sql : alterSqls) {
            try {
                jdbcTemplate.execute(sql);
            } catch (Exception e) {
                log.warn("Không thể thực thi DDL cascade: {} ({})", sql, e.getMessage());
            }
        }
        log.info("Đã đồng bộ thành công các ràng buộc CASCADE cho CertBank schema.");
    }
}
