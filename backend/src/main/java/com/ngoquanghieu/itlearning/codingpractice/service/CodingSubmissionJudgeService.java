package com.ngoquanghieu.itlearning.codingpractice.service;

import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import com.ngoquanghieu.itlearning.learningpath.event.LearningActivityCompletedEvent;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.context.annotation.Lazy;
import org.springframework.scheduling.annotation.Async;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblemLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmission;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmissionResult;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTemplate;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTestCase;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemLanguageRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTemplateRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTestCaseRepository;
import java.util.*;

/**
 * Dịch vụ chấm bài bất đồng bộ qua Judge0 CE:
 * - Hỗ trợ STDIN_STDOUT và FUNCTION_BASED (ghép test harness).
 * - Tính điểm trên thang 10 chuẩn (BigDecimal, tổng các test case vượt qua).
 * - Chỉ đánh dấu hoàn thành (SOLVED) khi vượt qua toàn bộ test case bắt buộc.
 */
@Service
public class CodingSubmissionJudgeService {

    private static final Logger log = LoggerFactory.getLogger(CodingSubmissionJudgeService.class);

    @Autowired private CodingSubmissionRepository submissionRepository;
    @Autowired private CodingProblemRepository problemRepository;
    @Autowired private CodingTemplateRepository templateRepository;
    @Autowired private CodingTestCaseRepository testCaseRepository;
    @Autowired private CodingProblemLanguageRepository problemLanguageRepository;
    @Autowired private CodingProgressRepository progressRepository;
    @Autowired(required = false) private ApplicationEventPublisher eventPublisher;
    @Autowired private Judge0ClientService judge0Client;
    @Autowired @Lazy private CodingSubmissionJudgeService self;

    @Async("codingJudgeExecutor")
    public void judgeSubmissionAsync(Long submissionId) {
        try {
            self.judgeSubmissionSync(submissionId);
        } catch (Exception e) {
            log.error("[CodingJudge] Lỗi không mong đợi khi chấm submission #{}: {}", submissionId, e.getMessage(), e);
            self.markInternalError(submissionId, "Lỗi hệ thống khi chấm bài: " + e.getMessage());
        }
    }

