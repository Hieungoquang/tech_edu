package com.ngoquanghieu.itlearning.certbank.grading;

import com.ngoquanghieu.itlearning.certbank.CertConstants;

public record CriterionCheckResult(
        boolean passed,
        String status,
        double scoreRatio,
        String actualValue,
        String feedback,
        String remediationGuide
) {
    public CriterionCheckResult(boolean passed, String actualValue, String feedback) {
        this(
                passed,
                passed ? CertConstants.CRITERIA_STATUS_PASSED : CertConstants.CRITERIA_STATUS_FAILED,
                passed ? 1.0 : 0.0,
                actualValue,
                feedback,
                null
        );
    }

    public static CriterionCheckResult pass(String actualValue, String feedback) {
        return new CriterionCheckResult(true, CertConstants.CRITERIA_STATUS_PASSED, 1.0, actualValue, feedback, null);
    }

    public static CriterionCheckResult fail(String actualValue, String feedback) {
        return new CriterionCheckResult(false, CertConstants.CRITERIA_STATUS_FAILED, 0.0, actualValue, feedback, null);
    }

    public static CriterionCheckResult partial(double scoreRatio, String actualValue, String feedback) {
        double clamped = Math.max(0.0, Math.min(1.0, scoreRatio));
        return new CriterionCheckResult(clamped >= 0.999, CertConstants.CRITERIA_STATUS_PARTIAL, clamped, actualValue, feedback, null);
    }

    public static CriterionCheckResult needsReview(String actualValue, String feedback) {
        return new CriterionCheckResult(false, CertConstants.CRITERIA_STATUS_NEEDS_REVIEW, 0.0, actualValue, feedback, null);
    }

    public static CriterionCheckResult unsupported(String actualValue, String feedback) {
        return new CriterionCheckResult(false, CertConstants.CRITERIA_STATUS_UNSUPPORTED, 0.0, actualValue, feedback, null);
    }

    public static CriterionCheckResult error(String actualValue, String feedback) {
        return new CriterionCheckResult(false, CertConstants.CRITERIA_STATUS_ERROR, 0.0, actualValue, feedback, null);
    }
}
