package com.ngoquanghieu.itlearning.codingpractice;

import java.math.BigDecimal;
import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Hằng số dùng chung cho module Luyện tập lập trình trực tuyến (Online Coding Practice).
 */
public final class CodingPracticeConstants {

    private CodingPracticeConstants() {}

    // ===== Chế độ chấm bài =====
    public static final String MODE_STDIN_STDOUT = "STDIN_STDOUT";
    public static final String MODE_FUNCTION_BASED = "FUNCTION_BASED";

    // ===== Độ khó =====
    public static final String DIFF_EASY = "EASY";
    public static final String DIFF_MEDIUM = "MEDIUM";
    public static final String DIFF_HARD = "HARD";

    public static final Map<String, String> DIFFICULTY_LABELS = new LinkedHashMap<>();
    static {
        DIFFICULTY_LABELS.put(DIFF_EASY, "Dễ");
        DIFFICULTY_LABELS.put(DIFF_MEDIUM, "Trung bình");
        DIFFICULTY_LABELS.put(DIFF_HARD, "Khó");
    }

    // ===== Trạng thái bài tập =====
    public static final String PROBLEM_DRAFT = "DRAFT";
    public static final String PROBLEM_PUBLISHED = "PUBLISHED";
    public static final String PROBLEM_ARCHIVED = "ARCHIVED";

    // ===== Loại lượt chạy =====
    public static final String RUN_TYPE_RUN = "RUN";
    public static final String RUN_TYPE_SUBMIT = "SUBMIT";
    public static final String RUN_TYPE_VERIFY_REF = "VERIFY_REFERENCE";

    // ===== Trạng thái bài nộp (Queue & Verdict) =====
    public static final String STATUS_QUEUED = "QUEUED";
    public static final String STATUS_RUNNING = "RUNNING";
    public static final String STATUS_ACCEPTED = "ACCEPTED";
    public static final String STATUS_WRONG_ANSWER = "WRONG_ANSWER";
    public static final String STATUS_COMPILATION_ERROR = "COMPILATION_ERROR";
    public static final String STATUS_RUNTIME_ERROR = "RUNTIME_ERROR";
    public static final String STATUS_TIME_LIMIT_EXCEEDED = "TIME_LIMIT_EXCEEDED";
    public static final String STATUS_MEMORY_LIMIT_EXCEEDED = "MEMORY_LIMIT_EXCEEDED";
    public static final String STATUS_INTERNAL_ERROR = "INTERNAL_ERROR";

    public static boolean isTerminalStatus(String status) {
        return !STATUS_QUEUED.equals(status) && !STATUS_RUNNING.equals(status);
    }

    // ===== Trạng thái tiến độ học viên =====
    public static final String PROGRESS_UNSOLVED = "UNSOLVED";
    public static final String PROGRESS_ATTEMPTED = "ATTEMPTED";
    public static final String PROGRESS_SOLVED = "SOLVED";

    // ===== Thang điểm chuẩn 10 =====
    public static final BigDecimal MAX_SCORE = new BigDecimal("10.00");

    // ===== Mã ngôn ngữ hỗ trợ =====
    public static final String LANG_PYTHON = "python";
    public static final String LANG_JAVA = "java";

    // Judge0 CE standard language IDs
    public static final int JUDGE0_PYTHON3_ID = 71; // Python (3.8.1)
    public static final int JUDGE0_JAVA_ID = 62;    // Java (OpenJDK 13.0.1)
}
