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
public class ProactiveTipResponse {
    private boolean success;
    private String tip;
    private String speechBubble;
    private String emotion; // "idle", "thinking", "success", "talking"
    private List<String> quickPrompts;
    private String sourceTitle;
    private String errorMessage;
}
