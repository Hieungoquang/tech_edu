package com.ngoquanghieu.itlearning.practice.grader;

import com.ngoquanghieu.itlearning.practice.entity.GradingDetail;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFDrawing;
import org.apache.poi.xssf.usermodel.XSSFSheet;
import org.springframework.stereotype.Component;

import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.util.*;

@Component
public class ExcelGrader implements DocumentGrader {

    @Override
    public EvaluationOutcome grade(byte[] fileBytes, String fileName, List<RubricCriteria> criteriaList) {
        List<GradingDetail> details = new ArrayList<>();
        double totalEarned = 0.0;
        double maxPossible = 0.0;

        try (InputStream is = new ByteArrayInputStream(fileBytes);
             Workbook workbook = WorkbookFactory.create(is)) {

            int sheetCount = workbook.getNumberOfSheets();
            List<String> sheetNames = new ArrayList<>();
            for (int s = 0; s < sheetCount; s++) {
                sheetNames.add(workbook.getSheetName(s));
            }

            int formulaCount = 0;
            int totalFilledCells = 0;
            int hardcodedNumericWarnings = 0;
            int chartCount = 0;
            boolean hasHeaderBold = false;
            Map<String, String> cellFormulas = new HashMap<>(); // "E2" -> "=AVERAGE(C2:D2)"
            Map<String, String> cellValues = new HashMap<>();   // "E2" -> "8.5"
            List<String> formulasFound = new ArrayList<>();
            Set<String> distinctFunctionsUsed = new HashSet<>();

            FormulaEvaluator evaluator = workbook.getCreationHelper().createFormulaEvaluator();

            for (int s = 0; s < sheetCount; s++) {
                Sheet sheet = workbook.getSheetAt(s);
                String sheetName = sheet.getSheetName();

                // Check charts if XSSFSheet
                if (sheet instanceof XSSFSheet xssfSheet) {
                    XSSFDrawing drawing = xssfSheet.getDrawingPatriarch();
                    if (drawing != null && drawing.getCharts() != null) {
                        chartCount += drawing.getCharts().size();
                    }
                }

                for (Row row : sheet) {
                    int rowNum = row.getRowNum(); // 0-based
                    for (Cell cell : row) {
                        if (cell == null) continue;
                        int colIndex = cell.getColumnIndex();
                        String colLetter = getColumnLetter(colIndex);
                        String cellKey = colLetter + (rowNum + 1);
                        String fullCellKey = sheetName + "!" + cellKey;

                        // Check Header Bold (Row 1)
                        if (rowNum == 0) {
                            CellStyle style = cell.getCellStyle();
                            if (style != null) {
                                Font font = workbook.getFontAt(style.getFontIndex());
                                if (font != null && font.getBold()) {
                                    hasHeaderBold = true;
                                }
                            }
                        }

                        CellType type = cell.getCellType();
                        if (type == CellType.FORMULA) {
                            formulaCount++;
                            totalFilledCells++;
                            String formulaStr = cell.getCellFormula();
                            cellFormulas.put(cellKey.toUpperCase(), formulaStr.toUpperCase());
                            cellFormulas.put(fullCellKey.toUpperCase(), formulaStr.toUpperCase());
                            formulasFound.add(fullCellKey + ": =" + formulaStr);

                            // Extract function names (e.g. SUM, AVERAGE, IF, VLOOKUP)
                            String[] tokens = formulaStr.toUpperCase().split("[^A-Z_]+");
                            for (String token : tokens) {
                                if (token.length() >= 2 && isKnownExcelFunction(token)) {
                                    distinctFunctionsUsed.add(token);
                                }
                            }

                            // Evaluate value
                            try {
                                CellValue cv = evaluator.evaluate(cell);
                                if (cv != null) {
                                    if (cv.getCellType() == CellType.NUMERIC) {
                                        cellValues.put(cellKey.toUpperCase(), String.valueOf(cv.getNumberValue()));
                                        cellValues.put(fullCellKey.toUpperCase(), String.valueOf(cv.getNumberValue()));
                                    } else if (cv.getCellType() == CellType.STRING) {
                                        cellValues.put(cellKey.toUpperCase(), cv.getStringValue());
                                        cellValues.put(fullCellKey.toUpperCase(), cv.getStringValue());
                                    }
                                }
                            } catch (Exception ignored) {}

                        } else if (type == CellType.NUMERIC) {
                            totalFilledCells++;
                            cellValues.put(cellKey.toUpperCase(), String.valueOf(cell.getNumericCellValue()));
                            cellValues.put(fullCellKey.toUpperCase(), String.valueOf(cell.getNumericCellValue()));
                            if (colIndex >= 3 && rowNum >= 1) {
                                hardcodedNumericWarnings++;
                            }
                        } else if (type == CellType.STRING) {
                            String val = cell.getStringCellValue().trim();
                            if (!val.isEmpty()) {
                                totalFilledCells++;
                                cellValues.put(cellKey.toUpperCase(), val);
                                cellValues.put(fullCellKey.toUpperCase(), val);
                            }
                        }
                    }
                }
            }

            if (criteriaList == null || criteriaList.isEmpty()) {
                criteriaList = createDefaultExcelCriteria();
            }

            for (RubricCriteria c : criteriaList) {
                GradingDetail detail = new GradingDetail();
                detail.setCriteriaName(c.getCriteriaName());
                detail.setExpectedValue(c.getExpectedValue() != null ? c.getExpectedValue() : "Có công thức Excel");
                detail.setMaxScore(c.getMaxScore());
                maxPossible += c.getMaxScore();

                boolean passed = false;
                String actual = "";
                String feedback = "";

                String attr = c.getTargetAttribute() != null ? c.getTargetAttribute().trim().toUpperCase() : "";
                String expected = c.getExpectedValue() != null ? c.getExpectedValue().trim().toUpperCase() : "";

                switch (attr) {
                    case "EXCEL_FORMULA":
                    case "FORMULA_EXISTS":
                        actual = formulaCount + " ô công thức (" + String.join(", ", distinctFunctionsUsed) + ")";
                        if (!expected.isEmpty() && !expected.equals("ALL") && !expected.equals("CÓ")) {
                            // Check if expected formula name is among used functions (e.g. IF, AVERAGE, VLOOKUP, SUM)
                            boolean foundFunction = distinctFunctionsUsed.contains(expected) 
                                    || formulasFound.stream().anyMatch(f -> f.toUpperCase().contains(expected));
                            passed = foundFunction;
                            if (!passed) {
                                feedback = "Chưa tìm thấy công thức hàm " + expected + " trong toàn bộ bảng tính.";
                            }
                        } else {
                            passed = formulaCount > 0;
                            if (!passed) feedback = "Cần sử dụng công thức Excel (=SUM, =AVERAGE, =IF...) thay vì gõ số cố định.";
                        }
                        break;

                    case "TARGET_CELL_FORMULA":
                        // format expected: "E2:AVERAGE" or "F2:IF" or "AVERAGE"
                        String targetCell = "";
                        String reqFunc = expected;
                        if (expected.contains(":")) {
                            String[] parts = expected.split(":", 2);
                            targetCell = parts[0].trim().toUpperCase();
                            reqFunc = parts[1].trim().toUpperCase();
                        }
                        final String funcToCheck = reqFunc;

                        if (!targetCell.isEmpty()) {
                            String foundFormula = cellFormulas.get(targetCell);
                            actual = (foundFormula != null) ? "Ô " + targetCell + " =" + foundFormula : "Ô " + targetCell + " không có công thức";
                            passed = (foundFormula != null && foundFormula.contains(funcToCheck));
                            if (!passed) {
                                feedback = "Ô " + targetCell + " chưa áp dụng đúng công thức hàm " + funcToCheck + ".";
                            }
                        } else {
                            passed = distinctFunctionsUsed.contains(funcToCheck) || formulasFound.stream().anyMatch(f -> f.toUpperCase().contains(funcToCheck));
                            actual = passed ? "Có hàm " + funcToCheck : "Không có hàm " + funcToCheck;
                            if (!passed) feedback = "Chưa sử dụng hàm " + funcToCheck + " tại các cột tính toán.";
                        }
                        break;

                    case "TARGET_CELL_VALUE":
                        // format expected: "E2:8.5" or "E2:Xuất Sắc"
                        if (expected.contains(":")) {
                            String[] parts = expected.split(":", 2);
                            String tCell = parts[0].trim().toUpperCase();
                            String expVal = parts[1].trim();
                            String actVal = cellValues.get(tCell);
                            actual = "Ô " + tCell + " = " + (actVal != null ? actVal : "Trống");
                            if (actVal != null && actVal.equalsIgnoreCase(expVal)) {
                                passed = true;
                            } else if (actVal != null && isNumeric(actVal) && isNumeric(expVal)) {
                                double dAct = Double.parseDouble(actVal);
                                double dExp = Double.parseDouble(expVal);
                                passed = Math.abs(dAct - dExp) < 0.1;
                            }
                            if (!passed) feedback = "Giá trị tính toán tại ô " + tCell + " (" + (actVal != null ? actVal : "rỗng") + ") chưa khớp kết quả chuẩn (" + expVal + ").";
                        } else {
                            passed = true;
                            actual = "Đã kiểm tra giá trị";
                        }
                        break;

                    case "SHEET_NAME":
                        actual = String.join(", ", sheetNames);
                        if (!expected.isEmpty()) {
                            passed = sheetNames.stream().anyMatch(s -> s.equalsIgnoreCase(expected));
                            if (!passed) feedback = "Chưa đặt tên Sheet thành '" + expected + "' theo yêu cầu đề bài.";
                        } else {
                            passed = sheetCount > 0;
                        }
                        break;

                    case "SHEET_COUNT":
                        actual = sheetCount + " trang tính (Sheets)";
                        int expSheets = parseInteger(expected, 1);
                        passed = sheetCount >= expSheets;
                        if (!passed) feedback = "Workbook có " + sheetCount + " sheet, yêu cầu tối thiểu " + expSheets + " sheet.";
                        break;

                    case "DATA_CELLS":
                    case "ROW_COUNT":
                        actual = totalFilledCells + " ô dữ liệu";
                        int expectedCells = parseInteger(expected, 5);
                        passed = totalFilledCells >= expectedCells;
                        if (!passed) feedback = "Dữ liệu bảng tính quá ít (" + totalFilledCells + " ô).";
                        break;

                    case "NO_HARDCODED_NUMBERS":
                        actual = (hardcodedNumericWarnings == 0) ? "100% dùng công thức" : hardcodedNumericWarnings + " ô nhập số chết";
                        passed = hardcodedNumericWarnings <= 2;
                        if (!passed) feedback = "Phát hiện " + hardcodedNumericWarnings + " ô tính toán bị gõ số chết trực tiếp thay vì lập công thức.";
                        break;

                    case "CHART_COUNT":
                    case "HAS_CHART":
                        actual = chartCount + " biểu đồ (Chart)";
                        int expCharts = parseInteger(expected, 1);
                        passed = chartCount >= expCharts;
                        if (!passed) feedback = "Chưa phát hiện biểu đồ (Chart) được chèn trong bảng tính Excel.";
                        break;

                    case "HEADER_BOLD":
                        actual = hasHeaderBold ? "Tiêu đề cột in đậm" : "Chưa in đậm tiêu đề";
                        passed = hasHeaderBold;
                        if (!passed) feedback = "Tiêu đề các cột dữ liệu (Dòng 1) chưa được định dạng In đậm (Bold).";
                        break;

                    default:
                        passed = totalFilledCells > 0;
                        actual = totalFilledCells + " ô dữ liệu";
                        if (!passed) feedback = "File Excel rỗng.";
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
            errorDetail.setCriteriaName("Đọc cấu trúc file Excel");
            errorDetail.setExpectedValue("File .xlsx chuẩn");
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
            ? "BÀI THỰC HÀNH EXCEL ĐẠT YÊU CẦU (" + finalScore + "/10 điểm)" 
            : "BÀI THỰC HÀNH EXCEL CHƯA ĐẠT (" + finalScore + "/10 điểm - Cần tối thiểu 7.0)";

        return new EvaluationOutcome(finalScore, 10.0, isPassed, summary, details);
    }

    private List<RubricCriteria> createDefaultExcelCriteria() {
        List<RubricCriteria> list = new ArrayList<>();
        list.add(new RubricCriteria(null, null, "Sử dụng hàm tính toán AVERAGE", "EXCEL_FORMULA", "AVERAGE", 2.5, 1));
        list.add(new RubricCriteria(null, null, "Sử dụng hàm logic điều kiện IF", "EXCEL_FORMULA", "IF", 2.5, 2));
        list.add(new RubricCriteria(null, null, "Dữ liệu bảng tính đầy đủ", "DATA_CELLS", "8", 2.0, 3));
        list.add(new RubricCriteria(null, null, "Định dạng tiêu đề In đậm (Bold)", "HEADER_BOLD", "Có", 1.5, 4));
        list.add(new RubricCriteria(null, null, "Không nhập số chết tại cột tính", "NO_HARDCODED_NUMBERS", "0", 1.5, 5));
        return list;
    }

    private boolean isKnownExcelFunction(String name) {
        return List.of("SUM", "AVERAGE", "IF", "COUNT", "COUNTA", "COUNTIF", "SUMIF", "VLOOKUP", "HLOOKUP",
                "MAX", "MIN", "ROUND", "RANK", "CONCATENATE", "LEFT", "RIGHT", "MID", "AND", "OR", "NOT",
                "TODAY", "NOW", "DATE", "PMT", "INDEX", "MATCH", "XLOOKUP", "UPPER", "LOWER", "PROPER")
                .contains(name);
    }

    private String getColumnLetter(int colIndex) {
        StringBuilder sb = new StringBuilder();
        while (colIndex >= 0) {
            sb.insert(0, (char) ('A' + (colIndex % 26)));
            colIndex = (colIndex / 26) - 1;
        }
        return sb.toString();
    }

    private boolean isNumeric(String str) {
        if (str == null) return false;
        try {
            Double.parseDouble(str);
            return true;
        } catch (NumberFormatException e) {
            return false;
        }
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
