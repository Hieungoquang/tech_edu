package com.ngoquanghieu.itlearning.AI.dto;

import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class SourceCitation {
    private String sourceTitle;
    private Integer pageNumber;
    private String snippet;
    private double similarityScore;
}
