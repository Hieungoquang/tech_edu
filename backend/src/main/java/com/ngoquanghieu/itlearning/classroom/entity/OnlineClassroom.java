package com.ngoquanghieu.itlearning.classroom.entity;

import jakarta.persistence.*;
import lombok.AllArgsConstructor;
import lombok.Builder;
import lombok.Data;
import lombok.NoArgsConstructor;

import java.time.LocalDateTime;

@Entity
@Table(name = "online_classrooms")
@Data
@NoArgsConstructor
@AllArgsConstructor
@Builder
public class OnlineClassroom {

    @Id
    @GeneratedValue(strategy = GenerationType.IDENTITY)
    private Long id;

    @Column(nullable = false)
    private String title;

    @Column(columnDefinition = "TEXT")
    private String description;

    @Column(length = 100)
    private String subject;

    /**
     * Nền tảng học trực tuyến: GOOGLE_MEET hoặc MS_TEAMS
     */
    @Column(nullable = false, length = 50)
    @Builder.Default
    private String platform = "GOOGLE_MEET";

    @Column(name = "meeting_url", nullable = false, length = 1000)
    private String meetingUrl;

    @Column(name = "meeting_code", length = 150)
    private String meetingCode;

    @Column(name = "instructor_name", nullable = false)
    private String instructorName;

    @Column(name = "created_by_user_id")
    private Long createdByUserId;

    @Column(name = "course_id")
    private Long courseId;

    @Column(name = "course_title", length = 255)
    private String courseTitle;

    @Column(name = "recording_url", length = 1000)
    private String recordingUrl;

    @Column(name = "materials_url", length = 1000)
    private String materialsUrl;

    @Column(name = "schedule_text", length = 255)
    private String scheduleText;

    @Column(name = "start_time")
    private LocalDateTime startTime;

    @Column(name = "end_time")
    private LocalDateTime endTime;

    /**
     * Trạng thái lớp học: LIVE (Đang diễn ra), UPCOMING (Sắp diễn ra), ENDED (Đã kết thúc)
     */
    @Column(nullable = false, length = 30)
    @Builder.Default
    private String status = "LIVE";

    @Column(name = "max_participants")
    @Builder.Default
    private Integer maxParticipants = 100;

    @Column(name = "thumbnail_url", length = 500)
    private String thumbnailUrl;

    @Column(name = "weekly_days", length = 100)
    private String weeklyDays;

    @Column(name = "access_type", length = 30)
    @Builder.Default
    private String accessType = "PUBLIC";

    @Column(name = "require_approval")
    @Builder.Default
    private Boolean requireApproval = true;

    @Column(name = "enable_attendance")
    @Builder.Default
    private Boolean enableAttendance = true;

    @Column(name = "enable_ai_assistant")
    @Builder.Default
    private Boolean enableAiAssistant = true;

    @Column(name = "is_active", nullable = false)
    @Builder.Default
    private Boolean isActive = true;

    @Column(name = "is_locked")
    @Builder.Default
    private Boolean isLocked = false;

    @Column(name = "rating")
    @Builder.Default
    private Double rating = 5.0;

    @Column(name = "rating_count")
    @Builder.Default
    private Integer ratingCount = 0;

    @Transient
    @Builder.Default
    private Long attendeeCount = 0L;

    @Transient
    @Builder.Default
    private Long questionCount = 0L;

    @Transient
    @Builder.Default
    private Long materialCount = 0L;

    @Transient
    @Builder.Default
    private Long assignmentCount = 0L;

    @Transient
    @Builder.Default
    private Boolean isAttended = false;

    @Transient
    @Builder.Default
    private Boolean isEnrolled = false;

    @Column(name = "created_at")
    private LocalDateTime createdAt;

    public boolean isAudioRecording() {
        if (this.recordingUrl == null || this.recordingUrl.isBlank()) return false;
        String lower = this.recordingUrl.toLowerCase();
        return lower.endsWith(".mp3") || lower.endsWith(".wav") || lower.endsWith(".ogg")
                || lower.endsWith(".m4a") || (lower.endsWith(".webm") && lower.contains("audio"));
    }

    public boolean isDirectVideoFile() {
        if (this.recordingUrl == null || this.recordingUrl.isBlank()) return false;
        String lower = this.recordingUrl.toLowerCase();
        return lower.endsWith(".mp4") || (lower.endsWith(".webm") && !lower.contains("audio"));
    }

