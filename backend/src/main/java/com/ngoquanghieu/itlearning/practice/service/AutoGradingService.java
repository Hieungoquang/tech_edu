package com.ngoquanghieu.itlearning.practice.service;

import com.ngoquanghieu.itlearning.learningpath.event.LearningActivityCompletedEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonRepository;
import com.ngoquanghieu.itlearning.notification.service.NotificationService;
import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.GradingResult;
import com.ngoquanghieu.itlearning.practice.entity.PracticeSubmission;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import com.ngoquanghieu.itlearning.practice.grader.DocumentGrader;
import com.ngoquanghieu.itlearning.practice.grader.ExcelGrader;
import com.ngoquanghieu.itlearning.practice.grader.PowerPointGrader;
import com.ngoquanghieu.itlearning.practice.grader.WordGrader;
import com.ngoquanghieu.itlearning.practice.repository.GradingDetailRepository;
import com.ngoquanghieu.itlearning.practice.repository.GradingResultRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import com.ngoquanghieu.itlearning.practice.repository.RubricCriteriaRepository;
import com.ngoquanghieu.itlearning.practice.repository.RubricRepository;
import java.util.*;

@Service
public class AutoGradingService {

    @Autowired
    private RubricRepository rubricRepository;

    @Autowired
    private RubricCriteriaRepository rubricCriteriaRepository;

    @Autowired
    private RubricService rubricService;

    @Autowired
    private PracticeSubmissionRepository practiceSubmissionRepository;

    @Autowired
    private GradingResultRepository gradingResultRepository;

    @Autowired
    private GradingDetailRepository gradingDetailRepository;

    @Autowired
    private LessonCompletionRepository lessonCompletionRepository;

    @Autowired
    private LessonRepository lessonRepository;

    @Autowired(required = false)
    private ApplicationEventPublisher eventPublisher;

    @Autowired
    private NotificationService notificationService;

    @Autowired
    private WordGrader wordGrader;

    @Autowired
    private ExcelGrader excelGrader;

    @Autowired
    private PowerPointGrader powerPointGrader;

    public static class FullGradingResponse {
        private boolean success;
        private boolean passed;
        private double score;
        private String fileType;
        private String fileName;
        private String summary;
        private Long submissionId;
        private Long resultId;
        private List<String> details = new ArrayList<>();
        private List<GradingDetail> rubricDetails = new ArrayList<>();

        public boolean isSuccess() { return success; }
        public void setSuccess(boolean success) { this.success = success; }
        public boolean isPassed() { return passed; }
        public void setPassed(boolean passed) { this.passed = passed; }
        public double getScore() { return score; }
        public void setScore(double score) { this.score = score; }
        public String getFileType() { return fileType; }
        public void setFileType(String fileType) { this.fileType = fileType; }
        public String getFileName() { return fileName; }
        public void setFileName(String fileName) { this.fileName = fileName; }
        public String getSummary() { return summary; }
        public void setSummary(String summary) { this.summary = summary; }
        public Long getSubmissionId() { return submissionId; }
        public void setSubmissionId(Long submissionId) { this.submissionId = submissionId; }
        public Long getResultId() { return resultId; }
        public void setResultId(Long resultId) { this.resultId = resultId; }
        public List<String> getDetails() { return details; }
        public List<GradingDetail> getRubricDetails() { return rubricDetails; }
    }

    @Transactional
    public FullGradingResponse processAndGradeSubmission(MultipartFile file, Long userId, Long lessonId) {
        FullGradingResponse response = new FullGradingResponse();

        if (file == null || file.isEmpty()) {
            response.setSuccess(false);
            response.setPassed(false);
            response.setScore(0.0);
            response.setSummary("Vui lòng chọn tập tin bài làm thực hành (.xlsx, .docx, .pptx).");
            return response;
        }

        String fileName = file.getOriginalFilename() != null ? file.getOriginalFilename() : "bai_lam.docx";
        response.setFileName(fileName);

        String lower = fileName.toLowerCase();
        String fileType = "OTHER";
        DocumentGrader grader = null;

        if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
            fileType = "EXCEL";
            grader = excelGrader;
        } else if (lower.endsWith(".docx") || lower.endsWith(".doc")) {
            fileType = "WORD";
            grader = wordGrader;
        } else if (lower.endsWith(".pptx") || lower.endsWith(".ppt")) {
            fileType = "POWERPOINT";
            grader = powerPointGrader;
        } else {
            // Check lesson compiler hint
            if (lessonId != null) {
                Optional<Lesson> lessonOpt = lessonRepository.findById(lessonId);
                if (lessonOpt.isPresent() && lessonOpt.get().getPracticeCompiler() != null) {
                    String comp = lessonOpt.get().getPracticeCompiler().toLowerCase();
                    if (comp.contains("excel")) { fileType = "EXCEL"; grader = excelGrader; }
                    else if (comp.contains("word")) { fileType = "WORD"; grader = wordGrader; }
                    else if (comp.contains("powerpoint") || comp.contains("ppt")) { fileType = "POWERPOINT"; grader = powerPointGrader; }
                }
            }
            if (grader == null) {
                fileType = "WORD";
                grader = wordGrader;
            }
        }
        response.setFileType(fileType);

