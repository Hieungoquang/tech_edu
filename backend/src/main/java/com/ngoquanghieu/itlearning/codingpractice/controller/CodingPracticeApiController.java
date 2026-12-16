package com.ngoquanghieu.itlearning.codingpractice.controller;

import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.AI.dto.AiChatRequest;
import com.ngoquanghieu.itlearning.AI.dto.AiChatResponse;
import com.ngoquanghieu.itlearning.AI.service.PythonRagClientService;
import com.ngoquanghieu.itlearning.codingpractice.CodingPracticeConstants;
import com.ngoquanghieu.itlearning.common.controller.WebApiHelper;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.auth.service.MobileTokenService;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.servlet.http.HttpSession;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.beans.factory.annotation.Value;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionSynchronization;
import org.springframework.transaction.support.TransactionSynchronizationManager;
import org.springframework.web.bind.annotation.*;

import java.math.BigDecimal;
import java.math.RoundingMode;
import java.time.LocalDateTime;
import java.util.*;
import java.util.stream.Collectors;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingDraft;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblem;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProblemLanguage;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingProgress;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingSubmission;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTemplate;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTestCase;
import com.ngoquanghieu.itlearning.codingpractice.entity.CodingTopic;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingDraftRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingLanguageRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProblemRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTemplateRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTestCaseRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingTopicRepository;
import com.ngoquanghieu.itlearning.codingpractice.service.CodingAuthUser;
import com.ngoquanghieu.itlearning.codingpractice.service.CodingRateLimitService;
import com.ngoquanghieu.itlearning.codingpractice.service.CodingSubmissionJudgeService;
import com.ngoquanghieu.itlearning.codingpractice.service.Judge0ClientService;

/**
 * REST API cho module Luyện tập lập trình trực tuyến (Online Coding Practice).
 * Dùng chung cho cả React Web (Session) và React Native Mobile (Bearer Token).
 */
@RestController
@RequestMapping("/api/coding-practice")
public class CodingPracticeApiController {

    @Autowired private CodingLanguageRepository languageRepository;
    @Autowired private CodingTopicRepository topicRepository;
    @Autowired private CodingProblemRepository problemRepository;
    @Autowired private CodingTemplateRepository templateRepository;
    @Autowired private CodingTestCaseRepository testCaseRepository;
    @Autowired private CodingSubmissionRepository submissionRepository;
    @Autowired private CodingProgressRepository progressRepository;
    @Autowired private CodingDraftRepository draftRepository;
    @Autowired private CodingSubmissionJudgeService judgeService;
    @Autowired private Judge0ClientService judge0Client;
    @Autowired private CodingRateLimitService rateLimitService;
    @Autowired private PythonRagClientService pythonRagClient;
    @Autowired private MobileTokenService mobileTokenService;
    @Autowired private UserRepository userRepository;

    @Value("${judge0.max-source-bytes:65536}")
    private int maxSourceBytes;

    private final ObjectMapper objectMapper = new ObjectMapper();

    // =========================================================================
    // 1. META & STUDENT ENDPOINTS (WEB + MOBILE)
    // =========================================================================

