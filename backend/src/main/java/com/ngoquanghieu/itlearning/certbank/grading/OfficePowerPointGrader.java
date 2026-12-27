package com.ngoquanghieu.itlearning.certbank.grading;

import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import org.apache.poi.xslf.usermodel.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;

@Component
public class OfficePowerPointGrader {

    public CriterionCheckResult evaluate(byte[] fileBytes, GradingCriteria criteria) {
        String type = criteria.getCriterionType() != null ? criteria.getCriterionType().trim().toUpperCase() : "";
        String expected = criteria.getExpectedValue() != null ? criteria.getExpectedValue().trim() : "";

        try (InputStream is = new ByteArrayInputStream(fileBytes);
             XMLSlideShow ppt = new XMLSlideShow(is)) {

            return switch (type) {
                case "SLIDE_COUNT" -> checkSlideCount(ppt, expected);
                case "SLIDE_TITLE" -> checkSlideTitle(ppt, expected);
                case "SLIDE_LAYOUT" -> checkSlideLayout(ppt, expected);
                case "THEME" -> checkTheme(ppt, expected);
                case "TRANSITION" -> checkTransition(ppt, expected);
                case "ANIMATION" -> checkAnimation(ppt, expected);
                case "IMAGE" -> checkImage(ppt, expected);
                case "TABLE" -> checkTable(ppt, expected);
                case "CHART" -> checkChart(ppt, expected);
                case "SMARTART" -> checkSmartArt(ppt, expected);
                case "NOTES" -> checkNotes(ppt, expected);
                case "FONT" -> checkFont(ppt, expected);
                case "CONTAINS_TEXT" -> checkContainsText(ppt, expected);
                default -> CriterionCheckResult.needsReview("Cần kiểm tra trực quan", "Tiêu chí '" + type + "' chưa hỗ trợ chấm tự động, chuyển giảng viên đánh giá.");
            };

        } catch (Exception e) {
            return CriterionCheckResult.fail("Lỗi đọc tài liệu: " + e.getMessage(), "Tệp không đúng định dạng PowerPoint (.pptx) hoặc bị hỏng.");
        }
    }

