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
    public static final String FILL_IN_BLANK = "FILL_IN_BLANK";
    public static final String MATCHING = "MATCHING";

    public static final Map<String, String> QUESTION_TYPES = new LinkedHashMap<>();
    static {
        QUESTION_TYPES.put(SINGLE_CHOICE, "Trắc nghiệm một đáp án");
        QUESTION_TYPES.put(MULTIPLE_CHOICE, "Trắc nghiệm nhiều đáp án");
        QUESTION_TYPES.put(TRUE_FALSE, "Đúng / Sai");
        QUESTION_TYPES.put(FILL_IN_BLANK, "Điền vào chỗ trống");
        QUESTION_TYPES.put(MATCHING, "Ghép cặp");
    }

    // ===== Độ khó =====
    public static final String EASY = "EASY";
    public static final String MEDIUM = "MEDIUM";
    public static final String HARD = "HARD";

    public static final Map<String, String> DIFFICULTIES = new LinkedHashMap<>();
    static {
        DIFFICULTIES.put(EASY, "Cơ bản");
        DIFFICULTIES.put(MEDIUM, "Trung bình");
        DIFFICULTIES.put(HARD, "Nâng cao");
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

    // ===== Trạng thái bài đánh giá =====
    public static final String EXAM_DRAFT = "DRAFT";
    public static final String EXAM_REVIEW = "REVIEW";
    public static final String EXAM_PUBLISHED = "PUBLISHED";
    public static final String EXAM_CLOSED = "CLOSED";
    public static final String EXAM_HIDDEN = "HIDDEN";

    public static final Map<String, String> EXAM_STATUSES = new LinkedHashMap<>();
    static {
        EXAM_STATUSES.put(EXAM_DRAFT, "Bản nháp");
        EXAM_STATUSES.put(EXAM_REVIEW, "Chờ duyệt");
        EXAM_STATUSES.put(EXAM_PUBLISHED, "Đang xuất bản");
        EXAM_STATUSES.put(EXAM_CLOSED, "Đã đóng");
        EXAM_STATUSES.put(EXAM_HIDDEN, "Đã ẩn");
    }

    // ===== Định dạng bài đánh giá =====
    public static final String FORMAT_COMBINED = "COMBINED";             // Kết hợp lý thuyết và thực hành
    public static final String FORMAT_THEORY_ONLY = "THEORY_ONLY";       // Chỉ lý thuyết
    public static final String FORMAT_PRACTICE_ONLY = "PRACTICE_ONLY";   // Chỉ thực hành

    public static final Map<String, String> EXAM_FORMATS = new LinkedHashMap<>();
    static {
        EXAM_FORMATS.put(FORMAT_COMBINED, "Kết hợp lý thuyết và thực hành");
        EXAM_FORMATS.put(FORMAT_THEORY_ONLY, "Trắc nghiệm & Câu hỏi đánh giá");
        EXAM_FORMATS.put(FORMAT_PRACTICE_ONLY, "Chỉ thực hành (Office)");
    }

    // ===== Loại bài (Luyện tập kiến thức / Đánh giá năng lực) =====
    public static final String EXAM_TYPE_PRACTICE = "PRACTICE";
    public static final String EXAM_TYPE_MOCK = "MOCK";

    public static final Map<String, String> EXAM_TYPES = new LinkedHashMap<>();
    static {
        EXAM_TYPES.put(EXAM_TYPE_PRACTICE, "Luyện tập kiến thức");
        EXAM_TYPES.put(EXAM_TYPE_MOCK, "Đánh giá năng lực");
    }

    // ===== Chương trình học mặc định =====
    public static final String PROGRAM_BASIC = "Tin học cơ bản";
    public static final String CERT_BASIC = "Tin học cơ bản";
    public static final String CERT_ADVANCED = "Tin học nâng cao";

    // ===== Hiển thị kết quả sau khi nộp bài =====
    public static final String RESULT_VISIBILITY_IMMEDIATE = "IMMEDIATE";
    public static final String RESULT_VISIBILITY_SCORE_ONLY = "SCORE_ONLY";
    public static final String RESULT_VISIBILITY_AFTER_CLOSE = "AFTER_CLOSE";

    public static final Map<String, String> RESULT_VISIBILITIES = new LinkedHashMap<>();
    static {
        RESULT_VISIBILITIES.put(RESULT_VISIBILITY_IMMEDIATE, "Xem điểm và đáp án ngay sau khi nộp");
        RESULT_VISIBILITIES.put(RESULT_VISIBILITY_SCORE_ONLY, "Chỉ xem điểm tổng, ẩn đáp án chi tiết");
        RESULT_VISIBILITIES.put(RESULT_VISIBILITY_AFTER_CLOSE, "Chỉ xem khi kết thúc đợt thi");
    }

    // ===== Thang điểm chuẩn 10 =====
    public static final java.math.BigDecimal MAX_SCORE_SCALE_10 = new java.math.BigDecimal("10.00");
    public static final java.math.BigDecimal DEFAULT_PASS_SCORE = new java.math.BigDecimal("5.00");
    public static final java.math.BigDecimal DEFAULT_COMBINED_THEORY = new java.math.BigDecimal("4.00");
    public static final java.math.BigDecimal DEFAULT_COMBINED_PRACTICAL = new java.math.BigDecimal("6.00");

    // ===== Chế độ lấy câu hỏi =====
    public static final String MODE_MANUAL = "MANUAL";
    public static final String MODE_RANDOM = "RANDOM";

    // ===== Trạng thái lượt thi =====
    public static final String ATTEMPT_IN_PROGRESS = "IN_PROGRESS";
    public static final String ATTEMPT_GRADED = "GRADED";
    public static final String ATTEMPT_NOT_STARTED = "NOT_STARTED";
    public static final String ATTEMPT_THEORY_IN_PROGRESS = "THEORY_IN_PROGRESS";
    public static final String ATTEMPT_THEORY_SUBMITTED = "THEORY_SUBMITTED";
    public static final String ATTEMPT_PRACTICAL_IN_PROGRESS = "PRACTICAL_IN_PROGRESS";
    public static final String ATTEMPT_PRACTICAL_SUBMITTED = "PRACTICAL_SUBMITTED";
    public static final String ATTEMPT_GRADING = "GRADING";
    public static final String ATTEMPT_NEEDS_REVIEW = "NEEDS_REVIEW";
    public static final String ATTEMPT_COMPLETED = "COMPLETED";

    public static final Map<String, String> ATTEMPT_STATUSES = new LinkedHashMap<>();
    static {
        ATTEMPT_STATUSES.put(ATTEMPT_IN_PROGRESS, "Đang làm bài");
        ATTEMPT_STATUSES.put(ATTEMPT_GRADED, "Đã chấm");
        ATTEMPT_STATUSES.put(ATTEMPT_NOT_STARTED, "Chưa bắt đầu");
        ATTEMPT_STATUSES.put(ATTEMPT_THEORY_IN_PROGRESS, "Đang thi Lý thuyết");
        ATTEMPT_STATUSES.put(ATTEMPT_THEORY_SUBMITTED, "Đã nộp Lý thuyết");
        ATTEMPT_STATUSES.put(ATTEMPT_PRACTICAL_IN_PROGRESS, "Đang thi Thực hành");
        ATTEMPT_STATUSES.put(ATTEMPT_PRACTICAL_SUBMITTED, "Đã nộp Thực hành");
        ATTEMPT_STATUSES.put(ATTEMPT_GRADING, "Đang chấm điểm");
        ATTEMPT_STATUSES.put(ATTEMPT_NEEDS_REVIEW, "Chờ giảng viên chấm");
        ATTEMPT_STATUSES.put(ATTEMPT_COMPLETED, "Hoàn thành");
    }

    // ===== Cấp độ Đánh giá năng lực (TDMU) =====
    public static final String LEVEL_BASIC = "BASIC";
    public static final String LEVEL_ADVANCED = "ADVANCED";

    public static final Map<String, String> ASSESSMENT_LEVELS = new LinkedHashMap<>();
    static {
        ASSESSMENT_LEVELS.put(LEVEL_BASIC, "Tin học cơ bản");
        ASSESSMENT_LEVELS.put(LEVEL_ADVANCED, "Tin học nâng cao");
    }

    public static final Map<String, String> BASIC_MODULES = new LinkedHashMap<>();
    static {
        BASIC_MODULES.put("IT_FUNDAMENTALS", "Hiểu biết về CNTT cơ bản");
        BASIC_MODULES.put("COMPUTER_BASICS", "Sử dụng máy tính cơ bản");
        BASIC_MODULES.put("WORD_BASIC", "Xử lý văn bản cơ bản");
        BASIC_MODULES.put("EXCEL_BASIC", "Sử dụng bảng tính cơ bản");
        BASIC_MODULES.put("PPT_BASIC", "Sử dụng trình chiếu cơ bản");
        BASIC_MODULES.put("INTERNET_BASIC", "Sử dụng Internet cơ bản");
    }

    public static final Map<String, String> ADVANCED_MODULES = new LinkedHashMap<>();
    static {
        ADVANCED_MODULES.put("WORD_ADV", "Xử lý văn bản nâng cao");
        ADVANCED_MODULES.put("EXCEL_ADV", "Sử dụng bảng tính nâng cao");
        ADVANCED_MODULES.put("PPT_ADV", "Sử dụng trình chiếu nâng cao");
    }

    // ===== Kết quả đánh giá năng lực =====
    public static final String EVAL_PASSED = "PASSED";
    public static final String EVAL_FAILED = "FAILED";
    public static final String EVAL_PENDING_REVIEW = "PENDING_REVIEW";
    public static final String EVAL_INCOMPLETE = "INCOMPLETE";

    // ===== Mã môn học =====
    public static final String SUBJECT_WORD = "WORD";
    public static final String SUBJECT_EXCEL = "EXCEL";
    public static final String SUBJECT_POWERPOINT = "POWERPOINT";

    // ===== Trạng thái đánh giá từng tiêu chí thực hành (Hybrid Grading) =====
    public static final String CRITERIA_STATUS_PASSED = "PASSED";
    public static final String CRITERIA_STATUS_PARTIAL = "PARTIAL";
    public static final String CRITERIA_STATUS_FAILED = "FAILED";
    public static final String CRITERIA_STATUS_NEEDS_REVIEW = "NEEDS_REVIEW";
    public static final String CRITERIA_STATUS_UNSUPPORTED = "UNSUPPORTED";
    public static final String CRITERIA_STATUS_ERROR = "ERROR";

    // ===== Phương thức chấm bài thực hành =====
    public static final String GRADING_METHOD_AUTO = "AUTO";
    public static final String GRADING_METHOD_HYBRID = "HYBRID";
    public static final String GRADING_METHOD_MANUAL = "MANUAL";

    // ===== Trạng thái chấm bài nộp thực hành =====
    public static final String SUBMISSION_AUTO_GRADED = "AUTO_GRADED";
    public static final String SUBMISSION_PENDING_REVIEW = "PENDING_REVIEW";
    public static final String SUBMISSION_PUBLISHED = "PUBLISHED";

    // ===== Trạng thái bài thực hành =====
    public static final String TASK_DRAFT = "DRAFT";
    public static final String TASK_PUBLISHED = "PUBLISHED";

    // ===== Vai trò =====
    public static final String ROLE_ADMIN = "ADMIN";
    public static final String ROLE_INSTRUCTOR = "INSTRUCTOR";

    public static String label(Map<String, String> map, String key) {
        if (key == null) return "";
        return map.getOrDefault(key, key);
    }

    /** Chuẩn hóa loại ứng dụng Office (WORD / EXCEL / POWERPOINT) ưu tiên theo đuôi tệp -> tiêu đề bài -> mã/tên môn. */
    public static String resolveOfficeSubject(String subjectCode, String subjectName, String title, String fileName) {
        // 1. Ưu tiên tuyệt đối đuôi tệp thực tế (file bài làm đã nộp hoặc file mẫu)
        String fn = fileName != null ? fileName.trim().toLowerCase() : "";
        if (fn.endsWith(".xlsx") || fn.endsWith(".xls")) {
            return SUBJECT_EXCEL;
        }
        if (fn.endsWith(".pptx") || fn.endsWith(".ppt")) {
            return SUBJECT_POWERPOINT;
        }
        if (fn.endsWith(".docx") || fn.endsWith(".doc")) {
            return SUBJECT_WORD;
        }

        // 2. Ưu tiên tiêu đề bài thực hành (tránh trường hợp bài Excel/PowerPoint gán nhầm môn Tin học cơ bản / WORD)
        String t = title != null ? title.trim().toUpperCase() : "";
        if (t.contains("EXCEL") || t.contains("BẢNG TÍNH")) {
            return SUBJECT_EXCEL;
        }
        if (t.contains("POWERPOINT") || t.contains("PPTX") || t.contains("PPT")
                || t.contains("TRÌNH CHIẾU") || t.contains("SLIDE")) {
            return SUBJECT_POWERPOINT;
        }
        if (t.contains("WORD") || t.contains("VĂN BẢN")) {
            return SUBJECT_WORD;
        }

        // 3. Cuối cùng xét mã môn & tên môn
        String sub = ((subjectCode != null ? subjectCode : "") + " " + (subjectName != null ? subjectName : "")).toUpperCase();
        if (sub.contains("EXCEL") || sub.contains("XLS") || sub.contains("BẢNG TÍNH")) {
            return SUBJECT_EXCEL;
        }
        if (sub.contains("POWERPOINT") || sub.contains("PPT") || sub.contains("TRÌNH CHIẾU")) {
            return SUBJECT_POWERPOINT;
        }
        if (sub.contains("WORD") || sub.contains("DOC") || sub.contains("VĂN BẢN")) {
            return SUBJECT_WORD;
        }
        return null;
    }

    /** Phần mở rộng file bài làm hợp lệ theo môn học. */
    public static String allowedSubmissionExtension(String subjectCode) {
        return allowedSubmissionExtension(subjectCode, null, null, null);
    }

    /** Phần mở rộng file bài làm hợp lệ suy luận từ môn học, tiêu đề bài và tên tệp mẫu. */
    public static String allowedSubmissionExtension(String subjectCode, String subjectName, String title, String fileName) {
        String office = resolveOfficeSubject(subjectCode, subjectName, title, fileName);
        if (office == null) return null;
        return switch (office) {
            case SUBJECT_WORD -> ".docx";
            case SUBJECT_EXCEL -> ".xlsx";
            case SUBJECT_POWERPOINT -> ".pptx";
            default -> null;
        };
    }
}
