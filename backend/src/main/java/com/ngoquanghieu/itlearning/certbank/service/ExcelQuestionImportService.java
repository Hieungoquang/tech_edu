package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.CertConstants;
import com.ngoquanghieu.itlearning.certbank.entity.BankQuestion;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionOption;
import com.ngoquanghieu.itlearning.certbank.entity.QuestionTopic;
import com.ngoquanghieu.itlearning.certbank.entity.Subject;
import com.ngoquanghieu.itlearning.certbank.repository.BankQuestionRepository;
import com.ngoquanghieu.itlearning.certbank.repository.QuestionTopicRepository;
import com.ngoquanghieu.itlearning.certbank.repository.SubjectRepository;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.time.LocalDateTime;
import java.util.*;

@Service
public class ExcelQuestionImportService {

    @Autowired
    private SubjectRepository subjectRepository;

    @Autowired
    private QuestionTopicRepository topicRepository;

    @Autowired
    private BankQuestionRepository questionRepository;

    @Autowired
    private com.ngoquanghieu.itlearning.practice.service.QuizFileParserService quizFileParserService;

    public record ImportedQuestionRow(
            int rowNum,
            String content,
            String optionA,
            String optionB,
            String optionC,
            String optionD,
            String answer,
            String topicName,
            String difficultyStr,
            String explanation,
            String error
    ) {
        public boolean hasError() {
            return error != null && !error.isBlank();
        }
    }

    public record ImportPreviewResult(
            boolean valid,
            int totalRows,
            int validRows,
            int errorRows,
            List<ImportedQuestionRow> rows,
            String globalError
    ) {}

    public ImportPreviewResult previewFile(MultipartFile file, Long defaultSubjectId) {
        if (file == null || file.isEmpty()) {
            return new ImportPreviewResult(false, 0, 0, 0, List.of(),
                    "Vui lòng chọn tệp Excel (.xlsx, .xls, .csv), Word (.docx) hoặc PDF (.pdf).");
        }
        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase().trim() : "";
        if (filename.endsWith(".xlsx") || filename.endsWith(".xls")) {
            return previewExcel(file, defaultSubjectId);
        } else if (filename.endsWith(".csv")) {
            return previewCsv(file, defaultSubjectId);
        } else if (filename.endsWith(".docx") || filename.endsWith(".doc") || filename.endsWith(".pdf") || filename.endsWith(".txt")) {
            return previewDocument(file, defaultSubjectId);
        } else {
            return new ImportPreviewResult(false, 0, 0, 0, List.of(),
                    "Định dạng tệp không được hỗ trợ. Vui lòng chọn tệp Excel (.xlsx, .xls, .csv), Word (.docx) hoặc PDF (.pdf).");
        }
    }

    public ImportPreviewResult previewDocument(MultipartFile file, Long defaultSubjectId) {
        try {
            List<com.ngoquanghieu.itlearning.practice.entity.Question> parsedQuestions = quizFileParserService.parseFile(file, 0L);
            if (parsedQuestions == null || parsedQuestions.isEmpty()) {
                return new ImportPreviewResult(false, 0, 0, 0, List.of(),
                        "Không thể nhận diện câu hỏi từ tệp. Đảm bảo cấu trúc câu hỏi có dạng 'Câu 1:... A. B. C. D. Đáp án:...'");
            }

            List<ImportedQuestionRow> rowList = new ArrayList<>();
            int rowIdx = 0;
            int validCount = 0;
            int errorCount = 0;

            for (com.ngoquanghieu.itlearning.practice.entity.Question q : parsedQuestions) {
                rowIdx++;
                String content = q.getQuestionText() != null ? q.getQuestionText().trim() : "";
                String a = q.getOptionA() != null ? q.getOptionA().trim() : "";
                String b = q.getOptionB() != null ? q.getOptionB().trim() : "";
                String c = q.getOptionC() != null ? q.getOptionC().trim() : "";
                String d = q.getOptionD() != null ? q.getOptionD().trim() : "";
                String ans = normalizeAnswer(q.getCorrectAnswer(), a, b, c, d);
                String exp = q.getExplanation() != null ? q.getExplanation().trim() : "";

                String err = validateQuestionFields(content, a, b, ans);
                String topicName = (q.getCategory() != null && !q.getCategory().isBlank())
                        ? q.getCategory().trim() : "Tổng hợp";

                ImportedQuestionRow rowItem = new ImportedQuestionRow(
                        rowIdx, content, a, b, c, d, ans, topicName, "Dễ", exp, err
                );
                rowList.add(rowItem);
                if (err == null) validCount++;
                else errorCount++;
            }

            return new ImportPreviewResult(true, rowList.size(), validCount, errorCount, rowList, null);

        } catch (Exception e) {
            return new ImportPreviewResult(false, 0, 0, 0, List.of(), "Lỗi nhận diện văn bản: " + e.getMessage());
        }
    }

