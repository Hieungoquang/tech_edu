package com.ngoquanghieu.itlearning.practice.grader;

import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import org.apache.poi.xwpf.usermodel.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

@Component
public class WordGrader implements DocumentGrader {

    @Override
    public EvaluationOutcome grade(byte[] fileBytes, String fileName, List<RubricCriteria> criteriaList) {
        List<GradingDetail> details = new ArrayList<>();
        double totalEarned = 0.0;
        double maxPossible = 0.0;

        try (InputStream is = new ByteArrayInputStream(fileBytes);
             XWPFDocument doc = new XWPFDocument(is)) {

            int paragraphCount = doc.getParagraphs() != null ? doc.getParagraphs().size() : 0;
            int tableCount = doc.getTables() != null ? doc.getTables().size() : 0;
            int imageCount = doc.getAllPictures() != null ? doc.getAllPictures().size() : 0;

            String detectedFont = null;
            Integer detectedSize = null;
            boolean hasBold = false;
            boolean hasItalic = false;
            boolean hasUnderline = false;
            boolean hasCenter = false;
            boolean hasRight = false;
            boolean hasJustify = false;
            boolean hasBulletOrNum = false;
            StringBuilder fullTextBuilder = new StringBuilder();

            for (XWPFParagraph p : doc.getParagraphs()) {
                ParagraphAlignment align = p.getAlignment();
                if (align == ParagraphAlignment.CENTER) hasCenter = true;
                if (align == ParagraphAlignment.RIGHT) hasRight = true;
                if (align == ParagraphAlignment.BOTH || align == ParagraphAlignment.DISTRIBUTE) hasJustify = true;

                if (p.getNumID() != null || (p.getText() != null && p.getText().trim().matches("^([0-9]+\\.|[-•*]).*"))) {
                    hasBulletOrNum = true;
                }

                if (p.getText() != null) {
                    fullTextBuilder.append(p.getText()).append(" ");
                }

                for (XWPFRun r : p.getRuns()) {
                    if (r.getFontFamily() != null && !r.getFontFamily().trim().isEmpty()) {
                        detectedFont = r.getFontFamily().trim();
                    }
                    if (r.getFontSizeAsDouble() != null) {
                        detectedSize = r.getFontSizeAsDouble().intValue();
                    }
                    if (r.isBold()) hasBold = true;
                    if (r.isItalic()) hasItalic = true;
                    if (r.getUnderline() != null && r.getUnderline() != UnderlinePatterns.NONE) {
                        hasUnderline = true;
                    }
                }
            }

            int maxTableRows = 0;
            int maxTableCols = 0;
            for (XWPFTable t : doc.getTables()) {
                if (t.getRows() != null) {
                    maxTableRows = Math.max(maxTableRows, t.getRows().size());
                    for (XWPFTableRow r : t.getRows()) {
                        if (r.getTableCells() != null) {
                            maxTableCols = Math.max(maxTableCols, r.getTableCells().size());
                        }
                    }
                }
            }

            boolean hasHeaderOrFooter = (doc.getHeaderList() != null && !doc.getHeaderList().isEmpty())
                    || (doc.getFooterList() != null && !doc.getFooterList().isEmpty());

            String fullText = fullTextBuilder.toString().toLowerCase();

            // Fallback criteria if list empty
            if (criteriaList == null || criteriaList.isEmpty()) {
                criteriaList = createDefaultWordCriteria();
            }

            for (RubricCriteria c : criteriaList) {
                GradingDetail detail = new GradingDetail();
                detail.setCriteriaName(c.getCriteriaName());
                detail.setExpectedValue(c.getExpectedValue() != null ? c.getExpectedValue() : "Có");
                detail.setMaxScore(c.getMaxScore());
                maxPossible += c.getMaxScore();

                boolean passed = false;
                String actual = "";
                String feedback = "";

                String attr = c.getTargetAttribute() != null ? c.getTargetAttribute().trim().toUpperCase() : "";
                String expected = c.getExpectedValue() != null ? c.getExpectedValue().trim() : "";

                switch (attr) {
                    case "FONT_NAME":
                        actual = detectedFont != null ? detectedFont : "Calibri / Arial";
                        if (!expected.isEmpty() && actual.toLowerCase().contains(expected.toLowerCase())) {
                            passed = true;
                        } else if (expected.isEmpty()) {
                            passed = true;
                        } else {
                            feedback = "Font chữ hiện tại (" + actual + ") chưa đúng với yêu cầu (" + expected + ").";
                        }
                        break;

                    case "FONT_SIZE":
                        actual = detectedSize != null ? detectedSize + "pt" : "Mặc định (11-13pt)";
                        if (!expected.isEmpty()) {
                            int expSize = parseInteger(expected, 13);
                            passed = (detectedSize != null && Math.abs(detectedSize - expSize) <= 1);
                            if (!passed) feedback = "Cỡ chữ phát hiện (" + actual + ") chưa đúng với yêu cầu (" + expected + "pt).";
                        } else {
                            passed = true;
                        }
                        break;

                    case "TEXT_BOLD":
                        actual = hasBold ? "Đã in đậm" : "Chưa có văn bản in đậm";
                        passed = hasBold;
                        if (!passed) feedback = "Chưa phát hiện văn bản in đậm (Bold) cho tiêu đề/đoạn nhấn mạnh.";
                        break;

                    case "TEXT_ITALIC":
                        actual = hasItalic ? "Đã in nghiêng" : "Chưa có văn bản in nghiêng";
                        passed = hasItalic;
                        if (!passed) feedback = "Chưa phát hiện văn bản in nghiêng (Italic) theo yêu cầu đề bài.";
                        break;

                    case "TEXT_UNDERLINE":
                        actual = hasUnderline ? "Đã gạch chân" : "Chưa gạch chân";
                        passed = hasUnderline;
                        if (!passed) feedback = "Chưa có đoạn văn bản gạch chân (Underline).";
                        break;

                    case "ALIGNMENT":
                        String alignReq = expected.toUpperCase();
                        if (alignReq.contains("CENTER") || alignReq.contains("GIỮA")) {
                            actual = hasCenter ? "Căn giữa (Center)" : "Căn lề khác";
                            passed = hasCenter;
                            if (!passed) feedback = "Chưa căn giữa tiêu đề hoặc đoạn văn theo yêu cầu.";
                        } else if (alignReq.contains("RIGHT") || alignReq.contains("PHẢI")) {
                            actual = hasRight ? "Căn phải (Right)" : "Căn lề khác";
                            passed = hasRight;
                            if (!passed) feedback = "Chưa căn phải đoạn văn bản.";
                        } else if (alignReq.contains("JUSTIFY") || alignReq.contains("ĐỀU")) {
                            actual = hasJustify ? "Căn đều 2 bên (Justify)" : "Căn lề khác";
                            passed = hasJustify;
                            if (!passed) feedback = "Chưa căn đều 2 bên (Justify) nội dung văn bản.";
                        } else {
                            actual = hasCenter ? "Căn giữa" : (hasJustify ? "Căn đều" : "Căn trái");
                            passed = true;
                        }
                        break;

                    case "CONTAINS_TEXT":
                    case "KEYWORD":
                        actual = fullText.length() > 0 ? "Văn bản có chứa nội dung" : "Văn bản rỗng";
                        if (!expected.isEmpty()) {
                            passed = fullText.contains(expected.toLowerCase());
                            if (!passed) {
                                actual = "Không tìm thấy từ khóa '" + expected + "'";
                                feedback = "Nội dung văn bản chưa chứa cụm từ khóa bắt buộc: \"" + expected + "\".";
                            } else {
                                actual = "Đã tìm thấy từ khóa '" + expected + "'";
                            }
                        } else {
                            passed = paragraphCount > 0;
                        }
                        break;

                    case "TABLE_COUNT":
                        actual = tableCount + " bảng";
                        int expectedTables = parseInteger(expected, 1);
                        passed = tableCount >= expectedTables;
                        if (!passed) feedback = "Bài làm có " + tableCount + " bảng, yêu cầu tối thiểu " + expectedTables + " bảng.";
                        break;

                    case "TABLE_MIN_ROWS":
                    case "TABLE_ROWS":
                        actual = maxTableRows + " dòng";
                        int expRows = parseInteger(expected, 2);
                        passed = maxTableRows >= expRows;
                        if (!passed) feedback = "Bảng biểu có " + maxTableRows + " dòng, yêu cầu tối thiểu " + expRows + " dòng.";
                        break;

                    case "TABLE_MIN_COLS":
                    case "TABLE_COLS":
                        actual = maxTableCols + " cột";
                        int expCols = parseInteger(expected, 2);
                        passed = maxTableCols >= expCols;
                        if (!passed) feedback = "Bảng biểu có " + maxTableCols + " cột, yêu cầu tối thiểu " + expCols + " cột.";
                        break;

                    case "IMAGE_COUNT":
                        actual = imageCount + " hình ảnh";
                        int expectedImgs = parseInteger(expected, 1);
                        passed = imageCount >= expectedImgs;
                        if (!passed) feedback = "Bài làm có " + imageCount + " hình ảnh đính kèm, yêu cầu tối thiểu " + expectedImgs + " hình.";
                        break;

                    case "HEADER_FOOTER":
                        actual = hasHeaderOrFooter ? "Có Header/Footer" : "Chưa có Header/Footer";
                        passed = hasHeaderOrFooter;
                        if (!passed) feedback = "Chưa chèn Header (Tiêu đề đầu trang) hoặc Footer (Chân trang).";
                        break;

                    case "BULLET_LIST":
                    case "NUMBERED_LIST":
                        actual = hasBulletOrNum ? "Có danh sách liệt kê" : "Chưa có danh sách";
                        passed = hasBulletOrNum;
                        if (!passed) feedback = "Chưa sử dụng định dạng danh sách (Bullets & Numbering).";
                        break;

                    default:
                        passed = paragraphCount >= 1;
                        actual = paragraphCount + " đoạn văn bản";
                        if (!passed) feedback = "Bài làm quá ngắn hoặc rỗng.";
                        break;
                }

                detail.setActualValue(actual);
                detail.setIsPassed(passed);
                if (passed) {
                    detail.setScoreEarned(c.getMaxScore());
                    detail.setFeedbackMessage("✓ Đạt yêu cầu tiêu chí");
                    totalEarned += c.getMaxScore();
                } else {
                    detail.setScoreEarned(0.0);
                    detail.setFeedbackMessage(feedback.isEmpty() ? "✗ Không đạt tiêu chí" : "✗ " + feedback);
                }

                details.add(detail);
            }

        } catch (Exception e) {
            GradingDetail errorDetail = new GradingDetail();
            errorDetail.setCriteriaName("Đọc cấu trúc file Word");
            errorDetail.setExpectedValue("File .docx chuẩn");
            errorDetail.setActualValue("Lỗi đọc file: " + e.getMessage());
            errorDetail.setIsPassed(false);
            errorDetail.setScoreEarned(0.0);
            errorDetail.setMaxScore(10.0);
            errorDetail.setFeedbackMessage("Lỗi bóc tách Apache POI: " + e.getMessage());
            details.add(errorDetail);
            maxPossible = 10.0;
        }

        double finalScore = maxPossible > 0 ? (totalEarned / maxPossible) * 10.0 : 0.0;
        finalScore = Math.round(finalScore * 10.0) / 10.0;
        boolean isPassed = finalScore >= 7.0;
        String summary = isPassed 
            ? "BÀI THỰC HÀNH WORD ĐẠT YÊU CẦU (" + finalScore + "/10 điểm)" 
            : "BÀI THỰC HÀNH WORD CHƯA ĐẠT (" + finalScore + "/10 điểm - Cần tối thiểu 7.0)";

        return new EvaluationOutcome(finalScore, 10.0, isPassed, summary, details);
    }

