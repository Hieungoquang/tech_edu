package com.ngoquanghieu.itlearning.certbank.grading;

import com.ngoquanghieu.itlearning.certbank.entity.GradingCriteria;
import org.apache.poi.ss.usermodel.*;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.*;

@Component
public class OfficeExcelGrader {

    public CriterionCheckResult evaluate(byte[] fileBytes, GradingCriteria criteria) {
        String type = criteria.getCriterionType() != null ? criteria.getCriterionType().trim().toUpperCase() : "";
        String expected = criteria.getExpectedValue() != null ? criteria.getExpectedValue().trim() : "";

        try (InputStream is = new ByteArrayInputStream(fileBytes);
             Workbook workbook = WorkbookFactory.create(is)) {

            return switch (type) {
                case "SHEET_COUNT" -> checkSheetCount(workbook, expected);
                case "SHEET_NAME" -> checkSheetName(workbook, expected);
                case "CELL_VALUE" -> checkCellValue(workbook, expected);
                case "CELL_FORMULA" -> checkCellFormula(workbook, expected);
                case "FORMULA_FUNCTION" -> checkFormulaFunction(workbook, expected);
                case "CELL_BOLD" -> checkCellBold(workbook, expected);
                case "CELL_FILL" -> checkCellFill(workbook, expected);
                case "MERGED_CELLS" -> checkMergedCells(workbook, expected);
                case "BORDER" -> checkBorder(workbook, expected);
                case "NUMBER_FORMAT" -> checkNumberFormat(workbook, expected);
                case "CHART" -> checkChart(workbook, expected);
                case "AUTO_FILTER" -> checkAutoFilter(workbook, expected);
                case "CONDITIONAL_FORMAT" -> checkConditionalFormat(workbook, expected);
                case "SORTED" -> checkSorted(workbook, expected);
                case "FREEZE_PANE" -> checkFreezePane(workbook, expected);
                case "DATA_VALIDATION" -> checkDataValidation(workbook, expected);
                case "PIVOT_TABLE" -> checkPivotTable(workbook, expected);
                case "CONTAINS_TEXT" -> checkContainsText(workbook, expected);
                default -> CriterionCheckResult.needsReview("Cần kiểm tra trực quan", "Tiêu chí '" + type + "' chưa hỗ trợ chấm tự động, chuyển giảng viên đánh giá.");
            };

        } catch (Exception e) {
            return CriterionCheckResult.fail("Lỗi đọc tài liệu: " + e.getMessage(), "Tệp không đúng định dạng Excel (.xlsx) hoặc bị lỗi.");
        }
    }

    private CriterionCheckResult checkSheetCount(Workbook wb, String expected) {
        int count = wb.getNumberOfSheets();
        int min = 1;
        try { min = Integer.parseInt(expected.replaceAll("[^0-9]", "")); } catch (Exception ignored) {}
        return count >= min
                ? CriterionCheckResult.pass(count + " sheet", "Số lượng trang tính đạt yêu cầu (" + count + " sheet)")
                : CriterionCheckResult.fail(count + " sheet", "Số lượng sheet chưa đủ (" + count + "/" + min + ")");
    }

    private CriterionCheckResult checkSheetName(Workbook wb, String expected) {
        String[] reqNames = expected.split("[,;]");
        List<String> missing = new ArrayList<>();
        for (String rn : reqNames) {
            String name = rn.trim();
            if (!name.isEmpty() && wb.getSheet(name) == null) {
                missing.add(name);
            }
        }
        return missing.isEmpty()
                ? CriterionCheckResult.pass("Có đủ sheet: " + expected, "Đã đặt tên các sheet theo yêu cầu.")
                : CriterionCheckResult.fail("Thiếu: " + String.join(", ", missing), "Chưa tạo sheet với tên: " + String.join(", ", missing));
    }

    private CriterionCheckResult checkCellValue(Workbook wb, String expected) {
        if (expected.isBlank()) {
            return CriterionCheckResult.fail("Thiếu giá trị mẫu", "Chưa cấu hình giá trị ô kỳ vọng.");
        }
        FormulaEvaluator evaluator = wb.getCreationHelper().createFormulaEvaluator();
        DataFormatter formatter = new DataFormatter();
        String target = expected.trim().toLowerCase();
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    String val = formatter.formatCellValue(cell, evaluator).trim();
                    if (!val.isEmpty() && val.toLowerCase().contains(target)) {
                        return CriterionCheckResult.pass(val, "Tìm thấy giá trị tại ô " + cell.getAddress());
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Không khớp", "Không tìm thấy giá trị \"" + expected + "\" trong bảng tính.");
    }

