package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.CommandLineRunner;
import org.springframework.core.annotation.Order;
import org.springframework.jdbc.core.JdbcTemplate;
import org.springframework.stereotype.Component;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.List;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamPracticalTaskRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;

/**
 * Tự động chuyển đổi dữ liệu đề thi và lịch sử bài làm từ thang điểm cũ (vd: 1000 điểm)
 * sang thang điểm 10 chuẩn (BigDecimal, 2 chữ số thập phân) theo đúng tỉ lệ,
 * đảm bảo an toàn, idempotent và không làm mất dữ liệu lịch sử.
 */
@Component
@Order(15)
public class CertScale10MigrationRunner implements CommandLineRunner {

    private static final Logger log = LoggerFactory.getLogger(CertScale10MigrationRunner.class);
    private static final BigDecimal TEN = CertConstants.MAX_SCORE_SCALE_10;

    @Autowired
    private JdbcTemplate jdbcTemplate;

    @Autowired
    private CertExamRepository examRepository;

    @Autowired
    private ExamPracticalTaskRepository examPracticalTaskRepository;

    @Autowired
    private ExamAttemptRepository attemptRepository;

    @Autowired
    private StudentAnswerRepository studentAnswerRepository;

    @Autowired
    private TaskSubmissionRepository taskSubmissionRepository;

    @Override
    @Transactional
    public void run(String... args) {
        relaxPassScoreNotNullConstraint();
        migrateLegacyExams();
        migrateLegacyAttempts();
        repairInProgressPracticalSubmissionsScale10();
    }

    private void relaxPassScoreNotNullConstraint() {
        try {
            jdbcTemplate.execute("ALTER TABLE cert_exams ALTER COLUMN pass_score DROP NOT NULL");
        } catch (Exception ignored) {
            // Đã nullable hoặc DB dialect (vd: H2) không cần
        }
    }