    private List<RubricCriteria> createDefaultWordCriteria() {
        List<RubricCriteria> list = new ArrayList<>();
        list.add(new RubricCriteria(null, null, "Font chữ văn bản chuẩn", "FONT_NAME", "Times New Roman", 1.5, 1));
        list.add(new RubricCriteria(null, null, "Cỡ chữ nội dung", "FONT_SIZE", "13", 1.0, 2));
        list.add(new RubricCriteria(null, null, "Tiêu đề In đậm (Bold)", "TEXT_BOLD", "Bold", 1.5, 3));
        list.add(new RubricCriteria(null, null, "Căn chỉnh lề văn bản", "ALIGNMENT", "Center", 1.5, 4));
        list.add(new RubricCriteria(null, null, "Tạo Bảng biểu (Table)", "TABLE_COUNT", "1", 2.0, 5));
        list.add(new RubricCriteria(null, null, "Chèn Hình ảnh minh họa", "IMAGE_COUNT", "1", 1.5, 6));
        list.add(new RubricCriteria(null, null, "Danh sách liệt kê (Bullets/Numbering)", "BULLET_LIST", "Có", 1.0, 7));
        return list;
    }

    private int parseInteger(String val, int defaultVal) {
        if (val == null) return defaultVal;
        try {
            return Integer.parseInt(val.replaceAll("[^0-9]", ""));
        } catch (Exception e) {
            return defaultVal;
        }
    }
}
