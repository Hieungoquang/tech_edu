package com.ngoquanghieu.itlearning.certbank.grading;

import java.util.ArrayList;
import java.util.Collections;
import java.util.List;

/**
 * Danh mục loại tiêu chí chấm tự động được hỗ trợ cho từng môn.
 * Mỗi loại có gợi ý cú pháp "Giá trị mong đợi" để Giảng viên nhập đúng.
 */
public final class CriterionType {

    public record Def(String code, String subject, String label, String hint, String example) {}

    private static final List<Def> ALL = new ArrayList<>();

    private static void add(String subject, String code, String label, String hint, String example) {
        ALL.add(new Def(code, subject, label, hint, example));
    }

    static {
        // ===================== WORD =====================
        String W = "WORD";
        add(W, "PAGE_SIZE", "Khổ giấy", "A4 / A3 / A5 / Letter / Legal", "A4");
        add(W, "PAGE_ORIENTATION", "Hướng trang", "PORTRAIT (dọc) / LANDSCAPE (ngang)", "PORTRAIT");
        add(W, "MARGIN", "Căn lề trang (cm)", "Một số cho cả 4 lề, hoặc top=2;bottom=2;left=3;right=2 (sai số 0.1cm)", "top=2;bottom=2;left=3;right=2");
        add(W, "FONT", "Font chữ chủ đạo", "Tên font chiếm đa số nội dung", "Times New Roman");
        add(W, "FONT_SIZE", "Cỡ chữ chủ đạo (pt)", "Cỡ chữ chiếm đa số nội dung", "13");
        add(W, "TITLE_FORMAT", "Định dạng tiêu đề", "Nội dung|bold|italic|underline|center|uppercase|size=16|font=Arial (để trống nội dung = đoạn đầu tiên)", "BÁO CÁO THỰC TẬP|bold|center|size=16");
        add(W, "TEXT_BOLD", "Có chữ in đậm", "Để trống = bất kỳ, hoặc nhập đoạn chữ cần in đậm", "");
        add(W, "TEXT_ITALIC", "Có chữ in nghiêng", "Để trống = bất kỳ, hoặc nhập đoạn chữ cần in nghiêng", "");
        add(W, "TEXT_UNDERLINE", "Có chữ gạch chân", "Để trống = bất kỳ, hoặc nhập đoạn chữ cần gạch chân", "");
        add(W, "ALIGNMENT", "Căn lề đoạn văn", "LEFT / CENTER / RIGHT / JUSTIFY (đa số đoạn nội dung)", "JUSTIFY");
        add(W, "LINE_SPACING", "Giãn dòng", "Số dòng, vd 1.5 (đa số đoạn nội dung)", "1.5");
        add(W, "PARAGRAPH_FORMAT", "Định dạng đoạn văn", "align=justify;spacing=1.5;before=6;after=6;indent=1 (pt cho before/after, cm cho indent)", "align=justify;spacing=1.5");
        add(W, "PARAGRAPH_BORDER", "Đóng khung / Viền đoạn văn", "Để trống = có đóng khung bất kỳ, hoặc nhập đoạn chữ cần đóng khung", "THÔNG BÁO TUYỂN DỤNG");
        add(W, "TABLE", "Tạo bảng", "Số bảng tối thiểu, hoặc kích thước tối thiểu RxC (vd 5x4)", "5x4");
        add(W, "HEADER", "Header (đầu trang)", "Để trống = có header, hoặc nội dung cần chứa", "");
        add(W, "FOOTER", "Footer (chân trang)", "Để trống = có footer, hoặc nội dung cần chứa", "");
        add(W, "PAGE_NUMBER", "Đánh số trang", "Không cần giá trị", "");
        add(W, "IMAGE", "Chèn hình ảnh", "Số ảnh tối thiểu", "1");
        add(W, "BULLET_LIST", "Danh sách Bullets/Numbering", "Số đoạn danh sách tối thiểu", "3");
        add(W, "COLUMNS", "Chia cột", "Số cột", "2");
        add(W, "DROP_CAP", "Drop Cap", "Không cần giá trị", "");
        add(W, "HYPERLINK", "Hyperlink", "Số liên kết tối thiểu", "1");
        add(W, "PAGE_BORDER", "Viền trang", "Không cần giá trị", "");
        add(W, "WATERMARK", "Watermark", "Để trống hoặc nội dung watermark", "");
        add(W, "TOC", "Mục lục tự động", "Không cần giá trị", "");
        add(W, "CONTAINS_TEXT", "Chứa nội dung", "Đoạn văn bản phải có trong tài liệu", "Kính gửi");
        add(W, "TEXT_COLOR", "Màu chữ", "Đoạn chữ|#FF0000 hoặc mã màu hex (VD: #FF0000)", "CÔNG TY TNHH|#FF0000");
        add(W, "INDENT", "Thụt đầu dòng", "cm (VD: first=1.27 hoặc left=1.0)", "first=1.27");
        add(W, "HEADING_STYLE", "Heading & Styles", "Tên style hoặc cấp độ (VD: Heading 1, Heading 2)", "Heading 1");
        add(W, "PAGE_BREAK", "Ngắt trang / Section", "PAGE hoặc SECTION", "PAGE");
        add(W, "TABLE_MERGE", "Gộp ô trong bảng", "Số ô gộp tối thiểu", "1");
        add(W, "TABLE_STYLE", "Màu nền & viền bảng", "border=true;fill=#F1F5F9", "border=true");
        add(W, "VISUAL_LAYOUT", "Bố cục trực quan (AI / Thủ công)", "Mô tả yêu cầu bố cục thẩm mỹ", "Cân đối, rõ ràng");

        // ===================== EXCEL =====================
        String X = "EXCEL";
        add(X, "SHEET_COUNT", "Số sheet", "Số sheet tối thiểu", "2");
        add(X, "SHEET_NAME", "Tên sheet", "Tên sheet phải tồn tại (nhiều tên cách nhau bởi dấu phẩy)", "BangLuong,ThongKe");
        add(X, "CELL_VALUE", "Giá trị ô", "[Sheet!]Ô=giá trị (số sai số 0.01)", "Sheet1!F12=15000000");
        add(X, "CELL_FORMULA", "Ô có công thức", "[Sheet!]Ô hoặc vùng[=HÀM] — vd F2:F10=SUM", "F2:F10=SUM");
        add(X, "FORMULA_FUNCTION", "Sử dụng hàm", "Tên hàm phải xuất hiện trong ít nhất 1 công thức", "VLOOKUP");
        add(X, "CELL_REFERENCE", "Tham chiếu tương đối / tuyệt đối", "ABSOLUTE ($) hoặc RELATIVE trên vùng", "E2:E10=ABSOLUTE");
        add(X, "CELL_BOLD", "Ô in đậm", "[Sheet!]Ô hoặc vùng", "A1:F1");
        add(X, "CELL_FONT", "Font & cỡ chữ ô", "[Sheet!]Vùng=font=Arial;size=12", "A1:F1=font=Arial;size=12");
        add(X, "CELL_ALIGNMENT", "Căn chỉnh nội dung ô", "[Sheet!]Vùng=CENTER|LEFT|RIGHT", "A1:F1=CENTER");
        add(X, "CELL_FILL", "Tô màu nền ô", "[Sheet!]Vùng[=mã màu hex]", "A1:F1");
        add(X, "MERGED_CELLS", "Gộp ô", "[Sheet!]Vùng gộp, để trống = có ít nhất 1 vùng gộp", "A1:F1");
        add(X, "BORDER", "Kẻ khung", "[Sheet!]Vùng — mọi ô đều có viền", "A3:F10");
        add(X, "COL_ROW_SIZE", "Chiều rộng cột / Chiều cao hàng", "[Sheet!]col:A>=20 hoặc row:1>=30", "col:B>=20");
        add(X, "NUMBER_FORMAT", "Định dạng số", "[Sheet!]Vùng=mẫu định dạng | percent | date | currency", "E2:E10=#,##0");
        add(X, "CHART", "Biểu đồ", "Số biểu đồ tối thiểu hoặc loại: BAR / LINE / PIE / AREA / SCATTER", "PIE");
        add(X, "AUTO_FILTER", "AutoFilter", "Để trống hoặc tên sheet", "");
        add(X, "CONDITIONAL_FORMAT", "Định dạng có điều kiện", "Để trống hoặc tên sheet", "");
        add(X, "SORTED", "Sắp xếp dữ liệu", "[Sheet!]Vùng cột=ASC|DESC", "B2:B10=ASC");
        add(X, "FREEZE_PANE", "Cố định dòng/cột (Freeze)", "Để trống hoặc tên sheet", "");
        add(X, "DATA_VALIDATION", "Data Validation", "Để trống hoặc tên sheet", "");
        add(X, "PIVOT_TABLE", "Pivot Table", "Số Pivot tối thiểu", "1");
        add(X, "CONTAINS_TEXT", "Chứa nội dung", "Văn bản phải xuất hiện trong ít nhất 1 ô", "Tổng cộng");

        // ===================== POWERPOINT =====================
        String P = "POWERPOINT";
        add(P, "SLIDE_COUNT", "Số slide", "Số slide tối thiểu, hoặc =N để yêu cầu chính xác", "5");
        add(P, "SLIDE_ORDER", "Thứ tự slide", "Danh sách tiêu đề theo thứ tự (cách nhau bởi |)", "Giới thiệu|Nội dung|Kết luận");
        add(P, "SLIDE_TITLE", "Tiêu đề slide", "Số_slide=Nội dung, hoặc chỉ nội dung (bất kỳ slide nào)", "1=Giới thiệu");
        add(P, "SLIDE_LAYOUT", "Bố cục slide", "Số_slide=Tên layout", "2=Title and Content");
        add(P, "SLIDE_SIZE", "Kích thước slide", "16:9 hoặc 4:3", "16:9");
        add(P, "SLIDE_BACKGROUND", "Màu nền slide", "Mã màu hex hoặc DIFFERENT (có tùy chỉnh nền)", "#F8FAFC");
        add(P, "THEME", "Theme / Design", "Tên theme cần dùng; để trống = khác theme mặc định Office", "");
        add(P, "TRANSITION", "Hiệu ứng chuyển slide", "ALL = mọi slide, hoặc số slide tối thiểu", "ALL");
        add(P, "ANIMATION", "Hiệu ứng động (Animation)", "Số slide có animation tối thiểu", "1");
        add(P, "IMAGE", "Hình ảnh", "Số ảnh tối thiểu", "1");
        add(P, "SHAPE", "Hình khối (Shapes)", "Số hình khối tối thiểu", "1");
        add(P, "TABLE", "Bảng", "Số bảng tối thiểu", "1");
        add(P, "CHART", "Biểu đồ", "Số biểu đồ tối thiểu", "1");
        add(P, "SMARTART", "SmartArt", "Số SmartArt tối thiểu", "1");
        add(P, "HYPERLINK", "Hyperlink", "Số liên kết tối thiểu", "1");
        add(P, "OBJECT_POSITION", "Vị trí & kích thước đối tượng", "Mô tả vị trí/kích thước hoặc slide=N", "1");
        add(P, "NOTES", "Ghi chú (Speaker notes)", "Số slide có ghi chú tối thiểu", "1");
        add(P, "FONT", "Font chữ chủ đạo", "Tên font chiếm đa số nội dung", "Arial");
        add(P, "FONT_SIZE", "Cỡ chữ & màu chữ", "size=24;color=#0F172A", "size=24");
        add(P, "TEXT_FORMAT", "Định dạng văn bản", "bold|italic|underline|center", "bold");
        add(P, "CONTAINS_TEXT", "Chứa nội dung", "Văn bản phải xuất hiện trong bài trình chiếu", "Cảm ơn");
        add(P, "VISUAL_DESIGN", "Thẩm mỹ & Thiết kế (AI / Thủ công)", "Mô tả yêu cầu thẩm mỹ, bố cục", "Hài hòa, dễ đọc");
    }

