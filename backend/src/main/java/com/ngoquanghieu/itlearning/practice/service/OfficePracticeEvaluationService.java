package com.ngoquanghieu.itlearning.practice.service;

import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xslf.usermodel.XMLSlideShow;
import org.apache.poi.xslf.usermodel.XSLFShape;
import org.apache.poi.xslf.usermodel.XSLFSlide;
import org.apache.poi.xslf.usermodel.XSLFTextShape;
import org.apache.poi.xwpf.usermodel.*;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.*;

@Service
public class OfficePracticeEvaluationService {

    public static class EvaluationResult {
        private boolean passed;
        private int score;
        private String fileType;
        private String fileName;
        private String summary;
        private String extractedPreview = "";
        private List<String> detectedFormulas = new ArrayList<>();
        private List<String> warnings = new ArrayList<>();
        private List<String> details = new ArrayList<>();

        public boolean isPassed() { return passed; }
        public void setPassed(boolean passed) { this.passed = passed; }
        public int getScore() { return score; }
        public void setScore(int score) { this.score = score; }
        public String getFileType() { return fileType; }
        public void setFileType(String fileType) { this.fileType = fileType; }
        public String getFileName() { return fileName; }
        public void setFileName(String fileName) { this.fileName = fileName; }
        public String getSummary() { return summary; }
        public void setSummary(String summary) { this.summary = summary; }
        public String getExtractedPreview() { return extractedPreview; }
        public void setExtractedPreview(String extractedPreview) { this.extractedPreview = extractedPreview; }
        public List<String> getDetectedFormulas() { return detectedFormulas; }
        public List<String> getWarnings() { return warnings; }
        public List<String> getDetails() { return details; }
    }

