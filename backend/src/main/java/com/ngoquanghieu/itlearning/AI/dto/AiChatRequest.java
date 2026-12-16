package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.util.List;
import java.util.Map;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class AiChatRequest {
    private String question;
    private Long courseId;
    private Long lessonId;
    private Long userId;
    private String contextMode; // "ALL", "COURSE", "LESSON"
    private List<Map<String, String>> history;
    private String imageBase64;
    private String imageMimeType;
}