    private CriterionCheckResult checkCellFormula(Workbook wb, String expected) {
        boolean hasFormula = false;
        String detected = "";
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    if (cell.getCellType() == CellType.FORMULA) {
                        hasFormula = true;
                        String f = cell.getCellFormula();
                        if (expected.isBlank() || f.toUpperCase().contains(expected.toUpperCase())) {
                            return CriterionCheckResult.pass("=" + f, "Công thức hợp lệ: =" + f);
                        }
                        detected = "=" + f;
                    }
                }
            }
        }
        if (!expected.isBlank()) {
            return CriterionCheckResult.fail(
                    hasFormula ? "Tìm thấy " + detected : "Không có công thức",
                    "Chưa sử dụng đúng công thức theo yêu cầu (" + expected + ")"
            );
        }
        return hasFormula
                ? CriterionCheckResult.pass(detected, "Đã áp dụng công thức trong bảng tính.")
                : CriterionCheckResult.fail("Không có công thức", "Chưa sử dụng công thức tính toán theo yêu cầu.");
    }

    private CriterionCheckResult checkFormulaFunction(Workbook wb, String expected) {
        String func = expected.toUpperCase().trim();
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    if (cell.getCellType() == CellType.FORMULA) {
                        if (cell.getCellFormula().toUpperCase().contains(func)) {
                            return CriterionCheckResult.pass("Đã dùng hàm " + func, "Công thức: =" + cell.getCellFormula());
                        }
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa dùng hàm " + func, "Bảng tính chưa áp dụng hàm: " + func);
    }

    private CriterionCheckResult checkCellBold(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    CellStyle style = cell.getCellStyle();
                    if (style != null) {
                        Font font = wb.getFontAt(style.getFontIndex());
                        if (font != null && font.getBold()) {
                            return CriterionCheckResult.pass("Đã in đậm", "Phát hiện ô in đậm tại " + cell.getAddress());
                        }
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa in đậm", "Chưa có ô nào được định dạng in đậm (Bold).");
    }

    private CriterionCheckResult checkCellFill(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    CellStyle style = cell.getCellStyle();
                    if (style != null && style.getFillPattern() != FillPatternType.NO_FILL) {
                        return CriterionCheckResult.pass("Đã tô màu nền", "Phát hiện ô tô màu nền tại " + cell.getAddress());
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa tô màu", "Chưa có ô nào được tô màu nền (Fill Color).");
    }

    private CriterionCheckResult checkMergedCells(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet.getNumMergedRegions() > 0) {
                return CriterionCheckResult.pass(sheet.getNumMergedRegions() + " vùng gộp", "Đã gộp ô (Merge Cells) theo yêu cầu.");
            }
        }
        return CriterionCheckResult.fail("Chưa gộp ô", "Chưa thực hiện gộp ô (Merge & Center).");
    }

    private CriterionCheckResult checkBorder(Workbook wb, String expected) {
        int borderedCells = 0;
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    CellStyle style = cell.getCellStyle();
                    if (style != null && (style.getBorderTop() != BorderStyle.NONE
                            || style.getBorderBottom() != BorderStyle.NONE
                            || style.getBorderLeft() != BorderStyle.NONE
                            || style.getBorderRight() != BorderStyle.NONE)) {
                        borderedCells++;
                    }
                }
            }
        }
        return borderedCells > 0
                ? CriterionCheckResult.pass(borderedCells + " ô có viền", "Bảng dữ liệu đã được kẻ khung (Border).")
                : CriterionCheckResult.fail("Chưa kẻ khung", "Chưa áp dụng đường viền (Border) cho bảng dữ liệu.");
    }

    private CriterionCheckResult checkNumberFormat(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    CellStyle style = cell.getCellStyle();
                    if (style != null) {
                        String fmt = style.getDataFormatString();
                        if (fmt != null && !fmt.equalsIgnoreCase("General") && !fmt.equals("@")
                                && (expected.isBlank() || fmt.contains("#") || fmt.contains("0") || fmt.contains("%") || fmt.toLowerCase().contains(expected.toLowerCase()))) {
                            return CriterionCheckResult.pass(fmt, "Đã định dạng số tại ô " + cell.getAddress());
                        }
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa định dạng số", "Chưa thiết lập định dạng số (Number Format).");
    }

    private CriterionCheckResult checkChart(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet instanceof org.apache.poi.xssf.usermodel.XSSFSheet xssfSheet) {
                var drawing = xssfSheet.getDrawingPatriarch();
                if (drawing != null && !drawing.getCharts().isEmpty()) {
                    return CriterionCheckResult.pass(drawing.getCharts().size() + " biểu đồ", "Đã chèn biểu đồ trong sheet " + sheet.getSheetName());
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có biểu đồ", "Chưa chèn biểu đồ (Chart) vào bảng tính.");
    }

    private CriterionCheckResult checkAutoFilter(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet instanceof org.apache.poi.xssf.usermodel.XSSFSheet xssfSheet) {
                if (xssfSheet.getCTWorksheet() != null && xssfSheet.getCTWorksheet().isSetAutoFilter()) {
                    return CriterionCheckResult.pass("Đã bật AutoFilter", "Đã kích hoạt lọc tự động trên sheet " + sheet.getSheetName());
                }
            }
        }
        return CriterionCheckResult.fail("Chưa bật Filter", "Chưa kích hoạt tính năng lọc tự động (AutoFilter).");
    }

    private CriterionCheckResult checkConditionalFormat(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet.getSheetConditionalFormatting().getNumConditionalFormattings() > 0) {
                return CriterionCheckResult.pass("Có Conditional Formatting", "Đã thiết lập định dạng có điều kiện trên sheet " + sheet.getSheetName());
            }
        }
        return CriterionCheckResult.fail("Chưa có", "Chưa thiết lập định dạng có điều kiện (Conditional Formatting).");
    }

    private CriterionCheckResult checkSorted(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet instanceof org.apache.poi.xssf.usermodel.XSSFSheet xssfSheet) {
                if (xssfSheet.getCTWorksheet() != null && xssfSheet.getCTWorksheet().isSetAutoFilter()
                        && xssfSheet.getCTWorksheet().getAutoFilter().isSetSortState()) {
                    return CriterionCheckResult.pass("Đã sắp xếp", "Phát hiện trạng thái sắp xếp (SortState) trên sheet " + sheet.getSheetName());
                }
            }
            // Fallback: verify at least one numeric column (rows >= 3) is monotonically sorted
            for (int col = 0; col < 15; col++) {
                java.util.List<Double> nums = new java.util.ArrayList<>();
                for (int r = 1; r <= sheet.getLastRowNum(); r++) {
                    Row row = sheet.getRow(r);
                    if (row == null) continue;
                    Cell c = row.getCell(col);
                    if (c != null && c.getCellType() == CellType.NUMERIC) {
                        nums.add(c.getNumericCellValue());
                    }
                }
                if (nums.size() >= 3) {
                    boolean asc = true, desc = true;
                    for (int i = 1; i < nums.size(); i++) {
                        if (nums.get(i) < nums.get(i - 1)) asc = false;
                        if (nums.get(i) > nums.get(i - 1)) desc = false;
                    }
                    if (asc || desc) {
                        return CriterionCheckResult.pass(asc ? "Tăng dần" : "Giảm dần", "Cột dữ liệu đã được sắp xếp hợp lệ.");
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Chưa sắp xếp", "Dữ liệu bảng tính chưa được sắp xếp theo thứ tự.");
    }

    private CriterionCheckResult checkFreezePane(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            var pane = sheet.getPaneInformation();
            if (pane != null && pane.isFreezePane()) {
                return CriterionCheckResult.pass("Đã Freeze Panes", "Đã cố định dòng/cột trên sheet " + sheet.getSheetName());
            }
        }
        return CriterionCheckResult.fail("Chưa cố định", "Chưa bật tính năng cố định dòng/cột (Freeze Panes).");
    }

    private CriterionCheckResult checkDataValidation(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet.getDataValidations() != null && !sheet.getDataValidations().isEmpty()) {
                return CriterionCheckResult.pass(sheet.getDataValidations().size() + " quy tắc", "Đã thiết lập ràng buộc Data Validation.");
            }
        }
        return CriterionCheckResult.fail("Chưa có Data Validation", "Chưa áp dụng ràng buộc nhập liệu (Data Validation).");
    }

    private CriterionCheckResult checkPivotTable(Workbook wb, String expected) {
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            if (sheet instanceof org.apache.poi.xssf.usermodel.XSSFSheet xssfSheet) {
                if (xssfSheet.getPivotTables() != null && !xssfSheet.getPivotTables().isEmpty()) {
                    return CriterionCheckResult.pass(xssfSheet.getPivotTables().size() + " PivotTable", "Đã tạo bảng tổng hợp PivotTable.");
                }
            }
        }
        return CriterionCheckResult.fail("Chưa có PivotTable", "Chưa tạo bảng tổng hợp PivotTable.");
    }

    private CriterionCheckResult checkContainsText(Workbook wb, String expected) {
        String search = expected.toLowerCase().trim();
        for (int s = 0; s < wb.getNumberOfSheets(); s++) {
            Sheet sheet = wb.getSheetAt(s);
            for (Row row : sheet) {
                for (Cell cell : row) {
                    if (cell.getCellType() == CellType.FORMULA) {
                        String formula = cell.getCellFormula();
                        if (formula != null && formula.toLowerCase().contains(search)) {
                            return CriterionCheckResult.pass("=" + formula, "Đã dùng công thức tại ô: " + cell.getAddress());
                        }
                    }
                    if (cell.getCellType() == CellType.STRING) {
                        if (cell.getStringCellValue().toLowerCase().contains(search)) {
                            return CriterionCheckResult.pass("Tìm thấy \"" + expected + "\"", "Tại ô: " + cell.getAddress());
                        }
                    }
                }
            }
        }
        return CriterionCheckResult.fail("Không tìm thấy", "Chưa có nội dung: \"" + expected + "\" trong trang tính.");
    }
}
