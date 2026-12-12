package com.ngoquanghieu.itlearning.course.entity;

import jakarta.persistence.*;
import java.time.LocalDateTime;

@Entity
@Table(name = "lesson_notes", indexes = {
    @Index(name = "idx_note_user_lesson", columnList = "user_id, lesson_id")
})
public class LessonNote {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(name = "user_id", nullable = false)
    private Long userId;

    @Column(name = "lesson_id", nullable = false)
    private Long lessonId;

    @Column(name = "course_id")
    private Long courseId;

    // Số giây của video tại thời điểm ghi chú (vd: 155s). Null nếu bài không có video.
    @Column(name = "timestamp_seconds")
    private Integer timestampSeconds;

    // Chuỗi hiển thị định dạng sẵn (vd: "02:35")
    @Column(name = "timestamp_display", length = 20)
    private String timestampDisplay;

    @Column(columnDefinition = "TEXT", nullable = false)
    private String content;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    @Column(name = "updated_at")
    private LocalDateTime updatedAt;

    public LessonNote() {
    }

    public LessonNote(Long userId, Long lessonId, Long courseId, Integer timestampSeconds, String timestampDisplay, String content) {
        this.userId = userId;
        this.lessonId = lessonId;
        this.courseId = courseId;
        this.timestampSeconds = timestampSeconds;
        this.timestampDisplay = timestampDisplay;
        this.content = content;
        this.createdAt = LocalDateTime.now();
        this.updatedAt = LocalDateTime.now();
    }

    @PrePersist
    protected void onCreate() {
        if (createdAt == null) createdAt = LocalDateTime.now();
        if (updatedAt == null) updatedAt = LocalDateTime.now();
    }

    @PreUpdate
    protected void onUpdate() {
        updatedAt = LocalDateTime.now();
    }

    public Long getId() {
        return id;
    }

    public void setId(Long id) {
        this.id = id;
    }

    public Long getUserId() {
        return userId;
    }

    public void setUserId(Long userId) {
        this.userId = userId;
    }

    public Long getLessonId() {
        return lessonId;
    }

    public void setLessonId(Long lessonId) {
        this.lessonId = lessonId;
    }

    public Long getCourseId() {
        return courseId;
    }

    public void setCourseId(Long courseId) {
        this.courseId = courseId;
    }

    public Integer getTimestampSeconds() {
        return timestampSeconds;
    }

    public void setTimestampSeconds(Integer timestampSeconds) {
        this.timestampSeconds = timestampSeconds;
    }

    public String getTimestampDisplay() {
        return timestampDisplay;
    }

    public void setTimestampDisplay(String timestampDisplay) {
        this.timestampDisplay = timestampDisplay;
    }

    public String getContent() {
        return content;
    }

    public void setContent(String content) {
        this.content = content;
    }

    public LocalDateTime getCreatedAt() {
        return createdAt;
    }

    public void setCreatedAt(LocalDateTime createdAt) {
        this.createdAt = createdAt;
    }

    public LocalDateTime getUpdatedAt() {
        return updatedAt;
    }

    public void setUpdatedAt(LocalDateTime updatedAt) {
        this.updatedAt = updatedAt;
    }
}