    private CriterionType() {}

    public static List<Def> all() {
        return Collections.unmodifiableList(ALL);
    }

    public static List<Def> forSubject(String subjectCode) {
        String normalized = com.ngoquanghieu.itlearning.certbank.CertConstants.resolveOfficeSubject(subjectCode, null, null, null);
        String target = normalized != null ? normalized : (subjectCode == null ? "" : subjectCode);
        List<Def> list = new ArrayList<>();
        for (Def d : ALL) {
            if (d.subject().equalsIgnoreCase(target)) list.add(d);
        }
        if (list.isEmpty()) {
            return new ArrayList<>(ALL);
        }
        return list;
    }

    public static Def find(String subjectCode, String code) {
        String normalized = com.ngoquanghieu.itlearning.certbank.CertConstants.resolveOfficeSubject(subjectCode, null, null, null);
        String target = normalized != null ? normalized : (subjectCode == null ? "" : subjectCode);
        for (Def d : ALL) {
            if (d.code().equalsIgnoreCase(code) && d.subject().equalsIgnoreCase(target)) return d;
        }
        for (Def d : ALL) {
            if (d.code().equalsIgnoreCase(code)) return d;
        }
        return null;
    }

    public static String label(String subjectCode, String code) {
        Def d = find(subjectCode, code);
        return d != null ? d.label() : code;
    }
}
