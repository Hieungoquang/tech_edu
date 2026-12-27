package com.ngoquanghieu.itlearning.certbank.grading;

import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import org.apache.poi.xwpf.usermodel.*;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPageMar;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTPageSz;
import org.openxmlformats.schemas.wordprocessingml.x2006.main.CTSectPr;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.*;

@Component
public class OfficeWordGrader {

    public CriterionCheckResult evaluate(byte[] fileBytes, GradingCriteria criteria) {
        String type = criteria.getCriterionType() != null ? criteria.getCriterionType().trim().toUpperCase() : "";
        String expected = criteria.getExpectedValue() != null ? criteria.getExpectedValue().trim() : "";

        try (InputStream is = new ByteArrayInputStream(fileBytes);
             XWPFDocument doc = new XWPFDocument(is)) {

            return switch (type) {
                case "PAGE_SIZE" -> checkPageSize(doc, expected);
                case "PAGE_ORIENTATION" -> checkPageOrientation(doc, expected);
                case "MARGIN" -> checkMargin(doc, expected);
                case "FONT" -> checkFont(doc, expected);
                case "FONT_SIZE" -> checkFontSize(doc, expected);
                case "TITLE_FORMAT" -> checkTitleFormat(doc, expected);
                case "TEXT_BOLD" -> checkTextBold(doc, expected);
                case "TEXT_ITALIC" -> checkTextItalic(doc, expected);
                case "TEXT_UNDERLINE" -> checkTextUnderline(doc, expected);
                case "TEXT_COLOR" -> checkTextColor(doc, expected);
                case "ALIGNMENT" -> checkAlignment(doc, expected);
                case "LINE_SPACING" -> checkLineSpacing(doc, expected);
                case "PARAGRAPH_FORMAT" -> checkParagraphFormat(doc, expected);
                case "PARAGRAPH_BORDER" -> checkParagraphBorder(doc, expected);
                case "PAGE_BORDER" -> checkPageBorder(doc);
                case "TABLE" -> checkTable(doc, expected);
                case "HEADER" -> checkHeader(doc, expected);
                case "FOOTER" -> checkFooter(doc, expected);
                case "PAGE_NUMBER" -> checkPageNumber(doc);
                case "IMAGE" -> checkImage(doc, expected);
                case "BULLET_LIST" -> checkBulletList(doc, expected);
                case "COLUMNS" -> checkColumns(doc, expected);
                case "DROP_CAP" -> checkDropCap(doc);
                case "HYPERLINK" -> checkHyperlinks(doc, expected);
                case "WATERMARK" -> checkWatermark(doc, expected);
                case "CONTAINS_TEXT" -> checkContainsText(doc, expected);
                default -> checkFallback(doc, criteria);
            };

        } catch (Exception e) {
            return CriterionCheckResult.fail("Lỗi đọc tài liệu: " + e.getMessage(), "Tệp không đúng định dạng Word (.docx) hoặc bị hỏng.");
        }
    }

    private CTSectPr getSectionProperties(XWPFDocument doc) {
        try {
            if (doc.getDocument() != null && doc.getDocument().getBody() != null) {
                return doc.getDocument().getBody().getSectPr();
            }
        } catch (Exception ignored) {}
        return null;
    }

