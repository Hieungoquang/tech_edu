package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class ProactiveTipRequest {
    private Long lessonId;
    private Long courseId;
    private Long userId;
    private String pageType; // "LESSON", "PRACTICE", "EXAM", "CLASSROOM", "HOME"
    private String contextTitle;
    private String studentName;
    private String triggerReason; // "linger", "post_exam", "mistakes"
}
