import io
import os
import re
import shutil
import subprocess
import tempfile
from typing import Any, Dict, List, Optional, Tuple

import openpyxl

try:
    from xlcalculator import Evaluator, ModelCompiler
except Exception:
    Evaluator = None
    ModelCompiler = None


def _res(status: str, ratio: float, actual: str, feedback: str) -> Dict[str, Any]:
    return {
        "status": status,
        "passed": status == "PASSED",
        "scoreRatio": round(max(0.0, min(1.0, ratio)), 4),
        "actualValue": actual,
        "feedback": feedback,
    }


def _recalc_with_libreoffice(file_bytes: bytes) -> Optional[bytes]:
    soffice = shutil.which("soffice") or shutil.which("libreoffice")
    if not soffice:
        return None
    with tempfile.TemporaryDirectory() as tmp:
        in_path = os.path.join(tmp, "input.xlsx")
        out_dir = os.path.join(tmp, "out")
        os.makedirs(out_dir, exist_ok=True)
        with open(in_path, "wb") as f:
            f.write(file_bytes)
        try:
            subprocess.run(
                [soffice, "--headless", "--convert-to", "xlsx", "--outdir", out_dir, in_path],
                timeout=25,
                check=True,
                stdout=subprocess.DEVNULL,
                stderr=subprocess.DEVNULL,
            )
            out_file = os.path.join(out_dir, "input.xlsx")
            if os.path.isfile(out_file):
                with open(out_file, "rb") as f:
                    return f.read()
        except Exception:
            return None
    return None


def _eval_with_xlcalculator(file_bytes: bytes, sheet_name: str, cell_ref: str) -> Optional[Any]:
    if ModelCompiler is None or Evaluator is None:
        return None
    with tempfile.NamedTemporaryFile(suffix=".xlsx", delete=False) as tmp:
        tmp.write(file_bytes)
        tmp_path = tmp.name
    try:
        compiler = ModelCompiler()
        model = compiler.read_and_parse_archive(tmp_path)
        evaluator = Evaluator(model)
        return evaluator.evaluate(f"{sheet_name}!{cell_ref}")
    except Exception:
        return None
    finally:
        try:
            os.remove(tmp_path)
        except Exception:
            pass


def _parse_sheet_and_range(raw: str, wb) -> Tuple[Any, str]:
    target = (raw or "").strip()
    if "!" in target:
        sh_name, rng = target.split("!", 1)
        sh_name = sh_name.strip().strip("'")
        ws = wb[sh_name] if sh_name in wb.sheetnames else wb.active
        return ws, rng.strip()
    return wb.active, target


def _iter_cells(ws, rng: str) -> List[Any]:
    if ":" in rng:
        cells = []
        for row in ws[rng]:
            if isinstance(row, tuple):
                cells.extend(row)
            else:
                cells.append(row)
        return cells
    return [ws[rng]]


