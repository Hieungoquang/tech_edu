package com.ngoquanghieu.itlearning.competency.service;

import com.ngoquanghieu.itlearning.competency.entity.Competency;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyGroup;
import com.ngoquanghieu.itlearning.competency.entity.CompetencyScoringConfig;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyGroupRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyRepository;
import com.ngoquanghieu.itlearning.competency.repository.CompetencyScoringConfigRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.math.BigDecimal;
import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class CompetencyDataSeeder implements CommandLineRunner {

    private final CompetencyGroupRepository groupRepository;
    private final CompetencyRepository competencyRepository;
    private final CompetencyScoringConfigRepository configRepository;

    @Override
    public void run(String... args) {
        try {
            seedDefaultConfig();
            if (groupRepository.count() > 0) return;

            CompetencyGroup basic = saveGroup("TIN_HOC_CO_BAN", "Tin học cơ bản",
                    "Nhóm năng lực Ứng dụng CNTT cơ bản gồm 6 kỹ năng cốt lõi.", 1);
            CompetencyGroup adv = saveGroup("TIN_HOC_NANG_CAO", "Tin học nâng cao",
                    "Nhóm năng lực Tin học văn phòng nâng cao (Word, Excel, PowerPoint).", 2);
            CompetencyGroup prog = saveGroup("LAP_TRINH", "Lập trình",
                    "Nhóm năng lực lập trình Python, Java và tư duy thuật toán.", 3);

            // Tin học cơ bản (6 kỹ năng)
            saveSkill(basic.getId(), null, "BASIC_IT_KNOWLEDGE", "Kiến thức công nghệ thông tin", "Kiến thức nền tảng về phần cứng, phần mềm và mạng máy tính.", 1);
            saveSkill(basic.getId(), null, "BASIC_COMPUTER_USE", "Sử dụng máy tính", "Quản lý tệp, thư mục, hệ điều hành và thao tác cơ bản.", 2);
            Competency wordBasic = saveSkill(basic.getId(), null, "BASIC_WORD", "Microsoft Word cơ bản", "Soạn thảo, định dạng văn bản, bảng biểu và in ấn cơ bản.", 3);
            Competency excelBasic = saveSkill(basic.getId(), null, "BASIC_EXCEL", "Microsoft Excel cơ bản", "Xử lý bảng tính, công thức, hàm và biểu đồ cơ bản.", 4);
            saveSkill(basic.getId(), null, "BASIC_POWERPOINT", "Microsoft PowerPoint cơ bản", "Thiết kế bài trình chiếu, bố cục và hiệu ứng cơ bản.", 5);
            saveSkill(basic.getId(), null, "BASIC_INTERNET", "Internet cơ bản", "Tìm kiếm thông tin, thư điện tử và an toàn trực tuyến.", 6);

            // Kiến thức thành phần của Word cơ bản & Excel cơ bản
            saveSkill(basic.getId(), wordBasic.getId(), "BASIC_WORD_FORMAT", "Định dạng văn bản & đoạn văn", "Font chữ, cỡ chữ, căn lề, khoảng cách dòng.", 1);
            saveSkill(basic.getId(), wordBasic.getId(), "BASIC_WORD_TABLE", "Bảng biểu & Chèn đối tượng", "Tạo bảng, hình ảnh, tiêu đề đầu/cuối trang.", 2);

            List<String[]> excelSubs = List.of(
                    new String[]{"BASIC_EXCEL_INPUT_FORMAT", "Nhập và định dạng dữ liệu"},
                    new String[]{"BASIC_EXCEL_CELL_REF", "Địa chỉ ô"},
                    new String[]{"BASIC_EXCEL_FORMULA", "Công thức"},
                    new String[]{"BASIC_EXCEL_MATH_FUNC", "Hàm tính toán"},
                    new String[]{"BASIC_EXCEL_IF_FUNC", "Hàm điều kiện"},
                    new String[]{"BASIC_EXCEL_LOOKUP_FUNC", "Hàm tra cứu"},
                    new String[]{"BASIC_EXCEL_SORT_FILTER", "Sắp xếp và lọc dữ liệu"},
                    new String[]{"BASIC_EXCEL_CHART", "Biểu đồ"}
            );
            int idx = 1;
            for (String[] sub : excelSubs) {
                saveSkill(basic.getId(), excelBasic.getId(), sub[0], sub[1], "Kiến thức thành phần thuộc Microsoft Excel cơ bản.", idx++);
            }

            // Tin học nâng cao (3 kỹ năng)
            saveSkill(adv.getId(), null, "ADV_WORD", "Microsoft Word nâng cao", "Styles, Mục lục tự động, Mail Merge, Section & Bảo mật văn bản.", 1);
            Competency excelAdv = saveSkill(adv.getId(), null, "ADV_EXCEL", "Microsoft Excel nâng cao", "Hàm lồng nhau, PivotTable, Conditional Formatting, Data Validation.", 2);
            saveSkill(adv.getId(), excelAdv.getId(), "ADV_EXCEL_PIVOT", "PivotTable & Phân tích dữ liệu", "Tổng hợp dữ liệu đa chiều bằng PivotTable.", 1);
            saveSkill(adv.getId(), excelAdv.getId(), "ADV_EXCEL_LOOKUP", "Hàm tra cứu & Điều kiện nâng cao", "VLOOKUP/XLOOKUP, INDEX-MATCH, SUMIFS/COUNTIFS.", 2);
            saveSkill(adv.getId(), null, "ADV_POWERPOINT", "Microsoft PowerPoint nâng cao", "Slide Master, Animation nâng cao, Trigger và Đa phương tiện.", 3);

            // Nhóm Lập trình (4 kỹ năng)
            saveSkill(prog.getId(), null, "PROG_FUNDAMENTALS", "Kiến thức lập trình", "Biến, kiểu dữ liệu, rẽ nhánh, vòng lặp và hàm.", 1);
            saveSkill(prog.getId(), null, "PROG_PYTHON", "Python", "Cú pháp Python, cấu trúc dữ liệu List/Dict/Set và xử lý bài toán.", 2);
            saveSkill(prog.getId(), null, "PROG_JAVA", "Java", "Lập trình hướng đối tượng Java, Collections và xử lý ngoại lệ.", 3);
            saveSkill(prog.getId(), null, "PROG_ALGORITHMS", "Thuật toán và tư duy lập trình", "Độ phức tạp, tìm kiếm, sắp xếp, đệ quy và xử lý chuỗi.", 4);

            log.info("Seeded hierarchical competency catalog.");
        } catch (Exception e) {
            log.warn("CompetencyDataSeeder warning: {}", e.getMessage());
        }
    }

    private void seedDefaultConfig() {
        if (configRepository.findFirstByGroupIdIsNullAndActiveTrueOrderByVersionNumberDesc().isEmpty()) {
            CompetencyScoringConfig cfg = new CompetencyScoringConfig();
            cfg.setVersionNumber(1);
            cfg.setPracticeWeight(new BigDecimal("0.20"));
            cfg.setPracticalWeight(new BigDecimal("0.30"));
            cfg.setAssessmentWeight(new BigDecimal("0.50"));
            cfg.setCodingWeight(new BigDecimal("1.00"));
            cfg.setMinEvidences(2);
            cfg.setAggregationPolicy("LATEST");
            cfg.setActive(true);
            cfg.setChangeNote("Cấu hình mặc định hệ thống");
            configRepository.save(cfg);
        }
    }

    private CompetencyGroup saveGroup(String code, String name, String desc, int order) {
        CompetencyGroup g = new CompetencyGroup();
        g.setCode(code);
        g.setName(name);
        g.setDescription(desc);
        g.setDisplayOrder(order);
        g.setActive(true);
        return groupRepository.save(g);
    }

    private Competency saveSkill(Long groupId, Long parentId, String code, String name, String desc, int order) {
        Competency c = new Competency();
        c.setGroupId(groupId);
        c.setParentId(parentId);
        c.setCode(code);
        c.setName(name);
        c.setDescription(desc);
        c.setNodeType(parentId == null ? "SKILL" : "SUB_SKILL");
        c.setDisplayOrder(order);
        c.setActive(true);
        return competencyRepository.save(c);
    }
}
