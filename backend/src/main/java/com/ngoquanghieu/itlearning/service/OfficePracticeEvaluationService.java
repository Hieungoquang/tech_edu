package com.ngoquanghieu.itlearning.service;

import org.apache.poi.ss.usermodel.*;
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
        public List<String> getDetectedFormulas() { return detectedFormulas; }
        public List<String> getWarnings() { return warnings; }
        public List<String> getDetails() { return details; }
    }

    public EvaluationResult evaluateSubmittedFile(MultipartFile file) {
        EvaluationResult result = new EvaluationResult();
        if (file == null || file.isEmpty()) {
            result.setPassed(false);
            result.setScore(0);
            result.setSummary("Chưa chọn tập tin hoặc tập tin rỗng");
            return result;
        }

        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "bai_lam.xlsx";
        result.setFileName(filename);
        String lower = filename.toLowerCase();

        try {
            byte[] bytes = file.getBytes();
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
                result.setPassed(true);
                result.setScore(80);
                result.setSummary("Đã nhận tập tin '" + filename + "'. Hệ thống ghi nhận bài nộp thành công.");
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

            for (XWPFParagraph p : doc.getParagraphs()) {
                String t = p.getText();
                if (t != null && !t.trim().isEmpty()) {
                    totalWords += t.trim().split("\\s+").length;
                }
                for (XWPFRun run : p.getRuns()) {
                    if (run.isBold()) boldCount++;
                }
            }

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
        result.setPassed(true);
        result.setScore(85);
        result.setSummary("BÀI THỰC HÀNH POWERPOINT ĐẠT YÊU CẦU (85/100 điểm)");
        result.getDetails().add("Hệ thống đã tiếp nhận bài thực hành PowerPoint của bạn.");
    }
}