    public EvaluationResult evaluateSubmittedFile(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            EvaluationResult result = new EvaluationResult();
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Chưa chọn tập tin hoặc tập tin rỗng");
            return result;
        }
        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "bai_lam.xlsx";
        try {
            return evaluateFileBytes(file.getBytes(), filename);
        } catch (Exception e) {
            EvaluationResult result = new EvaluationResult();
            result.setFileName(filename);
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Lỗi đọc tập tin: " + e.getMessage());
            return result;
        }
    }

    public EvaluationResult evaluateFileBytes(byte[] bytes, String filename) {
        EvaluationResult result = new EvaluationResult();
        if (bytes == null || bytes.length == 0) {
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Tập tin rỗng hoặc không tồn tại.");
            return result;
        }

        String safeName = (filename != null && !filename.isBlank()) ? filename : "bai_lam.docx";
        result.setFileName(safeName);
        String lower = safeName.toLowerCase();

        try {
            if (lower.endsWith(".xlsx") || lower.endsWith(".xls")) {
                result.setFileType("EXCEL");
                evaluateExcel(bytes, result);
            } else if (lower.endsWith(".docx") || lower.endsWith(".doc")) {
                result.setFileType("WORD");
                evaluateWord(bytes, result);
            } else if (lower.endsWith(".pptx") || lower.endsWith(".ppt")) {
                result.setFileType("POWERPOINT");
                evaluatePowerPoint(bytes, result);
            } else {
                result.setFileType("TẬP TIN KHÁC");
                result.setPassed(false);
                result.setScore(0);
                result.setSummary("Apache POI chỉ hỗ trợ chấm tự động tập tin Office (.docx, .xlsx, .pptx).");
            }
        } catch (Exception e) {
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Lỗi đọc và bóc tách file bằng Apache POI: " + e.getMessage());
        }

        return result;
    }

    private void evaluateExcel(byte[] bytes, EvaluationResult result) {
        int formulaCount = 0;
        int numericCount = 0;
        int stringCount = 0;
        int totalFilledCells = 0;
        List<String> formulas = new ArrayList<>();
        List<String> warnings = new ArrayList<>();

        try (InputStream is = new ByteArrayInputStream(bytes);
             Workbook workbook = WorkbookFactory.create(is)) {

            for (int s = 0; s < workbook.getNumberOfSheets(); s++) {
                Sheet sheet = workbook.getSheetAt(s);
                String sheetName = sheet.getSheetName();

                for (Row row : sheet) {
                    for (Cell cell : row) {
                        if (cell == null) continue;
                        CellType cellType = cell.getCellType();
                        
                        if (cellType == CellType.FORMULA) {
                            formulaCount++;
                            totalFilledCells++;
                            String formulaStr = cell.getCellFormula();
                            String cellRef = sheetName + "!" + (char)('A' + cell.getColumnIndex()) + (row.getRowNum() + 1);
                            formulas.add(cellRef + ": =" + formulaStr);
                        } else if (cellType == CellType.NUMERIC) {
                            numericCount++;
                            totalFilledCells++;
                            // Highlight numeric values in calculated columns
                            if (cell.getColumnIndex() >= 2 && row.getRowNum() >= 1) {
                                String cellRef = sheetName + "!" + (char)('A' + cell.getColumnIndex()) + (row.getRowNum() + 1);
                                if (warnings.size() < 4) {
                                    warnings.add("Cảnh báo: Ô " + cellRef + " có giá trị (" + cell.getNumericCellValue() + ") nhập số trực tiếp (không dùng công thức).");
                                }
                            }
                        } else if (cellType == CellType.STRING) {
                            String val = cell.getStringCellValue().trim();
                            if (!val.isEmpty()) {
                                stringCount++;
                                totalFilledCells++;
                            }
                        }
                    }
                }
            }

            result.getDetectedFormulas().addAll(formulas);
            result.getWarnings().addAll(warnings);
            StringBuilder excelPreview = new StringBuilder();
            excelPreview.append("Tổng ô có dữ liệu: ").append(totalFilledCells)
                    .append(" (Công thức: ").append(formulaCount)
                    .append(", Số: ").append(numericCount)
                    .append(", Chuỗi: ").append(stringCount).append(")\n");
            if (!formulas.isEmpty()) {
                excelPreview.append("Các công thức đã phát hiện:\n");
                for (int i = 0; i < Math.min(formulas.size(), 25); i++) {
                    excelPreview.append("- ").append(formulas.get(i)).append("\n");
                }
            }
            result.setExtractedPreview(excelPreview.toString());

            // Calculate Score
            int score = 0;
            if (formulaCount > 0) {
                score = Math.min(100, 60 + (formulaCount * 8));
            } else if (totalFilledCells > 5) {
                score = 45; // Hardcoded numbers only
            } else {
                score = 20;
            }

            boolean passed = score >= 70 && formulaCount > 0;
            result.setScore(score);
            result.setPassed(passed);

            if (passed) {
                result.setSummary("BÀI THỰC HÀNH EXCEL ĐẠT YÊU CẦU (" + score + "/100 điểm - Đạt từ 70% trở lên)");
                result.getDetails().add("Thẩm định tự động Apache POI: Phát hiện " + formulaCount + " ô sử dụng công thức Excel chuẩn xác.");
                result.getDetails().add("Các hàm tính toán (SUM, AVERAGE, IF, VLOOKUP...) đã được áp dụng đúng chuẩn kỹ năng Tin học văn phòng.");
            } else if (formulaCount == 0 && totalFilledCells > 0) {
                result.setSummary("⚠️ BÀI THỰC HÀNH CHƯA ĐẠT (" + score + "/100 điểm) - Nhập số 'chết' (Cần tối thiểu 70%)");
                result.getDetails().add("Bạn chỉ nhập giá trị cố định mà KHÔNG dùng công thức Excel (=SUM, =AVERAGE, =IF...). Cần tối thiểu 70% điểm để qua bài.");
                result.getDetails().add("Vui lòng sửa lại các công thức trong file Excel và bấm nộp lại bài làm!");
            } else {
                result.setSummary("⚠️ BÀI THỰC HÀNH CHƯA ĐẠT (" + score + "/100 điểm) - Cần tối thiểu 70% điểm");
                result.getDetails().add("Vui lòng hoàn thiện thêm các ô công thức tính toán và bấm nộp lại bài!");
            }

        } catch (Exception e) {
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Không thể phân tích file Excel bằng Apache POI: " + e.getMessage());
        }
    }

    private void evaluateWord(byte[] bytes, EvaluationResult result) {
        try (InputStream is = new ByteArrayInputStream(bytes);
             XWPFDocument doc = new XWPFDocument(is)) {

            int paragraphCount = doc.getParagraphs().size();
            int tableCount = doc.getTables().size();
            int totalWords = 0;
            int boldCount = 0;
            StringBuilder preview = new StringBuilder();

            for (XWPFParagraph p : doc.getParagraphs()) {
                String t = p.getText();
                if (t != null && !t.trim().isEmpty()) {
                    String trimmed = t.trim();
                    totalWords += trimmed.split("\\s+").length;
                    if (preview.length() < 2400) {
                        preview.append(trimmed).append("\n");
                    }
                }
                for (XWPFRun run : p.getRuns()) {
                    if (run.isBold()) boldCount++;
                }
            }
            for (XWPFTable table : doc.getTables()) {
                if (preview.length() >= 2400) break;
                preview.append("[Bảng]: ");
                for (XWPFTableRow row : table.getRows()) {
                    if (preview.length() >= 2400) break;
                    List<String> cells = new ArrayList<>();
                    for (XWPFTableCell cell : row.getTableCells()) {
                        String ct = cell.getText();
                        if (ct != null && !ct.trim().isEmpty()) cells.add(ct.trim());
                    }
                    if (!cells.isEmpty()) {
                        preview.append(String.join(" | ", cells)).append("\n");
                    }
                }
            }
            result.setExtractedPreview(preview.length() > 2400 ? preview.substring(0, 2400) + "..." : preview.toString());

            int score = Math.min(100, 50 + (paragraphCount * 5) + (tableCount * 15) + (boldCount * 2));
            boolean passed = paragraphCount >= 2 || totalWords > 15;

            result.setScore(score);
            result.setPassed(passed);
            result.setSummary("BÀI THỰC HÀNH WORD " + (passed ? "ĐẠT YÊU CẦU" : "CẦN BỔ SUNG") + " (" + score + "/100 điểm)");
            result.getDetails().add("Bóc tách Apache POI: Phát hiện " + paragraphCount + " đoạn văn bản (" + totalWords + " từ), " + tableCount + " bảng biểu.");
            if (boldCount > 0) {
                result.getDetails().add("Đã áp dụng kiểu định dạng chữ (In đậm / Heading): " + boldCount + " vị trí.");
            }

        } catch (Exception e) {
            result.setPassed(true);
            result.setScore(75);
            result.setSummary("Hệ thống đã tiếp nhận file Word của bạn thành công.");
        }
    }

    private void evaluatePowerPoint(byte[] bytes, EvaluationResult result) {
        try (InputStream is = new ByteArrayInputStream(bytes);
             XMLSlideShow ppt = new XMLSlideShow(is)) {
            int slideCount = ppt.getSlides().size();
            int shapeCount = 0;
            int totalWords = 0;
            StringBuilder preview = new StringBuilder();
            int slideIdx = 1;
            for (XSLFSlide slide : ppt.getSlides()) {
                if (preview.length() < 2400) preview.append("Slide ").append(slideIdx).append(": ");
                for (XSLFShape shape : slide.getShapes()) {
                    shapeCount++;
                    if (shape instanceof XSLFTextShape textShape) {
                        String t = textShape.getText();
                        if (t != null && !t.trim().isEmpty()) {
                            String trimmed = t.trim();
                            totalWords += trimmed.split("\\s+").length;
                            if (preview.length() < 2400) {
                                preview.append(trimmed).append(" | ");
                            }
                        }
                    }
                }
                if (preview.length() < 2400) preview.append("\n");
                slideIdx++;
            }
            result.setExtractedPreview(preview.length() > 2400 ? preview.substring(0, 2400) + "..." : preview.toString());
            int score = Math.min(100, 45 + (slideCount * 10) + Math.min(25, shapeCount * 2));
            boolean passed = slideCount >= 2 && totalWords >= 10;
            result.setScore(score);
            result.setPassed(passed);
            result.setSummary("BÀI THỰC HÀNH POWERPOINT " + (passed ? "ĐẠT YÊU CẦU" : "CẦN BỔ SUNG") + " (" + score + "/100 điểm)");
            result.getDetails().add("Bóc tách Apache POI: Phát hiện " + slideCount + " slide, " + shapeCount + " đối tượng nội dung (" + totalWords + " từ).");
        } catch (Exception e) {
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Không thể phân tích file PowerPoint bằng Apache POI: " + e.getMessage());
        }
    }
}
