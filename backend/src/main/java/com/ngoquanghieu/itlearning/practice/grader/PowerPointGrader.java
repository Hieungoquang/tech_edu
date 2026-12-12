package com.ngoquanghieu.itlearning.practice.grader;

import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import org.apache.poi.xslf.usermodel.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.ArrayList;
import java.util.List;

@Component
public class PowerPointGrader implements DocumentGrader {

    @Override
    public EvaluationOutcome grade(byte[] fileBytes, String fileName, List<RubricCriteria> criteriaList) {
        List<GradingDetail> details = new ArrayList<>();
        double totalEarned = 0.0;
        double maxPossible = 0.0;

        try (InputStream is = new ByteArrayInputStream(fileBytes);
             XMLSlideShow ppt = new XMLSlideShow(is)) {

            List<XSLFSlide> slides = ppt.getSlides() != null ? ppt.getSlides() : new ArrayList<>();
            int slideCount = slides.size();

            int shapeCount = 0;
            int tableCount = 0;
            int imageCount = 0;
            StringBuilder fullTextBuilder = new StringBuilder();
            List<String> slideTitles = new ArrayList<>();

            for (XSLFSlide slide : slides) {
                String title = slide.getTitle();
                if (title != null && !title.trim().isEmpty()) {
                    slideTitles.add(title.trim());
                    fullTextBuilder.append(title).append(" ");
                }

                for (XSLFShape shape : slide.getShapes()) {
                    shapeCount++;
                    if (shape instanceof XSLFPictureShape) {
                        imageCount++;
                    } else if (shape instanceof XSLFTable) {
                        tableCount++;
                    } else if (shape instanceof XSLFTextShape textShape) {
                        String txt = textShape.getText();
                        if (txt != null) {
                            fullTextBuilder.append(txt).append(" ");
                        }
                    }
                }
            }

            String fullText = fullTextBuilder.toString().toLowerCase();

            if (criteriaList == null || criteriaList.isEmpty()) {
                criteriaList = createDefaultPowerPointCriteria();
            }

            for (RubricCriteria c : criteriaList) {
                GradingDetail detail = new GradingDetail();
                detail.setCriteriaName(c.getCriteriaName());
                detail.setExpectedValue(c.getExpectedValue() != null ? c.getExpectedValue() : "≥ 2 slide");
                detail.setMaxScore(c.getMaxScore());
                maxPossible += c.getMaxScore();

                boolean passed = false;
                String actual = "";
                String feedback = "";

                String attr = c.getTargetAttribute() != null ? c.getTargetAttribute().trim().toUpperCase() : "";
                String expected = c.getExpectedValue() != null ? c.getExpectedValue().trim() : "";

                switch (attr) {
                    case "SLIDE_COUNT":
                        actual = slideCount + " slide";
                        int expectedSlides = parseInteger(expected, 2);
                        passed = slideCount >= expectedSlides;
                        if (!passed) feedback = "Số lượng slide (" + slideCount + ") chưa đạt yêu cầu tối thiểu " + expectedSlides + " slide.";
                        break;

                    case "SLIDE_TITLE":
                    case "TITLE_CONTAINS":
                        actual = !slideTitles.isEmpty() ? String.join(", ", slideTitles) : (fullText.length() > 0 ? "Có văn bản tiêu đề trong slide" : "Chưa có tiêu đề slide");
                        if (!expected.isEmpty()) {
                            passed = slideTitles.stream().anyMatch(t -> t.toLowerCase().contains(expected.toLowerCase()))
                                    || fullText.contains(expected.toLowerCase());
                            if (!passed) feedback = "Chưa phát hiện tiêu đề slide chứa từ khóa: \"" + expected + "\".";
                        } else {
                            passed = !slideTitles.isEmpty() || fullText.length() > 0;
                        }
                        break;

                    case "CONTAINS_TEXT":
                    case "KEYWORD":
                        actual = fullText.length() > 0 ? "Có nội dung văn bản" : "Trống";
                        if (!expected.isEmpty()) {
                            passed = fullText.contains(expected.toLowerCase());
                            if (!passed) feedback = "Slide chưa chứa nội dung/từ khóa yêu cầu: \"" + expected + "\".";
                        } else {
                            passed = fullText.length() > 0;
                        }
                        break;

                    case "IMAGE_COUNT":
                    case "PICTURE_COUNT":
                        actual = imageCount + " hình ảnh";
                        int expImgs = parseInteger(expected, 1);
                        passed = imageCount >= expImgs;
                        if (!passed) feedback = "Chưa chèn đủ số lượng hình ảnh minh họa (có " + imageCount + "/" + expImgs + " hình).";
                        break;

                    case "TABLE_COUNT":
                        actual = tableCount + " bảng biểu";
                        int expTables = parseInteger(expected, 1);
                        passed = tableCount >= expTables;
                        if (!passed) feedback = "Chưa chèn bảng biểu (Table) vào slide thuyết trình.";
                        break;

                    case "SHAPE_COUNT":
                        actual = shapeCount + " đối tượng (Shapes/Textboxes)";
                        int expShapes = parseInteger(expected, 2);
                        passed = shapeCount >= expShapes;
                        if (!passed) feedback = "Slide có quá ít đối tượng trình bày (" + shapeCount + " đối tượng).";
                        break;

                    default:
                        passed = slideCount >= 1;
                        actual = slideCount + " slide bài trình chiếu";
                        if (!passed) feedback = "Bài trình chiếu PowerPoint rỗng.";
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
            errorDetail.setCriteriaName("Đọc cấu trúc file PowerPoint");
            errorDetail.setExpectedValue("File .pptx chuẩn");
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
            ? "BÀI THỰC HÀNH POWERPOINT ĐẠT YÊU CẦU (" + finalScore + "/10 điểm)" 
            : "BÀI THỰC HÀNH POWERPOINT CHƯA ĐẠT (" + finalScore + "/10 điểm - Cần tối thiểu 7.0)";

        return new EvaluationOutcome(finalScore, 10.0, isPassed, summary, details);
    }

    private List<RubricCriteria> createDefaultPowerPointCriteria() {
        List<RubricCriteria> list = new ArrayList<>();
        list.add(new RubricCriteria(null, null, "Số lượng Slide bài thuyết trình", "SLIDE_COUNT", "2", 3.0, 1));
        list.add(new RubricCriteria(null, null, "Có tiêu đề các Slide", "SLIDE_TITLE", "", 2.5, 2));
        list.add(new RubricCriteria(null, null, "Bố cục & Đối tượng (Shapes/Text)", "SHAPE_COUNT", "3", 2.5, 3));
        list.add(new RubricCriteria(null, null, "Chèn hình ảnh minh họa", "IMAGE_COUNT", "1", 2.0, 4));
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
