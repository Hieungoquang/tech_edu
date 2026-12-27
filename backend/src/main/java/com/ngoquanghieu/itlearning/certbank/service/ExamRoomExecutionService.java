package com.ngoquanghieu.itlearning.certbank.service;

import com.fasterxml.jackson.core.type.TypeReference;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.grading.OfficeGradingDispatcherService;
import com.ngoquanghieu.itlearning.learningpath.event.LearningActivityCompletedEvent;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.context.ApplicationEventPublisher;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import com.ngoquanghieu.itlearning.certbank.entity.ExamPracticalTask;
import com.ngoquanghieu.itlearning.certbank.entity.ExamQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.StudentAnswer;
import com.ngoquanghieu.itlearning.certbank.entity.TaskSubmission;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.StudentAnswerRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import java.util.*;

@Service
public class ExamRoomExecutionService {

    @Autowired
    private CertExamRepository examRepository;

    @Autowired
    private ExamAttemptRepository attemptRepository;

    @Autowired
    private StudentAnswerRepository studentAnswerRepository;

    @Autowired
    private TaskSubmissionRepository submissionRepository;

    @Autowired
    private BankQuestionRepository questionRepository;

    @Autowired
    private CertFileStorageService fileStorageService;

    @Autowired
    private OfficeGradingDispatcherService gradingDispatcher;

    @Autowired(required = false)
    private ApplicationEventPublisher eventPublisher;

    private final ObjectMapper objectMapper = new ObjectMapper();

    @Transactional
    public ExamAttempt startExam(Long examId, CertUser user) {
        CertExam exam = examRepository.findById(examId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài đánh giá!"));

        if (Boolean.TRUE.equals(exam.getHiddenByAdmin()) || CertConstants.EXAM_HIDDEN.equals(exam.getStatus())) {
            throw new IllegalStateException("Bài đánh giá này đang bị ẩn bởi Quản trị viên.");
        }

        if (!CertConstants.EXAM_PUBLISHED.equals(exam.getStatus()) && !user.isAdmin() && !user.isOwner(exam.getCreatedBy())) {
            throw new IllegalStateException("Bài đánh giá này chưa được xuất bản!");
        }

        LocalDateTime now = LocalDateTime.now();
        if (!user.isManager()) {
            if (exam.getOpenAt() != null && now.isBefore(exam.getOpenAt())) {
                throw new IllegalStateException("Bài đánh giá chưa đến thời gian mở.");
            }
            if (exam.getCloseAt() != null && now.isAfter(exam.getCloseAt())) {
                throw new IllegalStateException("Bài đánh giá đã hết thời gian mở.");
            }
        }

        // Kiểm tra điều kiện hoàn thành cấp độ Tin học cơ bản trước khi thi Tin học nâng cao
        if (!user.isManager()
                && CertConstants.LEVEL_ADVANCED.equalsIgnoreCase(exam.getAssessmentLevel())
                && Boolean.TRUE.equals(exam.getRequireBasicPassed())
                && !exam.isPracticeExam()) {
            boolean hasPassedBasic = attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()).stream()
                    .anyMatch(a -> a.getExam() != null
                            && CertConstants.LEVEL_BASIC.equalsIgnoreCase(a.getExam().getAssessmentLevel())
                            && (CertConstants.EVAL_PASSED.equals(a.getEvaluationResult()) || Boolean.TRUE.equals(a.getPassed())));
            if (!hasPassedBasic) {
                throw new IllegalStateException("Bạn cần hoàn thành và đạt cấp độ Tin học cơ bản trước khi tham gia đánh giá Tin học nâng cao.");
            }
        }

        // Kiểm tra xem học viên có lượt làm bài đang dang dở không -> khôi phục
        Optional<ExamAttempt> ongoing = attemptRepository.findFirstByExamIdAndStudentIdAndStatusOrderByStartedAtDesc(
                examId, user.id(), CertConstants.ATTEMPT_IN_PROGRESS);
        if (ongoing.isEmpty()) {
            ongoing = attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()).stream()
                    .filter(a -> a.getExam() != null && a.getExam().getId().equals(examId) && a.isInProgress())
                    .findFirst();
        }
        if (ongoing.isPresent()) {
            ExamAttempt att = ongoing.get();
            LocalDateTime activeDl = att.isPracticalPhase() && att.getPracticalDeadlineAt() != null
                    ? att.getPracticalDeadlineAt()
                    : (att.getTheoryDeadlineAt() != null ? att.getTheoryDeadlineAt() : att.getDeadlineAt());
            if (activeDl == null || now.isBefore(activeDl)) {
                return att; // Tiếp tục bài đánh giá hiện tại (không reset thời gian)
            } else {
                // Đã hết giờ -> tự động khóa & nộp giai đoạn hiện tại
                if (att.isPracticalPhase()) {
                    submitPractical(att.getId(), user, true);
                } else {
                    submitExam(att.getId(), user, true);
                }
            }
        }

        // Kiểm tra giới hạn số lần làm bài (nếu có cấu hình maxAttempts > 0)
        if (!user.isManager() && exam.getMaxAttempts() != null && exam.getMaxAttempts() > 0) {
            long completedCount = attemptRepository.findByStudentIdOrderByStartedAtDesc(user.id()).stream()
                    .filter(a -> a.getExam() != null && a.getExam().getId().equals(examId) && !a.isInProgress())
                    .count();
            if (completedCount >= exam.getMaxAttempts()) {
                throw new IllegalStateException("Bạn đã sử dụng hết " + exam.getMaxAttempts() + " lượt thực hiện cho bài đánh giá này.");
            }
        }

