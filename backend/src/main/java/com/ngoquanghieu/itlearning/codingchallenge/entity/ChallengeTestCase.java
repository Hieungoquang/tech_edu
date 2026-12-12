package com.ngoquanghieu.itlearning.codingchallenge.entity;

import jakarta.persistence.*;
import lombok.*;

@Entity
@Table(name = "challenge_test_cases")
@Data
@NoArgsConstructor
@AllArgsConstructor
public class ChallengeTestCase {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private Long challengeId;

    /** Dữ liệu đưa vào stdin */
    @Column(columnDefinition = "TEXT")
    private String input = "";

    /** Output kỳ vọng (so sánh bỏ qua khoảng trắng cuối dòng) */
    @Column(columnDefinition = "TEXT")
    private String expectedOutput = "";

    /** Test ẩn: học viên không thấy input/output */
    @Column(nullable = false)
    private Boolean hidden = false;

    @Column(nullable = false)
    private Integer orderIndex = 0;
}
