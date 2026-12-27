# Bộ Đề & File Demo Chấm Thực Hành Office Tự Động (Word + Excel + PowerPoint)

Thư mục này chứa **9 file Office** đã được kiểm thử 100% trực tiếp trên engine chấm bài của **TechEdu** (`word_grader.py`, `excel_grader.py`, `pptx_grader.py`), chia làm **3 kịch bản demo** rõ ràng:

| Kịch bản | Mục đích demo cho Hội đồng | Word | Excel | PowerPoint |
| :--- | :--- | :---: | :---: | :---: |
| **Case 1 — Đạt 100%** | Chứng minh hệ thống chấm đúng mọi công thức, định dạng, biểu đồ, hiệu ứng, hyperlink | `Case1_Dat100_Word.docx` (**9.50/10** · 9 PASSED + 1 GV chấm) | `Case1_Dat100_Excel.xlsx` (**10.00/10** · 9/9 PASSED) | `Case1_Dat100_PowerPoint.pptx` (**9.00/10** · 8 PASSED + 1 GV chấm) |
| **Case 2 — Đạt một phần (Partial + Failed)** | Show đủ 4 trạng thái `PASSED / PARTIAL / FAILED / NEEDS_REVIEW` + **AI hướng dẫn khắc phục** | `Case2_DatMotPhan_Word.docx` (**5.37/10**) | `Case2_DatMotPhan_Excel.xlsx` (**6.00/10**) | `Case2_DatMotPhan_PowerPoint.pptx` (**5.60/10**) |
| **Case 3 — File đề gốc / Chưa làm** | Chứng minh hệ thống **không chấm ảo**, file trắng/chưa làm ra ~0 điểm | `Case3_ChuaLam_Word.docx` (**0.00/10**) | `Case3_ChuaLam_Excel.xlsx` (**0.50/10**) | `Case3_ChuaLam_PowerPoint.pptx` (**0.00/10**) |

---

## 1. BÀI THỰC HÀNH 1 — MICROSOFT WORD (3.5 điểm trong đề)
- **Tiêu đề**: `Đề thực hành Word — Thông báo kế hoạch ôn tập CNTT`
- **File mẫu (Template)**: `Case3_ChuaLam_Word.docx`
- **Nội dung đề bài**:
  1. Thiết lập khổ giấy **A4**, căn lề: Trên `2cm`, Dưới `2cm`, Trái `3cm`, Phải `2cm`.
  2. Định dạng font chủ đạo **Times New Roman**, cỡ chữ **13pt**, căn đều 2 bên.
  3. Tiêu đề *"THÔNG BÁO KẾ HOẠCH ÔN TẬP CHỨNG CHỈ ỨNG DỤNG CNTT"*: **in đậm**, **căn giữa**, cỡ chữ **16pt**.
  4. Chèn bảng lịch ôn tập tối thiểu **4 dòng × 4 cột** và **gộp ô (Merge Cells)** dòng tiêu đề đầu bảng.
  5. Chèn **Footer** chứa từ `TechEdu` và **đánh số trang tự động** (`PAGE`).

### Bảng tiêu chí chấm Word (Tổng 10 điểm tiêu chí)
| STT | Tên tiêu chí | `criterionType` | `expectedValue` | `gradingMode` | Điểm |
| :-: | :--- | :--- | :--- | :-: | :-: |
| 1 | Khổ giấy A4 | `PAGE_SIZE` | `A4` | `AUTO` | 1.0 |
| 2 | Căn lề chuẩn (Trên 2, Dưới 2, Trái 3, Phải 2 cm) | `MARGIN` | `top=2;bottom=2;left=3;right=2` | `AUTO` | 1.5 |
| 3 | Font chữ Times New Roman | `FONT` | `Times New Roman` | `AUTO` | 1.0 |
| 4 | Cỡ chữ nội dung 13pt | `FONT_SIZE` | `13` | `AUTO` | 1.0 |
| 5 | Tiêu đề in đậm, căn giữa, cỡ 16pt | `TITLE_FORMAT` | `THÔNG BÁO KẾ HOẠCH ÔN TẬP\|bold\|center\|size=16` | `AUTO` | 1.5 |
| 6 | Tạo bảng lịch ôn tập (4x4) | `TABLE` | `4x4` | `AUTO` | 1.5 |
| 7 | Gộp ô tiêu đề trong bảng | `TABLE_MERGE` | `merge` | `AUTO` | 1.0 |
| 8 | Chèn Footer chứa 'TechEdu' | `FOOTER` | `TechEdu` | `AUTO` | 0.5 |
| 9 | Đánh số trang tự động | `PAGE_NUMBER` | `PAGE` | `AUTO` | 0.5 |
| 10 | Thẩm mỹ trình bày tổng thể (GV chấm) | `VISUAL_LAYOUT` | `Trình bày cân đối, sạch đẹp` | `MANUAL` | 0.5 |

---

