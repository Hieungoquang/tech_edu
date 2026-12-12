package com.ngoquanghieu.itlearning.practice.service;

import com.fasterxml.jackson.databind.JsonNode;
import com.fasterxml.jackson.databind.ObjectMapper;
import com.ngoquanghieu.itlearning.practice.entity.Question;
import org.apache.poi.ss.usermodel.*;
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
            StringBuilder formattedPdf = new StringBuilder();
            org.apache.pdfbox.text.PDFTextStripper stripper = new org.apache.pdfbox.text.PDFTextStripper() {
                @Override
                protected void writeString(String text, List<org.apache.pdfbox.text.TextPosition> textPositions) throws java.io.IOException {
                    if (text != null && !text.isEmpty()) {
                        int total = 0;
                        int bold = 0;
                        if (textPositions != null) {
                            for (org.apache.pdfbox.text.TextPosition tp : textPositions) {
                                String u = tp.getUnicode();
                                if (u == null || u.isBlank()) continue;
                                total++;
                                String fn = tp.getFont() != null && tp.getFont().getName() != null
                                        ? tp.getFont().getName().toLowerCase() : "";
                                if (fn.contains("bold") || fn.contains("-bd") || fn.contains("black") || fn.contains("heavy")) {
                                    bold++;
                                }
                            }
                        }
                        if (total > 0 && bold >= total * 0.6 && text.trim().matches("(?i)^[\\*\\s]*[A-D][\\.\\):\\-\\s].*")) {
                            formattedPdf.append(MARKER_BOLD).append(text);
                        } else {
                            formattedPdf.append(text);
                        }
                    }
                    super.writeString(text, textPositions);
                }

                @Override
                protected void writeLineSeparator() throws java.io.IOException {
                    formattedPdf.append("\n");
                    super.writeLineSeparator();
                }
            };
            stripper.getText(document);
            String text = formattedPdf.toString();
            if (text != null && !text.trim().isEmpty()) {
                return parseBatchQuestionText(text, examId);
            }
        } catch (Exception e) {
            System.err.println("[QuizFileParserService] PDF parse error: " + e.getMessage());
        }
        return new ArrayList<>();
    }

    private static final String MARKER_STRONG = "__DOCX_MARK_STRONG__";
    private static final String MARKER_BOLD = "__DOCX_MARK_BOLD__";

    public List<Question> parseDocx(byte[] fileBytes, Long examId) {
        StringBuilder sb = new StringBuilder();
        try (InputStream is = new ByteArrayInputStream(fileBytes);
             XWPFDocument doc = new XWPFDocument(is)) {

            // 1. Extract Paragraphs (preserving bold / red / underline / highlight hints on options)
            for (XWPFParagraph p : doc.getParagraphs()) {
                appendFormattedParagraph(sb, p);
            }
            // 2. Extract Tables
            for (XWPFTable table : doc.getTables()) {
                for (XWPFTableRow row : table.getRows()) {
                    for (XWPFTableCell cell : row.getTableCells()) {
                        for (XWPFParagraph p : cell.getParagraphs()) {
                            appendFormattedParagraph(sb, p);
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

    private record RunSpan(int start, int end, boolean strong, boolean bold) {}

    private static final Pattern INLINE_OPT_PATTERN = Pattern.compile(
            "(?i)(?:^|\\s{2,}|\\t)(?:[\\*]?[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*)([A-D])\\s*\\*?[\\.\\):\\-]\\s*"
    );

    private void appendFormattedParagraph(StringBuilder sb, XWPFParagraph p) {
        List<RunSpan> spans = new ArrayList<>();
        StringBuilder raw = new StringBuilder();
        for (XWPFRun run : p.getRuns()) {
            String rt = run.text();
            if (rt == null || rt.isEmpty()) continue;
            int start = raw.length();
            raw.append(rt);
            int end = raw.length();
            boolean strong = isHighlightColor(run.getColor())
                    || (run.getUnderline() != null && run.getUnderline() != UnderlinePatterns.NONE)
                    || run.isHighlighted();
            boolean bold = run.isBold();
            spans.add(new RunSpan(start, end, strong, bold));
        }

        String fullText = raw.toString();
        if (fullText.trim().isEmpty()) {
            String fallback = p.getText();
            if (fallback != null && !fallback.trim().isEmpty()) {
                sb.append(fallback.trim()).append("\n");
            }
            return;
        }

        // Find all option boundaries within this paragraph (handles both 1-option-per-line and inline A. ... B. ... C. ... D. ...)
        List<int[]> optRanges = new ArrayList<>(); // [optStart, contentStart]
        Matcher m = INLINE_OPT_PATTERN.matcher(fullText);
        while (m.find()) {
            int optStart = m.start();
            // Skip leading whitespace before option letter
            while (optStart < m.end() && Character.isWhitespace(fullText.charAt(optStart))) {
                optStart++;
            }
            optRanges.add(new int[]{optStart, m.end()});
        }

        if (optRanges.isEmpty()) {
            sb.append(fullText.trim()).append("\n");
            return;
        }

        // Emit any question text preceding the first option
        if (optRanges.get(0)[0] > 0) {
            String before = fullText.substring(0, optRanges.get(0)[0]).trim();
            if (!before.isEmpty()) {
                sb.append(before).append("\n");
            }
        }

        // Emit each option separately with formatting checked ONLY on that option's own runs
        for (int i = 0; i < optRanges.size(); i++) {
            int optStart = optRanges.get(i)[0];
            int contentStart = optRanges.get(i)[1];
            int optEnd = (i + 1 < optRanges.size()) ? optRanges.get(i + 1)[0] : fullText.length();
            String seg = fullText.substring(optStart, optEnd).trim();
            if (seg.isEmpty()) continue;

            boolean hasStrongMark = false;
            int contentChars = 0;
            int boldContentChars = 0;

            for (RunSpan rs : spans) {
                if (rs.end() <= optStart || rs.start() >= optEnd) continue;
                int ovStart = Math.max(rs.start(), optStart);
                int ovEnd = Math.min(rs.end(), optEnd);
                String piece = fullText.substring(ovStart, ovEnd).trim();
                if (piece.isEmpty()) continue;

                if (rs.strong()) {
                    hasStrongMark = true;
                }

                // For bold, measure only the option's content (after "A. ") so bolded labels "A." don't cause false positives
                int cStart = Math.max(rs.start(), contentStart);
                int cEnd = Math.min(rs.end(), optEnd);
                if (cEnd > cStart) {
                    String cPiece = fullText.substring(cStart, cEnd).replaceAll("\\s+", "");
                    int len = cPiece.length();
                    if (len > 0) {
                        contentChars += len;
                        if (rs.bold()) {
                            boldContentChars += len;
                        }
                    }
                }
            }

            boolean hasBoldMark = contentChars > 0 && boldContentChars >= Math.ceil(contentChars * 0.6);
            if (hasStrongMark) {
                sb.append(MARKER_STRONG);
            } else if (hasBoldMark) {
                sb.append(MARKER_BOLD);
            }
            sb.append(seg).append("\n");
        }
    }

    private boolean isHighlightColor(String hex) {
        if (hex == null || hex.length() != 6) return false;
        if ("000000".equalsIgnoreCase(hex) || "111111".equalsIgnoreCase(hex) || "222222".equalsIgnoreCase(hex)) {
            return false;
        }
        try {
            int r = Integer.parseInt(hex.substring(0, 2), 16);
            int g = Integer.parseInt(hex.substring(2, 4), 16);
            int b = Integer.parseInt(hex.substring(4, 6), 16);
            // Red, Blue, Green, Orange or any distinctly non-gray color
            int max = Math.max(r, Math.max(g, b));
            int min = Math.min(r, Math.min(g, b));
            return (max - min) >= 60;
        } catch (NumberFormatException e) {
            return false;
        }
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
             Workbook workbook = WorkbookFactory.create(is)) {
            Sheet sheet = workbook.getSheetAt(0);
            Iterator<Row> rowIterator = sheet.iterator();

            int colQ = 0, colA = 1, colB = 2, colC = 3, colD = 4, colAns = 5, colExp = 6;

            int rowNum = 0;
            while (rowIterator.hasNext()) {
                Row row = rowIterator.next();
                rowNum++;

                if (rowNum == 1) {
                    int foundHeaders = 0;
                    int tQ = -1, tA = -1, tB = -1, tC = -1, tD = -1, tAns = -1, tExp = -1;
                    int maxCol = Math.min(row.getLastCellNum(), 20);
                    for (int c = 0; c < maxCol; c++) {
                        String val = getCellValueAsString(row.getCell(c)).toLowerCase().trim();
                        if (val.isEmpty()) continue;
                        if (val.contains("nội dung") || val.contains("câu hỏi") || val.contains("question")) {
                            tQ = c; foundHeaders++;
                        } else if (val.equals("a") || val.startsWith("a ") || val.startsWith("a.") || val.contains("đáp án a") || val.contains("phương án a") || val.contains("lựa chọn a") || val.equals("option a")) {
                            tA = c; foundHeaders++;
                        } else if (val.equals("b") || val.startsWith("b ") || val.startsWith("b.") || val.contains("đáp án b") || val.contains("phương án b") || val.contains("lựa chọn b") || val.equals("option b")) {
                            tB = c; foundHeaders++;
                        } else if (val.equals("c") || val.startsWith("c ") || val.startsWith("c.") || val.contains("đáp án c") || val.contains("phương án c") || val.contains("lựa chọn c") || val.equals("option c")) {
                            tC = c; foundHeaders++;
                        } else if (val.equals("d") || val.startsWith("d ") || val.startsWith("d.") || val.contains("đáp án d") || val.contains("phương án d") || val.contains("lựa chọn d") || val.equals("option d")) {
                            tD = c; foundHeaders++;
                        } else if (val.contains("đáp án đúng") || val.equals("đáp án") || val.startsWith("đáp án") || val.equals("key") || val.contains("answer") || val.contains("correct")) {
                            tAns = c; foundHeaders++;
                        } else if (val.contains("giải thích") || val.contains("lời giải") || val.contains("explanation")) {
                            tExp = c;
                        }
                    }
                    if (foundHeaders >= 2 && tQ >= 0) {
                        colQ = tQ;
                        colA = tA >= 0 ? tA : colQ + 1;
                        colB = tB >= 0 ? tB : colA + 1;
                        colC = tC >= 0 ? tC : colB + 1;
                        colD = tD >= 0 ? tD : colC + 1;
                        colAns = tAns >= 0 ? tAns : colD + 1;
                        colExp = tExp >= 0 ? tExp : colAns + 1;
                        continue;
                    }
                    String firstCell = getCellValueAsString(row.getCell(0)).toLowerCase().trim();
                    if (firstCell.equals("stt") || firstCell.equals("no") || firstCell.equals("#")) {
                        colQ = 1; colA = 2; colB = 3; colC = 4; colD = 5; colAns = 6; colExp = 9;
                        continue;
                    }
                    if (firstCell.matches("^\\d+$") && !getCellValueAsString(row.getCell(1)).trim().isEmpty()) {
                        colQ = 1; colA = 2; colB = 3; colC = 4; colD = 5; colAns = 6; colExp = 9;
                    } else if (firstCell.contains("câu hỏi") || firstCell.contains("nội dung") || firstCell.contains("question")) {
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

                    String normalized = normalizeAnswerLetter(ans, optA, optB, optC, optD);
                    q.setCorrectAnswer(normalized != null ? normalized : "A");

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
                String cleanLine = line.replace("\uFEFF", "").trim();
                if (cleanLine.isEmpty()) continue;
                String[] parts = cleanLine.split(",(?=(?:[^\"]*\"[^\"]*\")*[^\"]*$)|;|\t");
                for (int i = 0; i < parts.length; i++) {
                    parts[i] = parts[i].trim().replaceAll("^\"|\"$", "").trim();
                }
                if (lineNum == 1) {
                    String p0 = parts[0].toLowerCase();
                    if (p0.contains("stt") || p0.contains("câu") || p0.contains("nội dung") || p0.contains("question")) {
                        continue;
                    }
                }

                int offset = (parts.length >= 7 && parts[0].matches("^\\d+$")) ? 1 : 0;
                if (parts.length >= offset + 3) {
                    Question q = new Question();
                    q.setQuizId(examId);
                    q.setQuestionText(cleanQuestionText(parts[offset]));
                    String optA = parts.length > offset + 1 ? parts[offset + 1] : "";
                    String optB = parts.length > offset + 2 ? parts[offset + 2] : "";
                    String optC = parts.length > offset + 3 ? parts[offset + 3] : null;
                    String optD = parts.length > offset + 4 ? parts[offset + 4] : null;
                    q.setOptionA(optA);
                    q.setOptionB(optB);
                    q.setOptionC(optC != null && !optC.isEmpty() ? optC : null);
                    q.setOptionD(optD != null && !optD.isEmpty() ? optD : null);

                    String rawAns = parts.length > offset + 5 ? parts[offset + 5] : "";
                    String normalized = normalizeAnswerLetter(rawAns, optA, optB, optC, optD);
                    q.setCorrectAnswer(normalized != null ? normalized : "A");

                    if (parts.length > offset + 6 && !parts[offset + 6].isEmpty()) {
                        q.setExplanation(parts[offset + 6]);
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

        // Parse bottom Answer Key summary table (e.g. "BẢNG ĐÁP ÁN: 1.A 2.B 3.C")
        Map<Integer, String> bottomAnswerKeyMap = parseBottomAnswerKey(cleanText);

        // Pre-process lines: flatten multi-option lines (e.g. "A. OptionA   B. OptionB")
        String[] lines = cleanText.split("\\r?\\n");
        List<String> normalizedLines = new ArrayList<>();

        for (String line : lines) {
            String l = line.trim();
            if (l.isEmpty()) continue;

            // Only split inline multi-options when separated by >= 2 spaces or tab (avoid splitting inside normal sentences)
            if (!l.startsWith(MARKER_STRONG) && !l.startsWith(MARKER_BOLD)
                    && l.matches("(?i)^[\\*\\s]*A[\\.\\):]\\s+.*(?:\\t|\\s{2,})[B-D][\\.\\):]\\s+.*")) {
                String[] optParts = l.split("(?i)(?=(?:\\t|\\s{2,})[\\*]?[A-D][\\.\\):]\\s+)");
                for (String part : optParts) {
                    if (!part.trim().isEmpty()) {
                        normalizedLines.add(part.trim());
                    }
                }
            } else {
                normalizedLines.add(l);
            }
        }

        // Reassemble with explicit question split marker & topic heading markers
        StringBuilder reassembled = new StringBuilder();
        Pattern topicHeadingPattern = Pattern.compile(
                "(?i)^(?:(?:chủ\\s*đề|chuyên\\s*đề|phần|chương|module|mô[\\s\\-]*đun|topic)(?:\\s+[0-9IVXLCDM]+)?\\s*[:\\.\\-–—]?\\s+\\S.*|(?:I|II|III|IV|V|VI|VII|VIII|IX|X|XI|XII)[\\.\\:\\)]\\s+\\S.*)$"
        );
        for (String l : normalizedLines) {
            String plain = stripDocxMarkers(l).trim();
            boolean isQuestionStart = plain.matches("(?i)^(?:câu(?:\\s*hỏi)?|bài|question|q)\\s*\\d+.*")
                    || plain.matches("(?i)^\\d+[\\.\\):\\-]+\\s*\\S.*");

            boolean isAnswerKeyHeader = plain.matches("(?i)^(?:bảng\\s*đáp\\s*án|đáp\\s*án(?:\\s*tham\\s*khảo|\\s*đề\\s*thi)?|trang\\s*\\d+)\\s*[:\\-]?$");
            boolean isOptionLine = plain.matches("(?i)^[\\*\\(]?[A-D][\\.\\):\\]]\\s+.*");
            boolean isTopicHeading = !isQuestionStart
                    && !isAnswerKeyHeader
                    && !isOptionLine
                    && plain.length() <= 140
                    && topicHeadingPattern.matcher(plain).matches();

            if (isTopicHeading) {
                reassembled.append("\n___Q_SPLIT___\n___TOPIC___:").append(plain).append("\n");
                continue;
            }
            if (isQuestionStart) {
                reassembled.append("\n___Q_SPLIT___\n");
            }
            reassembled.append(l).append("\n");
        }

        String[] blocks = reassembled.toString().split("___Q_SPLIT___");
        Pattern qNumPattern = Pattern.compile("(?i)^(?:(?:câu(?:\\s*hỏi)?|bài|question|q)\\s*)?(\\d+)\\b");
        Pattern explicitAnsPattern = Pattern.compile(
                "(?i)^(?:đáp\\s*án(?:\\s*đúng)?|dap\\s*an(?:\\s*dung)?|phương\\s*án\\s*đúng|đ/a|đ\\.á|key|correct\\s*answer|answer)\\s*(?:là)?\\s*[:\\-=]?\\s*(.*)$"
        );
        Pattern explicitTopicPattern = Pattern.compile("(?i)^(?:chủ\\s*đề|chuyên\\s*đề|topic)\\s*[:\\-=]\\s*(.+)$");
        int validSeqIndex = 0;
        String currentTopic = null;

        for (String block : blocks) {
            String trimmedBlock = block.trim();
            if (trimmedBlock.isEmpty()) continue;

            if (trimmedBlock.startsWith("___TOPIC___:")) {
                String topicLine = trimmedBlock.substring("___TOPIC___:".length()).split("\\r?\\n")[0].trim();
                if (!topicLine.isEmpty()) {
                    currentTopic = topicLine.length() > 150 ? topicLine.substring(0, 150) : topicLine;
                }
                continue;
            }

            Question q = new Question();
            q.setQuizId(examId);
            q.setType("MULTIPLE_CHOICE");
            q.setDifficulty(1);
            q.setPoints(1);
            q.setCategory(currentTopic != null ? currentTopic : "Tổng hợp");

            String[] bLines = trimmedBlock.split("\\r?\\n");
            StringBuilder textSb = new StringBuilder();
            String detectedAnsFromStar = null;
            String detectedAnsFromStrongMark = null;
            List<String> boldOptions = new ArrayList<>();
            String explicitAnsRaw = null;
            Integer parsedQuestionNum = null;

            for (String rawLine : bLines) {
                String lineWithMark = rawLine.trim();
                if (lineWithMark.isEmpty()) continue;

                boolean hasStrongMark = lineWithMark.startsWith(MARKER_STRONG);
                boolean hasBoldMark = lineWithMark.startsWith(MARKER_BOLD);
                String l = stripDocxMarkers(lineWithMark).trim();
                if (l.isEmpty()) continue;

                Matcher topicMatcher = explicitTopicPattern.matcher(l);
                if (topicMatcher.matches()) {
                    String t = topicMatcher.group(1).trim();
                    if (!t.isEmpty()) {
                        q.setCategory(t.length() > 150 ? t.substring(0, 150) : t);
                    }
                    continue;
                }
                String lower = l.toLowerCase();

                if (parsedQuestionNum == null) {
                    Matcher nm = qNumPattern.matcher(l);
                    if (nm.find()) {
                        try {
                            parsedQuestionNum = Integer.parseInt(nm.group(1));
                        } catch (NumberFormatException ignored) {}
                    }
                }

                // 1. Check Explicit Answer Key tags (including "Đáp án đúng: B", "Đáp án: B", "Key: C", etc.)
                Matcher ansMatcher = explicitAnsPattern.matcher(l);
                if (ansMatcher.matches()) {
                    String captured = ansMatcher.group(1).trim();
                    if (!captured.isEmpty()) {
                        explicitAnsRaw = captured;
                    }
                }
                // 2. Check Explanation tags
                else if (lower.startsWith("giải thích:") || lower.startsWith("lời giải:") || lower.startsWith("giai thich:") || lower.startsWith("explanation:")) {
                    String exp = l.replaceAll("(?i)^(giải thích|lời giải|giai thich|explanation)\\s*:\\s*", "").trim();
                    q.setExplanation(exp);
                }
                // 3. Check Options A, B, C, D
                else if (matchesOptionLine(l, 'A')) {
                    if (isStarMarkedOption(l, 'A')) detectedAnsFromStar = "A";
                    if (hasStrongMark) detectedAnsFromStrongMark = "A";
                    if (hasBoldMark) boldOptions.add("A");
                    q.setOptionA(cleanOptionText(l, "A"));
                } else if (matchesOptionLine(l, 'B')) {
                    if (isStarMarkedOption(l, 'B')) detectedAnsFromStar = "B";
                    if (hasStrongMark) detectedAnsFromStrongMark = "B";
                    if (hasBoldMark) boldOptions.add("B");
                    q.setOptionB(cleanOptionText(l, "B"));
                } else if (matchesOptionLine(l, 'C')) {
                    if (isStarMarkedOption(l, 'C')) detectedAnsFromStar = "C";
                    if (hasStrongMark) detectedAnsFromStrongMark = "C";
                    if (hasBoldMark) boldOptions.add("C");
                    q.setOptionC(cleanOptionText(l, "C"));
                } else if (matchesOptionLine(l, 'D')) {
                    if (isStarMarkedOption(l, 'D')) detectedAnsFromStar = "D";
                    if (hasStrongMark) detectedAnsFromStrongMark = "D";
                    if (hasBoldMark) boldOptions.add("D");
                    q.setOptionD(cleanOptionText(l, "D"));
                }
                // 4. Question title lines
                else {
                    if (q.getOptionA() == null && explicitAnsRaw == null) {
                        if (textSb.length() > 0) textSb.append(" ");
                        textSb.append(l);
                    }
                }
            }

            q.setQuestionText(cleanQuestionText(textSb.toString()));

            // Accept question only if it has text and at least 2 options (A & B)
            if (q.getQuestionText().isEmpty() || q.getOptionA() == null || q.getOptionB() == null) {
                continue;
            }

            validSeqIndex++;

            // Resolve explicit answer (can match A/B/C/D, 1-4, or option text)
            String explicitAns = normalizeAnswerLetter(
                    explicitAnsRaw, q.getOptionA(), q.getOptionB(), q.getOptionC(), q.getOptionD()
            );
            String uniqueBoldAns = (boldOptions.size() == 1) ? boldOptions.get(0) : null;
            int lookupKey = (parsedQuestionNum != null) ? parsedQuestionNum : validSeqIndex;

            // Priority: Explicit Tag > Star/Bracket Marker > Docx Red/Underline/Highlight > Unique Docx Bold > Bottom Key Map > Default 'A'
            if (explicitAns != null) {
                q.setCorrectAnswer(explicitAns);
            } else if (detectedAnsFromStar != null) {
                q.setCorrectAnswer(detectedAnsFromStar);
            } else if (detectedAnsFromStrongMark != null) {
                q.setCorrectAnswer(detectedAnsFromStrongMark);
            } else if (uniqueBoldAns != null) {
                q.setCorrectAnswer(uniqueBoldAns);
            } else if (bottomAnswerKeyMap.containsKey(lookupKey)) {
                q.setCorrectAnswer(bottomAnswerKeyMap.get(lookupKey));
            } else if (bottomAnswerKeyMap.containsKey(validSeqIndex)) {
                q.setCorrectAnswer(bottomAnswerKeyMap.get(validSeqIndex));
            } else {
                q.setCorrectAnswer("A");
            }

            list.add(q);
        }

        return list;
    }

    private String stripDocxMarkers(String s) {
        if (s == null) return "";
        return s.replace(MARKER_STRONG, "").replace(MARKER_BOLD, "");
    }

    private boolean matchesOptionLine(String l, char letter) {
        return l.matches("(?i)^[\\*\\s]*[\\[\\(]?[xX\\*]?[\\]\\)]?\\s*" + letter + "\\s*\\*?[\\.\\):\\-]\\s*.*");
    }

    private boolean isStarMarkedOption(String l, char letter) {
        String trimmed = l.trim();
        return trimmed.startsWith("*")
                || trimmed.endsWith("*")
                || trimmed.matches("(?i)^[\\[\\(][xX\\*][\\]\\)].*")
                || trimmed.matches("(?i)^" + letter + "\\s*\\*.*");
    }

    public String normalizeAnswerLetter(String rawAns, String optA, String optB, String optC, String optD) {
        if (rawAns == null || rawAns.isBlank()) return null;
        String cleaned = rawAns.trim();
        cleaned = cleaned.replaceAll(
                "(?i)^(đáp\\s*án(?:\\s*đúng)?|dap\\s*an(?:\\s*dung)?|phương\\s*án(?:\\s*đúng)?|lựa\\s*chọn|correct\\s*answer|answer|key|đ/a|đ\\.á)\\s*(?:là)?\\s*[:\\-=]?\\s*",
                ""
        ).trim();
        if (cleaned.isEmpty()) return null;

        if (cleaned.equals("1")) return "A";
        if (cleaned.equals("2")) return "B";
        if (cleaned.equals("3")) return "C";
        if (cleaned.equals("4")) return "D";

        if (optA != null && !optA.isBlank() && cleaned.equalsIgnoreCase(optA.trim())) return "A";
        if (optB != null && !optB.isBlank() && cleaned.equalsIgnoreCase(optB.trim())) return "B";
        if (optC != null && !optC.isBlank() && cleaned.equalsIgnoreCase(optC.trim())) return "C";
        if (optD != null && !optD.isBlank() && cleaned.equalsIgnoreCase(optD.trim())) return "D";

        Matcher m = Pattern.compile("(?i)^([A-D])(?:\\b|[\\.\\):\\-\\s]|$)").matcher(cleaned);
        if (m.find()) {
            return m.group(1).toUpperCase();
        }
        return null;
    }

    private Map<Integer, String> parseBottomAnswerKey(String text) {
        Map<Integer, String> map = new HashMap<>();
        if (text == null) return map;

        String clean = stripDocxMarkers(text);
        // Prefer scanning from an explicit "BẢNG ĐÁP ÁN" / "ĐÁP ÁN" section near the end of the document
        Matcher sectionMatcher = Pattern.compile("(?im)^\\s*(?:bảng\\s*đáp\\s*án|đáp\\s*án\\s*tham\\s*khảo|đáp\\s*án\\s*đề\\s*thi|đáp\\s*án)\\s*[:\\-]?\\s*$").matcher(clean);
        int startIdx = -1;
        while (sectionMatcher.find()) {
            startIdx = sectionMatcher.end();
        }

        if (startIdx >= 0) {
            String keySection = clean.substring(startIdx);
            Pattern pattern = Pattern.compile("(?i)(?:^|\\s|[,;|])(?:câu\\s*)?(\\d+)\\s*[\\.\\:\\-\\)]\\s*([A-D])(?=$|\\s|[,;|\\.])");
            Matcher matcher = pattern.matcher(keySection);
            while (matcher.find()) {
                try {
                    int qNum = Integer.parseInt(matcher.group(1));
                    String ans = matcher.group(2).toUpperCase();
                    map.put(qNum, ans);
                } catch (Exception ignored) {}
            }
        } else {
            // Fallback: only match lines that look exclusively like compact answer-key rows (e.g. "1.A  2.B  3.C")
            for (String line : clean.split("\\r?\\n")) {
                String l = line.trim();
                if (l.matches("(?i)^(?:(?:câu\\s*)?\\d+\\s*[\\.\\:\\-\\)]\\s*[A-D](?:\\s+|[,;|]\\s*)*){2,}$")) {
                    Matcher matcher = Pattern.compile("(?i)(\\d+)\\s*[\\.\\:\\-\\)]\\s*([A-D])").matcher(l);
                    while (matcher.find()) {
                        try {
                            map.put(Integer.parseInt(matcher.group(1)), matcher.group(2).toUpperCase());
                        } catch (Exception ignored) {}
                    }
                }
            }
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