    public String getEmbeddedRecordingUrl() {
        if (this.recordingUrl == null || this.recordingUrl.isBlank()) return null;
        String url = this.recordingUrl.trim();
        if (url.contains("youtube.com/watch?v=")) {
            int idx = url.indexOf("v=");
            String vid = url.substring(idx + 2);
            int amp = vid.indexOf('&');
            if (amp != -1) vid = vid.substring(0, amp);
            return "https://www.youtube.com/embed/" + vid;
        }
        if (url.contains("youtu.be/")) {
            int idx = url.indexOf("youtu.be/");
            String vid = url.substring(idx + 9);
            int q = vid.indexOf('?');
            if (q != -1) vid = vid.substring(0, q);
            return "https://www.youtube.com/embed/" + vid;
        }
        if (url.contains("drive.google.com/file/d/")) {
            int start = url.indexOf("/d/") + 3;
            int end = url.indexOf('/', start);
            String fileId = (end != -1) ? url.substring(start, end) : url.substring(start);
            return "https://drive.google.com/file/d/" + fileId + "/preview";
        }
        return null;
    }

    @PrePersist
    public void prePersist() {
        if (this.createdAt == null) {
            this.createdAt = LocalDateTime.now();
        }
        if (this.isActive == null) {
            this.isActive = true;
        }
        if (this.isLocked == null) {
            this.isLocked = false;
        }
        if (this.rating == null || this.rating <= 0) {
            this.rating = 5.0;
        }
        if (this.ratingCount == null) {
            this.ratingCount = 0;
        }
        if (this.status == null || this.status.trim().isEmpty()) {
            this.status = "LIVE";
        }
        if (this.platform == null || this.platform.trim().isEmpty()) {
            this.platform = "GOOGLE_MEET";
        }
        if (this.maxParticipants == null || this.maxParticipants <= 0) {
            this.maxParticipants = 100;
        }
    }

    public String getGoogleCalendarLink() {
        LocalDateTime start = this.startTime != null ? this.startTime : LocalDateTime.now();
        LocalDateTime end = this.endTime != null ? this.endTime : start.plusHours(2);
        java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss");
        try {
            String startStr = start.format(fmt);
            String endStr = end.format(fmt);
            String titleEnc = java.net.URLEncoder.encode(this.title != null ? this.title : "Lớp học trực tuyến", java.nio.charset.StandardCharsets.UTF_8);
            String desc = (this.description != null ? this.description : "")
                    + (this.courseTitle != null ? "\nKhóa học: " + this.courseTitle : "")
                    + (this.instructorName != null ? "\nGiảng viên: " + this.instructorName : "")
                    + "\nLink phòng học: " + (this.meetingUrl != null ? this.meetingUrl : "");
            String descEnc = java.net.URLEncoder.encode(desc, java.nio.charset.StandardCharsets.UTF_8);
            String locEnc = java.net.URLEncoder.encode(this.meetingUrl != null ? this.meetingUrl : "", java.nio.charset.StandardCharsets.UTF_8);
            return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=" + titleEnc
                    + "&dates=" + startStr + "/" + endStr
                    + "&ctz=Asia/Ho_Chi_Minh"
                    + "&details=" + descEnc
                    + "&location=" + locEnc;
        } catch (Exception e) {
            return "https://calendar.google.com/calendar/render?action=TEMPLATE&text=Lop+hoc+truc+tuyen";
        }
    }

    public String toIcsContent() {
        LocalDateTime start = this.startTime != null ? this.startTime : LocalDateTime.now();
        LocalDateTime end = this.endTime != null ? this.endTime : start.plusHours(2);
        java.time.format.DateTimeFormatter fmt = java.time.format.DateTimeFormatter.ofPattern("yyyyMMdd'T'HHmmss");
        String dtStart = start.format(fmt);
        String dtEnd = end.format(fmt);
        String safeSummary = this.title != null ? this.title.replace("\n", " ").replace("\r", "") : "Lớp học trực tuyến TechEdu";
        String safeDesc = (this.description != null ? this.description.replace("\n", "\\n") : "")
                + (this.meetingUrl != null ? "\\nPhòng học: " + this.meetingUrl : "");
        String safeLoc = this.meetingUrl != null ? this.meetingUrl : "Online";

        return "BEGIN:VCALENDAR\r\n" +
                "VERSION:2.0\r\n" +
                "PRODID:-//TechEdu Online Classroom//VI\r\n" +
                "CALSCALE:GREGORIAN\r\n" +
                "METHOD:PUBLISH\r\n" +
                "BEGIN:VEVENT\r\n" +
                "UID:techedu-classroom-" + (this.id != null ? this.id : System.currentTimeMillis()) + "@techedu.vn\r\n" +
                "DTSTAMP:" + LocalDateTime.now().format(fmt) + "\r\n" +
                "DTSTART;TZID=Asia/Ho_Chi_Minh:" + dtStart + "\r\n" +
                "DTEND;TZID=Asia/Ho_Chi_Minh:" + dtEnd + "\r\n" +
                "SUMMARY:" + safeSummary + "\r\n" +
                "DESCRIPTION:" + safeDesc + "\r\n" +
                "LOCATION:" + safeLoc + "\r\n" +
                "STATUS:CONFIRMED\r\n" +
                "END:VEVENT\r\n" +
                "END:VCALENDAR\r\n";
    }
}
