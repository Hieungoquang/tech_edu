package com.ngoquanghieu.itlearning.certbank.grading;

import java.util.List;

public record CriterionCheckResult(
        boolean passed,
        String actualValue,
        String feedback
) {
    public static CriterionCheckResult pass(String actualValue, String feedback) {
        return new CriterionCheckResult(true, actualValue, feedback);
    }

    public static CriterionCheckResult fail(String actualValue, String feedback) {
        return new CriterionCheckResult(false, actualValue, feedback);
    }
}
