package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import com.ngoquanghieu.itlearning.practice.grader.DocumentGrader;
import com.ngoquanghieu.itlearning.practice.grader.ExcelGrader;
import com.ngoquanghieu.itlearning.practice.grader.PowerPointGrader;
import com.ngoquanghieu.itlearning.practice.grader.WordGrader;
import com.ngoquanghieu.itlearning.practice.service.RubricService;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.apache.poi.xslf.usermodel.XMLSlideShow;
import org.apache.poi.xslf.usermodel.XSLFSlide;
import org.apache.poi.xslf.usermodel.XSLFTextBox;
import org.apache.poi.xwpf.usermodel.*;
import org.junit.jupiter.api.Test;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;

import java.io.ByteArrayOutputStream;
import java.util.ArrayList;
import java.util.List;

import static org.junit.jupiter.api.Assertions.*;

@SpringBootTest
class OfficeAutoGraderTests {

    @Autowired
    private ExcelGrader excelGrader;

    @Autowired
    private WordGrader wordGrader;

    @Autowired
    private PowerPointGrader powerPointGrader;

    @Autowired
    private RubricService rubricService;

    @Test
    void testExcelGraderWithFormulas() throws Exception {
        // Create an in-memory Excel workbook with AVERAGE and IF formulas
        Workbook wb = new XSSFWorkbook();
        Sheet sheet = wb.createSheet("BangDiem");

        // Header
        Row header = sheet.createRow(0);
        CellStyle headerStyle = wb.createCellStyle();
        Font boldFont = wb.createFont();
        boldFont.setBold(true);
        headerStyle.setFont(boldFont);

        String[] headers = {"STT", "Họ tên", "Điểm LT", "Điểm TH", "ĐTB", "Xếp loại"};
        for (int i = 0; i < headers.length; i++) {
            Cell c = header.createCell(i);
            c.setCellValue(headers[i]);
            c.setCellStyle(headerStyle);
        }

        // Data Row 1
        Row r1 = sheet.createRow(1);
        r1.createCell(0).setCellValue(1);
        r1.createCell(1).setCellValue("Nguyễn Văn A");
        r1.createCell(2).setCellValue(8.0);
        r1.createCell(3).setCellValue(9.0);
        r1.createCell(4).setCellFormula("AVERAGE(C2:D2)");
        r1.createCell(5).setCellFormula("IF(E2>=8,\"Giỏi\",\"Khá\")");

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        wb.write(out);
        wb.close();
        byte[] excelBytes = out.toByteArray();

        List<RubricCriteria> criteria = new ArrayList<>();
        criteria.add(new RubricCriteria(null, null, "Hàm AVERAGE", "EXCEL_FORMULA", "AVERAGE", 3.0, 1));
        criteria.add(new RubricCriteria(null, null, "Hàm IF", "EXCEL_FORMULA", "IF", 3.0, 2));
        criteria.add(new RubricCriteria(null, null, "Tên Sheet BangDiem", "SHEET_NAME", "BangDiem", 2.0, 3));
        criteria.add(new RubricCriteria(null, null, "Tiêu đề In đậm", "HEADER_BOLD", "Có", 2.0, 4));

        DocumentGrader.EvaluationOutcome outcome = excelGrader.grade(excelBytes, "test.xlsx", criteria);

        assertNotNull(outcome);
        assertTrue(outcome.isPassed());
        assertEquals(10.0, outcome.getTotalScore(), 0.1);
        assertEquals(4, outcome.getDetails().size());
        assertTrue(outcome.getDetails().stream().allMatch(d -> Boolean.TRUE.equals(d.getIsPassed())));
    }

    @Test
    void testWordGrader() throws Exception {
        XWPFDocument doc = new XWPFDocument();

        // Title paragraph (Center, Bold, 16pt, Times New Roman)
        XWPFParagraph p1 = doc.createParagraph();
        p1.setAlignment(ParagraphAlignment.CENTER);
        XWPFRun r1 = p1.createRun();
        r1.setText("BÁO CÁO THỰC TẬP TỐT NGHIỆP");
        r1.setFontFamily("Times New Roman");
        r1.setFontSize(16);
        r1.setBold(true);

        // Body paragraph
        XWPFParagraph p2 = doc.createParagraph();
        XWPFRun r2 = p2.createRun();
        r2.setText("Đây là bài làm thực hành soạn thảo văn bản quy chuẩn.");
        r2.setFontFamily("Times New Roman");
        r2.setFontSize(13);

        // Table
        XWPFTable table = doc.createTable(3, 3);
        table.getRow(0).getCell(0).setText("STT");
        table.getRow(0).getCell(1).setText("Tiêu chí");
        table.getRow(0).getCell(2).setText("Điểm");

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        doc.write(out);
        doc.close();
        byte[] docBytes = out.toByteArray();

        List<RubricCriteria> criteria = new ArrayList<>();
        criteria.add(new RubricCriteria(null, null, "Font chữ Times New Roman", "FONT_NAME", "Times New Roman", 2.5, 1));
        criteria.add(new RubricCriteria(null, null, "Tiêu đề In đậm", "TEXT_BOLD", "Bold", 2.5, 2));
        criteria.add(new RubricCriteria(null, null, "Căn giữa tiêu đề", "ALIGNMENT", "Center", 2.5, 3));
        criteria.add(new RubricCriteria(null, null, "Tạo Bảng biểu", "TABLE_COUNT", "1", 2.5, 4));

        DocumentGrader.EvaluationOutcome outcome = wordGrader.grade(docBytes, "test.docx", criteria);

        assertNotNull(outcome);
        assertTrue(outcome.isPassed());
        assertEquals(10.0, outcome.getTotalScore(), 0.1);
        assertEquals(4, outcome.getDetails().size());
        assertTrue(outcome.getDetails().stream().allMatch(d -> Boolean.TRUE.equals(d.getIsPassed())));
    }

    @Test
    void testPowerPointGrader() throws Exception {
        XMLSlideShow ppt = new XMLSlideShow();

        // Slide 1
        XSLFSlide slide1 = ppt.createSlide();
        XSLFTextBox tb1 = slide1.createTextBox();
        tb1.addNewTextParagraph().addNewTextRun().setText("BÀI THUYẾT TRÌNH BẢO VỆ ĐỒ ÁN");

        // Slide 2
        XSLFSlide slide2 = ppt.createSlide();
        XSLFTextBox tb2 = slide2.createTextBox();
        tb2.addNewTextParagraph().addNewTextRun().setText("NỘI DUNG VÀ KẾT QUẢ ĐẠT ĐƯỢC");

        ByteArrayOutputStream out = new ByteArrayOutputStream();
        ppt.write(out);
        ppt.close();
        byte[] pptBytes = out.toByteArray();

        List<RubricCriteria> criteria = new ArrayList<>();
        criteria.add(new RubricCriteria(null, null, "Số lượng slide >= 2", "SLIDE_COUNT", "2", 5.0, 1));
        criteria.add(new RubricCriteria(null, null, "Có tiêu đề slide", "SLIDE_TITLE", "", 5.0, 2));

        DocumentGrader.EvaluationOutcome outcome = powerPointGrader.grade(pptBytes, "test.pptx", criteria);

        assertNotNull(outcome);
        assertTrue(outcome.isPassed());
        assertEquals(10.0, outcome.getTotalScore(), 0.1);
    }
}
