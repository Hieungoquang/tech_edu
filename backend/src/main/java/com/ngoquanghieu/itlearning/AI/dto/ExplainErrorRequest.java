package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ExplainErrorRequest {
    private String questionContent;
    private String selectedAnswer;
    private String correctAnswer;
    private String subjectOrTopic;
}
