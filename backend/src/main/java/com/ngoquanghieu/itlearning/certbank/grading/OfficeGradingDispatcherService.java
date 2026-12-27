package com.ngoquanghieu.itlearning.certbank.grading;

import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import com.ngoquanghieu.itlearning.certbank.entity.SubmissionGradingResult;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.*;

@Service
public class OfficeGradingDispatcherService {

    @Autowired
    private OfficeWordGrader wordGrader;

    @Autowired
    private OfficeExcelGrader excelGrader;

    @Autowired
    private OfficePowerPointGrader powerPointGrader;

    @Autowired(required = false)
    private PythonRagClientService pythonRagClientService;

    public static class EvaluationSummary {
        public BigDecimal rawScore = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        public BigDecimal rawMaxScore = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        public BigDecimal scaledScore = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        public BigDecimal exactScaledScore = BigDecimal.ZERO;
        public boolean passedAll = true;
        public int needsReviewCount = 0;
        public String gradingStatus = CertConstants.SUBMISSION_AUTO_GRADED;
        public String summaryText = "";
        public List<SubmissionGradingResult> results = new ArrayList<>();
    }

    @SuppressWarnings("unchecked")
    public EvaluationSummary gradeSubmission(TaskSubmission submission, byte[] fileBytes) {
        EvaluationSummary summary = new EvaluationSummary();
        var task = submission.getTask();
        String rawCode = (task != null && task.getSubject() != null) ? task.getSubject().getCode() : null;
        String rawName = (task != null && task.getSubject() != null) ? task.getSubject().getName() : null;
        String resolvedSubject = CertConstants.resolveOfficeSubject(
                rawCode,
                rawName,
                task != null ? task.getTitle() : null,
                submission.getOriginalFileName() != null ? submission.getOriginalFileName() : (task != null ? task.getTemplateFileName() : null)
        );
        String subjectCode = resolvedSubject != null ? resolvedSubject : CertConstants.SUBJECT_WORD;
        String taskMethod = (task != null && task.getGradingMethod() != null)
                ? task.getGradingMethod().toUpperCase() : CertConstants.GRADING_METHOD_HYBRID;

        List<GradingCriteria> criteriaList = (task != null && task.getCriteria() != null)
                ? task.getCriteria() : List.of();

        // Gọi Python Office Grader trước (nếu không phải MANUAL thuần và Python service đang chạy)
        Map<String, Map<String, Object>> pythonResultsByKey = new HashMap<>();
        if (!CertConstants.GRADING_METHOD_MANUAL.equals(taskMethod) && pythonRagClientService != null && !criteriaList.isEmpty()) {
            List<Map<String, Object>> pyCriteria = new ArrayList<>();
            for (int i = 0; i < criteriaList.size(); i++) {
                GradingCriteria c = criteriaList.get(i);
                Map<String, Object> cm = new LinkedHashMap<>();
                cm.put("id", c.getId() != null ? c.getId() : (long) (i + 1));
                cm.put("criterionType", c.getCriterionType());
                cm.put("expectedValue", c.getExpectedValue());
                cm.put("targetObject", c.getTargetObject());
                cm.put("propertyName", c.getPropertyName());
                cm.put("gradingMode", c.getGradingMode() != null ? c.getGradingMode() : "AUTO");
                pyCriteria.add(cm);
            }
            Map<String, Object> pyResp = pythonRagClientService.gradePracticalOffice(subjectCode, fileBytes, pyCriteria);
            if (Boolean.TRUE.equals(pyResp.get("success")) && pyResp.get("results") instanceof List<?> list) {
                for (int idx = 0; idx < list.size(); idx++) {
                    Object obj = list.get(idx);
                    if (obj instanceof Map<?, ?> m) {
                        Object cid = m.get("criteriaId");
                        String key = cid != null ? String.valueOf(cid) : String.valueOf(idx + 1);
                        pythonResultsByKey.put(key, (Map<String, Object>) m);
                    }
                }
            }
        }

        BigDecimal totalEarned = BigDecimal.ZERO;
        BigDecimal totalMax = BigDecimal.ZERO;
        int passedCount = 0;
        int needsReviewCount = 0;
        List<Map<String, Object>> failedForRag = new ArrayList<>();

        for (int i = 0; i < criteriaList.size(); i++) {
            GradingCriteria c = criteriaList.get(i);
            String cMode = c.getGradingMode() != null ? c.getGradingMode().toUpperCase() : "AUTO";
            CriterionCheckResult res;

            if (CertConstants.GRADING_METHOD_MANUAL.equals(taskMethod) || "MANUAL".equals(cMode)) {
                res = CriterionCheckResult.needsReview("Chờ giảng viên chấm", "Tiêu chí yêu cầu giảng viên đánh giá trực tiếp.");
            } else {
                String pyKey = c.getId() != null ? String.valueOf(c.getId()) : String.valueOf(i + 1);
                Map<String, Object> pyItem = pythonResultsByKey.get(pyKey);
                String pyStatus = pyItem != null && pyItem.get("status") != null ? String.valueOf(pyItem.get("status")).toUpperCase() : null;

                if (pyStatus != null && !CertConstants.CRITERIA_STATUS_UNSUPPORTED.equals(pyStatus) && !CertConstants.CRITERIA_STATUS_ERROR.equals(pyStatus)) {
                    boolean pyPassed = Boolean.TRUE.equals(pyItem.get("passed"));
                    double ratio = pyItem.get("scoreRatio") instanceof Number n ? n.doubleValue() : (pyPassed ? 1.0 : 0.0);
                    String actual = pyItem.get("actualValue") != null ? String.valueOf(pyItem.get("actualValue")) : "";
                    String feedback = pyItem.get("feedback") != null ? String.valueOf(pyItem.get("feedback")) : "";
                    res = new CriterionCheckResult(pyPassed, pyStatus, ratio, actual, feedback, null);
                } else {
                    try {
                        res = switch (subjectCode) {
                            case CertConstants.SUBJECT_WORD -> wordGrader.evaluate(fileBytes, c);
                            case CertConstants.SUBJECT_EXCEL -> excelGrader.evaluate(fileBytes, c);
                            case CertConstants.SUBJECT_POWERPOINT -> powerPointGrader.evaluate(fileBytes, c);
                            default -> wordGrader.evaluate(fileBytes, c);
                        };
                    } catch (Exception ex) {
                        res = CriterionCheckResult.error("Lỗi xử lý: " + ex.getMessage(), "Không thể kiểm tra tự động do lỗi kỹ thuật, chuyển giảng viên xem xét.");
                    }
                }
            }

            BigDecimal cMax = c.getScore() != null
                    ? BigDecimal.valueOf(c.getScore()).setScale(2, RoundingMode.HALF_UP)
                    : new BigDecimal("10.00");
            totalMax = totalMax.add(cMax);

            String st = res.status() != null ? res.status() : (res.passed() ? CertConstants.CRITERIA_STATUS_PASSED : CertConstants.CRITERIA_STATUS_FAILED);
            boolean isReviewState = CertConstants.CRITERIA_STATUS_NEEDS_REVIEW.equals(st)
                    || CertConstants.CRITERIA_STATUS_UNSUPPORTED.equals(st)
                    || CertConstants.CRITERIA_STATUS_ERROR.equals(st);

            BigDecimal earned;
            if (CertConstants.CRITERIA_STATUS_PASSED.equals(st) || res.passed()) {
                earned = cMax;
                passedCount++;
            } else if (CertConstants.CRITERIA_STATUS_PARTIAL.equals(st)) {
                earned = cMax.multiply(BigDecimal.valueOf(res.scoreRatio())).setScale(2, RoundingMode.HALF_UP);
                summary.passedAll = false;
            } else {
                earned = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
                summary.passedAll = false;
                if (isReviewState) needsReviewCount++;
            }
            totalEarned = totalEarned.add(earned);

            SubmissionGradingResult sgr = new SubmissionGradingResult();
            sgr.setSubmission(submission);
            sgr.setCriteriaId(c.getId());
            sgr.setCriteriaName(c.getName());
            sgr.setCriterionType(c.getCriterionType());
            sgr.setExpectedValue(c.getExpectedValue());
            sgr.setActualValue(res.actualValue());
            sgr.setPassed(CertConstants.CRITERIA_STATUS_PASSED.equals(st) || res.passed());
            sgr.setStatus(st);
            sgr.setScoreEarned(earned);
            sgr.setMaxScore(cMax);
            sgr.setFeedback(res.feedback());
            sgr.setCriteriaVersion(task != null ? task.getCriteriaVersion() : 1);
            sgr.setOrderIndex(i + 1);
            summary.results.add(sgr);

            if (CertConstants.CRITERIA_STATUS_FAILED.equals(st) || CertConstants.CRITERIA_STATUS_PARTIAL.equals(st)) {
                Map<String, Object> fItem = new LinkedHashMap<>();
                fItem.put("key", String.valueOf(i));
                fItem.put("criteriaName", c.getName());
                fItem.put("expectedValue", c.getExpectedValue());
                fItem.put("actualValue", res.actualValue());
                fItem.put("feedback", res.feedback());
                failedForRag.add(fItem);
            }
        }

        // Bổ sung hướng dẫn khắc phục từ RAG cho các tiêu chí chưa đạt
        if (!failedForRag.isEmpty() && pythonRagClientService != null) {
            Map<String, String> guides = pythonRagClientService.explainPracticalErrors(subjectCode, failedForRag);
            for (int i = 0; i < summary.results.size(); i++) {
                String g = guides.get(String.valueOf(i));
                if (g != null && !g.isBlank()) {
                    summary.results.get(i).setRemediationGuide(g);
                }
            }
        }

        if (totalMax.compareTo(BigDecimal.ZERO) <= 0) {
            totalMax = new BigDecimal("10.00");
        }
        summary.rawScore = totalEarned.setScale(2, RoundingMode.HALF_UP);
        summary.rawMaxScore = totalMax.setScale(2, RoundingMode.HALF_UP);
        summary.needsReviewCount = needsReviewCount;
        summary.gradingStatus = needsReviewCount > 0 ? CertConstants.SUBMISSION_PENDING_REVIEW : CertConstants.SUBMISSION_AUTO_GRADED;

        BigDecimal examScore = (submission.getExamScore() != null && submission.getExamScore().compareTo(BigDecimal.ZERO) > 0)
                ? submission.getExamScore()
                : CertConstants.DEFAULT_COMBINED_PRACTICAL;

        summary.exactScaledScore = totalEarned.multiply(examScore)
                .divide(totalMax, 6, RoundingMode.HALF_UP);
        summary.scaledScore = summary.exactScaledScore.setScale(2, RoundingMode.HALF_UP);
        if (summary.scaledScore.compareTo(examScore) > 0) {
            summary.scaledScore = examScore.setScale(2, RoundingMode.HALF_UP);
        }

        if (task != null) {
            submission.setCriteriaVersion(task.getCriteriaVersion());
        }
        submission.setNeedsReviewCount(needsReviewCount);
        submission.setGradingStatus(summary.gradingStatus);

        summary.summaryText = String.format("Đạt %d/%d tiêu chí (%s/%s điểm tiêu chí)%s → Quy đổi: %s/%s điểm",
                passedCount, criteriaList.size(),
                summary.rawScore.stripTrailingZeros().toPlainString(),
                summary.rawMaxScore.stripTrailingZeros().toPlainString(),
                needsReviewCount > 0 ? (" · " + needsReviewCount + " tiêu chí chờ GV đánh giá") : "",
                summary.scaledScore.stripTrailingZeros().toPlainString(),
                examScore.stripTrailingZeros().toPlainString());

        return summary;
    }
}