    @Transactional
    public CodingSubmission judgeSubmissionSync(Long submissionId) {
        CodingSubmission sub = submissionRepository.findById(submissionId).orElse(null);
        if (sub == null) return null;

        sub.setStatus(CodingPracticeConstants.STATUS_RUNNING);
        sub.setStartedAt(LocalDateTime.now());
        submissionRepository.save(sub);

        CodingProblem problem = sub.getProblem();
        CodingLanguage language = sub.getLanguage();

        CodingTemplate template = templateRepository
                .findByProblemIdAndLanguageId(problem.getId(), language.getId())
                .orElse(null);
        CodingProblemLanguage pl = problemLanguageRepository
                .findByProblemIdAndLanguageId(problem.getId(), language.getId())
                .orElse(null);

        int timeLimitMs = (pl != null && pl.getTimeLimitOverrideMs() != null)
                ? pl.getTimeLimitOverrideMs()
                : (problem.getTimeLimitMs() != null ? problem.getTimeLimitMs() : 2000);
        int memoryLimitKb = (pl != null && pl.getMemoryLimitOverrideKb() != null)
                ? pl.getMemoryLimitOverrideKb()
                : (problem.getMemoryLimitKb() != null ? problem.getMemoryLimitKb() : 262144);

        String assembledCode = assembleSourceCode(problem, template, sub.getSourceCode());

        // Trường hợp RUN với đầu vào tùy chỉnh (customInput != null)
        if (CodingPracticeConstants.RUN_TYPE_RUN.equals(sub.getRunType())
                && sub.getCustomInput() != null && !sub.getCustomInput().isEmpty()) {
            Judge0ClientService.ExecutionResult exec = judge0Client.execute(
                    language.getJudge0LanguageId(), assembledCode, sub.getCustomInput(), timeLimitMs, memoryLimitKb);

            CodingSubmissionResult r = new CodingSubmissionResult();
            r.setSubmission(sub);
            r.setTestCaseName("Đầu vào tùy chỉnh");
            r.setIsPublic(true);
            r.setIsRequired(false);
            r.setOrderIndex(1);
            r.setStatus(exec.status());
            r.setPassed(CodingPracticeConstants.STATUS_ACCEPTED.equals(exec.status()));
            r.setScoreEarned(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            r.setScoreWeight(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            r.setExecutionTimeMs(exec.timeMs());
            r.setMemoryUsedKb(exec.memoryKb());
            r.setInputSnapshot(sub.getCustomInput());
            r.setActualOutput(exec.stdout());
            r.setStderrOutput(exec.stderr());

            sub.getResults().clear();
            sub.getResults().add(r);
            sub.setStatus(exec.status());
            sub.setCompileOutput(exec.compileOutput());
            sub.setErrorMessage(exec.message());
            sub.setExecutionTimeMs(exec.timeMs());
            sub.setMemoryUsedKb(exec.memoryKb());
            sub.setPassedTests(Boolean.TRUE.equals(r.getPassed()) ? 1 : 0);
            sub.setTotalTests(1);
            sub.setScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            sub.setMaxScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            sub.setFinishedAt(LocalDateTime.now());
            return submissionRepository.save(sub);
        }

        // Lấy danh sách test case theo loại chạy: RUN -> chỉ public, SUBMIT/VERIFY -> toàn bộ
        List<CodingTestCase> testCases = CodingPracticeConstants.RUN_TYPE_RUN.equals(sub.getRunType())
                ? testCaseRepository.findByProblemIdAndIsPublicTrueOrderByOrderIndexAscIdAsc(problem.getId())
                : testCaseRepository.findByProblemIdOrderByOrderIndexAscIdAsc(problem.getId());

        if (testCases.isEmpty()) {
            sub.setStatus(CodingPracticeConstants.STATUS_INTERNAL_ERROR);
            sub.setErrorMessage("Bài tập chưa có test case hợp lệ để chấm.");
            sub.setFinishedAt(LocalDateTime.now());
            return submissionRepository.save(sub);
        }

        List<CodingSubmissionResult> results = new ArrayList<>();
        BigDecimal totalEarned = BigDecimal.ZERO;
        BigDecimal totalMax = BigDecimal.ZERO;
        int passedCount = 0;
        boolean allRequiredPassed = true;
        Integer maxTimeMs = 0;
        Integer maxMemKb = 0;
        String overallVerdict = null;
        String compileOut = null;
        String errorMsg = null;

        int idx = 1;
        for (CodingTestCase tc : testCases) {
            BigDecimal weight = tc.getScoreWeight() != null
                    ? tc.getScoreWeight().setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            totalMax = totalMax.add(weight);

            Judge0ClientService.ExecutionResult exec = judge0Client.execute(
                    language.getJudge0LanguageId(),
                    assembledCode,
                    tc.getInputData() != null ? tc.getInputData() : "",
                    timeLimitMs,
                    memoryLimitKb
            );

            String tcStatus = exec.status();
            boolean passed = false;

            if (CodingPracticeConstants.STATUS_ACCEPTED.equals(tcStatus)) {
                if (outputsMatch(exec.stdout(), tc.getExpectedOutput())) {
                    passed = true;
                    tcStatus = CodingPracticeConstants.STATUS_ACCEPTED;
                } else {
                    passed = false;
                    tcStatus = CodingPracticeConstants.STATUS_WRONG_ANSWER;
                }
            }

            if (exec.timeMs() != null && exec.timeMs() > maxTimeMs) maxTimeMs = exec.timeMs();
            if (exec.memoryKb() != null && exec.memoryKb() > maxMemKb) maxMemKb = exec.memoryKb();

            CodingSubmissionResult res = new CodingSubmissionResult();
            res.setSubmission(sub);
            res.setTestCaseId(tc.getId());
            res.setTestCaseName(tc.getName() != null && !tc.getName().isBlank() ? tc.getName() : ("Test #" + idx));
            res.setIsPublic(Boolean.TRUE.equals(tc.getIsPublic()));
            res.setIsRequired(Boolean.TRUE.equals(tc.getIsRequired()));
            res.setOrderIndex(idx++);
            res.setStatus(tcStatus);
            res.setPassed(passed);
            res.setScoreWeight(weight);
            res.setScoreEarned(passed ? weight : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
            res.setExecutionTimeMs(exec.timeMs());
            res.setMemoryUsedKb(exec.memoryKb());
            res.setInputSnapshot(tc.getInputData());
            res.setExpectedOutputSnapshot(tc.getExpectedOutput());
            res.setActualOutput(exec.stdout());
            res.setStderrOutput(exec.stderr());
            results.add(res);

            if (passed) {
                passedCount++;
                totalEarned = totalEarned.add(weight);
            } else {
                if (Boolean.TRUE.equals(tc.getIsRequired())) {
                    allRequiredPassed = false;
                }
                if (overallVerdict == null) {
                    overallVerdict = tcStatus;
                    errorMsg = exec.message();
                }
                if (CodingPracticeConstants.STATUS_COMPILATION_ERROR.equals(tcStatus)) {
                    compileOut = exec.compileOutput() != null && !exec.compileOutput().isBlank()
                            ? exec.compileOutput() : exec.stderr();
                    overallVerdict = CodingPracticeConstants.STATUS_COMPILATION_ERROR;
                    break; // Lỗi biên dịch -> dừng sớm
                }
                if (CodingPracticeConstants.STATUS_INTERNAL_ERROR.equals(tcStatus)) {
                    overallVerdict = CodingPracticeConstants.STATUS_INTERNAL_ERROR;
                    errorMsg = exec.message();
                    break;
                }
            }
        }

        if (overallVerdict == null) {
            overallVerdict = allRequiredPassed
                    ? CodingPracticeConstants.STATUS_ACCEPTED
                    : CodingPracticeConstants.STATUS_WRONG_ANSWER;
        }
        // Không đánh dấu ACCEPTED nếu còn test case bắt buộc chưa vượt qua
        if (!allRequiredPassed && CodingPracticeConstants.STATUS_ACCEPTED.equals(overallVerdict)) {
            overallVerdict = CodingPracticeConstants.STATUS_WRONG_ANSWER;
        }

        BigDecimal finalScore = totalEarned.setScale(2, RoundingMode.HALF_UP);
        if (finalScore.compareTo(CodingPracticeConstants.MAX_SCORE) > 0) {
            finalScore = CodingPracticeConstants.MAX_SCORE;
        }

        sub.getResults().clear();
        sub.getResults().addAll(results);
        sub.setStatus(overallVerdict);
        sub.setScore(finalScore);
        sub.setMaxScore(totalMax.setScale(2, RoundingMode.HALF_UP));
        sub.setPassedTests(passedCount);
        sub.setTotalTests(testCases.size());
        sub.setExecutionTimeMs(maxTimeMs);
        sub.setMemoryUsedKb(maxMemKb);
        sub.setCompileOutput(compileOut);
        sub.setErrorMessage(errorMsg);
        sub.setFinishedAt(LocalDateTime.now());
        submissionRepository.save(sub);

        // Cập nhật tiến độ học viên khi SUBMIT
        if (CodingPracticeConstants.RUN_TYPE_SUBMIT.equals(sub.getRunType())) {
            updateProgress(sub, allRequiredPassed);
            if (eventPublisher != null && sub.getUserId() != null) {
                eventPublisher.publishEvent(new LearningActivityCompletedEvent(
                        this, sub.getUserId(), "CODING_SUBMIT", sub.getId(),
                        sub.getScore() != null ? sub.getScore().doubleValue() : null
                ));
            }
        }

        // Cập nhật cờ referenceVerified khi VERIFY_REFERENCE
        if (CodingPracticeConstants.RUN_TYPE_VERIFY_REF.equals(sub.getRunType())) {
            boolean verified = CodingPracticeConstants.STATUS_ACCEPTED.equals(overallVerdict) && allRequiredPassed;
            problem.setReferenceVerified(verified);
            if (verified) problem.setReferenceVerifiedAt(LocalDateTime.now());
            problemRepository.save(problem);
        }

        return sub;
    }

    private void updateProgress(CodingSubmission sub, boolean allRequiredPassed) {
        CodingProblem problem = sub.getProblem();
        String langCode = (sub.getLanguage() != null && sub.getLanguage().getCode() != null)
                ? sub.getLanguage().getCode().toLowerCase() : "python";
        CodingProgress prog = progressRepository
                .findByUserIdAndProblemIdAndLanguageCode(sub.getUserId(), problem.getId(), langCode)
                .orElseGet(() -> {
                    CodingProgress p = new CodingProgress();
                    p.setUserId(sub.getUserId());
                    p.setProblem(problem);
                    p.setLanguageCode(langCode);
                    p.setStatus(CodingPracticeConstants.PROGRESS_ATTEMPTED);
                    p.setBestScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                    p.setTotalSubmissions(0);
                    return p;
                });

        prog.setTotalSubmissions((prog.getTotalSubmissions() != null ? prog.getTotalSubmissions() : 0) + 1);
        prog.setLastSubmittedAt(LocalDateTime.now());

        if (prog.getBestScore() == null || sub.getScore().compareTo(prog.getBestScore()) > 0) {
            prog.setBestScore(sub.getScore());
            prog.setBestSubmissionId(sub.getId());
        }

        if (allRequiredPassed && CodingPracticeConstants.STATUS_ACCEPTED.equals(sub.getStatus())) {
            prog.setStatus(CodingPracticeConstants.PROGRESS_SOLVED);
            prog.setSolvedLanguageCode(sub.getLanguage().getCode());
            if (prog.getFirstSolvedAt() == null) {
                prog.setFirstSolvedAt(LocalDateTime.now());
            }
        }
        progressRepository.save(prog);
    }

    @Transactional
    protected void markInternalError(Long submissionId, String msg) {
        submissionRepository.findById(submissionId).ifPresent(sub -> {
            sub.setStatus(CodingPracticeConstants.STATUS_INTERNAL_ERROR);
            sub.setErrorMessage(msg);
            sub.setFinishedAt(LocalDateTime.now());
            submissionRepository.save(sub);
        });
    }

    public static String assembleSourceCode(CodingProblem problem, CodingTemplate template, String studentCode) {
        String code = studentCode != null ? studentCode : "";
        if (problem != null
                && CodingPracticeConstants.MODE_FUNCTION_BASED.equalsIgnoreCase(problem.getGradingMode())
                && template != null
                && template.getTestHarnessCode() != null
                && !template.getTestHarnessCode().isBlank()) {
            String harness = template.getTestHarnessCode();
            if (harness.contains("{{STUDENT_CODE}}")) {
                return harness.replace("{{STUDENT_CODE}}", code);
            }
            return code + "\n\n" + harness;
        }
        return code;
    }

    public static boolean outputsMatch(String actual, String expected) {
        return normalizeOutput(actual).equals(normalizeOutput(expected));
    }

    public static String normalizeOutput(String raw) {
        if (raw == null) return "";
        String unified = raw.replace("\r\n", "\n").replace("\r", "\n");
        String[] lines = unified.split("\n", -1);
        StringBuilder sb = new StringBuilder();
        for (int i = 0; i < lines.length; i++) {
            sb.append(lines[i].replaceAll("[ \\t]+$", ""));
            if (i < lines.length - 1) sb.append('\n');
        }
        return sb.toString().trim();
    }
}