        // Tạo lượt làm bài mới
        ExamAttempt attempt = new ExamAttempt();
        attempt.setExam(exam);
        attempt.setExamVersion(exam.getExamVersion() != null ? exam.getExamVersion() : 1);
        attempt.setStudentId(user.id());
        attempt.setStudentName(user.name());
        attempt.setStartedAt(now);
        boolean hasTimeLimit = !Boolean.FALSE.equals(exam.getEnableTimeLimit());
        int theoryDur = exam.getTheoryDurationMinutes() != null && exam.getTheoryDurationMinutes() > 0
                ? exam.getTheoryDurationMinutes()
                : (exam.getDurationMinutes() != null && exam.getDurationMinutes() > 0 ? exam.getDurationMinutes() : 45);
        int practicalDur = exam.getPracticalDurationMinutes() != null && exam.getPracticalDurationMinutes() > 0
                ? exam.getPracticalDurationMinutes()
                : (exam.getDurationMinutes() != null && exam.getDurationMinutes() > 0 ? exam.getDurationMinutes() : 45);

        boolean hasPracticalTasks = exam.getExamTasks() != null && !exam.getExamTasks().isEmpty();
        if (hasPracticalTasks && exam.isTheoryOnly()) {
            exam.setExamFormat(CertConstants.FORMAT_COMBINED);
            examRepository.save(exam);
        }

        if (exam.isPracticeOnly()) {
            LocalDateTime pDl = hasTimeLimit ? now.plusMinutes(practicalDur) : now.plusHours(24);
            if (exam.getCloseAt() != null && exam.getCloseAt().isBefore(pDl) && !user.isManager()) pDl = exam.getCloseAt();
            attempt.setPracticalStartedAt(now);
            attempt.setPracticalDeadlineAt(pDl);
            attempt.setDeadlineAt(pDl);
            attempt.setStatus(CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS);
        } else {
            LocalDateTime tDl = hasTimeLimit ? now.plusMinutes(theoryDur) : now.plusHours(24);
            if (exam.getCloseAt() != null && exam.getCloseAt().isBefore(tDl) && !user.isManager()) tDl = exam.getCloseAt();
            attempt.setTheoryStartedAt(now);
            attempt.setTheoryDeadlineAt(tDl);
            attempt.setDeadlineAt(tDl);
            attempt.setStatus(hasPracticalTasks ? CertConstants.ATTEMPT_THEORY_IN_PROGRESS : CertConstants.ATTEMPT_IN_PROGRESS);
        }
        attempt = attemptRepository.save(attempt);

        // Lấy câu hỏi & chốt snapshot phiên bản câu hỏi tại thời điểm bắt đầu làm bài
        if (!exam.isPracticeOnly()) {
            List<BankQuestion> questionsToTake = new ArrayList<>();
            Map<Long, BigDecimal> manualScoreByQId = new HashMap<>();

            if (exam.isRandomMode()) {
                questionsToTake = pickRandomQuestions(exam);
            } else {
                for (ExamQuestion eq : exam.getExamQuestions()) {
                    questionsToTake.add(eq.getQuestion());
                    if (!Boolean.TRUE.equals(exam.getAutoDistributeScores()) && eq.getQuestionScore() != null) {
                        manualScoreByQId.put(eq.getQuestion().getId(), eq.getQuestionScore());
                    }
                }
            }

            if (Boolean.TRUE.equals(exam.getShuffleQuestions())) {
                Collections.shuffle(questionsToTake);
            }

            int qOrder = 1;
            BigDecimal effectiveMcq = exam.getEffectiveMcqTotal();
            BigDecimal totalRawManualWeight = BigDecimal.ZERO;
            boolean useManualWeights = !Boolean.TRUE.equals(exam.getAutoDistributeScores()) && !manualScoreByQId.isEmpty();
            if (useManualWeights) {
                for (BankQuestion q : questionsToTake) {
                    BigDecimal w = manualScoreByQId.get(q.getId());
                    if (w == null || w.compareTo(BigDecimal.ZERO) <= 0) {
                        w = q.getScore() != null && q.getScore() > 0 ? BigDecimal.valueOf(q.getScore()) : BigDecimal.ONE;
                    }
                    totalRawManualWeight = totalRawManualWeight.add(w);
                }
            }

            BigDecimal evenWeight = questionsToTake.isEmpty()
                    ? BigDecimal.ZERO
                    : effectiveMcq.divide(BigDecimal.valueOf(questionsToTake.size()), 6, RoundingMode.HALF_UP);

            for (BankQuestion q : questionsToTake) {
                StudentAnswer sa = new StudentAnswer();
                sa.setAttempt(attempt);
                sa.setQuestion(q);
                sa.setOrderIndex(qOrder++);
                sa.setRawScore(q.getScore() != null ? BigDecimal.valueOf(q.getScore()).setScale(2, RoundingMode.HALF_UP) : BigDecimal.ONE);
                sa.setFlagged(false);

                BigDecimal weight;
                if (useManualWeights && totalRawManualWeight.compareTo(BigDecimal.ZERO) > 0) {
                    BigDecimal rawW = manualScoreByQId.get(q.getId());
                    if (rawW == null || rawW.compareTo(BigDecimal.ZERO) <= 0) {
                        rawW = q.getScore() != null && q.getScore() > 0 ? BigDecimal.valueOf(q.getScore()) : BigDecimal.ONE;
                    }
                    // Quy đổi tỷ lệ về effectiveMcq (thang 10)
                    weight = rawW.multiply(effectiveMcq).divide(totalRawManualWeight, 6, RoundingMode.HALF_UP);
                } else {
                    weight = evenWeight;
                }
                sa.setExactWeight(weight.setScale(6, RoundingMode.HALF_UP));
                sa.setMaxScore(weight.setScale(2, RoundingMode.HALF_UP));

                // Shuffling options
                List<QuestionOption> opts = new ArrayList<>(q.getOptions());
                if (Boolean.TRUE.equals(exam.getShuffleOptions())) {
                    Collections.shuffle(opts);
                }
                List<String> optIdStrings = opts.stream().map(o -> String.valueOf(o.getId())).toList();
                sa.setOptionOrder(String.join(",", optIdStrings));

                // Lưu snapshot câu hỏi tại thời điểm bắt đầu làm bài
                sa.setQuestionSnapshotJson(buildQuestionSnapshot(q, opts));

                studentAnswerRepository.save(sa);
            }
        }

