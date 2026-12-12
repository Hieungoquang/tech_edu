package com.ngoquanghieu.itlearning.mistake.service;

import com.ngoquanghieu.itlearning.mistake.entity.MistakeCategory;
import com.ngoquanghieu.itlearning.mistake.entity.MistakeConfig;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeCategoryRepository;
import com.ngoquanghieu.itlearning.mistake.repository.MistakeConfigRepository;
import lombok.RequiredArgsConstructor;
import lombok.extern.slf4j.Slf4j;
import org.springframework.boot.CommandLineRunner;
import org.springframework.stereotype.Component;

import java.util.List;

@Component
@RequiredArgsConstructor
@Slf4j
public class MistakeDataSeeder implements CommandLineRunner {

    private final MistakeCategoryRepository categoryRepository;
    private final MistakeConfigRepository configRepository;

    @Override
    public void run(String... args) {
        try {
            if (configRepository.findByDomain("DEFAULT").isEmpty()) {
                MistakeConfig cfg = new MistakeConfig();
                cfg.setDomain("DEFAULT");
                cfg.setRequiredCorrectStreak(2);
                cfg.setSpacedIntervalsCsv("1,3,7,14,30");
                cfg.setHighPriorityMinOccurrences(3);
                cfg.setMediumPriorityMinOccurrences(2);
                cfg.setNotificationsEnabled(true);
                cfg.setActive(true);
                configRepository.save(cfg);
            }
            if (categoryRepository.count() == 0) {
                List<MistakeCategory> defaults = List.of(
                        cat("THEORY_CONCEPT", "Sai kiến thức trắc nghiệm", "THEORY", "BASIC_IT_KNOWLEDGE", 1),
                        cat("WORD_FORMAT", "Sai định dạng & bố cục Word", "OFFICE_WORD", "BASIC_WORD", 2),
                        cat("EXCEL_FORMULA", "Sai công thức & hàm Excel", "OFFICE_EXCEL", "BASIC_EXCEL", 3),
                        cat("PPT_DESIGN", "Sai bố cục & hiệu ứng PowerPoint", "OFFICE_POWERPOINT", "BASIC_POWERPOINT", 4),
                        cat("CODING_COMPILE", "Lỗi biên dịch / cú pháp", "CODING", "PROG_FUNDAMENTALS", 5),
                        cat("CODING_LOGIC", "Sai logic / test case / hiệu năng", "CODING", "PROG_ALGORITHMS", 6)
                );
                categoryRepository.saveAll(defaults);
            }
        } catch (Exception e) {
            log.warn("MistakeDataSeeder warning: {}", e.getMessage());
        }
    }

    private MistakeCategory cat(String code, String name, String domain, String compCode, int order) {
        MistakeCategory c = new MistakeCategory();
        c.setCode(code);
        c.setName(name);
        c.setDomain(domain);
        c.setDefaultCompetencyCode(compCode);
        c.setDisplayOrder(order);
        c.setActive(true);
        return c;
    }
}
