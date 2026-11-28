package com.ngoquanghieu.itlearning.certbank;

import java.util.LinkedHashMap;
import java.util.Map;

/**
 * Hằng số dùng chung cho module Ngân hàng câu hỏi / Bài thực hành / Đề thi mô phỏng chứng chỉ Tin học.
 */
public final class CertConstants {

    private CertConstants() {}

    // ===== Loại câu hỏi =====
    public static final String SINGLE_CHOICE = "SINGLE_CHOICE";
    public static final String MULTIPLE_CHOICE = "MULTIPLE_CHOICE";
    public static final String TRUE_FALSE = "TRUE_FALSE";

    public static final Map<String, String> QUESTION_TYPES = new LinkedHashMap<>();
    static {
        QUESTION_TYPES.put(SINGLE_CHOICE, "Một đáp án");
        QUESTION_TYPES.put(MULTIPLE_CHOICE, "Nhiều đáp án");
        QUESTION_TYPES.put(TRUE_FALSE, "Đúng / Sai");
    }

    // ===== Độ khó =====
    public static final String EASY = "EASY";
    public static final String MEDIUM = "MEDIUM";
    public static final String HARD = "HARD";

    public static final Map<String, String> DIFFICULTIES = new LinkedHashMap<>();
    static {
        DIFFICULTIES.put(EASY, "Dễ");
        DIFFICULTIES.put(MEDIUM, "Trung bình");
        DIFFICULTIES.put(HARD, "Khó");
    }

    // ===== Trạng thái nội dung ngân hàng =====
    public static final String CONTENT_ACTIVE = "ACTIVE";
    public static final String CONTENT_INACTIVE = "INACTIVE";
    public static final String CONTENT_ARCHIVED = "ARCHIVED";

    public static final Map<String, String> CONTENT_STATUSES = new LinkedHashMap<>();
    static {
        CONTENT_STATUSES.put(CONTENT_ACTIVE, "Đang sử dụng");
        CONTENT_STATUSES.put(CONTENT_INACTIVE, "Tạm ẩn");
        CONTENT_STATUSES.put(CONTENT_ARCHIVED, "Lưu trữ");
    }

    // ===== Trạng thái đề thi =====
    public static final String EXAM_DRAFT = "DRAFT";
    public static final String EXAM_REVIEW = "REVIEW";
    public static final String EXAM_PUBLISHED = "PUBLISHED";
    public static final String EXAM_CLOSED = "CLOSED";

    public static final Map<String, String> EXAM_STATUSES = new LinkedHashMap<>();
    static {
        EXAM_STATUSES.put(EXAM_DRAFT, "Bản nháp");
        EXAM_STATUSES.put(EXAM_REVIEW, "Chờ duyệt");
        EXAM_STATUSES.put(EXAM_PUBLISHED, "Đã xuất bản");
        EXAM_STATUSES.put(EXAM_CLOSED, "Đã đóng");
    }

    // ===== Định dạng đề thi =====
    public static final String FORMAT_COMBINED = "COMBINED";             // Kết hợp lý thuyết và thực hành
    public static final String FORMAT_THEORY_ONLY = "THEORY_ONLY";       // Chỉ lý thuyết
    public static final String FORMAT_PRACTICE_ONLY = "PRACTICE_ONLY";   // Chỉ thực hành

    public static final Map<String, String> EXAM_FORMATS = new LinkedHashMap<>();
    static {
        EXAM_FORMATS.put(FORMAT_COMBINED, "Kết hợp lý thuyết và thực hành");
        EXAM_FORMATS.put(FORMAT_THEORY_ONLY, "Chỉ lý thuyết (Trắc nghiệm)");
        EXAM_FORMATS.put(FORMAT_PRACTICE_ONLY, "Chỉ thực hành (Office)");
    }

    // ===== Phân loại chứng chỉ =====
    public static final String CERT_MOS = "MOS";
    public static final String CERT_BASIC = "Chứng chỉ tin học cơ bản";
    public static final String CERT_ADVANCED = "Chứng chỉ tin học nâng cao";

    // ===== Chế độ lấy câu hỏi =====
    public static final String MODE_MANUAL = "MANUAL";
    public static final String MODE_RANDOM = "RANDOM";

    // ===== Trạng thái lượt thi =====
    public static final String ATTEMPT_IN_PROGRESS = "IN_PROGRESS";
    public static final String ATTEMPT_GRADED = "GRADED";

    public static final Map<String, String> ATTEMPT_STATUSES = new LinkedHashMap<>();
    static {
        ATTEMPT_STATUSES.put(ATTEMPT_IN_PROGRESS, "Đang làm bài");
        ATTEMPT_STATUSES.put(ATTEMPT_GRADED, "Đã chấm");
    }

    // ===== Mã môn học =====
    public static final String SUBJECT_WORD = "WORD";
    public static final String SUBJECT_EXCEL = "EXCEL";
    public static final String SUBJECT_POWERPOINT = "POWERPOINT";

    // ===== Vai trò =====
    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_INSTRUCTOR = "INSTRUCTOR";

    public static String label(Map<String, String> map, String key) {
        if (key == null) return "";
        return map.getOrDefault(key, key);
    }

    /** Phần mở rộng file bài làm hợp lệ theo môn học. */
    public static String allowedSubmissionExtension(String subjectCode) {
        if (subjectCode == null) return null;
        return switch (subjectCode) {
            case SUBJECT_WORD -> ".docx";
            case SUBJECT_EXCEL -> ".xlsx";
            case SUBJECT_POWERPOINT -> ".pptx";
            default -> null;
        };
    }
}