    public ImportPreviewResult previewExcel(MultipartFile file, Long defaultSubjectId) {
        if (file == null || file.isEmpty()) {
            return new ImportPreviewResult(false, 0, 0, 0, List.of(), "Vui lòng chọn tệp Excel (.xlsx, .xls).");
        }

        List<ImportedQuestionRow> rowList = new ArrayList<>();
        int validCount = 0;
        int errorCount = 0;

        try (InputStream is = file.getInputStream();
             Workbook workbook = WorkbookFactory.create(is)) {

            Sheet sheet = workbook.getNumberOfSheets() > 0 ? workbook.getSheetAt(0) : null;
            if (sheet == null) {
                return new ImportPreviewResult(false, 0, 0, 0, List.of(), "Tệp Excel không có sheet dữ liệu nào.");
            }

            // Mặc định cấu trúc có cột STT ở cột 0:
            // 0: STT | 1: Nội dung | 2: A | 3: B | 4: C | 5: D | 6: Đáp án | 7: Chủ đề | 8: Độ khó | 9: Giải thích
            int colContent = 1;
            int colA = 2;
            int colB = 3;
            int colC = 4;
            int colD = 5;
            int colAns = 6;
            int colTopic = 7;
            int colDiff = 8;
            int colExp = 9;
            boolean headerDetected = false;

            int rowIdx = 0;
            for (Row row : sheet) {
                rowIdx++;
                if (row == null) continue;

                if (rowIdx == 1) {
                    // Tự động nhận diện vị trí các cột dựa vào dòng tiêu đề (Header)
                    int maxCol = Math.min(row.getLastCellNum(), 20);
                    int foundHeaders = 0;
                    int tempContent = -1, tempA = -1, tempB = -1, tempC = -1, tempD = -1;
                    int tempAns = -1, tempTopic = -1, tempDiff = -1, tempExp = -1;

                    for (int c = 0; c < maxCol; c++) {
                        String h = getCellString(row, c).toLowerCase().trim();
                        if (h.isEmpty()) continue;

                        if (h.contains("nội dung") || h.contains("câu hỏi") || h.contains("question")) {
                            tempContent = c;
                            foundHeaders++;
                        } else if (h.equals("a") || h.startsWith("a ") || h.startsWith("a.") || h.contains("đáp án a") || h.contains("phương án a") || h.contains("lựa chọn a") || h.equals("option a")) {
                            tempA = c;
                            foundHeaders++;
                        } else if (h.equals("b") || h.startsWith("b ") || h.startsWith("b.") || h.contains("đáp án b") || h.contains("phương án b") || h.contains("lựa chọn b") || h.equals("option b")) {
                            tempB = c;
                            foundHeaders++;
                        } else if (h.equals("c") || h.startsWith("c ") || h.startsWith("c.") || h.contains("đáp án c") || h.contains("phương án c") || h.contains("lựa chọn c") || h.equals("option c")) {
                            tempC = c;
                            foundHeaders++;
                        } else if (h.equals("d") || h.startsWith("d ") || h.startsWith("d.") || h.contains("đáp án d") || h.contains("phương án d") || h.contains("lựa chọn d") || h.equals("option d")) {
                            tempD = c;
                            foundHeaders++;
                        } else if (h.contains("đáp án đúng") || h.equals("đáp án") || h.startsWith("đáp án") || h.contains("answer") || h.equals("key") || h.contains("correct")) {
                            tempAns = c;
                            foundHeaders++;
                        } else if (h.contains("chủ đề") || h.contains("chuyên đề") || h.contains("topic") || h.contains("danh mục") || h.contains("category")) {
                            tempTopic = c;
                        } else if (h.contains("độ khó") || h.contains("mức độ") || h.contains("difficulty") || h.contains("level")) {
                            tempDiff = c;
                        } else if (h.contains("giải thích") || h.contains("lời giải") || h.contains("explanation") || h.contains("ghi chú")) {
                            tempExp = c;
                        }
                    }

                    if (foundHeaders >= 2) {
                        headerDetected = true;
                        if (tempContent >= 0) {
                            colContent = tempContent;
                            colA = tempA >= 0 ? tempA : colContent + 1;
                            colB = tempB >= 0 ? tempB : colA + 1;
                            colC = tempC >= 0 ? tempC : colB + 1;
                            colD = tempD >= 0 ? tempD : colC + 1;
                            colAns = tempAns >= 0 ? tempAns : colD + 1;
                            colTopic = tempTopic >= 0 ? tempTopic : colAns + 1;
                            colDiff = tempDiff >= 0 ? tempDiff : colTopic + 1;
                            colExp = tempExp >= 0 ? tempExp : colDiff + 1;
                        }
                        continue; // Bỏ qua dòng tiêu đề
                    } else {
                        // Kiểm tra xem cột 0 có phải STT hay là Nội dung câu hỏi luôn
                        String firstVal = getCellString(row, 0).trim();
                        if (firstVal.equalsIgnoreCase("stt") || firstVal.equalsIgnoreCase("no") || firstVal.equals("#")) {
                            continue;
                        }
                        if (!firstVal.matches("^\\d+$") && firstVal.length() > 5) {
                            // Không có cột STT, cột 0 là Nội dung câu hỏi
                            colContent = 0;
                            colA = 1;
                            colB = 2;
                            colC = 3;
                            colD = 4;
                            colAns = 5;
                            colTopic = 6;
                            colDiff = 7;
                            colExp = 8;
                        }
                    }
                }

                String content = getCellString(row, colContent);
                String a = getCellString(row, colA);
                String b = getCellString(row, colB);
                String c = getCellString(row, colC);
                String d = getCellString(row, colD);

                // Bỏ qua dòng hoàn toàn trống hoặc dòng hướng dẫn mẫu
                if (content.isBlank() && a.isBlank() && b.isBlank()) {
                    continue;
                }

                String rawAns = getCellString(row, colAns);
                String ans = normalizeAnswer(rawAns, a, b, c, d);
                String topic = getCellString(row, colTopic);
                String diff = normalizeDifficultyLabel(getCellString(row, colDiff));
                String exp = getCellString(row, colExp);

                String err = validateQuestionFields(content, a, b, ans);

                ImportedQuestionRow rowItem = new ImportedQuestionRow(
                        rowIdx,
                        content,
                        a,
                        b,
                        c,
                        d,
                        ans,
                        topic.isBlank() ? "Tổng hợp" : topic,
                        diff,
                        exp,
                        err
                );
                rowList.add(rowItem);

                if (err == null) validCount++;
                else errorCount++;
            }

            if (rowList.isEmpty()) {
                return new ImportPreviewResult(false, 0, 0, 0, List.of(),
                        "Không tìm thấy dữ liệu câu hỏi nào trong tệp Excel. Vui lòng kiểm tra lại theo file mẫu.");
            }

            return new ImportPreviewResult(true, rowList.size(), validCount, errorCount, rowList, null);

        } catch (Exception e) {
            return new ImportPreviewResult(false, 0, 0, 0, List.of(), "Lỗi đọc tệp Excel: " + e.getMessage());
        }
    }

