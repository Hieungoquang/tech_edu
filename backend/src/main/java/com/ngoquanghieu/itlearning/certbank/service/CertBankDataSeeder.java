package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.stereotype.Component;

import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.PracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionTopic;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.GradingCriteriaRepository;
import com.ngoquanghieu.itlearning.certbank.repository.PracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;

@Component
@Order(10)
public class CertBankDataSeeder implements CommandLineRunner {

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private QuestionTopicRepository topicRepository;

    @Autowired
    private BankQuestionRepository questionRepository;

    @Autowired
    private PracticalTaskRepository taskRepository;

    @Autowired
    private GradingCriteriaRepository criteriaRepository;

    @Autowired
    private CertExamRepository examRepository;

    @Autowired
    private ExamQuestionRepository examQuestionRepository;

    @Autowired
    private ExamPracticalTaskRepository examPracticalTaskRepository;

    @Override
    public void run(String... args) throws Exception {
        if (subjectRepository.count() > 0) return;

        // 1. Môn học
        Subject word = subjectRepository.save(new Subject("WORD", "Microsoft Word", "fa-file-word", "Kỹ năng soạn thảo, định dạng văn bản chuẩn MOS"));
        Subject excel = subjectRepository.save(new Subject("EXCEL", "Microsoft Excel", "fa-file-excel", "Bảng tính điện tử, công thức và trực quan hóa"));
        Subject ppt = subjectRepository.save(new Subject("POWERPOINT", "Microsoft PowerPoint", "fa-file-powerpoint", "Thiết kế bài thuyết trình sinh động"));

        // 2. Chủ đề
        QuestionTopic wTopic1 = topicRepository.save(new QuestionTopic(word, "Định dạng văn bản & Font"));
        QuestionTopic wTopic2 = topicRepository.save(new QuestionTopic(word, "Trình bày trang & Bảng"));

        QuestionTopic xTopic1 = topicRepository.save(new QuestionTopic(excel, "Công thức & Hàm"));
        QuestionTopic xTopic2 = topicRepository.save(new QuestionTopic(excel, "Định dạng bảng tính"));

        // 3. Câu hỏi mẫu Word
        BankQuestion q1 = new BankQuestion();
        q1.setSubject(word);
        q1.setTopic(wTopic1);
        q1.setContent("Để thay đổi hướng trang in thành xoay ngang (Landscape), sử dụng chức năng nào trong thẻ Layout?");
        q1.setType(CertConstants.SINGLE_CHOICE);
        q1.setDifficulty(CertConstants.EASY);
        q1.setScore(10.0);
        q1.setStatus(CertConstants.CONTENT_ACTIVE);
        q1.setExplanation("Thẻ Layout -> Orientation -> Landscape để xoay trang nằm ngang.");
        q1.addOption(new QuestionOption("Margins", false, 0));
        q1.addOption(new QuestionOption("Orientation", true, 1));
        q1.addOption(new QuestionOption("Size", false, 2));
        q1.addOption(new QuestionOption("Columns", false, 3));
        q1 = questionRepository.save(q1);

        BankQuestion q2 = new BankQuestion();
        q2.setSubject(word);
        q2.setTopic(wTopic1);
        q2.setContent("Tổ hợp phím nào sau đây được dùng để in đậm (Bold) đoạn văn bản đang chọn?");
        q2.setType(CertConstants.SINGLE_CHOICE);
        q2.setDifficulty(CertConstants.EASY);
        q2.setScore(10.0);
        q2.setStatus(CertConstants.CONTENT_ACTIVE);
        q2.setExplanation("Ctrl + B (hoặc Ctrl + Shift + B) dùng để bật/tắt in đậm.");
        q2.addOption(new QuestionOption("Ctrl + I", false, 0));
        q2.addOption(new QuestionOption("Ctrl + U", false, 1));
        q2.addOption(new QuestionOption("Ctrl + B", true, 2));
        q2.addOption(new QuestionOption("Ctrl + E", false, 3));
        q2 = questionRepository.save(q2);

        BankQuestion q3 = new BankQuestion();
        q3.setSubject(word);
        q3.setTopic(wTopic2);
        q3.setContent("Để chèn một bảng biểu gồm nhiều dòng và cột vào tài liệu Word, ta truy cập thẻ nào?");
        q3.setType(CertConstants.SINGLE_CHOICE);
        q3.setDifficulty(CertConstants.MEDIUM);
        q3.setScore(10.0);
        q3.setStatus(CertConstants.CONTENT_ACTIVE);
        q3.addOption(new QuestionOption("Home", false, 0));
        q3.addOption(new QuestionOption("Insert", true, 1));
        q3.addOption(new QuestionOption("View", false, 2));
        q3.addOption(new QuestionOption("Review", false, 3));
        q3 = questionRepository.save(q3);

        // 4. Bài thực hành mẫu Word
        PracticalTask task1 = new PracticalTask();
        task1.setSubject(word);
        task1.setTitle("Định dạng văn bản hành chính & Bảng biểu Word");
        task1.setDescription("Mở tài liệu mẫu, thực hiện căn lề A4, đổi font Times New Roman, in đậm tiêu đề và tạo bảng 3 dòng 3 cột.");
        task1.setInstructionText("1. Đặt khổ giấy A4, căn đều 2 bên.\n2. Font chữ chủ đạo Times New Roman 13pt.\n3. Tiêu đề in đậm, căn giữa.\n4. Chèn bảng biểu tối thiểu 3x3.");
        task1.setDuration(30);
        task1.setMaxScore(100.0);
        task1.setStatus(CertConstants.CONTENT_ACTIVE);
        task1 = taskRepository.save(task1);

        // Tiêu chí chấm
        final PracticalTask finalTask1 = task1;
        GradingCriteria c1 = new GradingCriteria("Khổ giấy A4", "PAGE_SIZE", "A4", 20.0, 1);
        c1.setPracticalTask(finalTask1);
        criteriaRepository.save(c1);

        GradingCriteria c2 = new GradingCriteria("Font Times New Roman", "FONT", "Times New Roman", 20.0, 2);
        c2.setPracticalTask(finalTask1);
        criteriaRepository.save(c2);

        GradingCriteria c3 = new GradingCriteria("Cỡ chữ 13pt", "FONT_SIZE", "13", 20.0, 3);
        c3.setPracticalTask(finalTask1);
        criteriaRepository.save(c3);

        GradingCriteria c4 = new GradingCriteria("Tiêu đề in đậm & căn giữa", "TITLE_FORMAT", "BOLD,CENTER", 20.0, 4);
        c4.setPracticalTask(finalTask1);
        criteriaRepository.save(c4);

        GradingCriteria c5 = new GradingCriteria("Tạo bảng biểu", "TABLE", "3x3", 20.0, 5);
        c5.setPracticalTask(finalTask1);
        criteriaRepository.save(c5);

        // 5. Đề thi thử Tin học cơ bản - Word (Thang điểm 10)
        CertExam exam = new CertExam();
        exam.setTitle("Tin học cơ bản - Đề thi thử Word 01");
        exam.setExamCode("THCB-2026-0001");
        exam.setExamType(CertConstants.EXAM_TYPE_MOCK);
        exam.setCertificate(CertConstants.PROGRAM_BASIC);
        exam.setKnowledgeScope("Soạn thảo và định dạng văn bản cơ bản");
        exam.setDifficultyLevel(CertConstants.MEDIUM);
        exam.setTargetAudience("Học viên chương trình Tin học cơ bản");
        exam.setSubject(word);
        exam.setSubjectIdsJson("[" + word.getId() + "]");
        exam.setDescription("Đề thi thử tổng hợp chương trình Tin học cơ bản gồm phần Trắc nghiệm kiến thức (4 điểm) và phần Thực hành xử lý tài liệu (6 điểm).");
        exam.setInstructions("Hoàn thành đầy đủ phần Trắc nghiệm và tải lên tệp bài làm Word trước khi hết thời gian quy định.");
        exam.setDurationMinutes(45);
        exam.setPassScore(new java.math.BigDecimal("5.00"));
        exam.setMcqTotalScore(new java.math.BigDecimal("4.00"));
        exam.setPracticalTotalScoreConfig(new java.math.BigDecimal("6.00"));
        exam.setTotalScoreConfig(CertConstants.MAX_SCORE_SCALE_10);
        exam.setQuestionMode(CertConstants.MODE_MANUAL);
        exam.setStatus(CertConstants.EXAM_PUBLISHED);
        exam.setPublishedAt(LocalDateTime.now());
        exam = examRepository.save(exam);

        // Gắn câu hỏi vào đề
        ExamQuestion eq1 = new ExamQuestion(); eq1.setExam(exam); eq1.setQuestion(q1); eq1.setOrderIndex(1); examQuestionRepository.save(eq1);
        ExamQuestion eq2 = new ExamQuestion(); eq2.setExam(exam); eq2.setQuestion(q2); eq2.setOrderIndex(2); examQuestionRepository.save(eq2);
        ExamQuestion eq3 = new ExamQuestion(); eq3.setExam(exam); eq3.setQuestion(q3); eq3.setOrderIndex(3); examQuestionRepository.save(eq3);

        // Gắn bài thực hành vào đề (6.00 điểm)
        ExamPracticalTask et1 = new ExamPracticalTask();
        et1.setExam(exam);
        et1.setTask(task1);
        et1.setExamScore(new java.math.BigDecimal("6.00"));
        et1.setOrderIndex(1);
        examPracticalTaskRepository.save(et1);
    }
}
