package com.ngoquanghieu.itlearning.certbank.service;

import com.ngoquanghieu.itlearning.certbank.entity.CertExam;
import com.ngoquanghieu.itlearning.certbank.entity.ExamAttempt;
import org.apache.poi.ss.usermodel.*;
import org.apache.poi.xssf.usermodel.XSSFWorkbook;
import org.springframework.stereotype.Service;

import java.io.ByteArrayOutputStream;
import java.io.IOException;
import java.time.format.DateTimeFormatter;
import java.util.List;
import java.util.Map;

/**
 * Xuất báo cáo kết quả đánh giá năng lực ra file Excel (.xlsx) cho Admin và Giảng viên.
 */
@Service
public class AssessmentExcelExportService {

    private static final DateTimeFormatter DT_FMT = DateTimeFormatter.ofPattern("dd/MM/yyyy HH:mm");

    public byte[] exportExamResults(CertExam exam, List<ExamAttempt> attempts) throws IOException {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            Sheet sheet = wb.createSheet("KetQuaDanhGia");
            CellStyle headerStyle = createHeaderStyle(wb);

            String[] headers = {
                    "STT", "Học viên", "Mã học viên", "Bài đánh giá", "Điểm (Thang 10)",
                    "Điểm đạt", "Kết quả", "Số câu đúng", "Tổng số câu", "Thời gian làm bài",
                    "Bắt đầu lúc", "Nộp bài lúc", "Tự động nộp"
            };
            Row headerRow = sheet.createRow(0);
            for (int i = 0; i < headers.length; i++) {
                Cell c = headerRow.createCell(i);
                c.setCellValue(headers[i]);
                c.setCellStyle(headerStyle);
            }

            int rowIdx = 1;
            for (ExamAttempt a : attempts) {
                Row r = sheet.createRow(rowIdx);
                r.createCell(0).setCellValue(rowIdx);
                r.createCell(1).setCellValue(a.getStudentName() != null ? a.getStudentName() : "");
                r.createCell(2).setCellValue(a.getStudentId() != null ? a.getStudentId() : 0);
                r.createCell(3).setCellValue(exam != null ? exam.getTitle() : (a.getExam() != null ? a.getExam().getTitle() : ""));
                r.createCell(4).setCellValue(a.getTotalScore() != null ? a.getTotalScore().doubleValue() : 0.0);
                r.createCell(5).setCellValue(a.getPassScore() != null ? a.getPassScore().doubleValue() : 5.0);
                r.createCell(6).setCellValue(a.isInProgress() ? "Đang làm bài" : (Boolean.TRUE.equals(a.getPassed()) ? "Đạt" : "Chưa đạt"));
                r.createCell(7).setCellValue(a.getCorrectCount() != null ? a.getCorrectCount() : 0);
                r.createCell(8).setCellValue(a.getQuestionCount() != null ? a.getQuestionCount() : 0);
                r.createCell(9).setCellValue(a.getDurationText());
                r.createCell(10).setCellValue(a.getStartedAt() != null ? a.getStartedAt().format(DT_FMT) : "");
                r.createCell(11).setCellValue(a.getSubmittedAt() != null ? a.getSubmittedAt().format(DT_FMT) : "");
                r.createCell(12).setCellValue(Boolean.TRUE.equals(a.getAutoSubmitted()) ? "Có" : "Không");
                rowIdx++;
            }

            for (int i = 0; i < headers.length; i++) {
                sheet.autoSizeColumn(i);
            }
            wb.write(out);
            return out.toByteArray();
        }
    }

    public byte[] exportAdminOverview(List<Map<String, Object>> assessments, List<ExamAttempt> allAttempts) throws IOException {
        try (Workbook wb = new XSSFWorkbook(); ByteArrayOutputStream out = new ByteArrayOutputStream()) {
            CellStyle headerStyle = createHeaderStyle(wb);

            // Sheet 1: Danh sách bài đánh giá
            Sheet s1 = wb.createSheet("BaiDanhGia");
            String[] h1 = {
                    "ID", "Tên bài đánh giá", "Giảng viên", "Chủ đề / Môn học", "Độ khó",
                    "Số câu hỏi", "Thời gian (phút)", "Điểm đạt", "Lượt làm bài", "Điểm TB", "Tỷ lệ đạt (%)", "Trạng thái"
            };
            Row r0 = s1.createRow(0);
            for (int i = 0; i < h1.length; i++) {
                Cell c = r0.createCell(i);
                c.setCellValue(h1[i]);
                c.setCellStyle(headerStyle);
            }
            int idx = 1;
            for (Map<String, Object> a : assessments) {
                Row r = s1.createRow(idx++);
                r.createCell(0).setCellValue(String.valueOf(a.getOrDefault("id", "")));
                r.createCell(1).setCellValue(String.valueOf(a.getOrDefault("title", "")));
                r.createCell(2).setCellValue(String.valueOf(a.getOrDefault("createdByName", "")));
                r.createCell(3).setCellValue(String.valueOf(a.getOrDefault("subjectName", "")));
                r.createCell(4).setCellValue(String.valueOf(a.getOrDefault("difficultyLabel", "")));
                r.createCell(5).setCellValue(String.valueOf(a.getOrDefault("questionCount", 0)));
                r.createCell(6).setCellValue(String.valueOf(a.getOrDefault("durationMinutes", 0)));
                r.createCell(7).setCellValue(String.valueOf(a.getOrDefault("passScore", 5)));
                r.createCell(8).setCellValue(String.valueOf(a.getOrDefault("attemptCount", 0)));
                r.createCell(9).setCellValue(String.valueOf(a.getOrDefault("avgScore", 0)));
                r.createCell(10).setCellValue(String.valueOf(a.getOrDefault("passRate", 0)));
                r.createCell(11).setCellValue(String.valueOf(a.getOrDefault("statusLabel", "")));
            }
            for (int i = 0; i < h1.length; i++) s1.autoSizeColumn(i);

            // Sheet 2: Chi tiết lượt làm bài
            Sheet s2 = wb.createSheet("LuotLamBai");
            String[] h2 = {"STT", "Bài đánh giá", "Học viên", "Điểm (Thang 10)", "Kết quả", "Thời gian", "Ngày nộp"};
            Row hr2 = s2.createRow(0);
            for (int i = 0; i < h2.length; i++) {
                Cell c = hr2.createCell(i);
                c.setCellValue(h2[i]);
                c.setCellStyle(headerStyle);
            }
            int idx2 = 1;
            for (ExamAttempt att : allAttempts) {
                if (att.isInProgress()) continue;
                Row r = s2.createRow(idx2);
                r.createCell(0).setCellValue(idx2);
                r.createCell(1).setCellValue(att.getExam() != null ? att.getExam().getTitle() : "");
                r.createCell(2).setCellValue(att.getStudentName() != null ? att.getStudentName() : "");
                r.createCell(3).setCellValue(att.getTotalScore() != null ? att.getTotalScore().doubleValue() : 0.0);
                r.createCell(4).setCellValue(Boolean.TRUE.equals(att.getPassed()) ? "Đạt" : "Chưa đạt");
                r.createCell(5).setCellValue(att.getDurationText());
                r.createCell(6).setCellValue(att.getSubmittedAt() != null ? att.getSubmittedAt().format(DT_FMT) : "");
                idx2++;
            }
            for (int i = 0; i < h2.length; i++) s2.autoSizeColumn(i);

            wb.write(out);
            return out.toByteArray();
        }
    }

    private CellStyle createHeaderStyle(Workbook wb) {
        CellStyle style = wb.createCellStyle();
        Font font = wb.createFont();
        font.setBold(true);
        font.setColor(IndexedColors.WHITE.getIndex());
        style.setFont(font);
        style.setFillForegroundColor(IndexedColors.ORANGE.getIndex());
        style.setFillPattern(FillPatternType.SOLID_FOREGROUND);
        style.setAlignment(HorizontalAlignment.CENTER);
        return style;
    }
}
