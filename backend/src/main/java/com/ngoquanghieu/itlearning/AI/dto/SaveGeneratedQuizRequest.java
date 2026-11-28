package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SaveGeneratedQuizRequest {
    private Long existingExamId;
    private Boolean createNewExam;
    private String examTitle;
    private String examCategory;
    private Integer durationMinutes;
    private Boolean saveToQuestionBank;
    private List<GeneratedQuestionDto> questions;
}