    private CriterionCheckResult checkSlideCount(XMLSlideShow ppt, String expected) {
        int count = ppt.getSlides().size();
        int min = 1;
        try { min = Integer.parseInt(expected.replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
        return count >= min
                ? CriterionCheckResult.pass(count + " slide", "Số slide đạt yêu cầu (" + count + "/" + min + ")")
                : CriterionCheckResult.fail(count + " slide", "Số lượng slide chưa đủ yêu cầu (" + count + "/" + min + ")");
    }

    private CriterionCheckResult checkSlideTitle(XMLSlideShow ppt, String expected) {
        for (XSLFSlide slide : ppt.getSlides()) {
            String title = slide.getTitle();
            if (title != null && title.toLowerCase().contains(expected.toLowerCase())) {
                return CriterionCheckResult.pass("Tiêu đề: \"" + title + "\"", "Khớp tiêu đề yêu cầu.");
            }
        }
        return CriterionCheckResult.fail("Không tìm thấy", "Chưa có slide với tiêu đề: \"" + expected + "\"");
    }

    private CriterionCheckResult checkSlideLayout(XMLSlideShow ppt, String expected) {
        if (ppt.getSlides().isEmpty()) {
            return CriterionCheckResult.fail("0 slide", "Bài thuyết trình chưa có slide nào.");
        }
        for (XSLFSlide slide : ppt.getSlides()) {
            XSLFSlideLayout layout = slide.getSlideLayout();
            if (layout != null) {
                String layoutName = layout.getName() != null ? layout.getName() : "";
                if (expected.isBlank() || layoutName.toLowerCase().contains(expected.toLowerCase())) {
                    return CriterionCheckResult.pass(layoutName.isBlank() ? "Layout chuẩn" : layoutName, "Bố cục slide đạt yêu cầu.");
                }
            }
        }
        return CriterionCheckResult.fail("Không khớp Layout", "Chưa áp dụng bố cục slide: " + expected);
    }

    private CriterionCheckResult checkTheme(XMLSlideShow ppt, String expected) {
        for (XSLFSlideMaster master : ppt.getSlideMasters()) {
            XSLFTheme theme = master.getTheme();
            if (theme != null) {
                String name = theme.getName() != null ? theme.getName() : "";
                if (expected.isBlank() && !name.equalsIgnoreCase("Office Theme") && !name.isBlank()) {
                    return CriterionCheckResult.pass(name, "Đã áp dụng Theme: " + name);
                }
                if (!expected.isBlank() && name.toLowerCase().contains(expected.toLowerCase())) {
                    return CriterionCheckResult.pass(name, "Đã áp dụng đúng Theme: " + name);
                }
            }
        }
        return CriterionCheckResult.fail("Chưa đổi Theme", "Chưa áp dụng chủ đề (Theme)" + (!expected.isBlank() ? " " + expected : "") + ".");
    }

    private CriterionCheckResult checkTransition(XMLSlideShow ppt, String expected) {
        int count = 0;
        for (XSLFSlide slide : ppt.getSlides()) {
            if (slide.getXmlObject() != null && slide.getXmlObject().isSetTransition()) {
                count++;
            }
        }
        return count > 0
                ? CriterionCheckResult.pass(count + " slide có Transition", "Đã gán hiệu ứng chuyển trang (Transition).")
                : CriterionCheckResult.fail("Chưa có Transition", "Chưa áp dụng hiệu ứng chuyển trang cho slide nào.");
    }

    private CriterionCheckResult checkAnimation(XMLSlideShow ppt, String expected) {
        int count = 0;
        for (XSLFSlide slide : ppt.getSlides()) {
            if (slide.getXmlObject() != null && slide.getXmlObject().isSetTiming()) {
                count++;
            }
        }
        return count > 0
                ? CriterionCheckResult.pass(count + " slide có Animation", "Đã áp dụng hiệu ứng động (Animation).")
                : CriterionCheckResult.fail("Chưa có Animation", "Chưa áp dụng hiệu ứng động (Animation) cho đối tượng.");
    }

    private CriterionCheckResult checkImage(XMLSlideShow ppt, String expected) {
        int count = ppt.getPictureData().size();
        int min = 1;
        try { min = Integer.parseInt(expected.replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
        return count >= min
                ? CriterionCheckResult.pass(count + " hình ảnh", "Đã chèn ảnh minh họa cho slide.")
                : CriterionCheckResult.fail(count + " hình ảnh", "Chưa chèn đủ số hình ảnh yêu cầu (" + count + "/" + min + ")");
    }

    private CriterionCheckResult checkTable(XMLSlideShow ppt, String expected) {
        for (XSLFSlide slide : ppt.getSlides()) {
            for (XSLFShape shape : slide.getShapes()) {
                if (shape instanceof XSLFTable) {
                    return CriterionCheckResult.pass("Có bảng biểu", "Đã tạo bảng biểu trong slide.");
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có bảng", "Chưa tạo bảng biểu trong các slide.");
    }

    private CriterionCheckResult checkChart(XMLSlideShow ppt, String expected) {
        int charts = ppt.getCharts() != null ? ppt.getCharts().size() : 0;
        return charts > 0
                ? CriterionCheckResult.pass(charts + " biểu đồ", "Đã chèn biểu đồ trong slide.")
                : CriterionCheckResult.fail("Chưa có biểu đồ", "Chưa chèn biểu đồ (Chart) trong các slide.");
    }

    private CriterionCheckResult checkSmartArt(XMLSlideShow ppt, String expected) {
        for (XSLFSlide slide : ppt.getSlides()) {
            String xml = slide.getXmlObject() != null ? slide.getXmlObject().xmlText() : "";
            if (xml.contains("drawingml/2006/diagram") || xml.contains("dgm:relIds")) {
                return CriterionCheckResult.pass("Có SmartArt", "Đã chèn sơ đồ SmartArt trong slide.");
            }
        }
        return CriterionCheckResult.fail("Chưa có SmartArt", "Chưa chèn sơ đồ đồ họa SmartArt.");
    }

    private CriterionCheckResult checkNotes(XMLSlideShow ppt, String expected) {
        for (XSLFSlide slide : ppt.getSlides()) {
            XSLFNotes notes = slide.getNotes();
            if (notes != null) {
                for (XSLFShape shape : notes.getShapes()) {
                    if (shape instanceof XSLFTextShape ts && ts.getText() != null && !ts.getText().trim().isEmpty()) {
                        String text = ts.getText().trim();
                        if (expected.isBlank() || text.toLowerCase().contains(expected.toLowerCase())) {
                            return CriterionCheckResult.pass("Có ghi chú", "Đã thêm Speaker Notes cho slide.");
                        }
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có ghi chú", "Chưa thêm ghi chú diễn giả (Speaker Notes).");
    }

    private CriterionCheckResult checkFont(XMLSlideShow ppt, String expected) {
        for (XSLFSlide slide : ppt.getSlides()) {
            for (XSLFShape shape : slide.getShapes()) {
                if (shape instanceof XSLFTextShape ts) {
                    for (XSLFTextParagraph p : ts.getTextParagraphs()) {
                        for (XSLFTextRun r : p.getTextRuns()) {
                            String font = r.getFontFamily();
                            if (font != null && (expected.isBlank() || font.toLowerCase().contains(expected.toLowerCase()))) {
                                return CriterionCheckResult.pass(font, "Font chữ slide đạt yêu cầu: " + font);
                            }
                        }
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Sai font chữ", "Chưa sử dụng đúng font chữ yêu cầu (" + expected + ").");
    }

    private CriterionCheckResult checkContainsText(XMLSlideShow ppt, String expected) {
        String search = expected.toLowerCase().trim();
        for (XSLFSlide slide : ppt.getSlides()) {
            for (XSLFShape shape : slide.getShapes()) {
                if (shape instanceof XSLFTextShape ts) {
                    if (ts.getText() != null && ts.getText().toLowerCase().contains(search)) {
                        return CriterionCheckResult.pass("Tìm thấy nội dung", "Slide có chứa cụm từ: \"" + expected + "\"");
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Không tìm thấy", "Chưa có nội dung: \"" + expected + "\" trong các slide.");
    }
}