    @GetMapping("/meta")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getMeta() {
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("languages", languageRepository.findByIsActiveTrueOrderByDisplayOrderAscIdAsc().stream().map(this::toLanguageDto).toList());
        res.put("topics", topicRepository.findByIsActiveTrueOrderByDisplayOrderAscIdAsc().stream().map(this::toTopicDto).toList());
        res.put("difficulties", CodingPracticeConstants.DIFFICULTY_LABELS);
        res.put("judge0Healthy", judge0Client.isHealthy());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/tracks")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getLanguageTracks(HttpSession session, HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        List<CodingLanguage> activeLangs = languageRepository.findByIsActiveTrueOrderByDisplayOrderAscIdAsc();
        List<CodingProblem> allPublished = problemRepository.findByStatusOrderByDisplayOrderAscIdAsc(CodingPracticeConstants.PROBLEM_PUBLISHED);
        List<CodingTopic> allTopics = topicRepository.findByIsActiveTrueOrderByDisplayOrderAscIdAsc();

        List<Map<String, Object>> tracks = new ArrayList<>();
        for (CodingLanguage lang : activeLangs) {
            String code = lang.getCode() != null ? lang.getCode().toLowerCase() : "";
            if (!"python".equals(code) && !"java".equals(code)) continue;

            List<CodingProblem> langProblems = allPublished.stream()
                    .filter(p -> p.getProblemLanguages().stream()
                            .anyMatch(pl -> Boolean.TRUE.equals(pl.getIsEnabled())
                                    && pl.getLanguage() != null
                                    && code.equalsIgnoreCase(pl.getLanguage().getCode())))
                    .toList();
            Set<Long> langProblemIds = langProblems.stream().map(CodingProblem::getId).collect(Collectors.toSet());

            long topicCount = allTopics.stream()
                    .filter(t -> t.getLanguageCode() == null || t.getLanguageCode().isBlank() || code.equalsIgnoreCase(t.getLanguageCode()))
                    .filter(t -> langProblems.stream().anyMatch(p -> p.getTopic() != null && t.getId().equals(p.getTopic().getId())))
                    .count();

            Map<Long, CodingProgress> progByProblem = new HashMap<>();
            if (user != null) {
                for (CodingProgress cp : progressRepository.findByUserIdAndLanguageCode(user.id(), code)) {
                    if (cp.getProblem() != null && langProblemIds.contains(cp.getProblem().getId())) {
                        progByProblem.put(cp.getProblem().getId(), cp);
                    }
                }
            }

            long solvedCount = progByProblem.values().stream()
                    .filter(cp -> CodingPracticeConstants.PROGRESS_SOLVED.equals(cp.getStatus())).count();
            int totalSubmissions = progByProblem.values().stream()
                    .mapToInt(cp -> cp.getTotalSubmissions() != null ? cp.getTotalSubmissions() : 0).sum();
            double avgScore10 = progByProblem.isEmpty() ? 0.0
                    : Math.round(progByProblem.values().stream()
                            .mapToDouble(cp -> cp.getBestScore() != null ? cp.getBestScore().doubleValue() : 0.0)
                            .average().orElse(0.0) * 10.0) / 10.0;
            int totalProblems = langProblems.size();
            int completionRate = totalProblems > 0 ? (int) Math.round((solvedCount * 100.0) / totalProblems) : 0;

            Map<String, Object> track = new LinkedHashMap<>();
            track.put("code", code);
            track.put("name", "python".equals(code) ? "Luyện tập Python" : "Luyện tập Java");
            track.put("languageName", lang.getName());
            track.put("versionLabel", lang.getVersionLabel());
            track.put("description", "python".equals(code)
                    ? "Lộ trình từ cú pháp cơ bản, cấu trúc điều khiển, xử lý chuỗi đến giải thuật với Python."
                    : "Lộ trình tư duy lập trình hướng đối tượng, cấu trúc dữ liệu và giải thuật với Java.");
            track.put("topicCount", topicCount);
            track.put("totalProblems", totalProblems);
            track.put("solvedCount", solvedCount);
            track.put("totalSubmissions", totalSubmissions);
            track.put("averageScore10", avgScore10);
            track.put("completionRate", completionRate);
            tracks.add(track);
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "judge0Healthy", judge0Client.isHealthy(),
                "tracks", tracks
        ));
    }

    @GetMapping("/problems")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> listPublishedProblems(
            @RequestParam(required = false) String keyword,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) Long topicId,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String status,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "12") int size,
            HttpSession session,
            HttpServletRequest request) {

        CodingAuthUser user = resolveUser(session, request);
        List<CodingProblem> allPublished = problemRepository.findByStatusOrderByDisplayOrderAscIdAsc(CodingPracticeConstants.PROBLEM_PUBLISHED);

        String langCode = (language != null && !language.isBlank()) ? language.trim().toLowerCase() : null;
        List<CodingProblem> langScopedProblems = langCode == null
                ? allPublished
                : allPublished.stream().filter(p -> p.getProblemLanguages().stream()
                        .anyMatch(pl -> Boolean.TRUE.equals(pl.getIsEnabled())
                                && pl.getLanguage() != null
                                && langCode.equalsIgnoreCase(pl.getLanguage().getCode()))).toList();
        Set<Long> langScopedIds = langScopedProblems.stream().map(CodingProblem::getId).collect(Collectors.toSet());

        Map<Long, CodingProgress> progressByProblem = new HashMap<>();
        if (user != null) {
            List<CodingProgress> userProgress = langCode != null
                    ? progressRepository.findByUserIdAndLanguageCode(user.id(), langCode)
                    : progressRepository.findByUserId(user.id());
            for (CodingProgress p : userProgress) {
                if (p.getProblem() != null && langScopedIds.contains(p.getProblem().getId())) {
                    progressByProblem.put(p.getProblem().getId(), p);
                }
            }
        }

        List<CodingProblem> filtered = langScopedProblems.stream().filter(p -> {
            if (topicId != null && (p.getTopic() == null || !topicId.equals(p.getTopic().getId()))) return false;
            if (difficulty != null && !difficulty.isBlank() && !difficulty.equalsIgnoreCase(p.getDifficulty())) return false;
            if (keyword != null && !keyword.isBlank()) {
                String kw = keyword.trim().toLowerCase();
                boolean mTitle = p.getTitle() != null && p.getTitle().toLowerCase().contains(kw);
                boolean mCode = p.getCode() != null && p.getCode().toLowerCase().contains(kw);
                boolean mTopic = p.getTopic() != null && p.getTopic().getName().toLowerCase().contains(kw);
                if (!mTitle && !mCode && !mTopic) return false;
            }
            if (status != null && !status.isBlank() && !"ALL".equalsIgnoreCase(status)) {
                CodingProgress prog = progressByProblem.get(p.getId());
                String st = prog != null ? prog.getStatus() : CodingPracticeConstants.PROGRESS_UNSOLVED;
                if (!status.equalsIgnoreCase(st)) return false;
            }
            return true;
        }).toList();

        int safeSize = Math.max(1, Math.min(50, size));
        int safePage = Math.max(0, page);
        int totalElements = filtered.size();
        int totalPages = (int) Math.ceil((double) totalElements / safeSize);
        int fromIdx = Math.min(safePage * safeSize, totalElements);
        int toIdx = Math.min(fromIdx + safeSize, totalElements);
        List<CodingProblem> pageSlice = filtered.subList(fromIdx, toIdx);

        long solvedCount = progressByProblem.values().stream()
                .filter(p -> CodingPracticeConstants.PROGRESS_SOLVED.equals(p.getStatus())).count();
        long attemptedCount = progressByProblem.values().stream()
                .filter(p -> CodingPracticeConstants.PROGRESS_ATTEMPTED.equals(p.getStatus())).count();
        int totalSubmissions = progressByProblem.values().stream()
                .mapToInt(p -> p.getTotalSubmissions() != null ? p.getTotalSubmissions() : 0)
                .sum();
        double avgScore10 = progressByProblem.isEmpty() ? 0.0
                : Math.round(progressByProblem.values().stream()
                        .mapToDouble(p -> p.getBestScore() != null ? p.getBestScore().doubleValue() : 0.0)
                        .average().orElse(0.0) * 10.0) / 10.0;
        int completionRate = langScopedProblems.isEmpty() ? 0
                : (int) Math.round((solvedCount * 100.0) / langScopedProblems.size());

        List<Map<String, Object>> topicProgress = new ArrayList<>();
        for (CodingTopic t : topicRepository.findByIsActiveTrueOrderByDisplayOrderAscIdAsc()) {
            if (langCode != null && t.getLanguageCode() != null && !t.getLanguageCode().isBlank()
                    && !langCode.equalsIgnoreCase(t.getLanguageCode())) {
                continue;
            }
            List<CodingProblem> inTopic = langScopedProblems.stream()
                    .filter(p -> p.getTopic() != null && t.getId().equals(p.getTopic().getId()))
                    .toList();
            if (inTopic.isEmpty()) continue;
            long topicSolved = inTopic.stream()
                    .filter(p -> {
                        CodingProgress cp = progressByProblem.get(p.getId());
                        return cp != null && CodingPracticeConstants.PROGRESS_SOLVED.equals(cp.getStatus());
                    }).count();
            Map<String, Object> tm = toTopicDto(t);
            tm.put("totalProblems", inTopic.size());
            tm.put("solvedCount", topicSolved);
            tm.put("completionRate", (int) Math.round((topicSolved * 100.0) / inTopic.size()));
            topicProgress.add(tm);
        }

        Map<String, Object> summaryMap = new LinkedHashMap<>();
        summaryMap.put("totalPublished", langScopedProblems.size());
        summaryMap.put("solvedCount", solvedCount);
        summaryMap.put("attemptedCount", attemptedCount);
        summaryMap.put("totalSubmissions", totalSubmissions);
        summaryMap.put("averageScore10", avgScore10);
        summaryMap.put("completionRate", completionRate);

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("problems", pageSlice.stream().map(p -> toProblemListDto(p, progressByProblem.get(p.getId()))).toList());
        res.put("topics", topicProgress);
        res.put("page", safePage);
        res.put("size", safeSize);
        res.put("totalElements", totalElements);
        res.put("totalPages", totalPages);
        res.put("summary", summaryMap);
        return ResponseEntity.ok(res);
    }

    @GetMapping("/problems/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getStudentProblemDetail(@PathVariable Long id,
                                                                       @RequestParam(required = false) String language,
                                                                       HttpSession session,
                                                                       HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập lập trình.");

        boolean isPublished = CodingPracticeConstants.PROBLEM_PUBLISHED.equals(p.getStatus());
        if (!isPublished && (user == null || !user.canModify(p.getCreatedBy()))) {
            return WebApiHelper.forbidden("Bài tập này chưa được xuất bản.");
        }

        String langCode = (language != null && !language.isBlank()) ? language.trim().toLowerCase() : null;

        // Prev / Next problem IDs strictly within the same language track
        List<CodingProblem> published = problemRepository.findByStatusOrderByDisplayOrderAscIdAsc(CodingPracticeConstants.PROBLEM_PUBLISHED);
        if (langCode != null) {
            published = published.stream().filter(item -> item.getProblemLanguages().stream()
                    .anyMatch(pl -> Boolean.TRUE.equals(pl.getIsEnabled())
                            && pl.getLanguage() != null
                            && langCode.equalsIgnoreCase(pl.getLanguage().getCode()))).toList();
        }
        Long prevId = null;
        Long nextId = null;
        for (int i = 0; i < published.size(); i++) {
            if (published.get(i).getId().equals(id)) {
                if (i > 0) prevId = published.get(i - 1).getId();
                if (i + 1 < published.size()) nextId = published.get(i + 1).getId();
                break;
            }
        }

        // Drafts & Progress của người dùng hiện tại (tách riêng theo ngôn ngữ)
        Map<String, String> drafts = new LinkedHashMap<>();
        CodingProgress progress = null;
        if (user != null) {
            for (CodingDraft d : draftRepository.findByUserIdAndProblemId(user.id(), id)) {
                if (d.getLanguage() != null) drafts.put(d.getLanguage().getCode(), d.getSourceCode());
            }
            if (langCode != null) {
                progress = progressRepository.findByUserIdAndProblemIdAndLanguageCode(user.id(), id, langCode).orElse(null);
            } else {
                progress = progressRepository.findByUserIdAndProblemId(user.id(), id).orElse(null);
            }
        }

        // CHỈ trả về test case công khai cho học viên (TUYỆT ĐỐI KHÔNG lộ hidden test cases / referenceSolution)
        List<Map<String, Object>> publicTests = p.getTestCases().stream()
                .filter(tc -> Boolean.TRUE.equals(tc.getIsPublic()))
                .map(tc -> toTestCaseDto(tc, false))
                .toList();

        long totalTestsCount = p.getTestCases().size();
        long hiddenTestsCount = p.getTestCases().stream().filter(tc -> !Boolean.TRUE.equals(tc.getIsPublic())).count();

        Map<String, Object> problemDto = toProblemDetailDto(p, progress, false);
        problemDto.put("publicTestCases", publicTests);
        problemDto.put("totalTestCases", totalTestsCount);
        problemDto.put("hiddenTestCasesCount", hiddenTestsCount);
        problemDto.put("drafts", drafts);
        problemDto.put("prevProblemId", prevId);
        problemDto.put("nextProblemId", nextId);

        return ResponseEntity.ok(Map.of("success", true, "problem", problemDto));
    }

    @PutMapping("/problems/{id}/draft")
    @Transactional
    public ResponseEntity<Map<String, Object>> saveDraft(@PathVariable Long id,
                                                         @RequestBody Map<String, Object> body,
                                                         HttpSession session,
                                                         HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");

        String langCode = str(body.get("languageCode"));
        CodingLanguage lang = languageRepository.findByCodeIgnoreCase(langCode).orElse(null);
        if (lang == null) return WebApiHelper.badRequest("Ngôn ngữ không hợp lệ.");

        String sourceCode = body.get("sourceCode") != null ? body.get("sourceCode").toString() : "";
        if (sourceCode.length() > maxSourceBytes) {
            return WebApiHelper.badRequest("Mã nguồn vượt quá giới hạn dung lượng cho phép.");
        }

        CodingDraft draft = draftRepository.findByUserIdAndProblemIdAndLanguageId(user.id(), id, lang.getId())
                .orElseGet(() -> {
                    CodingDraft d = new CodingDraft();
                    d.setUserId(user.id());
                    d.setProblem(p);
                    d.setLanguage(lang);
                    return d;
                });
        draft.setSourceCode(sourceCode);
        draft.setUpdatedAt(LocalDateTime.now());
        draftRepository.save(draft);

        return ResponseEntity.ok(Map.of("success", true, "updatedAt", draft.getUpdatedAt()));
    }

    @PostMapping("/problems/{id}/run")
    @Transactional
    public ResponseEntity<Map<String, Object>> runCode(@PathVariable Long id,
                                                       @RequestBody Map<String, Object> body,
                                                       HttpSession session,
                                                       HttpServletRequest request) {
        return enqueueExecution(id, body, CodingPracticeConstants.RUN_TYPE_RUN, session, request);
    }

    @PostMapping("/problems/{id}/submit")
    @Transactional
    public ResponseEntity<Map<String, Object>> submitCode(@PathVariable Long id,
                                                          @RequestBody Map<String, Object> body,
                                                          HttpSession session,
                                                          HttpServletRequest request) {
        return enqueueExecution(id, body, CodingPracticeConstants.RUN_TYPE_SUBMIT, session, request);
    }

    private ResponseEntity<Map<String, Object>> enqueueExecution(Long problemId,
                                                                 Map<String, Object> body,
                                                                 String runType,
                                                                 HttpSession session,
                                                                 HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        boolean allowed = CodingPracticeConstants.RUN_TYPE_RUN.equals(runType)
                ? rateLimitService.allowRun(user.id())
                : rateLimitService.allowSubmit(user.id());
        if (!allowed) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("success", false, "error", "Bạn gửi yêu cầu quá nhanh. Vui lòng đợi vài giây rồi thử lại."));
        }

        CodingProblem p = problemRepository.findById(problemId).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");
        if (!CodingPracticeConstants.PROBLEM_PUBLISHED.equals(p.getStatus()) && !user.canModify(p.getCreatedBy())) {
            return WebApiHelper.forbidden("Bài tập này chưa được xuất bản.");
        }

        String langCode = str(body.get("languageCode"));
        CodingLanguage lang = languageRepository.findByCodeIgnoreCase(langCode).orElse(null);
        if (lang == null || !Boolean.TRUE.equals(lang.getIsActive())) {
            return WebApiHelper.badRequest("Ngôn ngữ lập trình không được hỗ trợ.");
        }

        boolean enabledForProblem = p.getProblemLanguages().stream()
                .anyMatch(pl -> Boolean.TRUE.equals(pl.getIsEnabled()) && pl.getLanguage().getId().equals(lang.getId()));
        if (!enabledForProblem) {
            return WebApiHelper.badRequest("Bài tập này không hỗ trợ ngôn ngữ " + lang.getName() + ".");
        }

        String sourceCode = body.get("sourceCode") != null ? body.get("sourceCode").toString() : "";
        if (sourceCode.isBlank()) return WebApiHelper.badRequest("Vui lòng nhập mã nguồn trước khi chạy.");
        if (sourceCode.length() > maxSourceBytes) {
            return WebApiHelper.badRequest("Mã nguồn vượt quá giới hạn tối đa " + (maxSourceBytes / 1024) + " KB.");
        }

        CodingSubmission sub = new CodingSubmission();
        sub.setProblem(p);
        sub.setUserId(user.id());
        sub.setUserName(user.name());
        sub.setLanguage(lang);
        sub.setEnvironmentVersion(lang.getVersionLabel());
        sub.setRunType(runType);
        sub.setSourceCode(sourceCode);
        if (CodingPracticeConstants.RUN_TYPE_RUN.equals(runType) && body.get("customInput") != null) {
            String ci = body.get("customInput").toString();
            if (!ci.isEmpty()) sub.setCustomInput(ci);
        }
        sub.setStatus(CodingPracticeConstants.STATUS_QUEUED);
        sub.setScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        sub.setMaxScore(CodingPracticeConstants.MAX_SCORE);
        sub = submissionRepository.save(sub);

        // Đẩy vào hàng đợi bất đồng bộ sau khi transaction đã commit xuống DB
        scheduleJudgeAfterCommit(sub.getId());

        return ResponseEntity.status(HttpStatus.ACCEPTED).body(Map.of(
                "success", true,
                "submissionId", sub.getId(),
                "status", sub.getStatus(),
                "runType", sub.getRunType()
        ));
    }

    private void scheduleJudgeAfterCommit(Long submissionId) {
        if (TransactionSynchronizationManager.isSynchronizationActive()) {
            TransactionSynchronizationManager.registerSynchronization(new TransactionSynchronization() {
                @Override
                public void afterCommit() {
                    judgeService.judgeSubmissionAsync(submissionId);
                }
            });
        } else {
            judgeService.judgeSubmissionAsync(submissionId);
        }
    }

    @GetMapping("/submissions/{submissionId}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getSubmissionStatus(@PathVariable Long submissionId,
                                                                   HttpSession session,
                                                                   HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        CodingSubmission sub = submissionRepository.findById(submissionId).orElse(null);
        if (sub == null) return WebApiHelper.notFound("Không tìm thấy bài nộp.");

        boolean canSeeHidden = user.canModify(sub.getProblem().getCreatedBy());
        if (!canSeeHidden && !user.id().equals(sub.getUserId())) {
            return WebApiHelper.forbidden("Bạn không có quyền xem bài nộp của người khác.");
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "submission", toSubmissionDto(sub, canSeeHidden, true)
        ));
    }

    @GetMapping("/problems/{id}/submissions")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> getMySubmissions(@PathVariable Long id,
                                                                @RequestParam(required = false) String language,
                                                                HttpSession session,
                                                                HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();

        List<CodingSubmission> subs = submissionRepository
                .findByUserIdAndProblemIdAndRunTypeOrderByCreatedAtDesc(user.id(), id, CodingPracticeConstants.RUN_TYPE_SUBMIT);
        if (language != null && !language.isBlank()) {
            String langFilter = language.trim().toLowerCase();
            subs = subs.stream()
                    .filter(s -> s.getLanguage() != null && langFilter.equalsIgnoreCase(s.getLanguage().getCode()))
                    .toList();
        }

        return ResponseEntity.ok(Map.of(
                "success", true,
                "submissions", subs.stream().map(s -> toSubmissionDto(s, false, false)).toList()
        ));
    }

    // =========================================================================
    // 2. AI TUTOR INTEGRATION (LLM + RAG, KHÔNG THAY THẾ CHẤM TEST CASE)
    // =========================================================================

    @PostMapping("/problems/{id}/ai-assist")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> askAiTutor(@PathVariable Long id,
                                                          @RequestBody Map<String, Object> body,
                                                          HttpSession session,
                                                          HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!rateLimitService.allowAi(user.id())) {
            return ResponseEntity.status(HttpStatus.TOO_MANY_REQUESTS)
                    .body(Map.of("success", false, "error", "Bạn đã gửi quá nhiều câu hỏi cho AI trong 1 phút. Vui lòng thử lại sau."));
        }

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");

        String mode = str(body.get("mode"), "HINT").toUpperCase();
        String lang = str(body.get("languageCode"), "python");
        String code = body.get("sourceCode") != null ? body.get("sourceCode").toString() : "";
        String errorLog = body.get("errorLog") != null ? body.get("errorLog").toString() : "";
        String customQuestion = str(body.get("question"));

        String langLabel = "java".equalsIgnoreCase(lang) ? "Java" : "Python";
        String topicLabel = p.getTopic() != null ? p.getTopic().getName() : "Lập trình cơ bản";

        StringBuilder prompt = new StringBuilder();
        prompt.append("Bạn là Trợ giảng AI lập trình trên hệ thống TechEdu Learning Hub.\n");
        prompt.append("NGUYÊN TẮC BẮT BUỘC: Hướng dẫn học viên tự tư duy từng bước, KHÔNG đưa ngay toàn bộ lời giải hoàn chỉnh trừ khi chỉ minh họa một đoạn cú pháp nhỏ.\n");
        prompt.append("CHỈ giải thích và minh họa bằng ngôn ngữ ").append(langLabel).append(", KHÔNG chuyển sang ngôn ngữ lập trình khác.\n");
        prompt.append("Bài tập: [").append(p.getCode()).append("] ").append(p.getTitle()).append("\n");
        prompt.append("Ngôn ngữ hiện tại: ").append(langLabel).append(" | Chủ đề: ").append(topicLabel).append(" | Độ khó: ").append(p.getDifficulty()).append("\n");
        prompt.append("Đề bài: ").append(p.getDescription()).append("\n");
        if (p.getInputFormat() != null && !p.getInputFormat().isBlank()) {
            prompt.append("Định dạng đầu vào (Input): ").append(p.getInputFormat()).append("\n");
        }
        if (p.getOutputFormat() != null && !p.getOutputFormat().isBlank()) {
            prompt.append("Định dạng đầu ra (Output): ").append(p.getOutputFormat()).append("\n");
        }
        if (p.getConstraintsText() != null && !p.getConstraintsText().isBlank()) {
            prompt.append("Ràng buộc: ").append(p.getConstraintsText()).append("\n");
        }
        if (p.getExamplesJson() != null && !p.getExamplesJson().isBlank()) {
            String ex = p.getExamplesJson().length() > 900 ? p.getExamplesJson().substring(0, 900) : p.getExamplesJson();
            prompt.append("Ví dụ mẫu: ").append(ex).append("\n");
        }
        if (!code.isBlank()) {
            String trimmedCode = code.length() > 3500 ? code.substring(0, 3500) : code;
            prompt.append("Mã nguồn hiện tại của học viên:\n```").append(lang).append("\n").append(trimmedCode).append("\n```\n");
        }
        if (!errorLog.isBlank()) {
            String trimmedErr = errorLog.length() > 1500 ? errorLog.substring(0, 1500) : errorLog;
            prompt.append("Thông báo lỗi / kết quả chạy gần nhất:\n").append(trimmedErr).append("\n");
        }
        String failedCasesText = body.get("failedCases") != null ? body.get("failedCases").toString() : "";
        if (!failedCasesText.isBlank()) {
            String trimmedFc = failedCasesText.length() > 1200 ? failedCasesText.substring(0, 1200) : failedCasesText;
            prompt.append("Các test case mẫu bị sai (Input / Kỳ vọng / Thực tế):\n").append(trimmedFc).append("\n");
        }

        switch (mode) {
            case "EXPLAIN_ERROR" -> prompt.append("Yêu cầu: Phân tích chính xác nguyên nhân gây lỗi biên dịch, lỗi thực thi hoặc Wrong Answer ở các test case trên, chỉ ra dòng/logic đang sai và gợi ý cách tự sửa.");
            case "REVIEW_CODE" -> prompt.append("Yêu cầu: Phân tích mã nguồn hiện tại của học viên, nêu điểm tốt, các lỗi logic/trường hợp biên tiềm ẩn và đề xuất cách tối ưu độ phức tạp thời gian/bộ nhớ (Big-O).");
            case "TRACE_EXAMPLE" -> prompt.append("Yêu cầu: Chạy tay (dry-run) từng bước đoạn code hiện tại (hoặc thuật toán chuẩn) với ví dụ mẫu của đề bài, trình bày bảng/gạch đầu dòng giá trị biến sau từng bước để học viên dễ hình dung.");
            case "EDGE_CASES" -> prompt.append("Yêu cầu: Liệt kê 4-5 test case biên quan trọng dễ gây sai (như giá trị nhỏ nhất, lớn nhất, rỗng, trùng lặp, số âm...) kèm giải thích vì sao cần kiểm tra chúng.");
            case "STUDY_DOCS" -> prompt.append("Yêu cầu: Gợi ý các kiến thức nền tảng và tài liệu học tập liên quan (ưu tiên từ kho tài liệu RAG) giúp giải bài tập này.");
            case "CUSTOM" -> prompt.append("Câu hỏi của học viên: ").append(customQuestion.isBlank() ? "Hãy gợi ý bước tiếp theo." : customQuestion);
            default -> prompt.append("Yêu cầu: Đưa ra gợi ý từng bước ngắn gọn (không viết sẵn toàn bộ lời giải) để học viên tự xây dựng thuật toán giải bài này.");
        }

        AiChatRequest aiReq = new AiChatRequest();
        aiReq.setQuestion(prompt.toString());
        aiReq.setCourseId(p.getCourseId());
        aiReq.setUserId(user.id());
        if (body.get("history") instanceof List<?> rawHist) {
            List<Map<String, String>> cleanHist = new ArrayList<>();
            for (Object item : rawHist) {
                if (item instanceof Map<?, ?> m) {
                    Object roleObj = m.get("role");
                    Object contentObj = m.get("content");
                    if (roleObj != null && contentObj != null) {
                        cleanHist.add(Map.of("role", roleObj.toString(), "content", contentObj.toString()));
                    }
                }
            }
            if (!cleanHist.isEmpty()) {
                aiReq.setHistory(cleanHist);
            }
        }

        AiChatResponse aiResp = pythonRagClient.askWithRag(aiReq);
        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("mode", mode);
        res.put("answer", aiResp.getAnswer());
        res.put("sources", aiResp.getSources() != null ? aiResp.getSources() : List.of());
        return ResponseEntity.ok(res);
    }

    // =========================================================================
    // 3. ADMIN & INSTRUCTOR MANAGEMENT ENDPOINTS
    // =========================================================================

    @GetMapping("/manage/problems")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> manageListProblems(HttpSession session, HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền quản lý bài tập lập trình.");

        List<CodingProblem> problems = user.isAdmin()
                ? problemRepository.findAllByOrderByIdDesc()
                : problemRepository.findByCreatedByOrderByIdDesc(user.id());

        List<Map<String, Object>> dtos = problems.stream().map(p -> {
            Map<String, Object> m = toProblemListDto(p, null);
            m.put("status", p.getStatus());
            m.put("referenceVerified", p.getReferenceVerified());
            m.put("testCaseCount", p.getTestCases().size());
            m.put("submissionCount", submissionRepository.countByProblemIdAndRunType(p.getId(), CodingPracticeConstants.RUN_TYPE_SUBMIT));
            m.put("createdBy", p.getCreatedBy());
            m.put("createdByName", p.getCreatedByName());
            m.put("canModify", user.canModify(p.getCreatedBy()));
            return m;
        }).toList();

        Map<String, Object> res = new LinkedHashMap<>();
        res.put("success", true);
        res.put("problems", dtos);
        res.put("languages", languageRepository.findAllByOrderByDisplayOrderAscIdAsc().stream().map(this::toLanguageDto).toList());
        res.put("topics", topicRepository.findAllByOrderByDisplayOrderAscIdAsc().stream().map(this::toTopicDto).toList());
        res.put("judge0Healthy", judge0Client.isHealthy());
        res.put("isAdmin", user.isAdmin());
        return ResponseEntity.ok(res);
    }

    @GetMapping("/manage/problems/{id}")
    @Transactional(readOnly = true)
    public ResponseEntity<Map<String, Object>> manageGetProblem(@PathVariable Long id,
                                                                HttpSession session,
                                                                HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền quản lý bài tập.");

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");
        if (!user.canModify(p.getCreatedBy())) return WebApiHelper.forbidden("Bạn chỉ có quyền quản lý bài tập do mình tạo.");

        return ResponseEntity.ok(Map.of("success", true, "problem", toProblemDetailDto(p, null, true)));
    }

    @PostMapping("/manage/problems")
    @Transactional
    public ResponseEntity<Map<String, Object>> manageCreateProblem(@RequestBody Map<String, Object> body,
                                                                   HttpSession session,
                                                                   HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền tạo bài tập.");

        CodingProblem p = new CodingProblem();
        String err = applyProblemPayload(p, body, true);
        if (err != null) return WebApiHelper.badRequest(err);

        p.setStatus(CodingPracticeConstants.PROBLEM_DRAFT);
        p.setReferenceVerified(false);
        p.setCreatedBy(user.id());
        p.setCreatedByName(user.name());
        p = problemRepository.save(p);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã tạo bản nháp bài tập lập trình thành công!",
                "problem", toProblemDetailDto(p, null, true)
        ));
    }

    @PutMapping("/manage/problems/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> manageUpdateProblem(@PathVariable Long id,
                                                                   @RequestBody Map<String, Object> body,
                                                                   HttpSession session,
                                                                   HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền sửa bài tập.");

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");
        if (!user.canModify(p.getCreatedBy())) return WebApiHelper.forbidden("Bạn chỉ có quyền sửa bài tập do mình tạo.");

        String err = applyProblemPayload(p, body, false);
        if (err != null) return WebApiHelper.badRequest(err);

        p.setUpdatedAt(LocalDateTime.now());
        problemRepository.save(p);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "message", "Đã cập nhật bài tập thành công!",
                "problem", toProblemDetailDto(p, null, true)
        ));
    }

    @DeleteMapping("/manage/problems/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> manageDeleteProblem(@PathVariable Long id,
                                                                   HttpSession session,
                                                                   HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền xóa bài tập.");

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");
        if (!user.canModify(p.getCreatedBy())) return WebApiHelper.forbidden("Bạn chỉ có quyền xóa bài tập do mình tạo.");

        draftRepository.deleteByProblemId(id);
        progressRepository.deleteByProblemId(id);
        submissionRepository.deleteByProblemId(id);
        problemRepository.delete(p);

        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa bài tập thành công!"));
    }

    @PostMapping("/manage/problems/{id}/verify-reference")
    @Transactional
    public ResponseEntity<Map<String, Object>> verifyReferenceSolution(@PathVariable Long id,
                                                                       @RequestBody Map<String, Object> body,
                                                                       HttpSession session,
                                                                       HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền kiểm tra lời giải tham chiếu.");

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");
        if (!user.canModify(p.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền thao tác với bài tập này.");

        String langCode = str(body.get("languageCode"), CodingPracticeConstants.LANG_PYTHON);
        CodingLanguage lang = languageRepository.findByCodeIgnoreCase(langCode).orElse(null);
        if (lang == null) return WebApiHelper.badRequest("Ngôn ngữ không hợp lệ.");

        CodingTemplate tpl = templateRepository.findByProblemIdAndLanguageId(id, lang.getId()).orElse(null);
        String refCode = str(body.get("referenceSolution"), tpl != null ? tpl.getReferenceSolution() : "");
        if (refCode.isBlank()) {
            return WebApiHelper.badRequest("Vui lòng nhập lời giải tham chiếu cho ngôn ngữ " + lang.getName() + ".");
        }
        if (p.getTestCases().isEmpty()) {
            return WebApiHelper.badRequest("Bài tập chưa có test case để kiểm chứng.");
        }

        CodingSubmission sub = new CodingSubmission();
        sub.setProblem(p);
        sub.setUserId(user.id());
        sub.setUserName(user.name());
        sub.setLanguage(lang);
        sub.setEnvironmentVersion(lang.getVersionLabel());
        sub.setRunType(CodingPracticeConstants.RUN_TYPE_VERIFY_REF);
        sub.setSourceCode(refCode);
        sub.setStatus(CodingPracticeConstants.STATUS_QUEUED);
        sub.setScore(BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP));
        sub.setMaxScore(CodingPracticeConstants.MAX_SCORE);
        sub = submissionRepository.save(sub);

        scheduleJudgeAfterCommit(sub.getId());

        return ResponseEntity.status(HttpStatus.ACCEPTED).body(Map.of(
                "success", true,
                "submissionId", sub.getId(),
                "status", sub.getStatus(),
                "message", "Đang chạy kiểm chứng lời giải tham chiếu qua Judge0 CE..."
        ));
    }

    @PatchMapping("/manage/problems/{id}/status")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateProblemStatus(@PathVariable Long id,
                                                                   @RequestBody Map<String, Object> body,
                                                                   HttpSession session,
                                                                   HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Bạn không có quyền đổi trạng thái bài tập.");

        CodingProblem p = problemRepository.findById(id).orElse(null);
        if (p == null) return WebApiHelper.notFound("Không tìm thấy bài tập.");
        if (!user.canModify(p.getCreatedBy())) return WebApiHelper.forbidden("Bạn không có quyền đổi trạng thái bài tập này.");

        String nextStatus = str(body.get("status")).toUpperCase();
        if (!Set.of(CodingPracticeConstants.PROBLEM_DRAFT, CodingPracticeConstants.PROBLEM_PUBLISHED, CodingPracticeConstants.PROBLEM_ARCHIVED).contains(nextStatus)) {
            return WebApiHelper.badRequest("Trạng thái không hợp lệ.");
        }

        if (CodingPracticeConstants.PROBLEM_PUBLISHED.equals(nextStatus)) {
            String err = validateProblemForPublish(p);
            if (err != null) return WebApiHelper.badRequest(err);
            p.setPublishedAt(LocalDateTime.now());
        }

        p.setStatus(nextStatus);
        p.setUpdatedAt(LocalDateTime.now());
        problemRepository.save(p);

        return ResponseEntity.ok(Map.of(
                "success", true,
                "status", p.getStatus(),
                "message", CodingPracticeConstants.PROBLEM_PUBLISHED.equals(nextStatus)
                        ? "Đã xuất bản bài tập lập trình!" : "Đã cập nhật trạng thái bài tập!"
        ));
    }

    // ----- Topics Management -----
    @PostMapping("/manage/topics")
    @Transactional
    public ResponseEntity<Map<String, Object>> createTopic(@RequestBody Map<String, Object> body,
                                                           HttpSession session, HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền thêm chủ đề.");

        String name = str(body.get("name"));
        if (name.isBlank()) return WebApiHelper.badRequest("Vui lòng nhập tên chủ đề.");
        String slug = str(body.get("slug"), toSlug(name));
        if (topicRepository.findBySlugIgnoreCase(slug).isPresent()) {
            slug = slug + "-" + (System.currentTimeMillis() % 1000);
        }

        CodingTopic t = new CodingTopic();
        t.setName(name);
        t.setSlug(slug);
        t.setDescription(str(body.get("description")));
        t.setIcon(str(body.get("icon"), "fa-code"));
        t.setLanguageCode(normalizeTopicLanguageCode(body.get("languageCode")));
        t.setDisplayOrder(toInt(body.get("displayOrder"), (int) topicRepository.count() + 1));
        t.setIsActive(true);
        topicRepository.save(t);

        return ResponseEntity.ok(Map.of("success", true, "topic", toTopicDto(t)));
    }

    @PatchMapping("/manage/topics/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateTopic(@PathVariable Long id,
                                                           @RequestBody Map<String, Object> body,
                                                           HttpSession session, HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isManager()) return WebApiHelper.forbidden("Không có quyền cập nhật chủ đề.");

        CodingTopic t = topicRepository.findById(id).orElse(null);
        if (t == null) return WebApiHelper.notFound("Không tìm thấy chủ đề.");

        if (body.containsKey("name")) {
            String name = str(body.get("name"));
            if (name.isBlank()) return WebApiHelper.badRequest("Tên chủ đề không được để trống.");
            t.setName(name);
        }
        if (body.containsKey("description")) t.setDescription(str(body.get("description")));
        if (body.containsKey("icon")) t.setIcon(str(body.get("icon"), "fa-code"));
        if (body.containsKey("languageCode")) t.setLanguageCode(normalizeTopicLanguageCode(body.get("languageCode")));
        if (body.containsKey("displayOrder")) t.setDisplayOrder(toInt(body.get("displayOrder"), t.getDisplayOrder()));
        if (body.containsKey("isActive")) t.setIsActive(Boolean.TRUE.equals(body.get("isActive")));

        topicRepository.save(t);
        return ResponseEntity.ok(Map.of("success", true, "topic", toTopicDto(t)));
    }

    private String normalizeTopicLanguageCode(Object raw) {
        String s = str(raw).trim().toLowerCase();
        if (s.isEmpty() || "all".equals(s) || "shared".equals(s)) return null;
        if ("python".equals(s) || "java".equals(s)) return s;
        return null;
    }

    @DeleteMapping("/manage/topics/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> deleteTopic(@PathVariable Long id,
                                                           HttpSession session, HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isAdmin()) return WebApiHelper.forbidden("Chỉ quản trị viên mới được xóa chủ đề.");
        topicRepository.deleteById(id);
        return ResponseEntity.ok(Map.of("success", true, "message", "Đã xóa chủ đề."));
    }

    // ----- Languages Management (Admin) -----
    @PatchMapping("/manage/languages/{id}")
    @Transactional
    public ResponseEntity<Map<String, Object>> updateLanguage(@PathVariable Long id,
                                                              @RequestBody Map<String, Object> body,
                                                              HttpSession session, HttpServletRequest request) {
        CodingAuthUser user = resolveUser(session, request);
        if (user == null) return WebApiHelper.unauthorized();
        if (!user.isAdmin()) return WebApiHelper.forbidden("Chỉ quản trị viên mới được cấu hình ngôn ngữ.");

        CodingLanguage lang = languageRepository.findById(id).orElse(null);
        if (lang == null) return WebApiHelper.notFound("Không tìm thấy ngôn ngữ.");
        if (body.containsKey("isActive")) lang.setIsActive(Boolean.TRUE.equals(body.get("isActive")));
        if (body.containsKey("versionLabel")) lang.setVersionLabel(str(body.get("versionLabel")));
        if (body.containsKey("judge0LanguageId")) lang.setJudge0LanguageId(toInt(body.get("judge0LanguageId"), lang.getJudge0LanguageId()));
        languageRepository.save(lang);
        return ResponseEntity.ok(Map.of("success", true, "language", toLanguageDto(lang)));
    }

    // =========================================================================
    // VALIDATION & PAYLOAD MAPPING HELPERS
    // =========================================================================

    private String applyProblemPayload(CodingProblem p, Map<String, Object> body, boolean isCreate) {
        String title = str(body.get("title"));
        if (isCreate && title.isBlank()) return "Vui lòng nhập tên bài tập.";
        if (!title.isBlank()) p.setTitle(title);

        String code = str(body.get("code"));
        if (isCreate) {
            if (code.isBlank()) code = "CP-" + String.format("%03d", problemRepository.count() + 1);
            if (problemRepository.existsByCodeIgnoreCase(code)) {
                return "Mã bài tập '" + code + "' đã tồn tại.";
            }
            p.setCode(code.toUpperCase());
        } else if (!code.isBlank() && !code.equalsIgnoreCase(p.getCode())) {
            if (problemRepository.existsByCodeIgnoreCase(code)) {
                return "Mã bài tập '" + code + "' đã tồn tại.";
            }
            p.setCode(code.toUpperCase());
        }

        if (body.containsKey("topicId")) {
            Long tId = toLong(body.get("topicId"));
            p.setTopic(tId != null ? topicRepository.findById(tId).orElse(null) : null);
        }
        if (body.containsKey("courseId")) p.setCourseId(toLong(body.get("courseId")));
        if (body.containsKey("difficulty") || isCreate) {
            String diff = str(body.get("difficulty"), CodingPracticeConstants.DIFF_EASY).toUpperCase();
            if (!CodingPracticeConstants.DIFFICULTY_LABELS.containsKey(diff)) return "Độ khó không hợp lệ.";
            p.setDifficulty(diff);
        }
        if (body.containsKey("gradingMode") || isCreate) {
            String mode = str(body.get("gradingMode"), CodingPracticeConstants.MODE_STDIN_STDOUT).toUpperCase();
            if (!Set.of(CodingPracticeConstants.MODE_STDIN_STDOUT, CodingPracticeConstants.MODE_FUNCTION_BASED).contains(mode)) {
                return "Chế độ chấm bài không hợp lệ.";
            }
            p.setGradingMode(mode);
        }
        if (body.containsKey("description") || isCreate) {
            String desc = str(body.get("description"));
            if (isCreate && desc.isBlank()) return "Vui lòng nhập mô tả đề bài.";
            p.setDescription(desc);
        }
        if (body.containsKey("inputFormat")) p.setInputFormat(str(body.get("inputFormat")));
        if (body.containsKey("outputFormat")) p.setOutputFormat(str(body.get("outputFormat")));
        if (body.containsKey("constraintsText")) p.setConstraintsText(str(body.get("constraintsText")));
        if (body.containsKey("examplesJson")) {
            p.setExamplesJson(str(body.get("examplesJson")));
        } else if (body.get("examples") != null) {
            try { p.setExamplesJson(objectMapper.writeValueAsString(body.get("examples"))); } catch (Exception ignored) {}
        }
        if (body.containsKey("hintsJson")) {
            p.setHintsJson(str(body.get("hintsJson")));
        } else if (body.get("hints") != null) {
            try { p.setHintsJson(objectMapper.writeValueAsString(body.get("hints"))); } catch (Exception ignored) {}
        }

        int timeLimit = toInt(body.get("timeLimitMs"), p.getTimeLimitMs() != null ? p.getTimeLimitMs() : 2000);
        int memLimit = toInt(body.get("memoryLimitKb"), p.getMemoryLimitKb() != null ? p.getMemoryLimitKb() : 262144);
        if (timeLimit < 200 || timeLimit > 10000) return "Giới hạn thời gian phải từ 200ms đến 10000ms.";
        if (memLimit < 32768 || memLimit > 512000) return "Giới hạn bộ nhớ phải từ 32768 KB đến 512000 KB.";
        p.setTimeLimitMs(timeLimit);
        p.setMemoryLimitKb(memLimit);

        // Ngôn ngữ & Templates (starterCode, testHarnessCode, referenceSolution)
        if (body.containsKey("languages")) {
            List<Map<String, Object>> langItems = toMapList(body.get("languages"));
            if (langItems.isEmpty()) return "Bài tập phải hỗ trợ ít nhất 1 ngôn ngữ lập trình.";

            Map<Long, CodingLanguage> resolvedLangs = new LinkedHashMap<>();
            Map<Long, Map<String, Object>> itemByLangId = new LinkedHashMap<>();
            for (Map<String, Object> item : langItems) {
                String langCode = str(item.get("languageCode"));
                CodingLanguage lang = languageRepository.findByCodeIgnoreCase(langCode).orElse(null);
                if (lang == null) return "Không tìm thấy ngôn ngữ '" + langCode + "'.";
                resolvedLangs.put(lang.getId(), lang);
                itemByLangId.put(lang.getId(), item);
            }

            Set<Long> desiredLangIds = resolvedLangs.keySet();
            p.getProblemLanguages().removeIf(pl -> pl.getLanguage() == null || !desiredLangIds.contains(pl.getLanguage().getId()));
            p.getTemplates().removeIf(tpl -> tpl.getLanguage() == null || !desiredLangIds.contains(tpl.getLanguage().getId()));

            Map<Long, CodingProblemLanguage> existingPlByLangId = new HashMap<>();
            for (CodingProblemLanguage pl : p.getProblemLanguages()) {
                if (pl.getLanguage() != null) existingPlByLangId.put(pl.getLanguage().getId(), pl);
            }
            Map<Long, CodingTemplate> existingTplByLangId = new HashMap<>();
            for (CodingTemplate tpl : p.getTemplates()) {
                if (tpl.getLanguage() != null) existingTplByLangId.put(tpl.getLanguage().getId(), tpl);
            }

            for (Map.Entry<Long, CodingLanguage> entry : resolvedLangs.entrySet()) {
                Long langId = entry.getKey();
                CodingLanguage lang = entry.getValue();
                Map<String, Object> item = itemByLangId.get(langId);

                CodingProblemLanguage pl = existingPlByLangId.get(langId);
                if (pl == null) {
                    pl = new CodingProblemLanguage();
                    pl.setProblem(p);
                    pl.setLanguage(lang);
                    p.getProblemLanguages().add(pl);
                }
                pl.setIsEnabled(true);

                CodingTemplate tpl = existingTplByLangId.get(langId);
                if (tpl == null) {
                    tpl = new CodingTemplate();
                    tpl.setProblem(p);
                    tpl.setLanguage(lang);
                    p.getTemplates().add(tpl);
                }
                tpl.setStarterCode(item.get("starterCode") != null ? item.get("starterCode").toString() : lang.getDefaultStarterCode());
                tpl.setTestHarnessCode(item.get("testHarnessCode") != null ? item.get("testHarnessCode").toString() : null);
                tpl.setReferenceSolution(item.get("referenceSolution") != null ? item.get("referenceSolution").toString() : null);
                tpl.setUpdatedAt(LocalDateTime.now());
            }
            p.setReferenceVerified(false);
        }

        // Test cases (tổng trọng số điểm bắt buộc PHẢI = 10.00)
        if (body.containsKey("testCases")) {
            List<Map<String, Object>> tcItems = toMapList(body.get("testCases"));
            if (tcItems.isEmpty()) return "Bài tập cần ít nhất 1 test case.";

            BigDecimal requiredSum = BigDecimal.ZERO;
            List<CodingTestCase> built = new ArrayList<>();
            int idx = 1;
            for (Map<String, Object> item : tcItems) {
                BigDecimal w = toBigDecimal(item.get("scoreWeight"), BigDecimal.ZERO);
                if (w.compareTo(BigDecimal.ZERO) < 0 || w.compareTo(CodingPracticeConstants.MAX_SCORE) > 0) {
                    return "Trọng số điểm của test case phải nằm trong khoảng 0 - 10.";
                }
                boolean isRequired = item.get("isRequired") == null || Boolean.TRUE.equals(item.get("isRequired"));
                if (isRequired) requiredSum = requiredSum.add(w);

                CodingTestCase tc = new CodingTestCase();
                tc.setProblem(p);
                tc.setName(str(item.get("name"), "Test #" + idx));
                tc.setInputData(item.get("inputData") != null ? item.get("inputData").toString() : "");
                tc.setExpectedOutput(item.get("expectedOutput") != null ? item.get("expectedOutput").toString() : "");
                tc.setIsPublic(item.get("isPublic") == null || Boolean.TRUE.equals(item.get("isPublic")));
                tc.setIsRequired(isRequired);
                tc.setScoreWeight(w);
                tc.setOrderIndex(idx++);
                tc.setExplanation(str(item.get("explanation")));
                built.add(tc);
            }

            if (requiredSum.setScale(2, RoundingMode.HALF_UP).compareTo(CodingPracticeConstants.MAX_SCORE) != 0) {
                return "Tổng điểm các test case bắt buộc (" + requiredSum.setScale(2, RoundingMode.HALF_UP) + ") phải đúng bằng 10.00 điểm.";
            }

            p.getTestCases().clear();
            p.getTestCases().addAll(built);
            p.setReferenceVerified(false);
        }

        return null;
    }

    public static String validateProblemForPublish(CodingProblem p) {
        if (p.getTitle() == null || p.getTitle().isBlank()) return "Không thể xuất bản: Chưa nhập tên bài tập.";
        if (p.getDescription() == null || p.getDescription().isBlank()) return "Không thể xuất bản: Chưa nhập mô tả đề bài.";
        if (p.getProblemLanguages() == null || p.getProblemLanguages().isEmpty()) {
            return "Không thể xuất bản: Chưa cấu hình ngôn ngữ hỗ trợ.";
        }
        if (p.getTestCases() == null || p.getTestCases().isEmpty()) {
            return "Không thể xuất bản: Chưa thiết lập test case.";
        }
        BigDecimal sum = p.getTestCases().stream()
                .filter(tc -> Boolean.TRUE.equals(tc.getIsRequired()))
                .map(tc -> tc.getScoreWeight() != null ? tc.getScoreWeight() : BigDecimal.ZERO)
                .reduce(BigDecimal.ZERO, BigDecimal::add)
                .setScale(2, RoundingMode.HALF_UP);
        if (sum.compareTo(CodingPracticeConstants.MAX_SCORE) != 0) {
            return "Không thể xuất bản: Tổng điểm các test case bắt buộc phải đúng bằng 10.00 (hiện tại: " + sum + ").";
        }
        if (!Boolean.TRUE.equals(p.getReferenceVerified())) {
            return "Không thể xuất bản: Vui lòng chạy kiểm chứng lời giải tham chiếu (Verify Reference) đạt 10/10 trước khi xuất bản.";
        }
        return null;
    }

    // =========================================================================
    // DTO MAPPERS
    // =========================================================================

    private CodingAuthUser resolveUser(HttpSession session, HttpServletRequest request) {
        return CodingAuthUser.resolve(session, request, mobileTokenService, userRepository);
    }

    private Map<String, Object> toLanguageDto(CodingLanguage l) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", l.getId());
        m.put("code", l.getCode());
        m.put("name", l.getName());
        m.put("versionLabel", l.getVersionLabel());
        m.put("monacoLanguage", l.getMonacoLanguage());
        m.put("fileExtension", l.getFileExtension());
        m.put("defaultStarterCode", l.getDefaultStarterCode());
        m.put("isActive", l.getIsActive());
        return m;
    }

    private Map<String, Object> toTopicDto(CodingTopic t) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", t.getId());
        m.put("slug", t.getSlug());
        m.put("name", t.getName());
        m.put("description", t.getDescription());
        m.put("icon", t.getIcon());
        m.put("languageCode", t.getLanguageCode());
        m.put("displayOrder", t.getDisplayOrder());
        m.put("isActive", t.getIsActive());
        return m;
    }

    private Map<String, Object> toProblemListDto(CodingProblem p, CodingProgress prog) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", p.getId());
        m.put("code", p.getCode());
        m.put("title", p.getTitle());
        m.put("topicId", p.getTopic() != null ? p.getTopic().getId() : null);
        m.put("topicName", p.getTopic() != null ? p.getTopic().getName() : null);
        m.put("difficulty", p.getDifficulty());
        m.put("difficultyLabel", CodingPracticeConstants.DIFFICULTY_LABELS.getOrDefault(p.getDifficulty(), p.getDifficulty()));
        m.put("gradingMode", p.getGradingMode());
        m.put("timeLimitMs", p.getTimeLimitMs());
        m.put("memoryLimitKb", p.getMemoryLimitKb());
        m.put("languages", p.getProblemLanguages().stream()
                .filter(pl -> Boolean.TRUE.equals(pl.getIsEnabled()) && pl.getLanguage() != null)
                .map(pl -> pl.getLanguage().getCode())
                .toList());
        m.put("progressStatus", prog != null ? prog.getStatus() : CodingPracticeConstants.PROGRESS_UNSOLVED);
        m.put("bestScore", prog != null ? prog.getBestScore() : BigDecimal.ZERO);
        return m;
    }

    private Map<String, Object> toProblemDetailDto(CodingProblem p, CodingProgress prog, boolean includeSecrets) {
        Map<String, Object> m = toProblemListDto(p, prog);
        m.put("description", p.getDescription());
        m.put("inputFormat", p.getInputFormat());
        m.put("outputFormat", p.getOutputFormat());
        m.put("constraintsText", p.getConstraintsText());
        m.put("examplesJson", p.getExamplesJson());
        m.put("hintsJson", p.getHintsJson());
        m.put("courseId", p.getCourseId());
        m.put("status", p.getStatus());
        m.put("referenceVerified", p.getReferenceVerified());
        m.put("createdBy", p.getCreatedBy());
        m.put("createdByName", p.getCreatedByName());

        List<Map<String, Object>> langConfigs = new ArrayList<>();
        Map<Long, CodingTemplate> tplByLang = p.getTemplates().stream()
                .collect(Collectors.toMap(t -> t.getLanguage().getId(), t -> t, (a, b) -> a));

        for (CodingProblemLanguage pl : p.getProblemLanguages()) {
            if (!Boolean.TRUE.equals(pl.getIsEnabled()) || pl.getLanguage() == null) continue;
            CodingLanguage l = pl.getLanguage();
            CodingTemplate tpl = tplByLang.get(l.getId());
            Map<String, Object> lm = new LinkedHashMap<>();
            lm.put("languageId", l.getId());
            lm.put("languageCode", l.getCode());
            lm.put("languageName", l.getName());
            lm.put("versionLabel", l.getVersionLabel());
            lm.put("monacoLanguage", l.getMonacoLanguage());
            lm.put("starterCode", tpl != null ? tpl.getStarterCode() : l.getDefaultStarterCode());
            if (includeSecrets) {
                lm.put("testHarnessCode", tpl != null ? tpl.getTestHarnessCode() : "");
                lm.put("referenceSolution", tpl != null ? tpl.getReferenceSolution() : "");
            }
            langConfigs.add(lm);
        }
        m.put("languageConfigs", langConfigs);

        if (includeSecrets) {
            m.put("testCases", p.getTestCases().stream().map(tc -> toTestCaseDto(tc, true)).toList());
        }
        return m;
    }

    private Map<String, Object> toTestCaseDto(CodingTestCase tc, boolean includeHiddenContent) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", tc.getId());
        m.put("name", tc.getName());
        m.put("isPublic", tc.getIsPublic());
        m.put("isRequired", tc.getIsRequired());
        m.put("scoreWeight", tc.getScoreWeight());
        m.put("orderIndex", tc.getOrderIndex());
        if (Boolean.TRUE.equals(tc.getIsPublic()) || includeHiddenContent) {
            m.put("inputData", tc.getInputData());
            m.put("expectedOutput", tc.getExpectedOutput());
            m.put("explanation", tc.getExplanation());
        }
        return m;
    }

    private Map<String, Object> toSubmissionDto(CodingSubmission s, boolean canSeeHidden, boolean includeResults) {
        Map<String, Object> m = new LinkedHashMap<>();
        m.put("id", s.getId());
        m.put("problemId", s.getProblem() != null ? s.getProblem().getId() : null);
        m.put("languageCode", s.getLanguage() != null ? s.getLanguage().getCode() : null);
        m.put("languageName", s.getLanguage() != null ? s.getLanguage().getName() : null);
        m.put("environmentVersion", s.getEnvironmentVersion());
        m.put("runType", s.getRunType());
        m.put("status", s.getStatus());
        m.put("terminal", CodingPracticeConstants.isTerminalStatus(s.getStatus()));
        m.put("score", s.getScore());
        m.put("maxScore", s.getMaxScore());
        m.put("passedTests", s.getPassedTests());
        m.put("totalTests", s.getTotalTests());
        m.put("executionTimeMs", s.getExecutionTimeMs());
        m.put("memoryUsedKb", s.getMemoryUsedKb());
        m.put("compileOutput", s.getCompileOutput());
        m.put("errorMessage", s.getErrorMessage());
        m.put("sourceCode", s.getSourceCode());
        m.put("createdAt", s.getCreatedAt());
        m.put("finishedAt", s.getFinishedAt());

        if (includeResults && s.getResults() != null) {
            m.put("results", s.getResults().stream().map(r -> {
                Map<String, Object> rm = new LinkedHashMap<>();
                rm.put("id", r.getId());
                rm.put("orderIndex", r.getOrderIndex());
                rm.put("testCaseName", r.getTestCaseName());
                rm.put("isPublic", r.getIsPublic());
                rm.put("isRequired", r.getIsRequired());
                rm.put("status", r.getStatus());
                rm.put("passed", r.getPassed());
                rm.put("scoreEarned", r.getScoreEarned());
                rm.put("scoreWeight", r.getScoreWeight());
                rm.put("executionTimeMs", r.getExecutionTimeMs());
                rm.put("memoryUsedKb", r.getMemoryUsedKb());
                // Bảo mật: KHÔNG lộ input/expected/actual của test case ẩn cho học viên
                if (Boolean.TRUE.equals(r.getIsPublic()) || canSeeHidden) {
                    rm.put("input", r.getInputSnapshot());
                    rm.put("expectedOutput", r.getExpectedOutputSnapshot());
                    rm.put("actualOutput", r.getActualOutput());
                    rm.put("stderr", r.getStderrOutput());
                }
                return rm;
            }).toList());
        }
        return m;
    }

    private String str(Object o) { return o == null ? "" : o.toString().trim(); }
    private String str(Object o, String def) { String s = str(o); return s.isEmpty() ? def : s; }
    private Long toLong(Object o) {
        if (o == null) return null;
        if (o instanceof Number n) return n.longValue();
        try { return Long.parseLong(o.toString().trim()); } catch (Exception e) { return null; }
    }
    private int toInt(Object o, int def) {
        if (o == null) return def;
        if (o instanceof Number n) return n.intValue();
        try { return Integer.parseInt(o.toString().trim()); } catch (Exception e) { return def; }
    }
    private BigDecimal toBigDecimal(Object o, BigDecimal def) {
        if (o == null) return def;
        if (o instanceof BigDecimal bd) return bd.setScale(2, RoundingMode.HALF_UP);
        if (o instanceof Number n) return BigDecimal.valueOf(n.doubleValue()).setScale(2, RoundingMode.HALF_UP);
        try { return new BigDecimal(o.toString().trim()).setScale(2, RoundingMode.HALF_UP); } catch (Exception e) { return def; }
    }
    @SuppressWarnings("unchecked")
    private List<Map<String, Object>> toMapList(Object o) {
        if (!(o instanceof Collection<?> col)) return List.of();
        List<Map<String, Object>> list = new ArrayList<>();
        for (Object it : col) if (it instanceof Map<?, ?> m) list.add((Map<String, Object>) m);
        return list;
    }
    private String toSlug(String s) {
        return s.toLowerCase().replaceAll("[^a-z0-9]+", "-").replaceAll("^-|-$", "");
    }
}