    private CriterionCheckResult checkPageSize(XWPFDocument doc, String expected) {
        CTSectPr sectPr = getSectionProperties(doc);
        if (sectPr == null || sectPr.getPgSz() == null) {
            return expected.equalsIgnoreCase("A4") 
                    ? CriterionCheckResult.pass("Mặc định (A4)", "Khổ giấy chuẩn.")
                    : CriterionCheckResult.fail("Mặc định", "Không phát hiện thiết lập khổ giấy cụ thể.");
        }
        CTPageSz pgSz = sectPr.getPgSz();
        double widthVal = parseDoubleSafe(pgSz.getW(), 11906.0);
        double heightVal = parseDoubleSafe(pgSz.getH(), 16838.0);

        double widthMm = widthVal / 56.7;
        double heightMm = heightVal / 56.7;

        String detected = "Khác";
        if ((Math.abs(widthMm - 210) < 5 && Math.abs(heightMm - 297) < 5) ||
            (Math.abs(widthMm - 297) < 5 && Math.abs(heightMm - 210) < 5)) {
            detected = "A4";
        } else if ((Math.abs(widthMm - 216) < 5 && Math.abs(heightMm - 279) < 5) ||
                   (Math.abs(widthMm - 279) < 5 && Math.abs(heightMm - 216) < 5)) {
            detected = "Letter";
        } else if (Math.abs(widthMm - 148) < 5 || Math.abs(widthMm - 297) < 5) {
            detected = "A3/A5";
        }

        boolean pass = detected.equalsIgnoreCase(expected) || (expected.isBlank() && "A4".equals(detected));
        return pass ? CriterionCheckResult.pass(detected, "Khổ giấy đạt yêu cầu: " + detected)
                    : CriterionCheckResult.fail(detected, "Khổ giấy hiện tại là " + detected + ", yêu cầu " + expected);
    }

    private CriterionCheckResult checkPageOrientation(XWPFDocument doc, String expected) {
        CTSectPr sectPr = getSectionProperties(doc);
        boolean isLandscape = false;
        if (sectPr != null && sectPr.getPgSz() != null) {
            if (sectPr.getPgSz().getOrient() != null) {
                isLandscape = "landscape".equalsIgnoreCase(sectPr.getPgSz().getOrient().toString());
            } else if (sectPr.getPgSz().getW() != null && sectPr.getPgSz().getH() != null) {
                isLandscape = parseDoubleSafe(sectPr.getPgSz().getW(), 0) > parseDoubleSafe(sectPr.getPgSz().getH(), 0);
            }
        }
        String actual = isLandscape ? "LANDSCAPE" : "PORTRAIT";
        boolean pass = actual.equalsIgnoreCase(expected.trim());
        return pass ? CriterionCheckResult.pass(actual, "Hướng trang chuẩn (" + actual + ")")
                    : CriterionCheckResult.fail(actual, "Hướng trang hiện tại là " + actual + ", yêu cầu " + expected);
    }

    private CriterionCheckResult checkMargin(XWPFDocument doc, String expected) {
        CTSectPr sectPr = getSectionProperties(doc);
        if (sectPr == null || sectPr.getPgMar() == null) {
            return CriterionCheckResult.pass("Mặc định ~2.54cm", "Căn lề chấp nhận được.");
        }
        CTPageMar mar = sectPr.getPgMar();
        double topCm = mar.getTop() != null ? parseDoubleSafe(mar.getTop(), 1440.0) / 567.0 : 2.54;
        double bottomCm = mar.getBottom() != null ? parseDoubleSafe(mar.getBottom(), 1440.0) / 567.0 : 2.54;
        double leftCm = mar.getLeft() != null ? parseDoubleSafe(mar.getLeft(), 1440.0) / 567.0 : 2.54;
        double rightCm = mar.getRight() != null ? parseDoubleSafe(mar.getRight(), 1440.0) / 567.0 : 2.54;

        String actualStr = String.format("top=%.1f;bottom=%.1f;left=%.1f;right=%.1f", topCm, bottomCm, leftCm, rightCm);

        if (expected.matches("^[0-9]+(\\.[0-9]+)?$")) {
            double target = Double.parseDouble(expected);
            boolean p = Math.abs(topCm - target) <= 0.25 && Math.abs(bottomCm - target) <= 0.25 &&
                        Math.abs(leftCm - target) <= 0.25 && Math.abs(rightCm - target) <= 0.25;
            return p ? CriterionCheckResult.pass(actualStr, "Căn lề đúng chuẩn ~" + target + "cm")
                     : CriterionCheckResult.fail(actualStr, "Căn lề các cạnh cần đạt ~" + target + "cm");
        }

        Map<String, Double> map = parseKeyValues(expected);
        boolean pass = true;
        for (Map.Entry<String, Double> entry : map.entrySet()) {
            double cur = switch (entry.getKey().toLowerCase()) {
                case "top" -> topCm;
                case "bottom" -> bottomCm;
                case "left" -> leftCm;
                case "right" -> rightCm;
                default -> -1.0;
            };
            if (cur >= 0 && Math.abs(cur - entry.getValue()) > 0.25) {
                pass = false;
                break;
            }
        }
        return pass ? CriterionCheckResult.pass(actualStr, "Căn lề chính xác.")
                    : CriterionCheckResult.fail(actualStr, "Căn lề chưa đúng yêu cầu (" + expected + ")");
    }

