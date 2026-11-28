package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiQuizRequest {
    private Long lessonId;
    private Long documentId;
    private String topic;
    private String category;
    
    @Builder.Default
    private Integer numQuestions = 5;
    
    @Builder.Default
    private Integer difficulty = 2; // 1 = Dễ, 2 = Trung bình, 3 = Khó
}