        // Fetch rubric criteria for this lesson if present
        List<RubricCriteria> criteriaList = new ArrayList<>();
        if (lessonId != null) {
            criteriaList = rubricService.getCriteriaByLessonId(lessonId);
        }

        try {
            byte[] bytes = file.getBytes();
            DocumentGrader.EvaluationOutcome outcome = grader.grade(bytes, fileName, criteriaList);

            response.setSuccess(true);
            response.setPassed(outcome.isPassed());
            response.setScore(Math.round(outcome.getTotalScore() * 10.0)); // Scale 0-100 for UI display
            response.setSummary(outcome.getSummary());

            for (GradingDetail gd : outcome.getDetails()) {
                response.getRubricDetails().add(gd);
                String icon = gd.getIsPassed() ? "✓" : "✗";
                response.getDetails().add(icon + " " + gd.getCriteriaName() + ": " + gd.getFeedbackMessage() + " (" + gd.getActualValue() + ")");
            }

            // Save to DB if userId is present
            if (userId != null && lessonId != null) {
                PracticeSubmission submission = new PracticeSubmission();
                submission.setUserId(userId);
                submission.setLessonId(lessonId);
                submission.setOriginalFileName(fileName);
                submission.setFileType(fileType);
                submission.setTotalScore(outcome.getTotalScore());
                submission.setIsPassed(outcome.isPassed());
                submission.setSubmittedAt(LocalDateTime.now());
                submission = practiceSubmissionRepository.save(submission);
                response.setSubmissionId(submission.getId());

                GradingResult result = new GradingResult();
                result.setSubmissionId(submission.getId());
                result.setUserId(userId);
                result.setLessonId(lessonId);
                result.setScore(outcome.getTotalScore());
                result.setMaxPossibleScore(10.0);
                result.setIsPassed(outcome.isPassed());
                result.setSummary(outcome.getSummary());
                result.setGradedAt(LocalDateTime.now());
                result = gradingResultRepository.save(result);
                response.setResultId(result.getId());

                for (GradingDetail gd : outcome.getDetails()) {
                    gd.setResultId(result.getId());
                    gradingDetailRepository.save(gd);
                }

                // If passed, record lesson completion
                if (outcome.isPassed() && !lessonCompletionRepository.existsByUserIdAndLessonId(userId, lessonId)) {
                    LessonCompletion lc = new LessonCompletion();
                    lc.setUserId(userId);
                    lc.setLessonId(lessonId);
                    lessonRepository.findById(lessonId).ifPresent(l -> lc.setCourseId(l.getCourseId()));
                    lc.setCompletedAt(LocalDateTime.now());
                    lessonCompletionRepository.save(lc);
                }

                // Send notification
                try {
                    String statusText = outcome.isPassed() ? "✓ ĐẠT (" + outcome.getTotalScore() + "/10 điểm)" : "⚠️ CHƯA ĐẠT (" + outcome.getTotalScore() + "/10 điểm)";
                    notificationService.sendNotification(
                            userId,
                            "Kết quả chấm bài thực hành: " + statusText,
                            "Bài nộp '" + fileName + "' của bạn đã được hệ thống chấm điểm tự động. Bấm để xem chi tiết tiêu chí.",
                            "PRACTICE",
                            "/practice/result/" + result.getId()
                    );
                } catch (Exception ignored) {}

                if (eventPublisher != null) {
                    eventPublisher.publishEvent(new LearningActivityCompletedEvent(
                            this, userId, "OFFICE_PRACTICE", lessonId, outcome.getTotalScore()
                    ));
                }
            }

        } catch (Exception e) {
            response.setSuccess(false);
            response.setPassed(false);
            response.setScore(0.0);
            response.setSummary("Lỗi phân tích và chấm điểm file: " + e.getMessage());
        }

        return response;
    }
}