    private CriterionCheckResult checkFont(XWPFDocument doc, String expected) {
        Map<String, Integer> freq = new HashMap<>();
        for (XWPFParagraph p : doc.getParagraphs()) {
            for (XWPFRun r : p.getRuns()) {
                String f = r.getFontFamily();
                if (f != null && !f.isBlank()) {
                    freq.put(f.trim(), freq.getOrDefault(f.trim(), 0) + 1);
                }
            }
        }
        String topFont = freq.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey).orElse("Calibri");

        boolean pass = topFont.equalsIgnoreCase(expected) || topFont.toLowerCase().contains(expected.toLowerCase());
        return pass ? CriterionCheckResult.pass(topFont, "Font chữ chính xác: " + topFont)
                    : CriterionCheckResult.fail(topFont, "Font chữ chủ đạo là " + topFont + ", yêu cầu " + expected);
    }

    private CriterionCheckResult checkFontSize(XWPFDocument doc, String expected) {
        Map<Integer, Integer> freq = new HashMap<>();
        for (XWPFParagraph p : doc.getParagraphs()) {
            for (XWPFRun r : p.getRuns()) {
                if (r.getFontSizeAsDouble() != null) {
                    int sz = r.getFontSizeAsDouble().intValue();
                    freq.put(sz, freq.getOrDefault(sz, 0) + 1);
                }
            }
        }
        Integer topSize = freq.entrySet().stream()
                .max(Map.Entry.comparingByValue())
                .map(Map.Entry::getKey).orElse(13);

        int target = 13;
        try { target = Integer.parseInt(expected.replaceAll("[^0-9]", "")); } catch (Exception ignored) {}

        boolean pass = Math.abs(topSize - target) <= 1;
        return pass ? CriterionCheckResult.pass(topSize + "pt", "Cỡ chữ chuẩn (" + topSize + "pt)")
                    : CriterionCheckResult.fail(topSize + "pt", "Cỡ chữ chủ đạo là " + topSize + "pt, yêu cầu " + target + "pt");
    }

    private CriterionCheckResult checkTitleFormat(XWPFDocument doc, String expected) {
        List<XWPFParagraph> ps = doc.getParagraphs();
        if (ps == null || ps.isEmpty()) {
            return CriterionCheckResult.fail("Không có văn bản", "Văn bản rỗng.");
        }
        XWPFParagraph titlePara = ps.get(0);
        String text = titlePara.getText() != null ? titlePara.getText().trim() : "";

        String expUpper = expected.toUpperCase();
        boolean mustBold = expUpper.contains("BOLD");
        boolean mustCenter = expUpper.contains("CENTER");
        boolean mustItalic = expUpper.contains("ITALIC");

        boolean hasBold = titlePara.getRuns().stream().anyMatch(XWPFRun::isBold);
        boolean hasCenter = titlePara.getAlignment() == ParagraphAlignment.CENTER;
        boolean hasItalic = titlePara.getRuns().stream().anyMatch(XWPFRun::isItalic);

        boolean pass = true;
        if (mustBold && !hasBold) pass = false;
        if (mustCenter && !hasCenter) pass = false;
        if (mustItalic && !hasItalic) pass = false;

        String actual = "Tiêu đề: \"" + (text.length() > 30 ? text.substring(0, 30) + "..." : text) + "\""
                + (hasBold ? " [Bold]" : "") + (hasCenter ? " [Center]" : "");
        return pass ? CriterionCheckResult.pass(actual, "Định dạng tiêu đề chuẩn.")
                    : CriterionCheckResult.fail(actual, "Tiêu đề chưa đạt đúng các định dạng yêu cầu (" + expected + ")");
    }

    private CriterionCheckResult checkTextBold(XWPFDocument doc, String expected) {
        for (XWPFParagraph p : doc.getParagraphs()) {
            for (XWPFRun r : p.getRuns()) {
                if (r.isBold()) {
                    if (expected.isBlank() || (r.text() != null && r.text().contains(expected))) {
                        return CriterionCheckResult.pass("Có in đậm", "Đã định dạng in đậm văn bản.");
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Không tìm thấy", "Chưa có chữ in đậm" + (expected.isBlank() ? "" : " cho nội dung: " + expected));
    }

    private CriterionCheckResult checkTextItalic(XWPFDocument doc, String expected) {
        for (XWPFParagraph p : doc.getParagraphs()) {
            for (XWPFRun r : p.getRuns()) {
                if (r.isItalic()) {
                    if (expected.isBlank() || (r.text() != null && r.text().contains(expected))) {
                        return CriterionCheckResult.pass("Có in nghiêng", "Đã định dạng in nghiêng văn bản.");
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Không tìm thấy", "Chưa có chữ in nghiêng" + (expected.isBlank() ? "" : " cho nội dung: " + expected));
    }

    private CriterionCheckResult checkTextUnderline(XWPFDocument doc, String expected) {
        for (XWPFParagraph p : doc.getParagraphs()) {
            for (XWPFRun r : p.getRuns()) {
                if (r.getUnderline() != null && r.getUnderline() != UnderlinePatterns.NONE) {
                    return CriterionCheckResult.pass("Có gạch chân", "Đã định dạng gạch chân văn bản.");
                }
            }
        }
        return CriterionCheckResult.fail("Không tìm thấy", "Chưa có đoạn văn bản gạch chân.");
    }

    private CriterionCheckResult checkAlignment(XWPFDocument doc, String expected) {
        String target = expected.toUpperCase();
        for (XWPFParagraph p : doc.getParagraphs()) {
            ParagraphAlignment align = p.getAlignment();
            if (target.contains("JUSTIFY") && (align == ParagraphAlignment.BOTH || align == ParagraphAlignment.DISTRIBUTE)) {
                return CriterionCheckResult.pass("Căn đều hai bên (Justify)", "Đạt chuẩn căn lề.");
            }
            if (target.contains("CENTER") && align == ParagraphAlignment.CENTER) {
                return CriterionCheckResult.pass("Căn giữa (Center)", "Đạt chuẩn căn lề.");
            }
            if (target.contains("RIGHT") && align == ParagraphAlignment.RIGHT) {
                return CriterionCheckResult.pass("Căn phải (Right)", "Đạt chuẩn căn lề.");
            }
            if (target.contains("LEFT") && (align == ParagraphAlignment.LEFT || align == ParagraphAlignment.START)) {
                return CriterionCheckResult.pass("Căn trái (Left)", "Đạt chuẩn căn lề.");
            }
        }
        return CriterionCheckResult.fail("Chưa đạt", "Chưa định dạng căn lề " + expected + " cho đoạn văn.");
    }

    private CriterionCheckResult checkLineSpacing(XWPFDocument doc, String expected) {
        double target = 1.15;
        try {
            String num = expected.replaceAll("[^0-9.]", "");
            if (!num.isBlank()) target = Double.parseDouble(num);
        } catch (Exception ignored) {}
        for (XWPFParagraph p : doc.getParagraphs()) {
            double spacing = p.getSpacingBetween();
            if (spacing > 0 && Math.abs(spacing - target) <= 0.2) {
                return CriterionCheckResult.pass(String.format("%.2f", spacing), "Giãn dòng đạt yêu cầu (" + expected + ").");
            }
        }
        return CriterionCheckResult.fail("Chưa đặt giãn dòng", "Chưa thiết lập giãn dòng " + expected + " cho đoạn văn.");
    }

    private CriterionCheckResult checkParagraphFormat(XWPFDocument doc, String expected) {
        for (XWPFParagraph p : doc.getParagraphs()) {
            boolean hasSpacing = p.getSpacingBefore() > 0 || p.getSpacingAfter() > 0 || p.getSpacingBetween() > 1.0;
            boolean hasIndent = p.getIndentationFirstLine() > 0 || p.getIndentationLeft() > 0 || p.getIndentationRight() > 0;
            if (hasSpacing || hasIndent) {
                return CriterionCheckResult.pass("Đã định dạng đoạn văn", "Phát hiện khoảng cách đoạn / thụt lề hợp lệ.");
            }
        }
        return CriterionCheckResult.fail("Chưa định dạng", "Chưa thiết lập khoảng cách đoạn (Spacing) hoặc thụt lề (Indentation).");
    }

    private CriterionCheckResult checkTable(XWPFDocument doc, String expected) {
        int count = doc.getTables() != null ? doc.getTables().size() : 0;
        if (count == 0) {
            return CriterionCheckResult.fail("0 bảng", "Chưa tạo bảng biểu trong văn bản.");
        }
        if (expected.matches("^[0-9]+x[0-9]+$")) {
            String[] parts = expected.split("x");
            int expRows = Integer.parseInt(parts[0]);
            int expCols = Integer.parseInt(parts[1]);
            for (XWPFTable t : doc.getTables()) {
                int r = t.getNumberOfRows();
                int c = r > 0 && t.getRow(0) != null ? t.getRow(0).getTableCells().size() : 0;
                if (r >= expRows && c >= expCols) {
                    return CriterionCheckResult.pass(r + " dòng x " + c + " cột", "Bảng đạt kích thước tối thiểu " + expected);
                }
            }
            return CriterionCheckResult.fail(count + " bảng", "Bảng biểu chưa đạt kích thước yêu cầu (" + expected + ")");
        }
        int minTables = 1;
        try { minTables = Integer.parseInt(expected.replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
        return count >= minTables
                ? CriterionCheckResult.pass(count + " bảng", "Đã tạo bảng biểu đạt yêu cầu.")
                : CriterionCheckResult.fail(count + " bảng", "Cần tối thiểu " + minTables + " bảng biểu.");
    }

    private CriterionCheckResult checkHeader(XWPFDocument doc, String expected) {
        boolean has = doc.getHeaderList() != null && !doc.getHeaderList().isEmpty();
        if (!has) return CriterionCheckResult.fail("Chưa có", "Chưa tạo Header đầu trang.");
        if (!expected.isBlank()) {
            boolean hasText = doc.getHeaderList().stream().anyMatch(h -> h.getText() != null && h.getText().toLowerCase().contains(expected.toLowerCase()));
            return hasText ? CriterionCheckResult.pass("Có Header", "Header có chứa nội dung: " + expected)
                           : CriterionCheckResult.fail("Header thiếu nội dung", "Header chưa có nội dung: " + expected);
        }
        return CriterionCheckResult.pass("Đã tạo Header", "Đã có Header đầu trang.");
    }

    private CriterionCheckResult checkFooter(XWPFDocument doc, String expected) {
        boolean has = doc.getFooterList() != null && !doc.getFooterList().isEmpty();
        if (!has) return CriterionCheckResult.fail("Chưa có", "Chưa tạo Footer chân trang.");
        if (!expected.isBlank()) {
            boolean hasText = doc.getFooterList().stream().anyMatch(f -> f.getText() != null && f.getText().toLowerCase().contains(expected.toLowerCase()));
            return hasText ? CriterionCheckResult.pass("Có Footer", "Footer có chứa nội dung: " + expected)
                           : CriterionCheckResult.fail("Footer thiếu nội dung", "Footer chưa có nội dung: " + expected);
        }
        return CriterionCheckResult.pass("Đã tạo Footer", "Đã có Footer chân trang.");
    }

    private CriterionCheckResult checkPageNumber(XWPFDocument doc) {
        boolean hasFooter = doc.getFooterList() != null && !doc.getFooterList().isEmpty();
        boolean hasHeader = doc.getHeaderList() != null && !doc.getHeaderList().isEmpty();
        if (hasFooter || hasHeader) {
            return CriterionCheckResult.pass("Đã chèn số trang", "Đã phát hiện thành phần đánh số trang.");
        }
        return CriterionCheckResult.fail("Chưa đánh số trang", "Chưa đánh số trang trong Header hoặc Footer.");
    }

    private CriterionCheckResult checkImage(XWPFDocument doc, String expected) {
        int count = doc.getAllPictures() != null ? doc.getAllPictures().size() : 0;
        int min = 1;
        try { min = Integer.parseInt(expected.replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
        return count >= min
                ? CriterionCheckResult.pass(count + " ảnh", "Đã chèn hình ảnh đạt yêu cầu.")
                : CriterionCheckResult.fail(count + " ảnh", "Cần chèn tối thiểu " + min + " hình ảnh.");
    }

    private CriterionCheckResult checkBulletList(XWPFDocument doc, String expected) {
        int listCount = 0;
        for (XWPFParagraph p : doc.getParagraphs()) {
            if (p.getNumID() != null || (p.getText() != null && p.getText().trim().matches("^([0-9]+\\.|[-•*]).*"))) {
                listCount++;
            }
        }
        return listCount >= 1
                ? CriterionCheckResult.pass(listCount + " mục", "Đã sử dụng danh sách liệt kê.")
                : CriterionCheckResult.fail("0 mục", "Chưa áp dụng Bullets hoặc Numbering.");
    }

    private CriterionCheckResult checkColumns(XWPFDocument doc, String expected) {
        int minCols = 2;
        try {
            String num = expected.replaceAll("[^0-9]", "");
            if (!num.isBlank()) minCols = Integer.parseInt(num);
        } catch (Exception ignored) {}
        try {
            if (doc.getDocument().getBody().isSetSectPr() && doc.getDocument().getBody().getSectPr().isSetCols()) {
                var cols = doc.getDocument().getBody().getSectPr().getCols();
                int numCols = cols.isSetNum() ? cols.getNum().intValue() : 1;
                if (numCols >= minCols) {
                    return CriterionCheckResult.pass(numCols + " cột", "Đã chia cột văn bản đạt yêu cầu.");
                }
            }
            for (XWPFParagraph p : doc.getParagraphs()) {
                if (p.getCTP() != null && p.getCTP().isSetPPr() && p.getCTP().getPPr().isSetSectPr()
                        && p.getCTP().getPPr().getSectPr().isSetCols()) {
                    var cols = p.getCTP().getPPr().getSectPr().getCols();
                    int numCols = cols.isSetNum() ? cols.getNum().intValue() : 1;
                    if (numCols >= minCols) {
                        return CriterionCheckResult.pass(numCols + " cột", "Đã chia cột văn bản đạt yêu cầu.");
                    }
                }
            }
        } catch (Exception ignored) {}
        return CriterionCheckResult.fail("1 cột", "Chưa chia văn bản thành " + minCols + " cột.");
    }

    private CriterionCheckResult checkDropCap(XWPFDocument doc) {
        for (XWPFParagraph p : doc.getParagraphs()) {
            if (p.getCTP() != null && p.getCTP().isSetPPr() && p.getCTP().getPPr().isSetFramePr()) {
                var frame = p.getCTP().getPPr().getFramePr();
                if (frame.isSetDropCap()) {
                    return CriterionCheckResult.pass("Có Drop Cap", "Đã tạo chữ hoa đầu dòng (Drop Cap).");
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có Drop Cap", "Chưa áp dụng hiệu ứng chữ lớn đầu dòng (Drop Cap).");
    }

    private CriterionCheckResult checkHyperlinks(XWPFDocument doc, String expected) {
        for (XWPFParagraph p : doc.getParagraphs()) {
            for (XWPFRun r : p.getRuns()) {
                if (r instanceof XWPFHyperlinkRun hr) {
                    XWPFHyperlink link = hr.getHyperlink(doc);
                    String url = link != null && link.getURL() != null ? link.getURL() : hr.text();
                    if (expected.isBlank() || (url != null && url.toLowerCase().contains(expected.toLowerCase()))) {
                        return CriterionCheckResult.pass("Có Hyperlink", "Đã chèn liên kết: " + url);
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có Hyperlink", "Chưa chèn liên kết (Hyperlink)" + (!expected.isBlank() ? " chứa " + expected : "") + ".");
    }

    private CriterionCheckResult checkWatermark(XWPFDocument doc, String expected) {
        if (doc.getHeaderList() != null) {
            for (XWPFHeader header : doc.getHeaderList()) {
                String xml = header._getHdrFtr() != null ? header._getHdrFtr().xmlText() : "";
                if (xml.contains("PowerPlusWaterMarkObject") || xml.contains("WordPictureWatermark") || xml.contains("v:textpath")) {
                    if (expected.isBlank() || xml.toLowerCase().contains(expected.toLowerCase())) {
                        return CriterionCheckResult.pass("Có Watermark", "Đã thiết lập hình mờ (Watermark) trong văn bản.");
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có Watermark", "Chưa chèn hình mờ (Watermark) cho trang tài liệu.");
    }

    private List<XWPFParagraph> allParagraphsIncludingTables(XWPFDocument doc) {
        List<XWPFParagraph> all = new ArrayList<>(doc.getParagraphs());
        for (XWPFTable t : doc.getTables()) {
            for (XWPFTableRow row : t.getRows()) {
                for (XWPFTableCell cell : row.getTableCells()) {
                    all.addAll(cell.getParagraphs());
                }
            }
        }
        return all;
    }

    private CriterionCheckResult checkTextColor(XWPFDocument doc, String expected) {
        String targetText = "";
        String targetHex = "";
        if (expected.contains("|")) {
            String[] parts = expected.split("\\|", 2);
            targetText = parts[0].trim();
            targetHex = parts[1].trim().replace("#", "").toUpperCase();
        } else if (expected.startsWith("#") || expected.matches("(?i)[0-9a-f]{6}")) {
            targetHex = expected.replace("#", "").toUpperCase();
        } else {
            targetText = expected.trim();
        }

        List<XWPFParagraph> paragraphs = allParagraphsIncludingTables(doc);
        Set<String> foundColors = new LinkedHashSet<>();

        for (XWPFParagraph p : paragraphs) {
            String pText = p.getText() != null ? p.getText() : "";
            if (!targetText.isBlank() && !pText.toLowerCase().contains(targetText.toLowerCase())) {
                continue;
            }
            for (XWPFRun r : p.getRuns()) {
                String rText = r.text() != null ? r.text().trim() : "";
                if (rText.isEmpty()) continue;
                String c = r.getColor();
                if (c != null && !c.isBlank() && !"auto".equalsIgnoreCase(c)) {
                    String norm = c.replace("#", "").toUpperCase();
                    if (!"000000".equals(norm)) {
                        foundColors.add("#" + norm);
                    }
                    if (targetHex.isBlank()) {
                        if (!"000000".equals(norm)) {
                            return CriterionCheckResult.pass("#" + norm, "Đã định dạng màu chữ #" + norm + (targetText.isBlank() ? "" : " cho \"" + targetText + "\""));
                        }
                    } else if (norm.equalsIgnoreCase(targetHex) || isSimilarHexColor(norm, targetHex)) {
                        return CriterionCheckResult.pass("#" + norm, "Màu chữ khớp yêu cầu (#" + norm + ")" + (targetText.isBlank() ? "" : " tại \"" + targetText + "\""));
                    }
                }
            }
        }

        String actual = foundColors.isEmpty() ? "Mặc định (đen)" : String.join(", ", foundColors);
        return CriterionCheckResult.fail(actual, "Chưa thấy màu chữ " + (!targetHex.isBlank() ? "#" + targetHex : "nổi bật")
                + (!targetText.isBlank() ? " cho đoạn \"" + targetText + "\"" : "") + ".");
    }

    private boolean isSimilarHexColor(String hex1, String hex2) {
        if (hex1 == null || hex2 == null || hex1.length() != 6 || hex2.length() != 6) return false;
        try {
            int r1 = Integer.parseInt(hex1.substring(0, 2), 16);
            int g1 = Integer.parseInt(hex1.substring(2, 4), 16);
            int b1 = Integer.parseInt(hex1.substring(4, 6), 16);
            int r2 = Integer.parseInt(hex2.substring(0, 2), 16);
            int g2 = Integer.parseInt(hex2.substring(2, 4), 16);
            int b2 = Integer.parseInt(hex2.substring(4, 6), 16);
            return Math.abs(r1 - r2) <= 45 && Math.abs(g1 - g2) <= 45 && Math.abs(b1 - b2) <= 45;
        } catch (Exception e) {
            return false;
        }
    }

    private CriterionCheckResult checkParagraphBorder(XWPFDocument doc, String expected) {
        String targetText = expected != null ? expected.trim() : "";

        for (XWPFParagraph p : doc.getParagraphs()) {
            String pText = p.getText() != null ? p.getText() : "";
            if (!targetText.isBlank() && !pText.toLowerCase().contains(targetText.toLowerCase())) {
                continue;
            }
            if (p.getCTP() != null && p.getCTP().isSetPPr()) {
                var ppr = p.getCTP().getPPr();
                if (ppr.isSetPBdr() || ppr.isSetShd()) {
                    return CriterionCheckResult.pass("Có đóng khung/viền",
                            "Đoạn văn" + (!targetText.isBlank() ? " \"" + targetText + "\"" : "") + " đã được đóng khung/tô nền.");
                }
            }
        }

        // Also accept text placed inside a bordered table cell (common way students box headings in Word)
        for (XWPFTable t : doc.getTables()) {
            for (XWPFTableRow row : t.getRows()) {
                for (XWPFTableCell cell : row.getTableCells()) {
                    String cText = cell.getText() != null ? cell.getText() : "";
                    if (targetText.isBlank() || cText.toLowerCase().contains(targetText.toLowerCase())) {
                        return CriterionCheckResult.pass("Đóng khung (Bảng)",
                                "Nội dung" + (!targetText.isBlank() ? " \"" + targetText + "\"" : "") + " đã được đóng khung trong bảng.");
                    }
                }
            }
        }

        return CriterionCheckResult.fail("Chưa đóng khung",
                "Chưa thấy đóng khung/viền" + (!targetText.isBlank() ? " cho đoạn \"" + targetText + "\"" : "") + ".");
    }

    private CriterionCheckResult checkPageBorder(XWPFDocument doc) {
        CTSectPr sectPr = getSectionProperties(doc);
        if (sectPr != null && sectPr.isSetPgBorders()) {
            return CriterionCheckResult.pass("Có viền trang", "Tài liệu đã được đóng khung viền trang (Page Border).");
        }
        return CriterionCheckResult.fail("Chưa có viền trang", "Chưa thiết lập viền trang (Page Border).");
    }

    private CriterionCheckResult checkContainsText(XWPFDocument doc, String expected) {
        StringBuilder full = new StringBuilder();
        for (XWPFParagraph p : doc.getParagraphs()) {
            if (p.getText() != null) full.append(p.getText()).append(" ");
        }
        boolean has = full.toString().toLowerCase().contains(expected.toLowerCase());
        return has ? CriterionCheckResult.pass("Tìm thấy nội dung", "Văn bản có chứa cụm từ: \"" + expected + "\"")
                   : CriterionCheckResult.fail("Không tìm thấy", "Văn bản chưa chứa nội dung: \"" + expected + "\"");
    }

    private CriterionCheckResult checkFallback(XWPFDocument doc, GradingCriteria c) {
        return CriterionCheckResult.needsReview("Cần kiểm tra trực quan", "Tiêu chí chưa hỗ trợ chấm tự động, chuyển giảng viên đánh giá.");
    }

    private Map<String, Double> parseKeyValues(String input) {
        Map<String, Double> map = new HashMap<>();
        if (input == null || input.isBlank()) return map;
        String[] pairs = input.split("[;,]");
        for (String pair : pairs) {
            String[] kv = pair.split("=");
            if (kv.length == 2) {
                try {
                    map.put(kv[0].trim(), Double.parseDouble(kv[1].trim().replaceAll("[^0-9.]", "")));
                } catch (Exception ignored) {}
            }
        }
        return map;
    }

    private double parseDoubleSafe(Object obj, double defaultVal) {
        if (obj == null) return defaultVal;
        try {
            return Double.parseDouble(obj.toString());
        } catch (Exception e) {
            return defaultVal;
        }
    }
}