def evaluate_excel_criterion(file_bytes: bytes, criterion: Dict[str, Any], cached_recalc_bytes: Optional[bytes] = None) -> Dict[str, Any]:
    grading_mode = (criterion.get("gradingMode") or "AUTO").upper()
    ctype = (criterion.get("criterionType") or "").upper()
    expected = (criterion.get("expectedValue") or "").strip()

    if grading_mode == "MANUAL":
        return _res("NEEDS_REVIEW", 0.0, "Chờ giảng viên chấm", "Tiêu chí ở chế độ chấm thủ công.")

    try:
        wb_f = openpyxl.load_workbook(io.BytesIO(file_bytes), data_only=False)
        val_bytes = cached_recalc_bytes or file_bytes
        wb_v = openpyxl.load_workbook(io.BytesIO(val_bytes), data_only=True)
    except Exception as ex:
        return _res("ERROR", 0.0, "Không đọc được file XLSX", f"File Excel không hợp lệ: {ex}")

    if ctype == "SHEET_COUNT":
        need = int(re.findall(r"\d+", expected)[0]) if re.findall(r"\d+", expected) else 1
        actual = len(wb_f.sheetnames)
        ok = actual >= need
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{actual} sheet",
                    "Đủ số lượng sheet." if ok else f"Hiện có {actual} sheet, yêu cầu tối thiểu {need}.")

    if ctype == "SHEET_NAME":
        wants = [s.strip() for s in expected.split(",") if s.strip()]
        existing = [s.lower() for s in wb_f.sheetnames]
        matched = [w for w in wants if w.lower() in existing]
        ratio = len(matched) / max(1, len(wants))
        if ratio >= 0.999:
            return _res("PASSED", 1.0, ", ".join(wb_f.sheetnames), "Đủ tên sheet yêu cầu.")
        if ratio > 0:
            return _res("PARTIAL", ratio, ", ".join(wb_f.sheetnames), f"Tìm thấy {len(matched)}/{len(wants)} sheet.")
        return _res("FAILED", 0.0, ", ".join(wb_f.sheetnames), f"Thiếu sheet '{expected}'.")

    if ctype == "CELL_VALUE":
        if "=" not in expected:
            return _res("NEEDS_REVIEW", 0.0, "", "Cú pháp CELL_VALUE cần dạng [Sheet!]Ô=giá trị.")
        lhs, want_val = expected.split("=", 1)
        ws_v, cell_ref = _parse_sheet_and_range(lhs, wb_v)
        ws_f, _ = _parse_sheet_and_range(lhs, wb_f)
        got = ws_v[cell_ref].value
        raw_formula = ws_f[cell_ref].value
        if got is None and isinstance(raw_formula, str) and raw_formula.startswith("="):
            got = _eval_with_xlcalculator(file_bytes, ws_v.title, cell_ref)
            if got is None:
                return _res("NEEDS_REVIEW", 0.0, raw_formula,
                            "File chưa lưu giá trị tính toán của công thức và thiếu LibreOffice để tính lại — chuyển giảng viên xem xét.")
        try:
            ok = abs(float(str(got).replace(",", "")) - float(want_val.strip().replace(",", ""))) <= 0.01
        except Exception:
            ok = str(got or "").strip().lower() == want_val.strip().lower()
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, str(got),
                    "Giá trị ô chính xác." if ok else f"Ô {cell_ref} có giá trị '{got}', cần '{want_val}'.")

    if ctype == "CELL_FORMULA":
        lhs, req_fn = (expected.split("=", 1) + [""])[:2]
        ws_f, rng = _parse_sheet_and_range(lhs, wb_f)
        cells = _iter_cells(ws_f, rng)
        formula_cells = [c for c in cells if isinstance(c.value, str) and c.value.startswith("=")]
        if not formula_cells:
            return _res("FAILED", 0.0, "Không dùng công thức", f"Vùng {rng} không sử dụng công thức tính toán.")
        if req_fn.strip():
            fn_upper = req_fn.strip().upper()
            matched = [c for c in formula_cells if fn_upper in c.value.upper()]
            ratio = len(matched) / len(cells)
            if len(matched) == len(cells):
                return _res("PASSED", 1.0, f"{len(matched)}/{len(cells)} ô dùng ={fn_upper}", "Đúng công thức yêu cầu.")
            if matched:
                return _res("PARTIAL", ratio, f"{len(matched)}/{len(cells)} ô", f"Có {len(matched)}/{len(cells)} ô dùng hàm {fn_upper}.")
            return _res("FAILED", 0.0, formula_cells[0].value, f"Công thức chưa dùng hàm {fn_upper}.")
        ratio = len(formula_cells) / len(cells)
        return _res("PASSED" if ratio >= 0.999 else "PARTIAL", ratio, f"{len(formula_cells)}/{len(cells)} ô có công thức",
                    "Đã sử dụng công thức." if ratio >= 0.999 else "Một số ô chưa dùng công thức.")

    if ctype == "FORMULA_FUNCTION":
        fn = expected.upper()
        found = []
        for ws in wb_f.worksheets:
            for row in ws.iter_rows(values_only=True):
                for val in row:
                    if isinstance(val, str) and val.startswith("=") and fn in val.upper():
                        found.append(val)
        ok = len(found) > 0
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, found[0] if found else "Không có",
                    f"Đã sử dụng hàm {fn}." if ok else f"Chưa tìm thấy hàm {fn} trong công thức.")

    if ctype == "CELL_REFERENCE":
        lhs, mode = (expected.split("=", 1) + ["ABSOLUTE"])[:2]
        ws_f, rng = _parse_sheet_and_range(lhs, wb_f)
        cells = _iter_cells(ws_f, rng)
        formulas = [str(c.value) for c in cells if isinstance(c.value, str) and c.value.startswith("=")]
        if not formulas:
            return _res("FAILED", 0.0, "Không có công thức", "Vùng kiểm tra chưa có công thức.")
        want_abs = "ABS" in mode.upper()
        matched = [f for f in formulas if ("$" in f) == want_abs]
        ratio = len(matched) / len(formulas)
        status = "PASSED" if ratio >= 0.999 else ("PARTIAL" if ratio > 0 else "FAILED")
        return _res(status, ratio, formulas[0], f"{len(matched)}/{len(formulas)} công thức đạt chuẩn tham chiếu {mode}.")

    if ctype == "NUMBER_FORMAT":
        lhs, want_fmt = (expected.split("=", 1) + [""])[:2]
        ws_f, rng = _parse_sheet_and_range(lhs, wb_f)
        cells = _iter_cells(ws_f, rng)
        want_low = want_fmt.strip().lower()
        matched = 0
        for c in cells:
            nf = (c.number_format or "").lower()
            if want_low == "percent" and "%" in nf:
                matched += 1
            elif want_low == "date" and any(k in nf for k in ("d", "m", "y")):
                matched += 1
            elif want_low == "currency" and any(k in nf for k in ("$", "₫", "vnd", "#,##0")):
                matched += 1
            elif want_low and want_low in nf:
                matched += 1
        ratio = matched / max(1, len(cells))
        status = "PASSED" if ratio >= 0.999 else ("PARTIAL" if ratio > 0 else "FAILED")
        return _res(status, ratio, cells[0].number_format if cells else "General",
                    f"Đạt {matched}/{len(cells)} ô định dạng '{want_fmt}'.")

    if ctype in ("CELL_BOLD", "CELL_FILL", "CELL_ALIGNMENT", "BORDER", "CELL_FONT"):
        lhs, sub_val = (expected.split("=", 1) + [""])[:2]
        ws_f, rng = _parse_sheet_and_range(lhs, wb_f)
        cells = _iter_cells(ws_f, rng)
        matched = 0
        for c in cells:
            if ctype == "CELL_BOLD" and c.font and c.font.bold:
                matched += 1
            elif ctype == "CELL_FILL" and c.fill and c.fill.fill_type and c.fill.fill_type != "none":
                matched += 1
            elif ctype == "CELL_ALIGNMENT" and c.alignment and (c.alignment.horizontal or "").upper() == sub_val.strip().upper():
                matched += 1
            elif ctype == "BORDER" and c.border and any(getattr(getattr(c.border, side), "style", None) for side in ("left", "right", "top", "bottom")):
                matched += 1
            elif ctype == "CELL_FONT" and c.font and (not sub_val or sub_val.lower() in (c.font.name or "").lower()):
                matched += 1
        ratio = matched / max(1, len(cells))
        status = "PASSED" if ratio >= 0.999 else ("PARTIAL" if ratio > 0 else "FAILED")
        return _res(status, ratio, f"{matched}/{len(cells)} ô", f"Đạt {matched}/{len(cells)} ô.")

    if ctype == "MERGED_CELLS":
        ws_f, rng = _parse_sheet_and_range(expected, wb_f)
        merged = [str(m) for m in ws_f.merged_cells.ranges]
        ok = (rng.upper() in [m.upper() for m in merged]) if rng else bool(merged)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, ", ".join(merged) or "Không có",
                    "Đạt yêu cầu gộp ô." if ok else f"Chưa gộp vùng {rng}.")

    if ctype == "CHART":
        charts = []
        for ws in wb_f.worksheets:
            charts.extend(getattr(ws, "_charts", []))
        ok = len(charts) > 0
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, f"{len(charts)} biểu đồ",
                    "Đã chèn biểu đồ." if ok else "Chưa tìm thấy biểu đồ.")

    if ctype == "AUTO_FILTER":
        ok = any(ws.auto_filter and ws.auto_filter.ref for ws in wb_f.worksheets)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Có" if ok else "Không",
                    "Đã bật AutoFilter." if ok else "Chưa bật bộ lọc AutoFilter.")

    if ctype == "CONDITIONAL_FORMAT":
        ok = any(len(ws.conditional_formatting) > 0 for ws in wb_f.worksheets)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Có" if ok else "Không",
                    "Đã áp dụng Conditional Formatting." if ok else "Chưa có định dạng có điều kiện.")

    if ctype == "DATA_VALIDATION":
        ok = any(len(ws.data_validations.dataValidation) > 0 for ws in wb_f.worksheets)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Có" if ok else "Không",
                    "Đã thiết lập Data Validation." if ok else "Chưa có Data Validation.")

    if ctype == "FREEZE_PANE":
        ok = any(ws.freeze_panes is not None for ws in wb_f.worksheets)
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Có" if ok else "Không",
                    "Đã cố định dòng/cột (Freeze Panes)." if ok else "Chưa thiết lập Freeze Panes.")

    if ctype == "CONTAINS_TEXT":
        exp_low = expected.lower()
        # 1. Kiểm tra trong công thức (wb_f) trước — hỗ trợ các tiêu chí công thức/hàm (VLOOKUP, IF, SUMIF, *, -...) lưu dưới dạng CONTAINS_TEXT
        matched_formula = None
        for ws in wb_f.worksheets:
            for row in ws.iter_rows(values_only=True):
                for val in row:
                    if isinstance(val, str) and val.startswith("=") and exp_low in val.lower():
                        matched_formula = val
                        break
                if matched_formula:
                    break
            if matched_formula:
                break
        if matched_formula:
            return _res("PASSED", 1.0, matched_formula, f"Đã sử dụng công thức chứa '{expected}': {matched_formula}")

        # 2. Kiểm tra trong giá trị hiển thị (wb_v)
        ok = any(
            exp_low in str(val).lower()
            for ws in wb_v.worksheets
            for row in ws.iter_rows(values_only=True)
            for val in row
            if val is not None
        )
        return _res("PASSED" if ok else "FAILED", 1.0 if ok else 0.0, "Tìm thấy" if ok else "Không thấy",
                    "Đạt nội dung." if ok else f"Không tìm thấy '{expected}' trong bảng tính.")

    return _res("UNSUPPORTED", 0.0, "Chưa hỗ trợ tự động", f"Tiêu chí '{ctype}' cần kiểm tra thêm hoặc chuyển Java Engine.")
