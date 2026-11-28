package com.ngoquanghieu.itlearning.certbank.grading;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.util.ArrayList;
import java.util.List;

@Service
public class OfficeGradingDispatcherService {

    @Autowired
    private OfficeWordGrader wordGrader;

    @Autowired
    private OfficeExcelGrader excelGrader;

    @Autowired
    private OfficePowerPointGrader powerPointGrader;

    public static class EvaluationSummary {
        public double rawScore = 0.0;
        public double rawMaxScore = 0.0;
        public double scaledScore = 0.0;
        public boolean passedAll = true;
        public String summaryText = "";
        public List<SubmissionGradingResult> results = new ArrayList<>();
    }

    public EvaluationSummary gradeSubmission(TaskSubmission submission, byte[] fileBytes) {
        EvaluationSummary summary = new EvaluationSummary();
        var task = submission.getTask();
        String subjectCode = (task != null && task.getSubject() != null)
                ? task.getSubject().getCode().toUpperCase() : CertConstants.SUBJECT_WORD;

        List<GradingCriteria> criteriaList = (task != null && task.getCriteria() != null)
                ? task.getCriteria() : List.of();

        double totalEarned = 0.0;
        double totalMax = 0.0;
        int passedCount = 0;

        for (int i = 0; i < criteriaList.size(); i++) {
            GradingCriteria c = criteriaList.get(i);
            CriterionCheckResult res;
            try {
                res = switch (subjectCode) {
                    case CertConstants.SUBJECT_WORD -> wordGrader.evaluate(fileBytes, c);
                    case CertConstants.SUBJECT_EXCEL -> excelGrader.evaluate(fileBytes, c);
                    case CertConstants.SUBJECT_POWERPOINT -> powerPointGrader.evaluate(fileBytes, c);
                    default -> wordGrader.evaluate(fileBytes, c);
                };
            } catch (Exception ex) {
                res = CriterionCheckResult.fail("Lỗi chấm: " + ex.getMessage(), "Lỗi xử lý file tự động.");
            }

            double cMax = c.getScore() != null ? c.getScore() : 10.0;
            totalMax += cMax;

            double earned = res.passed() ? cMax : 0.0;
            if (res.passed()) passedCount++;
            else summary.passedAll = false;
            totalEarned += earned;

            SubmissionGradingResult sgr = new SubmissionGradingResult();
            sgr.setSubmission(submission);
            sgr.setCriteriaId(c.getId());
            sgr.setCriteriaName(c.getName());
            sgr.setCriterionType(c.getCriterionType());
            sgr.setExpectedValue(c.getExpectedValue());
            sgr.setActualValue(res.actualValue());
            sgr.setPassed(res.passed());
            sgr.setScoreEarned(earned);
            sgr.setMaxScore(cMax);
            sgr.setFeedback(res.feedback());
            sgr.setOrderIndex(i + 1);

            summary.results.add(sgr);
        }

        if (totalMax == 0.0) totalMax = 100.0;
        summary.rawScore = totalEarned;
        summary.rawMaxScore = totalMax;

        double examScore = submission.getExamScore() != null && submission.getExamScore() > 0
                ? submission.getExamScore() : 600.0;
        summary.scaledScore = Math.round((totalEarned / totalMax) * examScore * 10.0) / 10.0;

        summary.summaryText = String.format("Đạt %d/%d tiêu chí (%.1f/%.1f điểm tiêu chí) → Quy đổi: %.1f/%.1f điểm đề thi",
                passedCount, criteriaList.size(), summary.rawScore, summary.rawMaxScore, summary.scaledScore, examScore);

        return summary;
    }
}
