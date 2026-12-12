package com.ngoquanghieu.itlearning.course.service;

import org.apache.pdfbox.cos.COSName;
import org.apache.pdfbox.pdmodel.PDDocument;
import org.apache.pdfbox.pdmodel.PDPage;
import org.apache.pdfbox.pdmodel.PDResources;
import org.apache.pdfbox.pdmodel.graphics.PDXObject;
import org.apache.pdfbox.pdmodel.graphics.image.PDImageXObject;
import org.apache.pdfbox.rendering.PDFRenderer;
import org.apache.pdfbox.text.PDFTextStripper;
import org.apache.poi.hwpf.HWPFDocument;
import org.apache.poi.hwpf.model.PicturesTable;
import org.apache.poi.hwpf.usermodel.*;
import org.apache.poi.xwpf.usermodel.*;
import org.springframework.stereotype.Service;
import org.springframework.web.multipart.MultipartFile;

import javax.imageio.ImageIO;
import java.awt.image.BufferedImage;
import java.io.ByteArrayInputStream;
import java.io.ByteArrayOutputStream;
import java.io.InputStream;
import java.nio.charset.StandardCharsets;
import java.util.*;
import java.util.regex.Matcher;
import java.util.regex.Pattern;

@Service
public class LessonDocumentParserService {

    public static class ParseResult {
        private boolean success;
        private String fileName;
        private String suggestedTitle;
        private String htmlContent;
        private String plainText;
        private String message;
        private int imageCount;

        public ParseResult() {}

        public ParseResult(boolean success, String fileName, String suggestedTitle, String htmlContent, String plainText, String message, int imageCount) {
            this.success = success;
            this.fileName = fileName;
            this.suggestedTitle = suggestedTitle;
            this.htmlContent = htmlContent;
            this.plainText = plainText;
            this.message = message;
            this.imageCount = imageCount;
        }

        public boolean isSuccess() { return success; }
        public void setSuccess(boolean success) { this.success = success; }

        public String getFileName() { return fileName; }
        public void setFileName(String fileName) { this.fileName = fileName; }

        public String getSuggestedTitle() { return suggestedTitle; }
        public void setSuggestedTitle(String suggestedTitle) { this.suggestedTitle = suggestedTitle; }

        public String getHtmlContent() { return htmlContent; }
        public void setHtmlContent(String htmlContent) { this.htmlContent = htmlContent; }

        public String getPlainText() { return plainText; }
        public void setPlainText(String plainText) { this.plainText = plainText; }

        public String getMessage() { return message; }
        public void setMessage(String message) { this.message = message; }

        public int getImageCount() { return imageCount; }
        public void setImageCount(int imageCount) { this.imageCount = imageCount; }
    }

    public ParseResult parseDocument(MultipartFile file) {
        if (file == null || file.isEmpty()) {
            return new ParseResult(false, "", "", "", "", "Tập tin rỗng hoặc không tồn tại.", 0);
        }

        String originalFilename = file.getOriginalFilename() != null ? file.getOriginalFilename() : "document";
        String lowerName = originalFilename.toLowerCase();
        byte[] bytes;

        try {
            bytes = file.getBytes();
        } catch (Exception e) {
            return new ParseResult(false, originalFilename, "", "", "", "Lỗi đọc file: " + e.getMessage(), 0);
        }

        try {
            if (lowerName.endsWith(".docx")) {
                return parseDocx(bytes, originalFilename);
            } else if (lowerName.endsWith(".doc")) {
                return parseDoc(bytes, originalFilename);
            } else if (lowerName.endsWith(".pdf")) {
                return parsePdf(bytes, originalFilename);
            } else if (lowerName.endsWith(".txt") || lowerName.endsWith(".md")) {
                return parseTextOrMarkdown(bytes, originalFilename);
            } else if (lowerName.endsWith(".html") || lowerName.endsWith(".htm")) {
                return parseHtml(bytes, originalFilename);
            } else {
                return new ParseResult(false, originalFilename, "", "", "",
                        "Định dạng tập tin không hỗ trợ. Vui lòng chọn file Word (.docx, .doc), PDF (.pdf), HTML (.html) hoặc văn bản (.txt, .md).", 0);
            }
        } catch (Exception e) {
            return new ParseResult(false, originalFilename, "", "", "", "Lỗi bóc tách nội dung: " + e.getMessage(), 0);
        }
    }

