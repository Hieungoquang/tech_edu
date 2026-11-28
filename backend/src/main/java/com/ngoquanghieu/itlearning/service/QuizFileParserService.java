package com.ngoquanghieu.itlearning.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.entity.Question;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xwpf.usermodel.*;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import java.io.BufferedReader;
import java.io.ByteArrayInputStream;
import java.io.InputStream;
import java.io.InputStreamReader;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;
import java.util.zip.ZipEntry;
import java.util.zip.ZipInputStream;

@Service
public class QuizFileParserService {

    private final ObjectMapper objectMapper = new ObjectMapper();

    public List<Question> parseFile(MultipartFile file, Long examId) throws Exception {
        if (file == null || file.isEmpty()) {
            return new ArrayList<>();
        }

        byte[] bytes = file.getBytes();
        String filename = file.getOriginalFilename() != null ? file.getOriginalFilename().toLowerCase() : "";

        if (filename.endsWith(".docx") || filename.endsWith(".doc")) {
            return parseDocx(bytes, examId);
        } else if (filename.endsWith(".pdf")) {
            return parsePdf(bytes, examId);
        } else if (filename.endsWith(".xlsx") || filename.endsWith(".xls")) {
            return parseExcel(bytes, examId);
        } else if (filename.endsWith(".json")) {
            return parseJson(bytes, examId);
        } else if (filename.endsWith(".csv")) {
            return parseCsv(bytes, examId);
        } else {
            String textContent = new String(bytes, StandardCharsets.UTF_8);
            return parseBatchQuestionText(textContent, examId);
        }
    }

    public List<Question> parsePdf(byte[] fileBytes, Long examId) {
        try (org.apache.pdfbox.pdmodel.PDDocument document = org.apache.pdfbox.pdmodel.PDDocument.load(fileBytes)) {
            org.apache.pdfbox.text.PDFTextStripper stripper = new org.apache.pdfbox.text.PDFTextStripper();
            String text = stripper.getText(document);
            if (text != null && !text.trim().isEmpty()) {
                return parseBatchQuestionText(text, examId);
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] PDF parse error: " + e.getMessage());
        }
        return new ArrayList<>();
    }