    public ImportPreviewResult previewCsv(MultipartFile file, Long defaultSubjectId) {
        List<ImportedQuestionRow> rowList = new ArrayList<>();
        int validCount = 0;
        int errorCount = 0;

        try (BufferedReader br = new BufferedReader(new InputStreamReader(file.getInputStream(), StandardCharsets.UTF_8))) {
            String line;
            int rowIdx = 0;
            while ((line = br.readLine()) != null) {
                rowIdx++;
                String cleanLine = line.replace("\uFEFF", "").trim();
                if (cleanLine.isEmpty()) continue;

                String[] parts = cleanLine.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)|;|\t");
                for (int i = 0; i < parts.length; i++) {
                    parts[i] = parts[i].trim().replaceAll("^\"|\"$", "").trim();
                }

                if (rowIdx == 1) {
                    String p0 = parts[0].toLowerCase();
                    if (p0.contains("stt") || p0.contains("câu hỏi") || p0.contains("nội dung") || p0.contains("question")) {
                        continue;
                    }
                }

                int offset = (parts.length >= 7 && parts[0].matches("^\\d+$")) ? 1 : 0;
                String content = parts.length > offset ? parts[offset] : "";
                String a = parts.length > offset + 1 ? parts[offset + 1] : "";
                String b = parts.length > offset + 2 ? parts[offset + 2] : "";
                String c = parts.length > offset + 3 ? parts[offset + 3] : "";
                String d = parts.length > offset + 4 ? parts[offset + 4] : "";
                String rawAns = parts.length > offset + 5 ? parts[offset + 5] : "";
                String topic = parts.length > offset + 6 ? parts[offset + 6] : "Tổng hợp";
                String diff = parts.length > offset + 7 ? normalizeDifficultyLabel(parts[offset + 7]) : "Dễ";
                String exp = parts.length > offset + 8 ? parts[offset + 8] : "";

                if (content.isBlank() && a.isBlank()) continue;

                String ans = normalizeAnswer(rawAns, a, b, c, d);
                String err = validateQuestionFields(content, a, b, ans);

                rowList.add(new ImportedQuestionRow(
                        rowIdx, content, a, b, c, d, ans,
                        topic.isBlank() ? "Tổng hợp" : topic,
                        diff, exp, err
                ));
                if (err == null) validCount++;
                else errorCount++;
            }

            if (rowList.isEmpty()) {
                return new ImportPreviewResult(false, 0, 0, 0, List.of(), "Tệp CSV trống hoặc không đúng định dạng.");
            }
            return new ImportPreviewResult(true, rowList.size(), validCount, errorCount, rowList, null);
        } catch (Exception e) {
            return new ImportPreviewResult(false, 0, 0, 0, List.of(), "Lỗi đọc tệp CSV: " + e.getMessage());
        }
    }

    private String validateQuestionFields(String content, String a, String b, String ans) {
        if (content == null || content.trim().length() < 3) {
            return "Nội dung câu hỏi quá ngắn hoặc bị trống.";
        }
        if (a == null || a.isBlank() || b == null || b.isBlank()) {
            return "Thiếu ít nhất 2 phương án lựa chọn (Đáp án A và Đáp án B).";
        }
        if (ans == null || ans.isBlank()) {
            return "Chưa điền đáp án đúng (A, B, C hoặc D).";
        }
        if (!ans.matches("^[ABCD]+$")) {
            return "Đáp án không hợp lệ: '" + ans + "' (chỉ chấp nhận A, B, C, D).";
        }
        return null;
    }

    public String normalizeAnswer(String rawAns, String optA, String optB, String optC, String optD) {
        if (rawAns == null || rawAns.isBlank()) return "";
        String cleaned = rawAns.trim();

        // Nếu người dùng nhập kiểu "Đáp án A", "Phương án B", "A.", "A)"
        cleaned = cleaned.replaceAll("(?i)^(đáp án đúng|đáp án|phương án|lựa chọn|answer|key)\\s*[:\\-]?\\s*", "").trim();

        // Chuyển số 1,2,3,4 thành A,B,C,D
        if (cleaned.equals("1")) return "A";
        if (cleaned.equals("2")) return "B";
        if (cleaned.equals("3")) return "C";
        if (cleaned.equals("4")) return "D";

        // Nếu khớp với nội dung của 1 trong 4 đáp án (bỏ khoảng trắng thừa & dấu chấm/phẩy cuối câu)
        String normClean = stripTrailingPunct(cleaned);
        if (optA != null && !optA.isBlank() && (cleaned.equalsIgnoreCase(optA.trim()) || normClean.equalsIgnoreCase(stripTrailingPunct(optA)))) return "A";
        if (optB != null && !optB.isBlank() && (cleaned.equalsIgnoreCase(optB.trim()) || normClean.equalsIgnoreCase(stripTrailingPunct(optB)))) return "B";
        if (optC != null && !optC.isBlank() && (cleaned.equalsIgnoreCase(optC.trim()) || normClean.equalsIgnoreCase(stripTrailingPunct(optC)))) return "C";
        if (optD != null && !optD.isBlank() && (cleaned.equalsIgnoreCase(optD.trim()) || normClean.equalsIgnoreCase(stripTrailingPunct(optD)))) return "D";

        // Lọc các ký tự A, B, C, D (hỗ trợ cả câu nhiều đáp án như "A, C" hoặc "AB")
        String lettersOnly = cleaned.toUpperCase().replaceAll("[\\s,;.\\-()/|]+", "");
        if (lettersOnly.matches("^[ABCD]+$")) {
            // Loại bỏ ký tự trùng lặp và giữ thứ tự A-D
            StringBuilder sb = new StringBuilder();
            for (char ch : new char[]{'A', 'B', 'C', 'D'}) {
                if (lettersOnly.indexOf(ch) >= 0) {
                    sb.append(ch);
                }
            }
            return sb.toString();
        }

        // Trường hợp "A. Nội dung..."
        if (cleaned.matches("(?i)^[ABCD][\\.\\):\\-\\s].*")) {
            return String.valueOf(Character.toUpperCase(cleaned.charAt(0)));
        }

        return cleaned.toUpperCase();
    }

    private String stripTrailingPunct(String s) {
        if (s == null) return "";
        return s.trim().replaceAll("\\s+", " ").replaceAll("[.,;:!?]+$", "").trim();
    }

    private String normalizeDifficultyLabel(String rawDiff) {
        if (rawDiff == null || rawDiff.isBlank()) return "Dễ";
        String dl = rawDiff.trim().toLowerCase();
        if (dl.contains("khó") || dl.contains("hard") || dl.equals("3") || dl.contains("level 3") || dl.contains("nâng cao")) {
            return "Khó";
        }
        if (dl.contains("trung") || dl.contains("tb") || dl.contains("medium") || dl.equals("2") || dl.contains("level 2") || dl.contains("vận dụng")) {
            return "Trung bình";
        }
        return "Dễ";
    }

    public int commitImport(List<ImportedQuestionRow> rows, Long subjectId, CertUser currentUser) {
        Subject subject = subjectRepository.findById(subjectId)
                .orElseThrow(() -> new IllegalArgumentException("Không tìm thấy môn học!"));

        int imported = 0;
        for (ImportedQuestionRow r : rows) {
            if (r.hasError()) continue;

            BankQuestion q = new BankQuestion();
            q.setSubject(subject);
            q.setContent(r.content().trim());

            // Topic
            if (r.topicName() != null && !r.topicName().isBlank()) {
                String tName = r.topicName().trim();
                QuestionTopic top = topicRepository.findBySubjectIdAndNameIgnoreCase(subjectId, tName)
                        .orElseGet(() -> {
                            QuestionTopic newTop = new QuestionTopic(subject, tName);
                            return topicRepository.save(newTop);
                        });
                q.setTopic(top);
            }

            // Difficulty
            String diff = CertConstants.EASY;
            String dl = r.difficultyStr() != null ? r.difficultyStr().toLowerCase() : "";
            if (dl.contains("trung") || dl.contains("medium") || dl.equals("2")) diff = CertConstants.MEDIUM;
            else if (dl.contains("khó") || dl.contains("hard") || dl.equals("3")) diff = CertConstants.HARD;
            q.setDifficulty(diff);

            // Type
            boolean isMulti = r.answer().length() > 1;
            q.setType(isMulti ? CertConstants.MULTIPLE_CHOICE : CertConstants.SINGLE_CHOICE);
            q.setScore(10.0);
            q.setExplanation(r.explanation() != null && !r.explanation().isBlank() ? r.explanation().trim() : null);
            q.setStatus(CertConstants.CONTENT_ACTIVE);
            q.setCreatedBy(currentUser.id());
            q.setCreatedByName(currentUser.name());
            q.setCreatedAt(LocalDateTime.now());

            // Options
            String normalizedAns = normalizeAnswer(r.answer(), r.optionA(), r.optionB(), r.optionC(), r.optionD());
            String[] arr = {r.optionA(), r.optionB(), r.optionC(), r.optionD()};
            for (int i = 0; i < 4; i++) {
                String text = arr[i];
                if (text != null && !text.isBlank()) {
                    char letter = (char) ('A' + i);
                    boolean isCorrect = (normalizedAns != null && normalizedAns.contains(String.valueOf(letter)))
                            || (r.answer() != null && stripTrailingPunct(r.answer()).equalsIgnoreCase(stripTrailingPunct(text)));
                    QuestionOption opt = new QuestionOption(text.trim(), isCorrect, i);
                    q.addOption(opt);
                }
            }

            questionRepository.save(q);
            imported++;
        }
        return imported;
    }

    /**
     * Tạo file Excel mẫu (.xlsx) chuẩn cho người dùng tải về điền câu hỏi trắc nghiệm
     */
    public byte[] generateSampleExcelTemplate() throws Exception {
        try (Workbook wb = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            Sheet sheet = wb.createSheet("Mau_Nhap_Cau_Hoi");

            // Header style
            CellStyle headerStyle = wb.createCellStyle();
            Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerFont.setFontHeightInPoints((short) 11);
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.SEA_GREEN.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);
            headerStyle.setAlignment(HorizontalAlignment.CENTER);
            headerStyle.setVerticalAlignment(VerticalAlignment.CENTER);
            headerStyle.setBorderBottom(BorderStyle.THIN);
            headerStyle.setBorderTop(BorderStyle.THIN);
            headerStyle.setBorderLeft(BorderStyle.THIN);
            headerStyle.setBorderRight(BorderStyle.THIN);

            CellStyle dataStyle = wb.createCellStyle();
            dataStyle.setWrapText(true);
            dataStyle.setVerticalAlignment(VerticalAlignment.TOP);
            dataStyle.setBorderBottom(BorderStyle.THIN);
            dataStyle.setBorderTop(BorderStyle.THIN);
            dataStyle.setBorderLeft(BorderStyle.THIN);
            dataStyle.setBorderRight(BorderStyle.THIN);

            String[] headers = {
                    "STT",
                    "Nội dung câu hỏi (*)",
                    "Đáp án A (*)",
                    "Đáp án B (*)",
                    "Đáp án C",
                    "Đáp án D",
                    "Đáp án đúng (*)",
                    "Chủ đề",
                    "Độ khó",
                    "Giải thích đáp án"
            };

            Row headerRow = sheet.createRow(0);
            headerRow.setHeightInPoints(26);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            String[][] sampleRows = {
                    {
                            "1",
                            "Tổ hợp phím tắt nào trong Microsoft Word dùng để in đậm văn bản đã chọn?",
                            "Ctrl + B",
                            "Ctrl + I",
                            "Ctrl + U",
                            "Ctrl + E",
                            "A",
                            "Định dạng văn bản",
                            "Dễ",
                            "Ctrl + B (Bold) dùng để in đậm, Ctrl + I (Italic) in nghiêng, Ctrl + U (Underline) gạch chân."
                    },
                    {
                            "2",
                            "Trong Microsoft Excel, hàm nào dùng để đếm số ô thỏa mãn một điều kiện cho trước?",
                            "SUMIF",
                            "COUNTIF",
                            "COUNTA",
                            "VLOOKUP",
                            "B",
                            "Hàm thống kê Excel",
                            "Trung bình",
                            "Hàm COUNTIF(range, criteria) đếm số ô trong vùng thỏa mãn điều kiện criteria."
                    },
                    {
                            "3",
                            "Trong Microsoft Excel, địa chỉ ô tuyệt đối cả dòng và cột được ký hiệu như thế nào?",
                            "A1",
                            "$A1",
                            "A$1",
                            "$A$1",
                            "D",
                            "Địa chỉ ô & Công thức",
                            "Dễ",
                            "Ký hiệu $ trước cả tên cột và số dòng ($A$1) cố định tuyệt đối ô khi sao chép công thức."
                    },
                    {
                            "4",
                            "Trong PowerPoint, phím tắt nào dùng để bắt đầu trình chiếu từ trang chiếu (Slide) hiện tại?",
                            "F5",
                            "Shift + F5",
                            "Ctrl + F5",
                            "Alt + F5",
                            "B",
                            "Trình chiếu Slide",
                            "Trung bình",
                            "F5 trình chiếu từ slide đầu tiên, còn Shift + F5 trình chiếu ngay từ slide hiện tại."
                    },
                    {
                            "5",
                            "Những định dạng tệp nào sau đây là định dạng bảng tính của Microsoft Excel? (Chọn nhiều đáp án)",
                            ".xlsx",
                            ".docx",
                            ".xlsm",
                            ".pptx",
                            "A,C",
                            "Quản lý tệp tin",
                            "Khó",
                            ".xlsx là sổ làm việc Excel chuẩn và .xlsm là sổ làm việc Excel có hỗ trợ Macro."
                    }
            };

            for (int r = 0; r < sampleRows.length; r++) {
                Row row = sheet.createRow(r + 1);
                row.setHeightInPoints(24);
                for (int c = 0; c < sampleRows[r].length; c++) {
                    Cell cell = row.createCell(c);
                    cell.setCellValue(sampleRows[r][c]);
                    cell.setCellStyle(dataStyle);
                }
            }

            int[] widths = {8, 48, 22, 22, 22, 22, 16, 24, 15, 42};
            for (int i = 0; i < widths.length; i++) {
                sheet.setColumnWidth(i, widths[i] * 256);
            }

            // Sheet 2: Hướng dẫn nhập liệu
            Sheet guideSheet = wb.createSheet("Huong_Dan");
            String[][] guides = {
                    {"HƯỚNG DẪN NHẬP CÂU HỎI TRẮC NGHIỆM BẰNG EXCEL", ""},
                    {"Cột", "Quy tắc nhập liệu"},
                    {"STT", "Số thứ tự câu hỏi (1, 2, 3...)"},
                    {"Nội dung câu hỏi (*)", "Bắt buộc. Nội dung câu hỏi trắc nghiệm (tối thiểu 3 ký tự)."},
                    {"Đáp án A, B (*)", "Bắt buộc phải có ít nhất 2 phương án A và B."},
                    {"Đáp án C, D", "Tùy chọn. Để trống nếu câu hỏi chỉ có 2 hoặc 3 lựa chọn."},
                    {"Đáp án đúng (*)", "Bắt buộc. Nhập A, B, C hoặc D. Nếu câu hỏi có nhiều đáp án đúng, nhập cách nhau bằng dấu phẩy (VD: A,C)."},
                    {"Chủ đề", "Tùy chọn. Tên chủ đề/chuyên đề (hệ thống tự động tạo chủ đề nếu chưa có)."},
                    {"Độ khó", "Tùy chọn. Nhập: Dễ (hoặc 1), Trung bình (hoặc 2), Khó (hoặc 3). Mặc định là Dễ."},
                    {"Giải thích đáp án", "Tùy chọn. Lời giải chi tiết hiển thị cho học viên sau khi nộp bài."}
            };
            for (int i = 0; i < guides.length; i++) {
                Row row = guideSheet.createRow(i);
                row.createCell(0).setCellValue(guides[i][0]);
                row.createCell(1).setCellValue(guides[i][1]);
            }
            guideSheet.setColumnWidth(0, 28 * 256);
            guideSheet.setColumnWidth(1, 75 * 256);

            wb.write(out);
            return out.toByteArray();
        }
    }

    /**
     * Xuất danh sách câu hỏi trong Ngân hàng ra file Excel (.xlsx)
     */
    public byte[] exportQuestionsToExcel(List<BankQuestion> questions, String subjectName) throws Exception {
        try (Workbook wb = new XSSFWorkbook();
             ByteArrayOutputStream out = new ByteArrayOutputStream()) {

            String safeSheetName = (subjectName != null && !subjectName.isBlank())
                    ? subjectName.replaceAll("[\\\\/?*\\[\\]:]", "_")
                    : "Ngan_Hang_Cau_Hoi";
            if (safeSheetName.length() > 28) safeSheetName = safeSheetName.substring(0, 28);

            Sheet sheet = wb.createSheet(safeSheetName);

            CellStyle headerStyle = wb.createCellStyle();
            Font headerFont = wb.createFont();
            headerFont.setBold(true);
            headerFont.setColor(IndexedColors.WHITE.getIndex());
            headerStyle.setFont(headerFont);
            headerStyle.setFillForegroundColor(IndexedColors.SEA_GREEN.getIndex());
            headerStyle.setFillPattern(FillPatternType.SOLID_FOREGROUND);

            String[] headers = {
                    "STT",
                    "Nội dung câu hỏi (*)",
                    "Đáp án A (*)",
                    "Đáp án B (*)",
                    "Đáp án C",
                    "Đáp án D",
                    "Đáp án đúng (*)",
                    "Chủ đề",
                    "Độ khó",
                    "Giải thích đáp án"
            };

            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell cell = headerRow.createCell(i);
                cell.setCellValue(headers[i]);
                cell.setCellStyle(headerStyle);
            }

            int idx = 0;
            for (BankQuestion q : questions) {
                idx++;
                Row row = sheet.createRow(idx);
                row.createCell(0).setCellValue(idx);
                row.createCell(1).setCellValue(q.getContent() != null ? q.getContent() : "");

                List<QuestionOption> opts = q.getOptions() != null ? q.getOptions() : List.of();
                row.createCell(2).setCellValue(opts.size() > 0 && opts.get(0).getContent() != null ? opts.get(0).getContent() : "");
                row.createCell(3).setCellValue(opts.size() > 1 && opts.get(1).getContent() != null ? opts.get(1).getContent() : "");
                row.createCell(4).setCellValue(opts.size() > 2 && opts.get(2).getContent() != null ? opts.get(2).getContent() : "");
                row.createCell(5).setCellValue(opts.size() > 3 && opts.get(3).getContent() != null ? opts.get(3).getContent() : "");
                row.createCell(6).setCellValue(q.getCorrectLetters());
                row.createCell(7).setCellValue(q.getTopic() != null ? q.getTopic().getName() : "Chung");
                row.createCell(8).setCellValue(q.getDifficultyLabel());
                row.createCell(9).setCellValue(q.getExplanation() != null ? q.getExplanation() : "");
            }

            int[] widths = {8, 48, 22, 22, 22, 22, 16, 24, 15, 42};
            for (int i = 0; i < widths.length; i++) {
                sheet.setColumnWidth(i, widths[i] * 256);
            }

            wb.write(out);
            return out.toByteArray();
        }
    }

    private String getCellString(Row row, int index) {
        if (row == null || index < 0) return "";
        Cell cell = row.getCell(index);
        if (cell == null) return "";
        DataFormatter formatter = new DataFormatter();
        return formatter.formatCellValue(cell).trim();
    }
}