        // Chuẩn bị các bài nộp thực hành (Chỉ khi bài đánh giá có bài thực hành)
        if (hasPracticalTasks) {
            for (ExamPracticalTask et : exam.getExamTasks()) {
                TaskSubmission sub = new TaskSubmission();
                sub.setAttempt(attempt);
                sub.setTask(et.getTask());
                sub.setExamScore(et.getExamScore() != null ? et.getExamScore().setScale(2, RoundingMode.HALF_UP) : BigDecimal.ZERO);
                sub.setGraded(false);
                submissionRepository.save(sub);
            }
        }

        return attempt;
    }

    private String buildQuestionSnapshot(BankQuestion q, List<QuestionOption> orderedOptions) {
        try {
            Map<String, Object> snap = new LinkedHashMap<>();
            snap.put("questionId", q.getId());
            snap.put("content", q.getContent());
            snap.put("type", q.getType());
            snap.put("difficulty", q.getDifficulty());
            snap.put("explanation", q.getExplanation());
            snap.put("topicName", q.getTopic() != null ? q.getTopic().getName() : (q.getSubject() != null ? q.getSubject().getName() : "Chung"));
            snap.put("subjectName", q.getSubject() != null ? q.getSubject().getName() : "");
            snap.put("correctTextAnswer", q.getCorrectTextAnswer());
            snap.put("matchingPairsJson", q.getMatchingPairsJson());
            List<Map<String, Object>> optSnaps = new ArrayList<>();
            for (QuestionOption o : orderedOptions) {
                Map<String, Object> om = new LinkedHashMap<>();
                om.put("id", o.getId());
                om.put("content", o.getContent());
                om.put("isCorrect", Boolean.TRUE.equals(o.getIsCorrect()));
                optSnaps.add(om);
            }
            snap.put("options", optSnaps);
            return objectMapper.writeValueAsString(snap);
        } catch (Exception e) {
            return null;
        }
    }

    private List<BankQuestion> pickRandomQuestions(CertExam exam) {
        Long subId = exam.getSubject().getId();
        int totalNeeded = exam.getRandomCount() != null ? Math.max(0, exam.getRandomCount()) : 20;

        int easyPct = exam.getEasyPercent() != null ? Math.max(0, exam.getEasyPercent()) : 40;
        int medPct = exam.getMediumPercent() != null ? Math.max(0, exam.getMediumPercent()) : 40;
        int easyNeeded = (int) Math.round(totalNeeded * (easyPct / 100.0));
        int medNeeded = (int) Math.round(totalNeeded * (medPct / 100.0));
        int hardNeeded = Math.max(0, totalNeeded - easyNeeded - medNeeded);

        Long topicId = exam.getRandomTopicId();
        List<BankQuestion> easyPool = filterVerifiedAndTopic(
                questionRepository.findBySubjectIdAndStatusAndDifficulty(subId, CertConstants.CONTENT_ACTIVE, CertConstants.EASY), topicId);
        List<BankQuestion> medPool = filterVerifiedAndTopic(
                questionRepository.findBySubjectIdAndStatusAndDifficulty(subId, CertConstants.CONTENT_ACTIVE, CertConstants.MEDIUM), topicId);
        List<BankQuestion> hardPool = filterVerifiedAndTopic(
                questionRepository.findBySubjectIdAndStatusAndDifficulty(subId, CertConstants.CONTENT_ACTIVE, CertConstants.HARD), topicId);

        List<BankQuestion> picked = new ArrayList<>();
        picked.addAll(sample(easyPool, easyNeeded));
        picked.addAll(sample(medPool, medNeeded));
        picked.addAll(sample(hardPool, hardNeeded));

        // Bù nếu một độ khó không đủ câu
        if (picked.size() < totalNeeded) {
            Set<Long> usedIds = new HashSet<>();
            for (BankQuestion q : picked) usedIds.add(q.getId());
            List<BankQuestion> remaining = new ArrayList<>();
            for (BankQuestion q : easyPool) if (!usedIds.contains(q.getId())) remaining.add(q);
            for (BankQuestion q : medPool) if (!usedIds.contains(q.getId())) remaining.add(q);
            for (BankQuestion q : hardPool) if (!usedIds.contains(q.getId())) remaining.add(q);
            picked.addAll(sample(remaining, totalNeeded - picked.size()));
        }

        return picked;
    }

    private List<BankQuestion> filterVerifiedAndTopic(List<BankQuestion> list, Long topicId) {
        if (list == null) return List.of();
        return list.stream()
                .filter(q -> !Boolean.TRUE.equals(q.getAiGenerated()) || Boolean.TRUE.equals(q.getAiVerified()))
                .filter(q -> topicId == null || (q.getTopic() != null && topicId.equals(q.getTopic().getId())))
                .toList();
    }

    private <T> List<T> sample(List<T> list, int n) {
        if (list == null || list.isEmpty() || n <= 0) return List.of();
        List<T> copy = new ArrayList<>(list);
        Collections.shuffle(copy);
        return copy.subList(0, Math.min(n, copy.size()));
    }

    @Transactional
    public void saveAnswer(Long attemptId, Long questionId, List<Long> optionIds) {
        saveAnswerFull(attemptId, questionId, optionIds, null, null, null);
    }

    @Transactional
    public void saveAnswerFull(Long attemptId, Long questionId, List<Long> optionIds, String answerText, Boolean flagged, CertUser user) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lượt làm bài."));
        if (user != null && !user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            throw new SecurityException("Bạn không có quyền chỉnh sửa bài làm của người khác.");
        }
        if (!attempt.isTheoryPhase()) {
            throw new IllegalStateException("Phần thi lý thuyết đã nộp hoặc đã kết thúc, không thể cập nhật đáp án.");
        }
        LocalDateTime theoryDl = attempt.getTheoryDeadlineAt() != null ? attempt.getTheoryDeadlineAt() : attempt.getDeadlineAt();
        if (theoryDl != null && LocalDateTime.now().isAfter(theoryDl.plusSeconds(5))) {
            throw new IllegalStateException("Đã hết thời gian làm phần lý thuyết.");
        }

        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);
        for (StudentAnswer sa : answers) {
            if (sa.getQuestion().getId().equals(questionId)) {
                if (optionIds != null) {
                    if (optionIds.isEmpty()) {
                        sa.setSelectedOptionIds("");
                    } else {
                        List<String> s = optionIds.stream().distinct().map(String::valueOf).toList();
                        sa.setSelectedOptionIds(String.join(",", s));
                    }
                }
                if (answerText != null) {
                    sa.setAnswerText(answerText);
                }
                if (flagged != null) {
                    sa.setFlagged(flagged);
                }
                studentAnswerRepository.save(sa);
                break;
            }
        }
    }

    @Transactional
    public void uploadPracticalFile(Long attemptId, Long taskId, MultipartFile file) throws IOException {
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElseThrow();
        if (!attempt.isPracticalPhase() && !attempt.isInProgress()) {
            throw new IllegalStateException("Phiên làm bài thực hành chưa mở hoặc đã kết thúc!");
        }
        LocalDateTime pDl = attempt.getPracticalDeadlineAt() != null ? attempt.getPracticalDeadlineAt() : attempt.getDeadlineAt();
        if (pDl != null && LocalDateTime.now().isAfter(pDl.plusSeconds(5))) {
            throw new IllegalStateException("Đã hết thời gian làm phần thực hành!");
        }
        if (file == null || file.isEmpty()) {
            throw new IllegalArgumentException("Vui lòng chọn tệp bài làm để tải lên.");
        }
        if (file.getSize() > 15L * 1024 * 1024) {
            throw new IllegalArgumentException("Tệp tải lên vượt quá giới hạn 15MB.");
        }

        TaskSubmission sub = submissionRepository.findByAttemptIdAndTaskId(attemptId, taskId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài thực hành trong bài đánh giá!"));

        String subjectCode = sub.getTask().getSubject() != null ? sub.getTask().getSubject().getCode() : null;
        String subjectName = sub.getTask().getSubject() != null ? sub.getTask().getSubject().getName() : null;
        String allowedExt = CertConstants.allowedSubmissionExtension(
                subjectCode, subjectName, sub.getTask().getTitle(), sub.getTask().getTemplateFileName());
        Set<String> exts = allowedExt != null ? Set.of(allowedExt) : Set.of(".docx", ".xlsx", ".pptx");

        String storedPath = fileStorageService.store(file, "submissions/" + attemptId, exts);
        sub.setOriginalFileName(file.getOriginalFilename());
        sub.setStoredPath(storedPath);
        sub.setFileContent(file.getBytes());
        sub.setFileSize(file.getSize());
        sub.setUploadedAt(LocalDateTime.now());
        submissionRepository.save(sub);
    }

    @Transactional
    public ExamAttempt submitTheory(Long attemptId, CertUser user, boolean autoSubmit) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lượt làm bài."));
        if (user != null && !user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            throw new SecurityException("Bạn không có quyền nộp bài làm của người khác.");
        }
        if (!attempt.isTheoryPhase()) return attempt;

        LocalDateTime now = LocalDateTime.now();
        attempt.setTheorySubmittedAt(now);
        attempt.setAutoSubmitted(autoSubmit);

        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);
        BigDecimal totalMcqExact = BigDecimal.ZERO;
        int correctCount = 0;

        for (StudentAnswer sa : answers) {
            boolean isCorrect = evaluateStudentAnswer(sa);
            sa.setIsCorrect(isCorrect);
            BigDecimal weight = sa.getExactWeight() != null
                    ? sa.getExactWeight()
                    : (sa.getMaxScore() != null ? sa.getMaxScore() : BigDecimal.ZERO);
            BigDecimal scoreEarned = isCorrect
                    ? weight.setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            sa.setScoreEarned(scoreEarned);
            studentAnswerRepository.save(sa);

            if (isCorrect) {
                correctCount++;
                totalMcqExact = totalMcqExact.add(weight);
            }
        }

        BigDecimal mcqMax = attempt.getExam().getEffectiveMcqTotal();
        BigDecimal mcqFinal = totalMcqExact.setScale(2, RoundingMode.HALF_UP);
        if (mcqFinal.compareTo(mcqMax) > 0) mcqFinal = mcqMax;

        // Quy đổi điểm lý thuyết về thang 10
        BigDecimal theory10;
        if (mcqMax.compareTo(BigDecimal.ZERO) > 0 && (totalMcqExact.compareTo(BigDecimal.ZERO) > 0 || correctCount == 0)) {
            theory10 = totalMcqExact.multiply(CertConstants.MAX_SCORE_SCALE_10).divide(mcqMax, 2, RoundingMode.HALF_UP);
        } else if (!answers.isEmpty()) {
            theory10 = BigDecimal.valueOf(correctCount)
                    .multiply(CertConstants.MAX_SCORE_SCALE_10)
                    .divide(BigDecimal.valueOf(answers.size()), 2, RoundingMode.HALF_UP);
        } else {
            theory10 = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (theory10.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) theory10 = CertConstants.MAX_SCORE_SCALE_10;

        attempt.setCorrectCount(correctCount);
        attempt.setQuestionCount(answers.size());
        attempt.setMcqScore(mcqFinal);
        attempt.setMcqMaxScore(mcqMax);
        attempt.setTheoryScore10(theory10);

        CertExam exam = attempt.getExam();
        boolean hasPracticalTasks = exam.getExamTasks() != null && !exam.getExamTasks().isEmpty();
        BigDecimal tPass = exam.getTheoryPassScore() != null ? exam.getTheoryPassScore() : CertConstants.DEFAULT_PASS_SCORE;
        if (!hasPracticalTasks) {
            attempt.setSubmittedAt(now);
            attempt.setStatus(CertConstants.ATTEMPT_GRADED);
            attempt.setTotalScore(theory10);
            attempt.setMaxScore(CertConstants.MAX_SCORE_SCALE_10);
            attempt.setReferenceAverageScore(theory10);
            attempt.setPassScore(tPass);
            boolean ok = theory10.compareTo(tPass) >= 0;
            attempt.setPassed(ok);
            attempt.setEvaluationResult(ok ? CertConstants.EVAL_PASSED : CertConstants.EVAL_FAILED);
        } else if (theory10.compareTo(tPass) >= 0) {
            // Đạt điểm ngưỡng phần Lý thuyết -> tự động chuyển thẳng sang phần Thực hành
            if (exam.isTheoryOnly()) {
                exam.setExamFormat(CertConstants.FORMAT_COMBINED);
                examRepository.save(exam);
            }
            // Đảm bảo đã tạo TaskSubmission cho tất cả bài thực hành của đề
            if (submissionRepository.findByAttemptIdOrderByIdAsc(attemptId).isEmpty()) {
                for (ExamPracticalTask et : exam.getExamTasks()) {
                    TaskSubmission sub = new TaskSubmission();
                    sub.setAttempt(attempt);
                    sub.setTask(et.getTask());
                    sub.setExamScore(et.getExamScore());
                    submissionRepository.save(sub);
                }
            }
            boolean hasTimeLimit = !Boolean.FALSE.equals(exam.getEnableTimeLimit());
            int practicalDur = exam.getPracticalDurationMinutes() != null && exam.getPracticalDurationMinutes() > 0
                    ? exam.getPracticalDurationMinutes()
                    : (exam.getDurationMinutes() != null && exam.getDurationMinutes() > 0 ? exam.getDurationMinutes() : 45);
            LocalDateTime pDl = hasTimeLimit ? now.plusMinutes(practicalDur) : now.plusHours(24);
            if (exam.getCloseAt() != null && exam.getCloseAt().isBefore(pDl) && (user == null || !user.isManager())) {
                pDl = exam.getCloseAt();
            }
            attempt.setPracticalStartedAt(now);
            attempt.setPracticalDeadlineAt(pDl);
            attempt.setDeadlineAt(pDl);
            attempt.setStatus(CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS);
        } else {
            attempt.setStatus(CertConstants.ATTEMPT_THEORY_SUBMITTED);
        }
        ExamAttempt saved = attemptRepository.save(attempt);
        if (eventPublisher != null && saved.getStudentId() != null) {
            Double scoreVal = saved.getTotalScore() != null ? saved.getTotalScore().doubleValue() : null;
            Long examId = saved.getExam() != null ? saved.getExam().getId() : null;
            eventPublisher.publishEvent(new LearningActivityCompletedEvent(this, saved.getStudentId(), "ASSESSMENT_COMPLETE", examId, scoreVal));
        }
        return saved;
    }

    @Transactional
    public ExamAttempt startPractical(Long attemptId, CertUser user) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lượt làm bài."));
        if (user != null && !user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            throw new SecurityException("Bạn không có quyền truy cập lượt thi này.");
        }
        if (attempt.isPracticalPhase()) return attempt;
        if (!CertConstants.ATTEMPT_THEORY_SUBMITTED.equals(attempt.getStatus())) {
            throw new IllegalStateException("Bạn cần nộp phần Lý thuyết trước khi bắt đầu phần Thực hành.");
        }
        BigDecimal theoryScore = attempt.getTheoryScore10() != null ? attempt.getTheoryScore10() : BigDecimal.ZERO;
        BigDecimal tPass = attempt.getExam() != null && attempt.getExam().getTheoryPassScore() != null
                ? attempt.getExam().getTheoryPassScore()
                : CertConstants.DEFAULT_PASS_SCORE;
        if (theoryScore.compareTo(tPass) < 0) {
            throw new IllegalStateException("Điểm trắc nghiệm dưới " + tPass + " (" + theoryScore + "/10), không được làm phần thực hành.");
        }

        LocalDateTime now = LocalDateTime.now();
        CertExam exam = attempt.getExam();
        boolean hasTimeLimit = !Boolean.FALSE.equals(exam.getEnableTimeLimit());
        int practicalDur = exam.getPracticalDurationMinutes() != null && exam.getPracticalDurationMinutes() > 0
                ? exam.getPracticalDurationMinutes()
                : (exam.getDurationMinutes() != null && exam.getDurationMinutes() > 0 ? exam.getDurationMinutes() : 45);
        LocalDateTime pDl = hasTimeLimit ? now.plusMinutes(practicalDur) : now.plusHours(24);
        if (exam.getCloseAt() != null && exam.getCloseAt().isBefore(pDl) && (user == null || !user.isManager())) {
            pDl = exam.getCloseAt();
        }
        attempt.setPracticalStartedAt(now);
        attempt.setPracticalDeadlineAt(pDl);
        attempt.setDeadlineAt(pDl);
        attempt.setStatus(CertConstants.ATTEMPT_PRACTICAL_IN_PROGRESS);
        ExamAttempt saved = attemptRepository.save(attempt);
        if (eventPublisher != null && saved.getStudentId() != null) {
            Double scoreVal = saved.getTotalScore() != null ? saved.getTotalScore().doubleValue() : null;
            Long examId = saved.getExam() != null ? saved.getExam().getId() : null;
            eventPublisher.publishEvent(new LearningActivityCompletedEvent(this, saved.getStudentId(), "ASSESSMENT_COMPLETE", examId, scoreVal));
        }
        return saved;
    }

    @Transactional
    public ExamAttempt retakeTheory(Long attemptId, CertUser user) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lượt làm bài."));
        if (user != null && !user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            throw new SecurityException("Bạn không có quyền thao tác lượt thi này.");
        }
        if (CertConstants.ATTEMPT_THEORY_SUBMITTED.equals(attempt.getStatus())) {
            attempt.setStatus(CertConstants.ATTEMPT_GRADED);
            attempt.setSubmittedAt(LocalDateTime.now());
            attempt.setTotalScore(attempt.getTheoryScore10() != null ? attempt.getTheoryScore10() : BigDecimal.ZERO);
            attempt.setPassed(false);
            attemptRepository.save(attempt);
        }
        return startExam(attempt.getExam().getId(), user);
    }

    @Transactional
    public ExamAttempt submitPractical(Long attemptId, CertUser user, boolean autoSubmit) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lượt làm bài."));
        if (user != null && !user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            throw new SecurityException("Bạn không có quyền nộp bài làm của người khác.");
        }
        if (attempt.isFinished()) return attempt;

        LocalDateTime now = LocalDateTime.now();
        attempt.setPracticalSubmittedAt(now);
        attempt.setSubmittedAt(now);
        if (autoSubmit) attempt.setAutoSubmitted(true);

        List<TaskSubmission> submissions = submissionRepository.findByAttemptIdOrderByIdAsc(attemptId);
        BigDecimal totalPracticalExact = BigDecimal.ZERO;
        BigDecimal totalPracticalMax = BigDecimal.ZERO;
        int totalNeedsReview = 0;

        for (TaskSubmission sub : submissions) {
            BigDecimal taskMax = sub.getExamScore() != null ? sub.getExamScore() : BigDecimal.ZERO;
            totalPracticalMax = totalPracticalMax.add(taskMax);
            if (sub.hasFile()) {
                try {
                    byte[] bytes = fileStorageService.read(sub.getStoredPath());
                    var eval = gradingDispatcher.gradeSubmission(sub, bytes);
                    sub.setRawScore(eval.rawScore);
                    sub.setRawMaxScore(eval.rawMaxScore);
                    sub.setScaledScore(eval.scaledScore);
                    sub.setGradingSummary(eval.summaryText);
                    sub.setGraded(true);
                    sub.setGradingStatus(eval.gradingStatus);
                    sub.setNeedsReviewCount(eval.needsReviewCount);
                    totalNeedsReview += eval.needsReviewCount;
                    sub.getResults().clear();
                    sub.getResults().addAll(eval.results);
                    submissionRepository.save(sub);
                    totalPracticalExact = totalPracticalExact.add(eval.exactScaledScore != null ? eval.exactScaledScore : eval.scaledScore);
                } catch (Exception e) {
                    sub.setGradingSummary("Lỗi phân tích file: " + e.getMessage());
                    sub.setGraded(true);
                    sub.setGradingStatus(CertConstants.SUBMISSION_PENDING_REVIEW);
                    sub.setNeedsReviewCount(1);
                    totalNeedsReview += 1;
                    submissionRepository.save(sub);
                }
            } else {
                sub.setRawScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                sub.setScaledScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                sub.setGradingSummary("Chưa nộp bài làm.");
                sub.setGraded(true);
                sub.setGradingStatus(CertConstants.SUBMISSION_AUTO_GRADED);
                sub.setNeedsReviewCount(0);
                submissionRepository.save(sub);
            }
        }

        BigDecimal practicalMaxRounded = totalPracticalMax.setScale(2, RoundingMode.HALF_UP);
        BigDecimal practicalFinal = totalPracticalExact.setScale(2, RoundingMode.HALF_UP);
        if (practicalFinal.compareTo(practicalMaxRounded) > 0) practicalFinal = practicalMaxRounded;

        // Quy đổi điểm thực hành về thang 10
        BigDecimal practical10 = practicalMaxRounded.compareTo(BigDecimal.ZERO) > 0
                ? totalPracticalExact.multiply(CertConstants.MAX_SCORE_SCALE_10).divide(practicalMaxRounded, 2, RoundingMode.HALF_UP)
                : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        if (practical10.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) practical10 = CertConstants.MAX_SCORE_SCALE_10;

        attempt.setPracticalScore(practicalFinal);
        attempt.setPracticalMaxScore(practicalMaxRounded);
        attempt.setPracticalScore10(practical10);

        CertExam exam = attempt.getExam();
        BigDecimal theory10 = attempt.getTheoryScore10() != null ? attempt.getTheoryScore10() : BigDecimal.ZERO;
        BigDecimal refAvg = exam.isPracticeOnly()
                ? practical10
                : theory10.add(practical10).divide(new BigDecimal("2"), 2, RoundingMode.HALF_UP);
        attempt.setReferenceAverageScore(refAvg);
        attempt.setTotalScore(refAvg);
        attempt.setMaxScore(CertConstants.MAX_SCORE_SCALE_10);

        BigDecimal tPass = exam.getTheoryPassScore() != null ? exam.getTheoryPassScore() : CertConstants.DEFAULT_PASS_SCORE;
        BigDecimal pPass = exam.getPracticalPassScore() != null ? exam.getPracticalPassScore() : CertConstants.DEFAULT_PASS_SCORE;
        attempt.setPassScore(pPass);

        if (totalNeedsReview > 0) {
            attempt.setStatus(CertConstants.ATTEMPT_NEEDS_REVIEW);
            attempt.setEvaluationResult(CertConstants.EVAL_PENDING_REVIEW);
            attempt.setPassed(false);
        } else {
            boolean ok = exam.isPracticeOnly()
                    ? practical10.compareTo(pPass) >= 0
                    : (theory10.compareTo(tPass) >= 0 && practical10.compareTo(pPass) >= 0);
            attempt.setStatus(CertConstants.ATTEMPT_COMPLETED);
            attempt.setEvaluationResult(ok ? CertConstants.EVAL_PASSED : CertConstants.EVAL_FAILED);
            attempt.setPassed(ok);
        }

        ExamAttempt saved = attemptRepository.save(attempt);
        if (eventPublisher != null && saved.getStudentId() != null) {
            Double scoreVal = saved.getTotalScore() != null ? saved.getTotalScore().doubleValue() : null;
            Long examId = saved.getExam() != null ? saved.getExam().getId() : null;
            eventPublisher.publishEvent(new LearningActivityCompletedEvent(this, saved.getStudentId(), "ASSESSMENT_COMPLETE", examId, scoreVal));
        }
        return saved;
    }

    @Transactional
    public ExamAttempt submitExam(Long attemptId, CertUser user, boolean autoSubmit) {
        ExamAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy lượt làm bài."));
        if (user != null && !user.isAdmin() && !attempt.getStudentId().equals(user.id())) {
            throw new SecurityException("Bạn không có quyền nộp bài làm của người khác.");
        }
        // Idempotent: không cho phép nộp bài trùng lặp
        if (!attempt.isInProgress()) return attempt;

        attempt.setSubmittedAt(LocalDateTime.now());
        attempt.setStatus(CertConstants.ATTEMPT_GRADED);
        attempt.setAutoSubmitted(autoSubmit);

        // Chấm điểm tự động tất cả 5 loại câu hỏi (không dùng LLM, ưu tiên snapshot)
        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);
        BigDecimal totalMcqExact = BigDecimal.ZERO;
        int correctCount = 0;

        for (StudentAnswer sa : answers) {
            boolean isCorrect = evaluateStudentAnswer(sa);
            sa.setIsCorrect(isCorrect);

            BigDecimal weight = sa.getExactWeight() != null
                    ? sa.getExactWeight()
                    : (sa.getMaxScore() != null ? sa.getMaxScore() : BigDecimal.ZERO);
            BigDecimal scoreEarned = isCorrect
                    ? weight.setScale(2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            sa.setScoreEarned(scoreEarned);
            studentAnswerRepository.save(sa);

            if (isCorrect) {
                correctCount++;
                totalMcqExact = totalMcqExact.add(weight);
            }
        }

        BigDecimal mcqMax = attempt.getExam().getEffectiveMcqTotal();
        BigDecimal mcqFinal = totalMcqExact.setScale(2, RoundingMode.HALF_UP);
        if (mcqMax.compareTo(BigDecimal.ZERO) > 0 && mcqFinal.compareTo(mcqMax) > 0) mcqFinal = mcqMax;

        BigDecimal theory10;
        if (mcqMax.compareTo(BigDecimal.ZERO) > 0 && (totalMcqExact.compareTo(BigDecimal.ZERO) > 0 || correctCount == 0)) {
            theory10 = totalMcqExact.multiply(CertConstants.MAX_SCORE_SCALE_10).divide(mcqMax, 2, RoundingMode.HALF_UP);
        } else if (!answers.isEmpty()) {
            theory10 = BigDecimal.valueOf(correctCount)
                    .multiply(CertConstants.MAX_SCORE_SCALE_10)
                    .divide(BigDecimal.valueOf(answers.size()), 2, RoundingMode.HALF_UP);
        } else {
            theory10 = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        if (theory10.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) theory10 = CertConstants.MAX_SCORE_SCALE_10;

        attempt.setCorrectCount(correctCount);
        attempt.setQuestionCount(answers.size());
        attempt.setMcqScore(mcqFinal);
        attempt.setMcqMaxScore(mcqMax);
        attempt.setTheoryScore10(theory10);

        // Chấm phần thực hành tự động (nếu có)
        List<TaskSubmission> submissions = submissionRepository.findByAttemptIdOrderByIdAsc(attemptId);
        BigDecimal totalPracticalExact = BigDecimal.ZERO;
        BigDecimal totalPracticalMax = BigDecimal.ZERO;

        for (TaskSubmission sub : submissions) {
            BigDecimal taskMax = sub.getExamScore() != null ? sub.getExamScore() : BigDecimal.ZERO;
            totalPracticalMax = totalPracticalMax.add(taskMax);
            if (sub.hasFile()) {
                try {
                    byte[] bytes = fileStorageService.read(sub.getStoredPath());
                    var eval = gradingDispatcher.gradeSubmission(sub, bytes);
                    sub.setRawScore(eval.rawScore);
                    sub.setRawMaxScore(eval.rawMaxScore);
                    sub.setScaledScore(eval.scaledScore);
                    sub.setGradingSummary(eval.summaryText);
                    sub.setGraded(true);
                    sub.getResults().clear();
                    sub.getResults().addAll(eval.results);
                    submissionRepository.save(sub);
                    totalPracticalExact = totalPracticalExact.add(eval.exactScaledScore != null ? eval.exactScaledScore : eval.scaledScore);
                } catch (Exception e) {
                    sub.setGradingSummary("Lỗi phân tích file: " + e.getMessage());
                    sub.setGraded(true);
                    submissionRepository.save(sub);
                }
            } else {
                sub.setRawScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                sub.setScaledScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
                sub.setGradingSummary("Chưa nộp bài làm.");
                sub.setGraded(true);
                submissionRepository.save(sub);
            }
        }

        BigDecimal practicalMaxRounded = totalPracticalMax.setScale(2, RoundingMode.HALF_UP);
        BigDecimal practicalFinal = totalPracticalExact.setScale(2, RoundingMode.HALF_UP);
        if (practicalFinal.compareTo(practicalMaxRounded) > 0) practicalFinal = practicalMaxRounded;

        attempt.setPracticalScore(practicalFinal);
        attempt.setPracticalMaxScore(practicalMaxRounded);

        BigDecimal maxScore = mcqMax.add(practicalMaxRounded).setScale(2, RoundingMode.HALF_UP);
        BigDecimal grandTotal = totalMcqExact.add(totalPracticalExact).setScale(2, RoundingMode.HALF_UP);
        if (grandTotal.compareTo(maxScore) > 0) grandTotal = maxScore;
        if (grandTotal.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) {
            grandTotal = CertConstants.MAX_SCORE_SCALE_10;
        }
        if (grandTotal.compareTo(BigDecimal.ZERO) < 0) {
            grandTotal = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }

        BigDecimal passScore = attempt.getExam().getTheoryPassScore() != null
                ? attempt.getExam().getTheoryPassScore()
                : (attempt.getExam().getPassScore() != null ? attempt.getExam().getPassScore() : CertConstants.DEFAULT_PASS_SCORE);
        if (submissions.isEmpty()) {
            attempt.setTotalScore(theory10);
            attempt.setReferenceAverageScore(theory10);
            attempt.setMaxScore(CertConstants.MAX_SCORE_SCALE_10);
            attempt.setPassScore(passScore);
            boolean ok = theory10.compareTo(passScore) >= 0;
            attempt.setPassed(ok);
            attempt.setEvaluationResult(ok ? CertConstants.EVAL_PASSED : CertConstants.EVAL_FAILED);
        } else {
            BigDecimal practical10 = practicalMaxRounded.compareTo(BigDecimal.ZERO) > 0
                    ? practicalFinal.multiply(CertConstants.MAX_SCORE_SCALE_10).divide(practicalMaxRounded, 2, RoundingMode.HALF_UP)
                    : BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
            if (practical10.compareTo(CertConstants.MAX_SCORE_SCALE_10) > 0) practical10 = CertConstants.MAX_SCORE_SCALE_10;
            BigDecimal refAvg = theory10.add(practical10).divide(BigDecimal.valueOf(2), 2, RoundingMode.HALF_UP);
            attempt.setPracticalScore10(practical10);
            attempt.setReferenceAverageScore(refAvg);
            attempt.setTotalScore(refAvg);
            attempt.setMaxScore(CertConstants.MAX_SCORE_SCALE_10);
            attempt.setPassScore(passScore);
            BigDecimal pPass = attempt.getExam().getPracticalPassScore() != null ? attempt.getExam().getPracticalPassScore() : passScore;
            boolean ok = theory10.compareTo(passScore) >= 0 && practical10.compareTo(pPass) >= 0;
            attempt.setPassed(ok);
            attempt.setEvaluationResult(ok ? CertConstants.EVAL_PASSED : CertConstants.EVAL_FAILED);
        }

        ExamAttempt saved = attemptRepository.save(attempt);
        if (eventPublisher != null && saved.getStudentId() != null) {
            Double scoreVal = saved.getTotalScore() != null ? saved.getTotalScore().doubleValue() : null;
            Long examId = saved.getExam() != null ? saved.getExam().getId() : null;
            eventPublisher.publishEvent(new LearningActivityCompletedEvent(this, saved.getStudentId(), "ASSESSMENT_COMPLETE", examId, scoreVal));
        }
        return saved;
    }

    /**
     * Chấm điểm xác định (deterministic) cho cả 5 loại câu hỏi.
     * Ưu tiên dùng snapshot câu hỏi đã chốt khi bắt đầu làm bài để việc sửa đề không làm sai lệch kết quả cũ.
     */
    @SuppressWarnings("unchecked")
    private boolean evaluateStudentAnswer(StudentAnswer sa) {
        if (!sa.isAnswered()) return false;

        String qType = sa.getQuestion() != null ? sa.getQuestion().getType() : CertConstants.SINGLE_CHOICE;
        Set<Long> correctOptionIds = null;
        String correctTextAnswer = sa.getQuestion() != null ? sa.getQuestion().getCorrectTextAnswer() : null;
        String matchingPairsJson = sa.getQuestion() != null ? sa.getQuestion().getMatchingPairsJson() : null;

        // Đọc từ snapshot nếu có
        if (sa.getQuestionSnapshotJson() != null && !sa.getQuestionSnapshotJson().isBlank()) {
            try {
                Map<String, Object> snap = objectMapper.readValue(sa.getQuestionSnapshotJson(), new TypeReference<>() {});
                if (snap.get("type") != null) qType = String.valueOf(snap.get("type"));
                if (snap.get("correctTextAnswer") != null) correctTextAnswer = String.valueOf(snap.get("correctTextAnswer"));
                if (snap.get("matchingPairsJson") != null) matchingPairsJson = String.valueOf(snap.get("matchingPairsJson"));
                Object optsObj = snap.get("options");
                if (optsObj instanceof List<?> optsList) {
                    correctOptionIds = new TreeSet<>();
                    for (Object o : optsList) {
                        if (o instanceof Map<?, ?> om && Boolean.TRUE.equals(om.get("isCorrect")) && om.get("id") != null) {
                            correctOptionIds.add(Long.valueOf(String.valueOf(om.get("id"))));
                        }
                    }
                }
            } catch (Exception ignored) {
            }
        }

        if (CertConstants.FILL_IN_BLANK.equalsIgnoreCase(qType)) {
            if (correctTextAnswer == null || correctTextAnswer.isBlank() || sa.getAnswerText() == null) return false;
            String studentAns = normalizeText(sa.getAnswerText());
            if (studentAns.isEmpty()) return false;
            for (String acceptable : correctTextAnswer.split("\\|")) {
                if (studentAns.equals(normalizeText(acceptable))) {
                    return true;
                }
            }
            return false;
        }

        if (CertConstants.MATCHING.equalsIgnoreCase(qType)) {
            if (matchingPairsJson == null || matchingPairsJson.isBlank() || sa.getAnswerText() == null || sa.getAnswerText().isBlank()) {
                return false;
            }
            try {
                List<Map<String, String>> expectedPairs = objectMapper.readValue(matchingPairsJson, new TypeReference<>() {});
                Map<String, String> studentMap = objectMapper.readValue(sa.getAnswerText(), new TypeReference<>() {});
                if (expectedPairs.isEmpty() || studentMap.size() < expectedPairs.size()) return false;
                for (Map<String, String> pair : expectedPairs) {
                    String left = pair.getOrDefault("left", "").trim();
                    String expectedRight = normalizeText(pair.getOrDefault("right", ""));
                    String actualRight = normalizeText(studentMap.getOrDefault(left, ""));
                    if (expectedRight.isEmpty() || !expectedRight.equals(actualRight)) {
                        return false;
                    }
                }
                return true;
            } catch (Exception e) {
                return false;
            }
        }

        // SINGLE_CHOICE / MULTIPLE_CHOICE / TRUE_FALSE
        if (correctOptionIds == null && sa.getQuestion() != null) {
            correctOptionIds = sa.getQuestion().getCorrectOptionIds();
        }
        Set<Long> selectedIds = sa.getSelectedIdSet();
        return correctOptionIds != null && !correctOptionIds.isEmpty() && !selectedIds.isEmpty() && selectedIds.equals(correctOptionIds);
    }

    private String normalizeText(String s) {
        if (s == null) return "";
        return s.trim().replaceAll("\\s+", " ").toLowerCase(Locale.ROOT);
    }
}
