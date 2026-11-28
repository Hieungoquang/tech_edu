package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiChatRequest {
    private String question;
    private Long courseId;
    private Long lessonId;
    private String contextMode; // "ALL", "COURSE", "LESSON"
}