## 2. BÀI THỰC HÀNH 2 — MICROSOFT EXCEL (3.5 điểm trong đề)
- **Tiêu đề**: `Đề thực hành Excel — Bảng thống kê doanh thu Quý 1/2026`
- **File mẫu (Template)**: `Case3_ChuaLam_Excel.xlsx`
- **Nội dung đề bài**:
  1. Tạo đủ 2 trang tính: `DoanhThu` và `ThongKe`.
  2. Trên sheet `DoanhThu`: gộp ô `A1:G1` cho tiêu đề, **in đậm** hàng tiêu đề cột `A3:G3`, **kẻ khung viền (Border)** bảng dữ liệu `A3:G8`.
  3. Dùng hàm `VLOOKUP` điền **Tên sản phẩm** và **Đơn giá** từ bảng tham chiếu (`A12:C16`).
  4. Tính **Thành tiền** (`=C4*D4`) và định dạng tiền tệ (`#,##0 "VNĐ"`) cho cột `E4:E8`.
  5. Dùng hàm `IF` xếp loại doanh thu (`>= 100.000.000` là `"Cao"`, ngược lại `"Trung bình"`).
  6. Trên sheet `ThongKe`: dùng hàm `SUMIF` tổng hợp doanh thu theo từng nhóm hàng và chèn **1 biểu đồ cột (Bar/Column Chart)**.

### Bảng tiêu chí chấm Excel (Tổng 10 điểm tiêu chí)
| STT | Tên tiêu chí | `criterionType` | `expectedValue` | `gradingMode` | Điểm |
| :-: | :--- | :--- | :--- | :-: | :-: |
| 1 | Đủ 2 trang tính (DoanhThu, ThongKe) | `SHEET_NAME` | `DoanhThu, ThongKe` | `AUTO` | 1.0 |
| 2 | Gộp ô tiêu đề bảng (A1:G1) | `MERGED_CELLS` | `DoanhThu!A1:G1` | `AUTO` | 1.0 |
| 3 | In đậm hàng tiêu đề cột (A3:G3) | `CELL_BOLD` | `DoanhThu!A3:G3` | `AUTO` | 1.0 |
| 4 | Kẻ khung viền bảng dữ liệu (A3:G8) | `BORDER` | `DoanhThu!A3:G8` | `AUTO` | 1.0 |
| 5 | Dùng hàm VLOOKUP tra cứu tên/đơn giá | `FORMULA_FUNCTION` | `VLOOKUP` | `AUTO` | 1.5 |
| 6 | Dùng hàm IF phân loại doanh thu | `FORMULA_FUNCTION` | `IF` | `AUTO` | 1.5 |
| 7 | Dùng hàm SUMIF tổng hợp theo nhóm | `FORMULA_FUNCTION` | `SUMIF` | `AUTO` | 1.5 |
| 8 | Định dạng tiền tệ cột Thành tiền (E4:E8) | `NUMBER_FORMAT` | `DoanhThu!E4:E8=currency` | `AUTO` | 0.5 |
| 9 | Chèn biểu đồ thống kê doanh thu | `CHART` | `1` | `AUTO` | 1.0 |

---

## 3. BÀI THỰC HÀNH 3 — MICROSOFT POWERPOINT (3.0 điểm trong đề)
- **Tiêu đề**: `Đề thực hành PowerPoint — An toàn thông tin trong kỷ nguyên số`
- **File mẫu (Template)**: `Case3_ChuaLam_PowerPoint.pptx`
- **Nội dung đề bài**:
  1. Thiết kế tối thiểu **5 slide**, kích thước chuẩn **Widescreen 16:9**.
  2. Slide 1 có tiêu đề chứa cụm từ **`An toàn thông tin`**.
  3. Gán hiệu ứng chuyển trang (**Transition**) cho **tất cả các slide** và hiệu ứng động (**Animation**) cho tối thiểu **3 slide**.
  4. Chèn tối thiểu **1 bảng thống kê** sự cố an ninh mạng.
  5. Chèn tối thiểu **2 Hyperlink** điều hướng tài liệu và thêm **ghi chú thuyết trình (Speaker Notes)** ở Slide 1.

### Bảng tiêu chí chấm PowerPoint (Tổng 10 điểm tiêu chí)
| STT | Tên tiêu chí | `criterionType` | `expectedValue` | `gradingMode` | Điểm |
| :-: | :--- | :--- | :--- | :-: | :-: |
| 1 | Đủ tối thiểu 5 slide | `SLIDE_COUNT` | `5` | `AUTO` | 1.0 |
| 2 | Kích thước chuẩn Widescreen 16:9 | `SLIDE_SIZE` | `16:9` | `AUTO` | 1.0 |
| 3 | Slide 1 có tiêu đề 'An toàn thông tin' | `SLIDE_TITLE` | `1=An toàn thông tin` | `AUTO` | 1.5 |
| 4 | Hiệu ứng chuyển trang (Transition) cho tất cả slide | `TRANSITION` | `ALL` | `AUTO` | 1.5 |
| 5 | Hiệu ứng động (Animation) trên tối thiểu 3 slide | `ANIMATION` | `3` | `AUTO` | 1.5 |
| 6 | Chèn tối thiểu 1 bảng thống kê | `TABLE` | `1` | `AUTO` | 1.0 |
| 7 | Chèn tối thiểu 2 Hyperlink điều hướng | `HYPERLINK` | `2` | `AUTO` | 1.0 |
| 8 | Thêm ghi chú thuyết trình (Speaker Notes) | `NOTES` | `1` | `AUTO` | 0.5 |
| 9 | Thiết kế thẩm mỹ & phối màu (GV chấm) | `VISUAL_DESIGN` | `Bố cục hài hòa, dễ đọc` | `MANUAL` | 1.0 |
