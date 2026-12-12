package com.ngoquanghieu.itlearning.practice.service;

import com.ngoquanghieu.itlearning.practice.entity.Rubric;
import com.ngoquanghieu.itlearning.practice.entity.RubricCriteria;
import com.ngoquanghieu.itlearning.practice.repository.RubricCriteriaRepository;
import com.ngoquanghieu.itlearning.practice.repository.RubricRepository;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;
import java.util.ArrayList;
import java.util.List;
import java.util.Optional;

@Service
public class RubricService {

    @Autowired
    private RubricRepository rubricRepository;

    @Autowired
    private RubricCriteriaRepository rubricCriteriaRepository;

    public Optional<Rubric> getRubricByLessonId(Long lessonId) {
        return rubricRepository.findByLessonId(lessonId);
    }

    public List<RubricCriteria> getCriteriaByLessonId(Long lessonId) {
        Optional<Rubric> rubricOpt = rubricRepository.findByLessonId(lessonId);
        if (rubricOpt.isPresent()) {
            return rubricCriteriaRepository.findByRubricIdOrderByOrderIndexAsc(rubricOpt.get().getId());
        }
        return new ArrayList<>();
    }

    @Transactional
    public Rubric saveRubricAndCriteria(Long lessonId, String title, String description, List<RubricCriteria> criteriaList) {
        Rubric rubric = rubricRepository.findByLessonId(lessonId).orElse(new Rubric());
        rubric.setLessonId(lessonId);
        rubric.setTitle(title != null && !title.trim().isEmpty() ? title : "Bộ tiêu chí chấm thực hành");
        rubric.setDescription(description);
        rubric.setUpdatedAt(LocalDateTime.now());
        if (rubric.getId() == null) {
            rubric.setCreatedAt(LocalDateTime.now());
        }

        double totalScore = 0.0;
        if (criteriaList != null) {
            for (RubricCriteria c : criteriaList) {
                totalScore += (c.getMaxScore() != null ? c.getMaxScore() : 1.0);
            }
        }
        rubric.setTotalMaxScore(totalScore > 0 ? totalScore : 10.0);
        rubric = rubricRepository.save(rubric);

        // Delete existing criteria and re-insert
        rubricCriteriaRepository.deleteByRubricId(rubric.getId());

        if (criteriaList != null && !criteriaList.isEmpty()) {
            int order = 1;
            for (RubricCriteria c : criteriaList) {
                c.setId(null);
                c.setRubricId(rubric.getId());
                if (c.getOrderIndex() == null) {
                    c.setOrderIndex(order++);
                }
                if (c.getMaxScore() == null) {
                    c.setMaxScore(1.0);
                }
            }
            rubricCriteriaRepository.saveAll(criteriaList);
        }

        return rubric;
    }

    @Transactional
    public Rubric generateDefaultRubric(Long lessonId, String practiceType) {
        String type = practiceType != null ? practiceType.toUpperCase() : "EXCEL";
        String title;
        List<RubricCriteria> defaultCriteria = new ArrayList<>();

        if (type.contains("WORD") || type.contains("DOC")) {
            title = "Bộ tiêu chí chuẩn MOS Word";
            defaultCriteria.add(new RubricCriteria(null, null, "Font chữ Times New Roman", "FONT_NAME", "Times New Roman", 1.5, 1));
            defaultCriteria.add(new RubricCriteria(null, null, "Cỡ chữ nội dung chuẩn", "FONT_SIZE", "13", 1.0, 2));
            defaultCriteria.add(new RubricCriteria(null, null, "Tiêu đề In đậm (Bold)", "TEXT_BOLD", "Bold", 1.5, 3));
            defaultCriteria.add(new RubricCriteria(null, null, "Căn lề tiêu đề Căn giữa (Center)", "ALIGNMENT", "Center", 1.5, 4));
            defaultCriteria.add(new RubricCriteria(null, null, "Tạo bảng biểu dữ liệu", "TABLE_COUNT", "1", 2.0, 5));
            defaultCriteria.add(new RubricCriteria(null, null, "Chèn hình ảnh minh họa", "IMAGE_COUNT", "1", 1.5, 6));
            defaultCriteria.add(new RubricCriteria(null, null, "Danh sách liệt kê gạch đầu dòng", "BULLET_LIST", "Có", 1.0, 7));
        } else if (type.contains("POWERPOINT") || type.contains("PPT")) {
            title = "Bộ tiêu chí chuẩn MOS PowerPoint";
            defaultCriteria.add(new RubricCriteria(null, null, "Số lượng Slide bài thuyết trình (≥ 2 slide)", "SLIDE_COUNT", "2", 3.0, 1));
            defaultCriteria.add(new RubricCriteria(null, null, "Có tiêu đề các Slide", "SLIDE_TITLE", "", 2.5, 2));
            defaultCriteria.add(new RubricCriteria(null, null, "Bố cục đối tượng trình bày (Shapes/Text)", "SHAPE_COUNT", "3", 2.5, 3));
            defaultCriteria.add(new RubricCriteria(null, null, "Chèn hình ảnh minh họa", "IMAGE_COUNT", "1", 2.0, 4));
        } else {
            title = "Bộ tiêu chí chuẩn MOS Excel";
            defaultCriteria.add(new RubricCriteria(null, null, "Sử dụng hàm tính toán AVERAGE", "EXCEL_FORMULA", "AVERAGE", 2.5, 1));
            defaultCriteria.add(new RubricCriteria(null, null, "Sử dụng hàm logic điều kiện IF", "EXCEL_FORMULA", "IF", 2.5, 2));
            defaultCriteria.add(new RubricCriteria(null, null, "Dữ liệu bảng tính đầy đủ (≥ 8 ô)", "DATA_CELLS", "8", 2.0, 3));
            defaultCriteria.add(new RubricCriteria(null, null, "Định dạng tiêu đề cột In đậm (Bold)", "HEADER_BOLD", "Có", 1.5, 4));
            defaultCriteria.add(new RubricCriteria(null, null, "Không nhập số chết tại cột tính toán", "NO_HARDCODED_NUMBERS", "0", 1.5, 5));
        }

        return saveRubricAndCriteria(lessonId, title, "Tự động sinh bởi hệ thống chấm thực hành tự động", defaultCriteria);
    }

    @Transactional
    public void deleteCriteria(Long criteriaId) {
        rubricCriteriaRepository.deleteById(criteriaId);
    }

    @Transactional
    public void deleteRubric(Long rubricId) {
        rubricCriteriaRepository.deleteByRubricId(rubricId);
        rubricRepository.deleteById(rubricId);
    }
}
