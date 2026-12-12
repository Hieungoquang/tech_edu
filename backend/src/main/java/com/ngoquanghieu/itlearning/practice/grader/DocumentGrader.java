package com.ngoquanghieu.itlearning.practice.grader;

import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;

import java.util.List;

public interface DocumentGrader {

    public static class EvaluationOutcome {
        private double totalScore;
        private double maxPossibleScore;
        private boolean isPassed;
        private String summary;
        private List<GradingDetail> details;

        public EvaluationOutcome(double totalScore, double maxPossibleScore, boolean isPassed, String summary, List<GradingDetail> details) {
            this.totalScore = totalScore;
            this.maxPossibleScore = maxPossibleScore;
            this.isPassed = isPassed;
            this.summary = summary;
            this.details = details;
        }

        public double getTotalScore() { return totalScore; }
        public double getMaxPossibleScore() { return maxPossibleScore; }
        public boolean isPassed() { return isPassed; }
        public String getSummary() { return summary; }
        public List<GradingDetail> getDetails() { return details; }
    }

    EvaluationOutcome grade(byte[] fileBytes, String fileName, List<RubricCriteria> criteriaList);
}