    public int migrateLegacyExams() {
        List<CertExam> exams = examRepository.findAll();
        int migrated = 0;

        for (CertExam exam : exams) {
            boolean changed = false;

            // Chuẩn hóa các trường mới nếu còn null ở dữ liệu cũ
            if (exam.getExamType() == null || exam.getExamType().isBlank()) {
                exam.setExamType(CertConstants.EXAM_TYPE_MOCK);
                changed = true;
            }
            if (exam.getExamCode() == null || exam.getExamCode().isBlank()) {
                exam.setExamCode(String.format("THCB-%04d", exam.getId() != null ? exam.getId() : 1));
                changed = true;
            }
            if (exam.getTotalScoreConfig() == null) {
                exam.setTotalScoreConfig(TEN);
                changed = true;
            }
            if (exam.getAllowRetake() == null) {
                exam.setAllowRetake(exam.isPracticeExam());
                changed = true;
            }
            if (exam.getAllowAiExplanation() == null) {
                exam.setAllowAiExplanation(true);
                changed = true;
            }
            if (exam.getEnableTimeLimit() == null) {
                exam.setEnableTimeLimit(true);
                changed = true;
            }
            if (exam.getAutoSubmitOnTimeout() == null) {
                exam.setAutoSubmitOnTimeout(true);
                changed = true;
            }
            if (exam.getResultVisibility() == null || exam.getResultVisibility().isBlank()) {
                exam.setResultVisibility(CertConstants.RESULT_VISIBILITY_IMMEDIATE);
                changed = true;
            }
            if (exam.getAutoDistributeScores() == null) {
                exam.setAutoDistributeScores(true);
                changed = true;
            }

            // Kiểm tra xem đề đang dùng thang > 10 (vd: 1000 điểm) không.
            // Lưu ý: Lý thuyết (thang 10) và Thực hành (thang 10) tính độc lập nên KHÔNG cộng gộp mcq + pracSum để so với 10.
            BigDecimal mcq = exam.getMcqTotalScore() != null ? exam.getMcqTotalScore() : BigDecimal.ZERO;
            BigDecimal pracSum = BigDecimal.ZERO;
            List<ExamPracticalTask> tasks = exam.getExamTasks();
            if (tasks != null) {
                for (ExamPracticalTask et : tasks) {
                    if (et.getExamScore() != null) pracSum = pracSum.add(et.getExamScore());
                }
            }
            BigDecimal oldPass = exam.getPassScore() != null ? exam.getPassScore() : BigDecimal.ZERO;
            BigDecimal oldTotal = mcq.add(pracSum);

            boolean needsLegacyScale = mcq.compareTo(TEN) > 0
                    || pracSum.compareTo(TEN) > 0
                    || oldPass.compareTo(TEN) > 0;

            boolean needsPracticalNormalize10 = tasks != null && !tasks.isEmpty()
                    && pracSum.compareTo(BigDecimal.ZERO) > 0
                    && pracSum.subtract(TEN).abs().compareTo(new BigDecimal("0.05")) > 0;

            if (needsLegacyScale) {
                BigDecimal baseMax = oldTotal.compareTo(BigDecimal.ZERO) > 0 ? oldTotal : new BigDecimal("1000.00");
                if (baseMax.compareTo(oldPass) < 0) baseMax = oldPass;

                if (exam.isTheoryOnly()) {
                    exam.setMcqTotalScore(TEN);
                    exam.setPracticalTotalScoreConfig(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                } else if (exam.isPracticeOnly()) {
                    exam.setMcqTotalScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                    exam.setPracticalTotalScoreConfig(TEN);
                    if (tasks != null && !tasks.isEmpty()) {
                        scaleTasksToTarget(tasks, TEN);
                    }
                } else {
                    // Đề kết hợp: Lý thuyết thang 10 riêng, Thực hành thang 10 riêng
                    exam.setMcqTotalScore(TEN);
                    exam.setPracticalTotalScoreConfig(TEN);
                    if (tasks != null && !tasks.isEmpty()) {
                        scaleTasksToTarget(tasks, TEN);
                    }
                }

                if (exam.getPassScore() != null) {
                    BigDecimal newPass = scale(oldPass, baseMax);
                    if (newPass.compareTo(TEN) > 0) newPass = TEN;
                    if (newPass.compareTo(BigDecimal.ZERO) < 0) newPass = CertConstants.DEFAULT_PASS_SCORE;
                    exam.setPassScore(newPass);
                }

                changed = true;
                migrated++;
            } else if (needsPracticalNormalize10) {
                // Khôi phục các đề kết hợp từng bị chia đôi (vd tổng thực hành = 5.0) về đúng thang 10 độc lập
                if (!exam.isPracticeOnly()) {
                    exam.setMcqTotalScore(TEN);
                }
                exam.setPracticalTotalScoreConfig(TEN);
                scaleTasksToTarget(tasks, TEN);
                changed = true;
                migrated++;
            } else if (exam.getPracticalTotalScoreConfig() == null) {
                if (exam.isTheoryOnly()) {
                    exam.setPracticalTotalScoreConfig(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                } else {
                    exam.setPracticalTotalScoreConfig(TEN);
                }
                changed = true;
            }

            if (changed) {
                examRepository.save(exam);
            }
        }

        if (migrated > 0) {
            log.info("[CertScale10Migration] Đã quy đổi {} đề thi từ thang cũ sang thang điểm 10.", migrated);
        }
        return migrated;
    }

    private void scaleTasksToTarget(List<ExamPracticalTask> tasks, BigDecimal targetTotal) {
        BigDecimal oldSum = BigDecimal.ZERO;
        for (ExamPracticalTask et : tasks) {
            if (et.getExamScore() != null) oldSum = oldSum.add(et.getExamScore());
        }
        BigDecimal allocated = BigDecimal.ZERO;
        for (int i = 0; i < tasks.size(); i++) {
            ExamPracticalTask et = tasks.get(i);
            BigDecimal newScore;
            if (i == tasks.size() - 1) {
                newScore = targetTotal.subtract(allocated).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
            } else if (oldSum.compareTo(BigDecimal.ZERO) > 0 && et.getExamScore() != null) {
                newScore = et.getExamScore().multiply(targetTotal)
                        .divide(oldSum, 2, RoundingMode.HALF_UP);
            } else {
                newScore = targetTotal.divide(BigDecimal.valueOf(tasks.size()), 2, RoundingMode.HALF_UP);
            }
            et.setExamScore(newScore);
            allocated = allocated.add(newScore);
            examPracticalTaskRepository.save(et);
        }
    }

    public int migrateLegacyAttempts() {
        List<ExamAttempt> attempts = attemptRepository.findAll();
        int migrated = 0;

        for (ExamAttempt a : attempts) {
            BigDecimal oldMax = a.getMaxScore() != null ? a.getMaxScore() : BigDecimal.ZERO;
            BigDecimal oldTotal = a.getTotalScore() != null ? a.getTotalScore() : BigDecimal.ZERO;
            BigDecimal oldPass = a.getPassScore() != null ? a.getPassScore() : BigDecimal.ZERO;

            boolean needsScale = oldMax.compareTo(TEN) > 0
                    || oldTotal.compareTo(TEN) > 0
                    || oldPass.compareTo(TEN) > 0;

            if (!needsScale) continue;

            BigDecimal baseMax = oldMax.compareTo(BigDecimal.ZERO) > 0 ? oldMax : new BigDecimal("1000.00");
            if (baseMax.compareTo(oldTotal) < 0) baseMax = oldTotal;

            // Giữ nguyên trạng thái passed lịch sử, chỉ quy đổi điểm theo đúng tỉ lệ
            a.setMcqScore(scale(a.getMcqScore(), baseMax));
            a.setMcqMaxScore(scale(a.getMcqMaxScore(), baseMax));
            a.setPracticalScore(scale(a.getPracticalScore(), baseMax));
            a.setPracticalMaxScore(scale(a.getPracticalMaxScore(), baseMax));
            a.setTotalScore(scale(a.getTotalScore(), baseMax));
            a.setMaxScore(TEN);
            if (a.getPassScore() != null) {
                a.setPassScore(scale(a.getPassScore(), baseMax));
            }
            attemptRepository.save(a);

            List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(a.getId());
            for (StudentAnswer sa : answers) {
                sa.setScoreEarned(scale(sa.getScoreEarned(), baseMax));
                sa.setMaxScore(scale(sa.getMaxScore(), baseMax));
                studentAnswerRepository.save(sa);
            }

            List<TaskSubmission> subs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(a.getId());
            for (TaskSubmission sub : subs) {
                sub.setExamScore(scale(sub.getExamScore(), baseMax));
                sub.setScaledScore(scale(sub.getScaledScore(), baseMax));
                taskSubmissionRepository.save(sub);
            }
            migrated++;
        }

        if (migrated > 0) {
            log.info("[CertScale10Migration] Đã quy đổi {} lượt làm bài lịch sử sang thang điểm 10.", migrated);
        }
        return migrated;
    }

    /**
     * Đồng bộ lại điểm từng bài thực hành về tổng 10.00 cho các lượt thi đang dở dang
     * nếu trước đó bị khởi tạo với tổng thực hành khác 10 (vd 5.00).
     */
    public int repairInProgressPracticalSubmissionsScale10() {
        List<ExamAttempt> attempts = attemptRepository.findAll();
        int repaired = 0;
        for (ExamAttempt a : attempts) {
            String st = a.getStatus();
            boolean inProgress = CertConstants.ATTEMPT_IN_PROGRESS.equals(st)
                    || CertConstants.ATTEMPT_THEORY_IN_PROGRESS.equals(st)
                    || CertConstants.ATTEMPT_THEORY_SUBMITTED.equals(st)
                    || CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS.equals(st);
            if (!inProgress) continue;

            List<TaskSubmission> subs = taskSubmissionRepository.findByAttemptIdOrderByIdAsc(a.getId());
            if (subs.isEmpty()) continue;

            BigDecimal sum = BigDecimal.ZERO;
            for (TaskSubmission sub : subs) {
                if (sub.getExamScore() != null) sum = sum.add(sub.getExamScore());
            }
            if (sum.compareTo(BigDecimal.ZERO) <= 0
                    || sum.subtract(TEN).abs().compareTo(new BigDecimal("0.05")) <= 0) {
                continue;
            }

            BigDecimal allocated = BigDecimal.ZERO;
            for (int i = 0; i < subs.size(); i++) {
                TaskSubmission sub = subs.get(i);
                BigDecimal nextScore;
                if (i == subs.size() - 1) {
                    nextScore = TEN.subtract(allocated).max(BigDecimal.ZERO).setScale(2, RoundingMode.HALF_UP);
                } else if (sub.getExamScore() != null) {
                    nextScore = sub.getExamScore().multiply(TEN).divide(sum, 2, RoundingMode.HALF_UP);
                } else {
                    nextScore = TEN.divide(BigDecimal.valueOf(subs.size()), 2, RoundingMode.HALF_UP);
                }
                sub.setExamScore(nextScore);
                allocated = allocated.add(nextScore);
                taskSubmissionRepository.save(sub);
            }
            repaired++;
        }
        if (repaired > 0) {
            log.info("[CertScale10Migration] Đã chuẩn hóa thang điểm 10 phần thực hành cho {} lượt thi đang làm.", repaired);
        }
        return repaired;
    }

    public static BigDecimal scale(BigDecimal value, BigDecimal baseMax) {
        if (value == null || baseMax == null || baseMax.compareTo(BigDecimal.ZERO) <= 0) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        BigDecimal scaled = value.multiply(TEN).divide(baseMax, 2, RoundingMode.HALF_UP);
        if (scaled.compareTo(TEN) > 0) return TEN;
        if (scaled.compareTo(BigDecimal.ZERO) < 0) return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        return scaled;
    }
}