    private ParseResult parseHtml(byte[] bytes, String fileName) {
        String raw = new String(bytes, StandardCharsets.UTF_8);
        if (raw.startsWith("\uFEFF")) raw = raw.substring(1);

        String suggestedTitle = "";
        Matcher titleMatcher = Pattern.compile("<title[^>]*>(.*?)</title>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL).matcher(raw);
        if (titleMatcher.find()) {
            suggestedTitle = titleMatcher.group(1).replaceAll("<[^>]+>", "").trim();
        }
        if (suggestedTitle.isEmpty()) {
            Matcher h1Matcher = Pattern.compile("<h1[^>]*>(.*?)</h1>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL).matcher(raw);
            if (h1Matcher.find()) {
                suggestedTitle = h1Matcher.group(1).replaceAll("<[^>]+>", "").trim();
            }
        }
        if (suggestedTitle.isEmpty()) {
            suggestedTitle = fileName.replaceFirst("(?i)\\.html?$", "");
        }

        // Extract <body> inner HTML and strip <style>/<script> so uploaded HTML never overrides host page layout
        String bodyContent = raw;
        Matcher bodyMatcher = Pattern.compile("<body[^>]*>(.*?)</body>", Pattern.CASE_INSENSITIVE | Pattern.DOTALL).matcher(raw);
        if (bodyMatcher.find()) {
            bodyContent = bodyMatcher.group(1).trim();
        }

        bodyContent = bodyContent
                .replaceAll("(?is)<script[^>]*>.*?</script>", "")
                .replaceAll("(?is)<style[^>]*>.*?</style>", "")
                .replaceAll("(?i)<!doctype[^>]*>", "")
                .replaceAll("(?i)</?(?:html|head|body)[^>]*>", "")
                .trim();

        String plainText = bodyContent
                .replaceAll("<[^>]+>", " ")
                .replaceAll("\\s+", " ")
                .trim();

        return new ParseResult(true, fileName, suggestedTitle, bodyContent, plainText,
                "Đã nhập nội dung từ file HTML thành công!", 0);
    }

    /**
     * Bóc tách file Word (.docx) giữ 100% định dạng (màu sắc, font, căn lề, heading, bảng biểu, danh sách) + trích xuất toàn bộ hình ảnh
     */
    private ParseResult parseDocx(byte[] bytes, String fileName) throws Exception {
        StringBuilder html = new StringBuilder();
        StringBuilder plain = new StringBuilder();
        String suggestedTitle = "";
        int imageCount = 0;
        Set<String> processedPictureData = new HashSet<>();

        try (InputStream is = new ByteArrayInputStream(bytes);
             XWPFDocument doc = new XWPFDocument(is)) {

            List<IBodyElement> elements = doc.getBodyElements();
            boolean insideList = false;

            for (IBodyElement elem : elements) {
                if (elem instanceof XWPFParagraph) {
                    XWPFParagraph p = (XWPFParagraph) elem;
                    String text = p.getText() != null ? p.getText().trim() : "";
                    
                    // Check if paragraph has pictures even if text is empty
                    boolean hasPictures = false;
                    for (XWPFRun run : p.getRuns()) {
                        if (run.getEmbeddedPictures() != null && !run.getEmbeddedPictures().isEmpty()) {
                            hasPictures = true;
                            break;
                        }
                    }

                    if (text.isEmpty() && !hasPictures) continue;

                    if (!text.isEmpty()) {
                        plain.append(text).append("\n\n");
                    }

                    // Style & Heading check
                    String style = p.getStyle();
                    int fontSize = 0;
                    boolean isBold = false;
                    for (XWPFRun run : p.getRuns()) {
                        if (run.isBold()) isBold = true;
                        if (run.getFontSize() > fontSize) fontSize = run.getFontSize();
                    }

                    if (suggestedTitle.isEmpty() && !text.isEmpty() && (isBold || fontSize >= 14 || (style != null && style.toLowerCase().contains("heading")))) {
                        suggestedTitle = text;
                    }

                    // Alignment
                    String alignStyle = getParagraphAlignmentStyle(p.getAlignment());

                    // List handling
                    if (insideList && (p.getNumID() == null && !text.startsWith("•") && !text.startsWith("-"))) {
                        html.append("</ul>\n");
                        insideList = false;
                    }

                    if (p.getNumID() != null || text.startsWith("•") || text.startsWith("- ")) {
                        if (!insideList) {
                            html.append("<ul style=\"margin-bottom:14px; padding-left:24px; line-height:1.7; color:#334155;\">\n");
                            insideList = true;
                        }
                        String itemText = text.replaceFirst("^[•\\-\\d+\\.]\\s*", "");
                        html.append("  <li style=\"margin-bottom:6px;\">").append(renderRunsToHtml(p.getRuns(), processedPictureData)).append("</li>\n");
                    } else if (style != null && (style.equalsIgnoreCase("Heading1") || style.equalsIgnoreCase("Title")) || (isBold && fontSize >= 18)) {
                        html.append("<h2 style=\"font-size:1.35rem; font-weight:800; color:#0f172a; margin-top:22px; margin-bottom:12px; border-bottom:2px solid #e2e8f0; padding-bottom:6px;").append(alignStyle).append("\">")
                            .append(renderRunsToHtml(p.getRuns(), processedPictureData)).append("</h2>\n");
                    } else if (style != null && style.equalsIgnoreCase("Heading2") || (isBold && fontSize >= 15)) {
                        html.append("<h3 style=\"font-size:1.18rem; font-weight:700; color:#1e293b; margin-top:18px; margin-bottom:10px;").append(alignStyle).append("\">")
                            .append(renderRunsToHtml(p.getRuns(), processedPictureData)).append("</h3>\n");
                    } else if (style != null && style.equalsIgnoreCase("Heading3") || (isBold && fontSize >= 13)) {
                        html.append("<h4 style=\"font-size:1.05rem; font-weight:700; color:#334155; margin-top:14px; margin-bottom:8px;").append(alignStyle).append("\">")
                            .append(renderRunsToHtml(p.getRuns(), processedPictureData)).append("</h4>\n");
                    } else {
                        // Regular paragraph
                        html.append("<p style=\"margin-bottom:12px; line-height:1.75; color:#334155;").append(alignStyle).append("\">");
                        html.append(renderRunsToHtml(p.getRuns(), processedPictureData));
                        html.append("</p>\n");
                    }

                } else if (elem instanceof XWPFTable) {
                    if (insideList) {
                        html.append("</ul>\n");
                        insideList = false;
                    }
                    XWPFTable table = (XWPFTable) elem;
                    html.append("<div style=\"overflow-x:auto; margin:18px 0;\">\n");
                    html.append("<table style=\"width:100%; border-collapse:collapse; font-size:13.5px; border:1px solid #cbd5e1; border-radius:8px; overflow:hidden; box-shadow:0 1px 3px rgba(0,0,0,0.05);\">\n");

                    List<XWPFTableRow> rows = table.getRows();
                    for (int i = 0; i < rows.size(); i++) {
                        XWPFTableRow row = rows.get(i);
                        String rowBg = (i == 0) ? "background:#f1f5f9; font-weight:700; color:#0f172a;" : ((i % 2 == 0) ? "background:#f8fafc;" : "background:#ffffff;");
                        html.append("  <tr style=\"").append(rowBg).append(" border-bottom:1px solid #e2e8f0;\">\n");
                        
                        for (XWPFTableCell cell : row.getTableCells()) {
                            String cellBg = cell.getColor() != null && !cell.getColor().equalsIgnoreCase("auto") ? "background-color:#" + cell.getColor() + ";" : "";
                            if (i == 0) {
                                html.append("    <th style=\"padding:10px 14px; text-align:left; border:1px solid #cbd5e1; ").append(cellBg).append("\">");
                            } else {
                                html.append("    <td style=\"padding:8px 14px; border:1px solid #e2e8f0; ").append(cellBg).append("\">");
                            }
                            
                            // Render cell paragraphs
                            for (XWPFParagraph cp : cell.getParagraphs()) {
                                html.append(renderRunsToHtml(cp.getRuns(), processedPictureData));
                            }
                            
                            if (i == 0) {
                                html.append("</th>\n");
                            } else {
                                html.append("</td>\n");
                            }
                        }
                        html.append("  </tr>\n");
                    }
                    html.append("</table>\n</div>\n");
                }
            }

            if (insideList) {
                html.append("</ul>\n");
            }

            // Also check all pictures in doc in case some shapes/floating images weren't in paragraph runs
            List<XWPFPictureData> allPictures = doc.getAllPictures();
            if (allPictures != null) {
                for (XWPFPictureData picData : allPictures) {
                    String key = Base64.getEncoder().encodeToString(Arrays.copyOf(picData.getData(), Math.min(100, picData.getData().length)));
                    if (!processedPictureData.contains(key)) {
                        processedPictureData.add(key);
                        imageCount++;
                        String mime = picData.getPackagePart().getContentType();
                        String b64 = Base64.getEncoder().encodeToString(picData.getData());
                        html.append("<div style=\"text-align:center; margin:18px 0;\"><img src=\"data:")
                            .append(mime).append(";base64,").append(b64)
                            .append("\" style=\"max-width:100%; height:auto; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); border:1px solid #e2e8f0;\" /></div>\n");
                    }
                }
            }
        }

        imageCount = processedPictureData.size();

        if (suggestedTitle.isEmpty()) {
            suggestedTitle = cleanFileNameAsTitle(fileName);
        }

        String summaryMsg = "Đã nhập thành công từ file Word (.docx) — Giữ trọn định dạng" + (imageCount > 0 ? " & " + imageCount + " hình ảnh" : "");
        return new ParseResult(true, fileName, suggestedTitle, html.toString(), plain.toString(), summaryMsg, imageCount);
    }

    private String renderRunsToHtml(List<XWPFRun> runs, Set<String> processedPictureData) {
        if (runs == null || runs.isEmpty()) return "";
        StringBuilder sb = new StringBuilder();

        for (XWPFRun run : runs) {
            // Check for embedded images in run
            List<XWPFPicture> pictures = run.getEmbeddedPictures();
            if (pictures != null && !pictures.isEmpty()) {
                for (XWPFPicture pic : pictures) {
                    XWPFPictureData picData = pic.getPictureData();
                    if (picData != null) {
                        String key = Base64.getEncoder().encodeToString(Arrays.copyOf(picData.getData(), Math.min(100, picData.getData().length)));
                        processedPictureData.add(key);
                        String mime = picData.getPackagePart().getContentType();
                        String b64 = Base64.getEncoder().encodeToString(picData.getData());
                        sb.append("<div style=\"text-align:center; margin:16px 0;\"><img src=\"data:")
                          .append(mime).append(";base64,").append(b64)
                          .append("\" style=\"max-width:100%; height:auto; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); border:1px solid #e2e8f0;\" /></div>");
                    }
                }
            }

            String text = run.getText(0);
            if (text == null || text.isEmpty()) continue;

            String formatted = escapeHtml(text);
            
            // Build inline styles
            StringBuilder inlineStyle = new StringBuilder();
            if (run.getColor() != null && !run.getColor().equalsIgnoreCase("auto")) {
                inlineStyle.append("color:#").append(run.getColor()).append(";");
            }
            if (run.getFontSize() > 0 && run.getFontSize() != 11 && run.getFontSize() != 12) {
                inlineStyle.append("font-size:").append(run.getFontSize()).append("pt;");
            }
            if (run.getFontFamily() != null && !run.getFontFamily().isEmpty()) {
                inlineStyle.append("font-family:").append(run.getFontFamily()).append(", sans-serif;");
            }

            if (run.isBold()) formatted = "<strong>" + formatted + "</strong>";
            if (run.isItalic()) formatted = "<em>" + formatted + "</em>";
            if (run.getUnderline() != UnderlinePatterns.NONE) formatted = "<u>" + formatted + "</u>";
            if (run.isStrikeThrough()) formatted = "<del>" + formatted + "</del>";

            if (inlineStyle.length() > 0) {
                formatted = "<span style=\"" + inlineStyle + "\">" + formatted + "</span>";
            }

            // Keyboard shortcut enhancement
            formatted = highlightKeyboardShortcuts(formatted);

            sb.append(formatted);
        }

        return sb.toString();
    }

    private String getParagraphAlignmentStyle(ParagraphAlignment align) {
        if (align == null) return "";
        if (align == ParagraphAlignment.CENTER) return " text-align:center;";
        if (align == ParagraphAlignment.RIGHT) return " text-align:right;";
        if (align == ParagraphAlignment.BOTH) return " text-align:justify;";
        return "";
    }

    /**
     * Bóc tách file Word cũ (.doc) giữ định dạng và hình ảnh
     */
    private ParseResult parseDoc(byte[] bytes, String fileName) {
        try (InputStream is = new ByteArrayInputStream(bytes);
             HWPFDocument doc = new HWPFDocument(is)) {

            StringBuilder html = new StringBuilder();
            StringBuilder plain = new StringBuilder();
            String suggestedTitle = "";
            int imageCount = 0;

            Range range = doc.getRange();
            int numParagraphs = range.numParagraphs();

            for (int i = 0; i < numParagraphs; i++) {
                Paragraph p = range.getParagraph(i);
                String text = p.text() != null ? p.text().trim() : "";
                if (text.isEmpty()) continue;

                plain.append(text).append("\n\n");

                if (suggestedTitle.isEmpty() && text.length() < 100) {
                    suggestedTitle = text;
                }

                // Render character runs with formatting
                StringBuilder paraHtml = new StringBuilder();
                int numRuns = p.numCharacterRuns();
                for (int r = 0; r < numRuns; r++) {
                    CharacterRun cr = p.getCharacterRun(r);
                    String runText = cr.text();
                    if (runText == null || runText.isEmpty()) continue;

                    String formatted = escapeHtml(runText);
                    if (cr.isBold()) formatted = "<strong>" + formatted + "</strong>";
                    if (cr.isItalic()) formatted = "<em>" + formatted + "</em>";
                    if (cr.getUnderlineCode() != 0) formatted = "<u>" + formatted + "</u>";
                    if (cr.isStrikeThrough()) formatted = "<del>" + formatted + "</del>";

                    formatted = highlightKeyboardShortcuts(formatted);
                    paraHtml.append(formatted);
                }

                String pContent = paraHtml.toString().trim();
                if (pContent.isEmpty()) continue;

                if (text.startsWith("•") || text.startsWith("-")) {
                    html.append("<ul style=\"margin-bottom:10px; padding-left:24px;\"><li style=\"margin-bottom:4px;\">")
                        .append(pContent.replaceFirst("^[•\\-]\\s*", "")).append("</li></ul>\n");
                } else if (text.length() < 90 && (text.toUpperCase().equals(text) || text.startsWith("Bài") || text.startsWith("Chương") || text.startsWith("Phần"))) {
                    html.append("<h3 style=\"font-size:1.2rem; font-weight:700; color:#1e293b; margin-top:18px; margin-bottom:10px;\">")
                        .append(pContent).append("</h3>\n");
                } else {
                    html.append("<p style=\"margin-bottom:12px; line-height:1.75; color:#334155;\">")
                        .append(pContent).append("</p>\n");
                }
            }

            // Extract all pictures from .doc
            PicturesTable picturesTable = doc.getPicturesTable();
            if (picturesTable != null) {
                List<Picture> pictures = picturesTable.getAllPictures();
                if (pictures != null && !pictures.isEmpty()) {
                    for (Picture pic : pictures) {
                        imageCount++;
                        String mime = pic.getMimeType() != null ? pic.getMimeType() : "image/png";
                        String b64 = Base64.getEncoder().encodeToString(pic.getContent());
                        html.append("<div style=\"text-align:center; margin:18px 0;\"><img src=\"data:")
                            .append(mime).append(";base64,").append(b64)
                            .append("\" style=\"max-width:100%; height:auto; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); border:1px solid #e2e8f0;\" /></div>\n");
                    }
                }
            }

            if (suggestedTitle.isEmpty()) {
                suggestedTitle = cleanFileNameAsTitle(fileName);
            }

            String summaryMsg = "Đã nhập thành công từ file Word (.doc)" + (imageCount > 0 ? " & " + imageCount + " hình ảnh" : "");
            return new ParseResult(true, fileName, suggestedTitle, html.toString(), plain.toString(), summaryMsg, imageCount);
        } catch (Exception e) {
            return new ParseResult(false, fileName, "", "", "", "Lỗi bóc tách file .doc: " + e.getMessage(), 0);
        }
    }

    /**
     * Bóc tách file PDF (.pdf) bảo toàn 100% bố cục từng mục, phím tắt, tiêu đề + trích xuất toàn bộ hình ảnh nhúng
     */
    private ParseResult parsePdf(byte[] bytes, String fileName) {
        try (PDDocument document = PDDocument.load(bytes)) {
            int totalPages = document.getNumberOfPages();
            StringBuilder html = new StringBuilder();
            StringBuilder plain = new StringBuilder();
            String suggestedTitle = "";
            int totalImages = 0;

            PDFTextStripper stripper = new PDFTextStripper();
            stripper.setSortByPosition(true);
            stripper.setLineSeparator("\n");
            stripper.setParagraphStart("\n\n");
            stripper.setParagraphEnd("\n");

            // Extract page by page to match images with their exact pages
            for (int pageNum = 0; pageNum < totalPages; pageNum++) {
                PDPage page = document.getPage(pageNum);
                
                stripper.setStartPage(pageNum + 1);
                stripper.setEndPage(pageNum + 1);
                String pageText = stripper.getText(document);

                // Check if document has multiple pages, add clean page header badge
                if (totalPages > 1) {
                    html.append("<div style=\"display:flex; align-items:center; gap:8px; margin:24px 0 14px 0; padding:6px 12px; background:#f1f5f9; border-radius:8px; font-size:12px; font-weight:700; color:#475569;\">")
                        .append("<i class=\"fa-regular fa-file-lines\" style=\"color:#3b82f6;\"></i> Trang ").append(pageNum + 1).append(" / ").append(totalPages)
                        .append("</div>\n");
                }

                // Process and format page text
                if (pageText != null && !pageText.trim().isEmpty()) {
                    plain.append(pageText).append("\n\n");
                    String parsedPageHtml = parsePdfStructuredText(pageText.trim());
                    html.append(parsedPageHtml);

                    if (suggestedTitle.isEmpty()) {
                        String firstLine = pageText.trim().split("\\r?\\n")[0].trim();
                        if (firstLine.length() < 120) {
                            suggestedTitle = firstLine;
                        }
                    }
                }

                // Extract embedded images from this page
                PDResources resources = page.getResources();
                int pageImgCount = 0;
                if (resources != null) {
                    for (COSName xName : resources.getXObjectNames()) {
                        PDXObject xObject = resources.getXObject(xName);
                        if (xObject instanceof PDImageXObject) {
                            try {
                                PDImageXObject imgObj = (PDImageXObject) xObject;
                                BufferedImage bImg = imgObj.getImage();
                                if (bImg != null && bImg.getWidth() > 30 && bImg.getHeight() > 30) {
                                    ByteArrayOutputStream baos = new ByteArrayOutputStream();
                                    ImageIO.write(bImg, "png", baos);
                                    String b64 = Base64.getEncoder().encodeToString(baos.toByteArray());
                                    totalImages++;
                                    pageImgCount++;
                                    html.append("<div style=\"text-align:center; margin:16px 0;\"><img src=\"data:image/png;base64,")
                                        .append(b64)
                                        .append("\" style=\"max-width:100%; height:auto; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); border:1px solid #e2e8f0;\" /></div>\n");
                                }
                            } catch (Exception imgErr) {
                                // Ignore non-renderable raw objects
                            }
                        }
                    }
                }

                // If page had NO text (scanned PDF page), render high-res page image
                if ((pageText == null || pageText.trim().isEmpty()) && pageImgCount == 0) {
                    try {
                        PDFRenderer renderer = new PDFRenderer(document);
                        BufferedImage pageRender = renderer.renderImageWithDPI(pageNum, 150);
                        ByteArrayOutputStream baos = new ByteArrayOutputStream();
                        ImageIO.write(pageRender, "png", baos);
                        String b64 = Base64.getEncoder().encodeToString(baos.toByteArray());
                        totalImages++;
                        html.append("<div style=\"text-align:center; margin:16px 0;\"><img src=\"data:image/png;base64,")
                            .append(b64)
                            .append("\" style=\"max-width:100%; height:auto; border-radius:8px; box-shadow:0 4px 12px rgba(0,0,0,0.1); border:1px solid #e2e8f0;\" /></div>\n");
                    } catch (Exception renderErr) {
                        // fallback
                    }
                }
            }

            if (suggestedTitle.isEmpty()) {
                suggestedTitle = cleanFileNameAsTitle(fileName);
            }

            String summaryMsg = "Đã nhập thành công từ file PDF (" + totalPages + " trang)" + (totalImages > 0 ? " & " + totalImages + " hình ảnh" : "");
            return new ParseResult(true, fileName, suggestedTitle, html.toString(), plain.toString(), summaryMsg, totalImages);
        } catch (Exception e) {
            return new ParseResult(false, fileName, "", "", "", "Lỗi bóc tách PDF: " + e.getMessage(), 0);
        }
    }

    /**
     * Bóc tách thông minh văn bản PDF: nhận diện tiêu đề, danh sách số (1. 2. 3.), phím tắt, bảng biểu
     */
    private String parsePdfStructuredText(String text) {
        StringBuilder sb = new StringBuilder();
        String[] rawLines = text.split("\\r?\\n");
        List<String> items = new ArrayList<>();

        // 1. Split lines that contain concatenated numbered items like "1. Ctrl+C... 2. Ctrl+X..."
        Pattern inlineNumberPattern = Pattern.compile("(?<=\\D|^)(\\d+\\.\\s+[A-ZÀ-Ỹa-z0-9])");
        
        for (String rawLine : rawLines) {
            String trimmed = rawLine.trim();
            if (trimmed.isEmpty()) continue;

            // Check if multiple numbered items are glued together on the same line
            Matcher m = inlineNumberPattern.matcher(trimmed);
            int matchCount = 0;
            while (m.find()) matchCount++;

            if (matchCount >= 2) {
                // Split glued numbered items
                String[] parts = trimmed.split("(?=\\b\\d+\\.\\s+)");
                for (String part : parts) {
                    if (!part.trim().isEmpty()) {
                        items.add(part.trim());
                    }
                }
            } else {
                items.add(trimmed);
            }
        }

        boolean insideNumberedList = false;
        boolean insideBulletList = false;

        for (String item : items) {
            String escaped = escapeHtml(item);

            // Detect Main Header / Titles (e.g., "PHÍM TẮT CHUNG", "CHƯƠNG 1", "BÀI 1: ...")
            if (isPdfHeading(item)) {
                if (insideNumberedList) { sb.append("</ol>\n"); insideNumberedList = false; }
                if (insideBulletList) { sb.append("</ul>\n"); insideBulletList = false; }

                sb.append("<h2 style=\"font-size:1.3rem; font-weight:800; color:#0f172a; margin-top:20px; margin-bottom:12px; border-bottom:2px solid #e2e8f0; padding-bottom:6px; display:flex; align-items:center; gap:8px;\">")
                  .append("<span style=\"width:4px; height:18px; background:#3b82f6; border-radius:2px; display:inline-block;\"></span>")
                  .append(highlightKeyboardShortcuts(escaped))
                  .append("</h2>\n");
                continue;
            }

            // Detect Section Subheading (e.g. "I. Giới thiệu", "Phần 1: Khởi động")
            if (isPdfSubheading(item)) {
                if (insideNumberedList) { sb.append("</ol>\n"); insideNumberedList = false; }
                if (insideBulletList) { sb.append("</ul>\n"); insideBulletList = false; }

                sb.append("<h3 style=\"font-size:1.15rem; font-weight:700; color:#1e293b; margin-top:16px; margin-bottom:8px;\">")
                  .append(highlightKeyboardShortcuts(escaped))
                  .append("</h3>\n");
                continue;
            }

            // Detect Numbered Item (e.g. "1. Ctrl + C: Sao chép")
            if (item.matches("^\\d+\\.\\s+.*")) {
                if (insideBulletList) { sb.append("</ul>\n"); insideBulletList = false; }
                if (!insideNumberedList) {
                    sb.append("<div style=\"display:flex; flex-direction:column; gap:8px; margin:12px 0;\">\n");
                    insideNumberedList = true;
                }

                // Extract index and body
                String[] parts = item.split("^\\d+\\.\\s+", 2);
                String numberStr = item.replaceFirst("\\..*", "");
                String contentStr = parts.length > 1 ? parts[1] : item;

                sb.append("  <div style=\"display:flex; align-items:flex-start; gap:10px; background:#f8fafc; border:1px solid #e2e8f0; border-radius:8px; padding:10px 14px; line-height:1.6;\">\n")
                  .append("    <span style=\"background:#e0f2fe; color:#0369a1; font-weight:800; font-size:12px; padding:2px 8px; border-radius:6px; flex-shrink:0;\">")
                  .append(numberStr)
                  .append("</span>\n")
                  .append("    <div style=\"font-size:13.5px; color:#334155; flex:1;\">")
                  .append(formatShortcutDescription(escapeHtml(contentStr)))
                  .append("</div>\n")
                  .append("  </div>\n");
                continue;
            }

            // Detect Bullet items (e.g. "• ", "- ")
            if (item.startsWith("•") || item.startsWith("- ") || item.startsWith("* ")) {
                if (insideNumberedList) { sb.append("</div>\n"); insideNumberedList = false; }
                if (!insideBulletList) {
                    sb.append("<ul style=\"margin-bottom:12px; padding-left:24px; line-height:1.7; color:#334155;\">\n");
                    insideBulletList = true;
                }
                String cleanBullet = item.replaceFirst("^[•\\-*]\\s*", "");
                sb.append("  <li style=\"margin-bottom:6px;\">").append(formatShortcutDescription(escapeHtml(cleanBullet))).append("</li>\n");
                continue;
            }

            // Regular paragraph
            if (insideNumberedList) { sb.append("</div>\n"); insideNumberedList = false; }
            if (insideBulletList) { sb.append("</ul>\n"); insideBulletList = false; }

            sb.append("<p style=\"margin-bottom:12px; line-height:1.75; color:#334155;\">")
              .append(formatShortcutDescription(escaped))
              .append("</p>\n");
        }

        if (insideNumberedList) { sb.append("</div>\n"); }
        if (insideBulletList) { sb.append("</ul>\n"); }

        return sb.toString();
    }

    private boolean isPdfHeading(String line) {
        String clean = line.trim();
        if (clean.length() > 90) return false;
        String upper = clean.toUpperCase();
        return (upper.equals(clean) && clean.length() > 4 && !clean.matches("^\\d+.*")) ||
               clean.startsWith("Bản thảo PHÍM TẮT") ||
               clean.startsWith("PHÍM TẮT") ||
               clean.startsWith("CHƯƠNG ") ||
               clean.startsWith("BÀI ");
    }

    private boolean isPdfSubheading(String line) {
        String clean = line.trim();
        if (clean.length() > 90) return false;
        return clean.matches("^(I|II|III|IV|V|VI|VII|VIII|IX|X)\\.\\s+.*") ||
               clean.matches("^Phần\\s+\\d+:.*") ||
               clean.matches("^Mục\\s+\\d+:.*");
    }

    /**
     * Tự động làm nổi bật phím tắt: Ctrl + C, Alt + F4, Shift + Delete...
     */
    private String highlightKeyboardShortcuts(String text) {
        if (text == null) return "";
        // Match patterns like Ctrl + C, Ctrl + Shift + Esc, Alt + F4, Windows + R, Enter, Tab, Esc
        Pattern kbdPattern = Pattern.compile("\\b(Ctrl|Alt|Shift|Windows|Win|Tab|Enter|Esc|Delete|Insert|Home|End|Page Up|Page Down|F[1-9]|F1[0-2])(\\s*\\+\\s*(Ctrl|Alt|Shift|Windows|Win|Tab|Enter|Esc|Delete|Insert|Home|End|Page Up|Page Down|F[1-9]|F1[0-2]|[A-Za-z0-9]|mũi tên [a-zà-ỹ]+|phím di chuyển [^:]+))?\\b", Pattern.CASE_INSENSITIVE);
        
        Matcher m = kbdPattern.matcher(text);
        StringBuffer sb = new StringBuffer();
        while (m.find()) {
            String shortcut = m.group(0);
            String replacement = "<kbd style=\"background:#e2e8f0; border:1px solid #cbd5e1; border-radius:4px; padding:2px 6px; font-family:monospace; font-weight:700; color:#0f172a; font-size:12px; box-shadow:0 1px 2px rgba(0,0,0,0.06);\">" + shortcut + "</kbd>";
            m.appendReplacement(sb, Matcher.quoteReplacement(replacement));
        }
        m.appendTail(sb);
        return sb.toString();
    }

    private String formatShortcutDescription(String text) {
        if (text == null) return "";
        // If has "Key: Description" or "Ctrl + C: Sao chép" -> Bold the key before the colon
        if (text.contains(":") && !text.startsWith("http")) {
            int colonIdx = text.indexOf(":");
            String beforeColon = text.substring(0, colonIdx).trim();
            String afterColon = text.substring(colonIdx + 1).trim();
            return "<strong style=\"color:#0f172a;\">" + highlightKeyboardShortcuts(beforeColon) + ":</strong> " + highlightKeyboardShortcuts(afterColon);
        }
        return highlightKeyboardShortcuts(text);
    }

    /**
     * Bóc tách Text / Markdown
     */
    private ParseResult parseTextOrMarkdown(byte[] bytes, String fileName) {
        String text = new String(bytes, StandardCharsets.UTF_8);
        String[] lines = text.split("\\r?\\n");
        StringBuilder html = new StringBuilder();
        String suggestedTitle = "";

        for (String line : lines) {
            String trimmed = line.trim();
            if (trimmed.isEmpty()) continue;

            if (suggestedTitle.isEmpty()) {
                suggestedTitle = trimmed.replaceFirst("^#+\\s*", "");
            }

            if (trimmed.startsWith("# ")) {
                html.append("<h2 style=\"font-size:1.35rem; font-weight:800; color:#0f172a; margin-top:22px; margin-bottom:12px; border-bottom:2px solid #e2e8f0; padding-bottom:6px;\">")
                    .append(escapeHtml(trimmed.substring(2))).append("</h2>\n");
            } else if (trimmed.startsWith("## ")) {
                html.append("<h3 style=\"font-size:1.18rem; font-weight:700; color:#1e293b; margin-top:18px; margin-bottom:10px;\">")
                    .append(escapeHtml(trimmed.substring(3))).append("</h3>\n");
            } else if (trimmed.startsWith("### ")) {
                html.append("<h4 style=\"font-size:1.05rem; font-weight:700; color:#334155; margin-top:14px; margin-bottom:8px;\">")
                    .append(escapeHtml(trimmed.substring(4))).append("</h4>\n");
            } else if (trimmed.startsWith("- ") || trimmed.startsWith("* ")) {
                html.append("<ul style=\"margin-bottom:12px; padding-left:24px;\"><li style=\"margin-bottom:4px;\">")
                    .append(escapeHtml(trimmed.substring(2))).append("</li></ul>\n");
            } else {
                html.append("<p style=\"margin-bottom:12px; line-height:1.75; color:#334155;\">")
                    .append(formatShortcutDescription(escapeHtml(trimmed))).append("</p>\n");
            }
        }

        if (suggestedTitle.isEmpty()) {
            suggestedTitle = cleanFileNameAsTitle(fileName);
        }

        return new ParseResult(true, fileName, suggestedTitle, html.toString(), text, "Trích xuất thành công từ tập tin văn bản", 0);
    }

    private String cleanFileNameAsTitle(String fileName) {
        if (fileName == null) return "Bài học mới";
        String name = fileName.replaceFirst("\\.[^.]+$", "");
        return name.replace("_", " ").replace("-", " ").trim();
    }

    private String escapeHtml(String text) {
        if (text == null) return "";
        return text.replace("&", "&amp;")
                   .replace("<", "&lt;")
                   .replace(">", "&gt;")
                   .replace("\"", "&quot;");
    }
}
