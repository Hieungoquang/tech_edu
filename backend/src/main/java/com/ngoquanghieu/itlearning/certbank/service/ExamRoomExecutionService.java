package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.*;
import com.ngoquanghieu.itlearning.certbank.grading.OfficeGradingDispatcherService;
import com.ngoquanghieu.itlearning.certbank.repository.*;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.web.multipart.MultipartFile;

import java.io.IOException;
import java.time.LocalDateTime;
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

    @Transactional
    public ExamAttempt startExam(Long examId, CertUser user) {
        CertExam exam = examRepository.findById(examId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy đề thi!"));

        if (!CertConstants.EXAM_PUBLISHED.equals(exam.getStatus()) && !user.isAdmin()) {
            throw new IllegalStateException("Đề thi này chưa được xuất bản!");
        }

        // Kiểm tra xem học viên có lượt thi đang dang dở không
        Optional<ExamAttempt> ongoing = attemptRepository.findFirstByExamIdAndStudentIdAndStatusOrderByStartedAtDesc(
                examId, user.id(), CertConstants.ATTEMPT_IN_PROGRESS);
        if (ongoing.isPresent()) {
            ExamAttempt att = ongoing.get();
            if (LocalDateTime.now().isBefore(att.getDeadlineAt())) {
                return att; // Tiếp tục bài thi hiện tại
            } else {
                // Đã hết giờ -> auto submit
                submitExam(att.getId(), user, true);
            }
        }

        // Tạo lượt thi mới
        ExamAttempt attempt = new ExamAttempt();
        attempt.setExam(exam);
        attempt.setStudentId(user.id());
        attempt.setStudentName(user.name());
        attempt.setStartedAt(LocalDateTime.now());
        attempt.setDeadlineAt(LocalDateTime.now().plusMinutes(exam.getDurationMinutes()));
        attempt.setStatus(CertConstants.ATTEMPT_IN_PROGRESS);
        attempt = attemptRepository.save(attempt);

        // Lấy câu hỏi (Chỉ khi đề có phần lý thuyết)
        List<BankQuestion> questionsToTake = new ArrayList<>();
        if (!exam.isPracticeOnly()) {
            if (exam.isRandomMode()) {
                questionsToTake = pickRandomQuestions(exam);
            } else {
                for (ExamQuestion eq : exam.getExamQuestions()) {
                    questionsToTake.add(eq.getQuestion());
                }
            }

            if (Boolean.TRUE.equals(exam.getShuffleQuestions())) {
                Collections.shuffle(questionsToTake);
            }

            // Lưu trước danh sách câu trả lời cho học viên
            int qOrder = 1;
            double singleQMaxScore = questionsToTake.isEmpty() ? 0.0 : (exam.getEffectiveMcqTotal() / questionsToTake.size());

            for (BankQuestion q : questionsToTake) {
                StudentAnswer sa = new StudentAnswer();
                sa.setAttempt(attempt);
                sa.setQuestion(q);
                sa.setOrderIndex(qOrder++);
                sa.setRawScore(q.getScore());
                sa.setMaxScore(Math.round(singleQMaxScore * 10.0) / 10.0);

                // Shuffling options
                List<QuestionOption> opts = new ArrayList<>(q.getOptions());
                if (Boolean.TRUE.equals(exam.getShuffleOptions())) {
                    Collections.shuffle(opts);
                }
                List<String> optIdStrings = opts.stream().map(o -> String.valueOf(o.getId())).toList();
                sa.setOptionOrder(String.join(",", optIdStrings));
                studentAnswerRepository.save(sa);
            }
        }

        // Chuẩn bị các bài nộp thực hành (Chỉ khi đề có phần thực hành)
        if (!exam.isTheoryOnly()) {
            for (ExamPracticalTask et : exam.getExamTasks()) {
                TaskSubmission sub = new TaskSubmission();
                sub.setAttempt(attempt);
                sub.setTask(et.getTask());
                sub.setExamScore(et.getExamScore());
                sub.setGraded(false);
                submissionRepository.save(sub);
            }
        }

        return attempt;
    }

    private List<BankQuestion> pickRandomQuestions(CertExam exam) {
        Long subId = exam.getSubject().getId();
        int totalNeeded = exam.getRandomCount() != null ? Math.max(0, exam.getRandomCount()) : 20;

        int easyPct = exam.getEasyPercent() != null ? Math.max(0, exam.getEasyPercent()) : 40;
        int medPct = exam.getMediumPercent() != null ? Math.max(0, exam.getMediumPercent()) : 40;
        int easyNeeded = (int) Math.round(totalNeeded * (easyPct / 100.0));
        int medNeeded = (int) Math.round(totalNeeded * (medPct / 100.0));
        int hardNeeded = Math.max(0, totalNeeded - easyNeeded - medNeeded);

        List<BankQuestion> picked = new ArrayList<>();
        picked.addAll(sample(questionRepository.findBySubjectIdAndStatusAndDifficulty(subId, CertConstants.CONTENT_ACTIVE, CertConstants.EASY), easyNeeded));
        picked.addAll(sample(questionRepository.findBySubjectIdAndStatusAndDifficulty(subId, CertConstants.CONTENT_ACTIVE, CertConstants.MEDIUM), medNeeded));
        picked.addAll(sample(questionRepository.findBySubjectIdAndStatusAndDifficulty(subId, CertConstants.CONTENT_ACTIVE, CertConstants.HARD), hardNeeded));

        return picked;
    }

    private <T> List<T> sample(List<T> list, int n) {
        if (list == null || list.isEmpty() || n <= 0) return List.of();
        List<T> copy = new ArrayList<>(list);
        Collections.shuffle(copy);
        return copy.subList(0, Math.min(n, copy.size()));
    }

    @Transactional
    public void saveAnswer(Long attemptId, Long questionId, List<Long> optionIds) {
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElseThrow();
        if (!attempt.isInProgress()) return;
        if (attempt.getDeadlineAt() != null && LocalDateTime.now().isAfter(attempt.getDeadlineAt().plusSeconds(5))) {
            return;
        }

        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);
        for (StudentAnswer sa : answers) {
            if (sa.getQuestion().getId().equals(questionId)) {
                if (optionIds == null || optionIds.isEmpty()) {
                    sa.setSelectedOptionIds("");
                } else {
                    List<String> s = optionIds.stream().map(String::valueOf).toList();
                    sa.setSelectedOptionIds(String.join(",", s));
                }
                studentAnswerRepository.save(sa);
                break;
            }
        }
    }

    @Transactional
    public void uploadPracticalFile(Long attemptId, Long taskId, MultipartFile file) throws IOException {
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElseThrow();
        if (!attempt.isInProgress()) throw new IllegalStateException("Phiên thi đã kết thúc!");
        if (attempt.getDeadlineAt() != null && LocalDateTime.now().isAfter(attempt.getDeadlineAt().plusSeconds(5))) {
            throw new IllegalStateException("Đã hết thời gian làm bài!");
        }

        TaskSubmission sub = submissionRepository.findByAttemptIdAndTaskId(attemptId, taskId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy bài thực hành trong đề!"));

        String subjectCode = sub.getTask().getSubject().getCode();
        String allowedExt = CertConstants.allowedSubmissionExtension(subjectCode);
        Set<String> exts = allowedExt != null ? Set.of(allowedExt) : Set.of(".docx", ".xlsx", ".pptx");

        String storedPath = fileStorageService.store(file, "submissions/" + attemptId, exts);
        sub.setOriginalFileName(file.getOriginalFilename());
        sub.setStoredPath(storedPath);
        sub.setFileSize(file.getSize());
        sub.setUploadedAt(LocalDateTime.now());
        submissionRepository.save(sub);
    }

    @Transactional
    public ExamAttempt submitExam(Long attemptId, CertUser user, boolean autoSubmit) {
        ExamAttempt attempt = attemptRepository.findById(attemptId).orElseThrow();
        if (!attempt.isInProgress()) return attempt;

        attempt.setSubmittedAt(LocalDateTime.now());
        attempt.setStatus(CertConstants.ATTEMPT_GRADED);
        attempt.setAutoSubmitted(autoSubmit);

        // Chấm phần trắc nghiệm
        List<StudentAnswer> answers = studentAnswerRepository.findByAttemptIdOrderByOrderIndexAsc(attemptId);
        double totalMcqEarned = 0.0;
        int correctCount = 0;

        for (StudentAnswer sa : answers) {
            BankQuestion q = sa.getQuestion();
            Set<Long> correctIds = q.getCorrectOptionIds();
            Set<Long> selectedIds = sa.getSelectedIdSet();

            boolean isCorrect = !selectedIds.isEmpty() && selectedIds.equals(correctIds);
            sa.setIsCorrect(isCorrect);

            double scoreEarned = isCorrect ? sa.getMaxScore() : 0.0;
            sa.setScoreEarned(scoreEarned);
            studentAnswerRepository.save(sa);

            if (isCorrect) correctCount++;
            totalMcqEarned += scoreEarned;
        }

        attempt.setCorrectCount(correctCount);
        attempt.setQuestionCount(answers.size());
        attempt.setMcqScore(Math.round(totalMcqEarned * 10.0) / 10.0);
        attempt.setMcqMaxScore(attempt.getExam().getEffectiveMcqTotal());

        // Chấm phần thực hành tự động
        List<TaskSubmission> submissions = submissionRepository.findByAttemptIdOrderByIdAsc(attemptId);
        double totalPracticalEarned = 0.0;
        double totalPracticalMax = 0.0;

        for (TaskSubmission sub : submissions) {
            totalPracticalMax += (sub.getExamScore() != null ? sub.getExamScore() : 0.0);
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
                    totalPracticalEarned += eval.scaledScore;
                } catch (Exception e) {
                    sub.setGradingSummary("Lỗi phân tích file: " + e.getMessage());
                    sub.setGraded(true);
                    submissionRepository.save(sub);
                }
            } else {
                sub.setRawScore(0.0);
                sub.setScaledScore(0.0);
                sub.setGradingSummary("Chưa nộp bài làm.");
                sub.setGraded(true);
                submissionRepository.save(sub);
            }
        }

        attempt.setPracticalScore(Math.round(totalPracticalEarned * 10.0) / 10.0);
        attempt.setPracticalMaxScore(totalPracticalMax);

        double grandTotal = Math.round((attempt.getMcqScore() + attempt.getPracticalScore()) * 10.0) / 10.0;
        attempt.setTotalScore(grandTotal);
        attempt.setMaxScore(attempt.getMcqMaxScore() + attempt.getPracticalMaxScore());
        attempt.setPassScore(attempt.getExam().getPassScore());
        attempt.setPassed(grandTotal >= attempt.getPassScore());

        return attemptRepository.save(attempt);
    }
}