    public List<Question> parseDocx(byte[] fileBytes, Long examId) {
        StringBuilder sb = new StringBuilder();
        try (InputStream is = new ByteArrayInputStream(fileBytes);
             XWPFDocument doc = new XWPFDocument(is)) {
            
            // 1. Extract Paragraphs
            for (XWPFParagraph p : doc.getParagraphs()) {
                String text = p.getText();
                if (text != null && !text.trim().isEmpty()) {
                    sb.append(text.trim()).append("\n");
                }
            }
            // 2. Extract Tables
            for (XWPFTable table : doc.getTables()) {
                for (XWPFTableRow row : table.getRows()) {
                    for (XWPFTableCell cell : row.getTableCells()) {
                        String cellText = cell.getText();
                        if (cellText != null && !cellText.trim().isEmpty()) {
                            sb.append(cellText.trim()).append("\n");
                        }
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] POI docx read error: " + e.getMessage());
        }

        String extracted = sb.toString().trim();
        if (!extracted.isEmpty()) {
            List<Question> questions = parseBatchQuestionText(extracted, examId);
            if (!questions.isEmpty()) {
                return questions;
            }
        }

        // Fallback: Zip XML direct extraction for docx
        try {
            String zipText = extractTextFromDocxZip(fileBytes);
            if (zipText != null && !zipText.trim().isEmpty()) {
                return parseBatchQuestionText(zipText, examId);
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] Zip docx fallback error: " + e.getMessage());
        }

        return new ArrayList<>();
    }

    private String extractTextFromDocxZip(byte[] fileBytes) {
        StringBuilder sb = new StringBuilder();
        try (ZipInputStream zis = new ZipInputStream(new ByteArrayInputStream(fileBytes))) {
            ZipEntry entry;
            while ((entry = zis.getNextEntry()) != null) {
                if ("word/document.xml".equalsIgnoreCase(entry.getName())) {
                    byte[] buffer = zis.readAllBytes();
                    String xml = new String(buffer, StandardCharsets.UTF_8);
                    xml = xml.replaceAll("</w:p>", "\n");
                    xml = xml.replaceAll("</w:tc>", "\n");
                    xml = xml.replaceAll("<[^>]+>", "");
                    sb.append(xml);
                    break;
                }
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] Zip extraction error: " + e.getMessage());
        }
        return sb.toString();
    }

    public List<Question> parseExcel(byte[] fileBytes, Long examId) {
        List<Question> questions = new ArrayList<>();
        try (InputStream is = new ByteArrayInputStream(fileBytes);
             Workbook workbook = new XSSFWorkbook(is)) {
            Sheet sheet = workbook.getSheetAt(0);
            Iterator<Row> rowIterator = sheet.iterator();

            int colQ = 0, colA = 1, colB = 2, colC = 3, colD = 4, colAns = 5, colExp = 6;

            int rowNum = 0;
            while (rowIterator.hasNext()) {
                Row row = rowIterator.next();
                rowNum++;

                if (rowNum == 1) {
                    for (int c = 0; c < row.getLastCellNum(); c++) {
                        String val = getCellValueAsString(row.getCell(c)).toLowerCase().trim();
                        if (val.contains("câu hỏi") || val.contains("question")) colQ = c;
                        else if (val.equals("a") || val.contains("đáp án a") || val.contains("lựa chọn a")) colA = c;
                        else if (val.equals("b") || val.contains("đáp án b") || val.contains("lựa chọn b")) colB = c;
                        else if (val.equals("c") || val.contains("đáp án c") || val.contains("lựa chọn c")) colC = c;
                        else if (val.equals("d") || val.contains("đáp án d") || val.contains("lựa chọn d")) colD = c;
                        else if (val.contains("đáp án đúng") || val.equals("đáp án") || val.equals("key") || val.equals("answer")) colAns = c;
                        else if (val.contains("giải thích") || val.contains("lời giải") || val.contains("explanation")) colExp = c;
                    }
                    String firstCell = getCellValueAsString(row.getCell(colQ)).toLowerCase().trim();
                    if (firstCell.contains("câu hỏi") || firstCell.contains("question") || firstCell.contains("stt")) {
                        continue;
                    }
                }

                String qText = getCellValueAsString(row.getCell(colQ));
                if (qText.trim().isEmpty()) continue;

                String optA = getCellValueAsString(row.getCell(colA));
                String optB = getCellValueAsString(row.getCell(colB));
                String optC = getCellValueAsString(row.getCell(colC));
                String optD = getCellValueAsString(row.getCell(colD));
                String ans = getCellValueAsString(row.getCell(colAns));
                String exp = getCellValueAsString(row.getCell(colExp));

                if (!qText.trim().isEmpty() && (!optA.trim().isEmpty() || !optB.trim().isEmpty())) {
                    Question q = new Question();
                    q.setQuizId(examId);
                    q.setQuestionText(cleanQuestionText(qText));
                    q.setOptionA(optA.trim().isEmpty() ? "Đáp án A" : optA.trim());
                    q.setOptionB(optB.trim().isEmpty() ? "Đáp án B" : optB.trim());
                    q.setOptionC(optC.trim().isEmpty() ? null : optC.trim());
                    q.setOptionD(optD.trim().isEmpty() ? null : optD.trim());

                    String cleanAns = ans.trim().toUpperCase();
                    if (cleanAns.length() > 0 && cleanAns.charAt(0) >= 'A' && cleanAns.charAt(0) <= 'D') {
                        q.setCorrectAnswer(String.valueOf(cleanAns.charAt(0)));
                    } else {
                        q.setCorrectAnswer("A");
                    }

                    q.setExplanation(exp.trim().isEmpty() ? null : exp.trim());
                    q.setType("MULTIPLE_CHOICE");
                    q.setDifficulty(1);
                    q.setPoints(1);
                    questions.add(q);
                }
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] Excel parse error: " + e.getMessage());
        }

        if (questions.isEmpty()) {
            try {
                String textContent = new String(fileBytes, StandardCharsets.UTF_8);
                return parseBatchQuestionText(textContent, examId);
            } catch (Exception ex) {}
        }

        return questions;
    }

    public List<Question> parseJson(byte[] fileBytes, Long examId) {
        List<Question> list = new ArrayList<>();
        try {
            JsonNode root = objectMapper.readTree(fileBytes);
            JsonNode arrayNode = root.isArray() ? root : (root.has("questions") ? root.get("questions") : null);
            if (arrayNode != null && arrayNode.isArray()) {
                for (JsonNode node : arrayNode) {
                    Question q = new Question();
                    q.setQuizId(examId);
                    q.setQuestionText(node.has("questionText") ? node.get("questionText").asText() : node.path("question").asText(""));
                    q.setOptionA(node.has("optionA") ? node.get("optionA").asText() : node.path("a").asText(""));
                    q.setOptionB(node.has("optionB") ? node.get("optionB").asText() : node.path("b").asText(""));
                    q.setOptionC(node.has("optionC") ? node.get("optionC").asText() : node.path("c").asText(""));
                    q.setOptionD(node.has("optionD") ? node.get("optionD").asText() : node.path("d").asText(""));

                    String ans = node.has("correctAnswer") ? node.get("correctAnswer").asText() : node.path("answer").asText("A");
                    if (ans != null && !ans.trim().isEmpty()) {
                        char c = Character.toUpperCase(ans.trim().charAt(0));
                        q.setCorrectAnswer((c >= 'A' && c <= 'D') ? String.valueOf(c) : "A");
                    } else {
                        q.setCorrectAnswer("A");
                    }

                    q.setExplanation(node.has("explanation") ? node.get("explanation").asText() : null);
                    q.setType("MULTIPLE_CHOICE");
                    q.setDifficulty(1);
                    q.setPoints(1);

                    if (!q.getQuestionText().isEmpty()) {
                        list.add(q);
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] Error parsing JSON: " + e.getMessage());
        }
        return list;
    }

    public List<Question> parseCsv(byte[] fileBytes, Long examId) {
        List<Question> list = new ArrayList<>();
        try (BufferedReader br = new BufferedReader(new InputStreamReader(new ByteArrayInputStream(fileBytes), StandardCharsets.UTF_8))) {
            String line;
            int lineNum = 0;
            while ((line = br.readLine()) != null) {
                lineNum++;
                if (line.trim().isEmpty()) continue;
                String[] parts = line.split(",|;|\t");
                if (lineNum == 1 && parts[0].toLowerCase().contains("câu")) continue;

                if (parts.length >= 3) {
                    Question q = new Question();
                    q.setQuizId(examId);
                    q.setQuestionText(cleanQuestionText(parts[0].replaceAll("^\"|\"$", "")));
                    q.setOptionA(parts.length > 1 ? parts[1].trim().replaceAll("^\"|\"$", "") : "");
                    q.setOptionB(parts.length > 2 ? parts[2].trim().replaceAll("^\"|\"$", "") : "");
                    q.setOptionC(parts.length > 3 ? parts[3].trim().replaceAll("^\"|\"$", "") : null);
                    q.setOptionD(parts.length > 4 ? parts[4].trim().replaceAll("^\"|\"$", "") : null);

                    String ans = parts.length > 5 ? parts[5].trim().replaceAll("^\"|\"$", "").toUpperCase() : "A";
                    q.setCorrectAnswer((!ans.isEmpty() && ans.charAt(0) >= 'A' && ans.charAt(0) <= 'D') ? String.valueOf(ans.charAt(0)) : "A");

                    if (parts.length > 6) {
                        q.setExplanation(parts[6].trim().replaceAll("^\"|\"$", ""));
                    }

                    q.setType("MULTIPLE_CHOICE");
                    q.setDifficulty(1);
                    q.setPoints(1);

                    if (!q.getQuestionText().isEmpty()) {
                        list.add(q);
                    }
                }
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] Error parsing CSV: " + e.getMessage());
        }
        return list;
    }

    /**
     * Universal Batch Text Question Parser
     */
    public List<Question> parseBatchQuestionText(String rawText, Long examId) {
        List<Question> list = new ArrayList<>();
        if (rawText == null || rawText.trim().isEmpty()) {
            return list;
        }

        // Clean BOM and non-breaking spaces
        String cleanText = rawText.replace("\uFEFF", "").replace("\u00A0", " ").trim();

        // Parse bottom Answer Key summary table (e.g. 1.A 2.B 3.C)
        Map<Integer, String> bottomAnswerKeyMap = parseBottomAnswerKey(cleanText);

        // Pre-process lines: flatten multi-option lines (e.g. "A. OptionA   B. OptionB")
        String[] lines = cleanText.split("\\r?\\n");
        List<String> normalizedLines = new ArrayList<>();

        for (String line : lines) {
            String l = line.trim();
            if (l.isEmpty()) continue;

            if (l.matches("(?i).*[A-D][\\.\\):\\s]+.*[B-D][\\.\\):\\s]+.*")) {
                String[] optParts = l.split("(?i)(?=(?:^|\\s+)[A-D][\\.\\):\\s])");
                for (String part : optParts) {
                    if (!part.trim().isEmpty()) {
                        normalizedLines.add(part.trim());
                    }
                }
            } else {
                normalizedLines.add(l);
            }
        }

        // Reassemble with explicit question split marker
        StringBuilder reassembled = new StringBuilder();
        for (String l : normalizedLines) {
            // Precise question starter check:
            // "Câu 1...", "Câu hỏi 1...", "Bài 1...", "Question 1...", "Q1..." OR "1. ...", "1) ...", "1: ..."
            boolean isQuestionStart = l.matches("(?i)^(?:câu(?:\\s*hỏi)?|bài|question|q)\\s*\\d+.*")
                    || l.matches("(?i)^\\d+[\\.\\):\\-]+.*");

            if (isQuestionStart) {
                reassembled.append("\n___Q_SPLIT___\n");
            }
            reassembled.append(l).append("\n");
        }

        String[] blocks = reassembled.toString().split("___Q_SPLIT___");
        int qIndex = 0;

        for (String block : blocks) {
            String trimmedBlock = block.trim();
            if (trimmedBlock.isEmpty()) continue;

            qIndex++;
            Question q = new Question();
            q.setQuizId(examId);
            q.setType("MULTIPLE_CHOICE");
            q.setDifficulty(1);
            q.setPoints(1);

            String[] bLines = trimmedBlock.split("\\r?\\n");
            StringBuilder textSb = new StringBuilder();
            String detectedAnsFromStar = null;

            for (String line : bLines) {
                String l = line.trim();
                if (l.isEmpty()) continue;
                String lower = l.toLowerCase();

                // 1. Check Explicit Answer Key tags
                if (lower.startsWith("đáp án:") || lower.startsWith("đáp án ") || lower.startsWith("key:") || lower.startsWith("dap an:") || lower.startsWith("answer:") || lower.startsWith("đ/a:") || lower.startsWith("đ.á:")) {
                    String ans = l.replaceAll("(?i)(đáp án:|đáp án|key:|dap an:|answer:|đ/a:|đ\\.á:)", "").trim();
                    if (!ans.isEmpty()) {
                        char c = Character.toUpperCase(ans.charAt(0));
                        if (c >= 'A' && c <= 'D') {
                            q.setCorrectAnswer(String.valueOf(c));
                        }
                    }
                }
                // 2. Check Explanation tags
                else if (lower.startsWith("giải thích:") || lower.startsWith("lời giải:") || lower.startsWith("giai thich:") || lower.startsWith("explanation:")) {
                    String exp = l.replaceAll("(?i)(giải thích:|lời giải:|giai thich:|explanation:)", "").trim();
                    q.setExplanation(exp);
                }
                // 3. Check Options A, B, C, D (including star / bracket marked correct options)
                else if (l.matches("(?i)^[\\*\\s]*[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*A[\\.\\):\\-\\s\\*].*")) {
                    boolean isStar = l.contains("*") || l.toLowerCase().contains("[x]") || l.toLowerCase().contains("(x)");
                    if (isStar) detectedAnsFromStar = "A";
                    q.setOptionA(cleanOptionText(l, "A"));
                } else if (l.matches("(?i)^[\\*\\s]*[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*B[\\.\\):\\-\\s\\*].*")) {
                    boolean isStar = l.contains("*") || l.toLowerCase().contains("[x]") || l.toLowerCase().contains("(x)");
                    if (isStar) detectedAnsFromStar = "B";
                    q.setOptionB(cleanOptionText(l, "B"));
                } else if (l.matches("(?i)^[\\*\\s]*[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*C[\\.\\):\\-\\s\\*].*")) {
                    boolean isStar = l.contains("*") || l.toLowerCase().contains("[x]") || l.toLowerCase().contains("(x)");
                    if (isStar) detectedAnsFromStar = "C";
                    q.setOptionC(cleanOptionText(l, "C"));
                } else if (l.matches("(?i)^[\\*\\s]*[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*D[\\.\\):\\-\\s\\*].*")) {
                    boolean isStar = l.contains("*") || l.toLowerCase().contains("[x]") || l.toLowerCase().contains("(x)");
                    if (isStar) detectedAnsFromStar = "D";
                    q.setOptionD(cleanOptionText(l, "D"));
                }
                // 4. Question title lines
                else {
                    if (q.getOptionA() == null && q.getCorrectAnswer() == null) {
                        if (textSb.length() > 0) textSb.append(" ");
                        textSb.append(l);
                    }
                }
            }

            q.setQuestionText(cleanQuestionText(textSb.toString()));

            // Determine correct answer priority: Star > Explicit Tag > Bottom Key Map > Default 'A'
            if (detectedAnsFromStar != null) {
                q.setCorrectAnswer(detectedAnsFromStar);
            } else if (q.getCorrectAnswer() == null || q.getCorrectAnswer().isEmpty()) {
                if (bottomAnswerKeyMap.containsKey(qIndex)) {
                    q.setCorrectAnswer(bottomAnswerKeyMap.get(qIndex));
                } else {
                    q.setCorrectAnswer("A");
                }
            }

            // Accept question if it has text and at least 2 options (A & B)
            if (!q.getQuestionText().isEmpty() && q.getOptionA() != null && q.getOptionB() != null) {
                list.add(q);
            }
        }

        return list;
    }

    private Map<Integer, String> parseBottomAnswerKey(String text) {
        Map<Integer, String> map = new HashMap<>();
        if (text == null) return map;

        Pattern pattern = Pattern.compile("(?i)(?:\\b|\\s)(\\d+)\\s*[\\.\\:\\-]?\\s*([A-D])\\b");
        Matcher matcher = pattern.matcher(text);
        while (matcher.find()) {
            try {
                int qNum = Integer.parseInt(matcher.group(1));
                String ans = matcher.group(2).toUpperCase();
                map.put(qNum, ans);
            } catch (Exception e) {}
        }
        return map;
    }

    private String cleanQuestionText(String raw) {
        if (raw == null) return "";
        return raw.replaceFirst("(?i)^(?:câu(?:\\s*hỏi)?|bài|question|q)?\\s*\\d+[\\.\\):\\s]*", "").trim();
    }

    private String cleanOptionText(String raw, String optionLetter) {
        if (raw == null) return "";
        String cleaned = raw.replaceFirst("(?i)^[\\*\\s]*[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*" + optionLetter + "[\\.\\):\\s\\*]+\\s*", "");
        cleaned = cleaned.replaceAll("\\s*\\*+\\s*$", "").trim();
        return cleaned.isEmpty() ? "Đáp án " + optionLetter : cleaned;
    }

    private String getCellValueAsString(Cell cell) {
        if (cell == null) return "";
        switch (cell.getCellType()) {
            case STRING:
                return cell.getStringCellValue();
            case NUMERIC:
                if (DateUtil.isCellDateFormatted(cell)) {
                    return cell.getDateCellValue().toString();
                }
                double num = cell.getNumericCellValue();
                if (num == (long) num) {
                    return String.valueOf((long) num);
                }
                return String.valueOf(num);
            case BOOLEAN:
                return String.valueOf(cell.getBooleanCellValue());
            case FORMULA:
                return cell.getCellFormula();
            default:
                return "";
        }
    }
}
