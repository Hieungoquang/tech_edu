package com.ngoquanghieu.itlearning;

import com.ngoquanghieu.itlearning.certbank.repository.CertExamRepository;
import com.ngoquanghieu.itlearning.certbank.repository.ExamAttemptRepository;
import com.ngoquanghieu.itlearning.certbank.repository.TaskSubmissionRepository;
import com.ngoquanghieu.itlearning.codingpractice.repository.CodingProgressRepository;
import com.ngoquanghieu.itlearning.learningpath.service.LearningPathAiClientService;
import com.ngoquanghieu.itlearning.learningpath.service.LearningPathService;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService;
import com.ngoquanghieu.itlearning.instructor.service.StudentAnalyticsCollectorService.AccessibleCatalog;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.InjectMocks;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.security.access.AccessDeniedException;

import com.ngoquanghieu.itlearning.admin.repository.SystemSettingRepository;
import com.ngoquanghieu.itlearning.auth.repository.UserRepository;
import com.ngoquanghieu.itlearning.classroom.repository.ClassroomAttendanceRepository;
import com.ngoquanghieu.itlearning.classroom.repository.OnlineClassroomRepository;
import com.ngoquanghieu.itlearning.course.entity.Course;
import com.ngoquanghieu.itlearning.course.entity.Lesson;
import com.ngoquanghieu.itlearning.course.entity.LessonCompletion;
import com.ngoquanghieu.itlearning.course.repository.CourseRepository;
import com.ngoquanghieu.itlearning.course.repository.EnrollmentRepository;
import com.ngoquanghieu.itlearning.course.repository.LessonCompletionRepository;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningGoal;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPath;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathItem;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathRecommendation;
import com.ngoquanghieu.itlearning.learningpath.entity.LearningPathStage;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningGoalRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathAiLogRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathItemRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathProgressRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRecommendationRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathStageRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathTemplateRepository;
import com.ngoquanghieu.itlearning.learningpath.repository.LearningPathVersionRepository;
import com.ngoquanghieu.itlearning.practice.repository.PracticeSubmissionRepository;
import java.util.*;

import static org.junit.jupiter.api.Assertions.*;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.*;

@ExtendWith(MockitoExtension.class)
class LearningPathServiceTest {

    @Mock private LearningGoalRepository goalRepository;
    @Mock private LearningPathRepository pathRepository;
    @Mock private LearningPathStageRepository stageRepository;
    @Mock private LearningPathItemRepository itemRepository;
    @Mock private LearningPathProgressRepository progressRepository;
    @Mock private LearningPathRecommendationRepository recommendationRepository;
    @Mock private LearningPathVersionRepository versionRepository;
    @Mock private LearningPathTemplateRepository templateRepository;
    @Mock private LearningPathAiLogRepository aiLogRepository;

    @Mock private StudentAnalyticsCollectorService analyticsCollector;
    @Mock private LearningPathAiClientService aiClientService;

    @Mock private UserRepository userRepository;
    @Mock private CourseRepository courseRepository;
    @Mock private EnrollmentRepository enrollmentRepository;
    @Mock private LessonCompletionRepository lessonCompletionRepository;
    @Mock private PracticeSubmissionRepository practiceSubmissionRepository;
    @Mock private CodingProgressRepository codingProgressRepository;
    @Mock private ExamAttemptRepository examAttemptRepository;
    @Mock private TaskSubmissionRepository taskSubmissionRepository;
    @Mock private CertExamRepository certExamRepository;
    @Mock private OnlineClassroomRepository classroomRepository;
    @Mock private ClassroomAttendanceRepository classroomAttendanceRepository;
    @Mock private SystemSettingRepository systemSettingRepository;

    @InjectMocks
    private LearningPathService learningPathService;

    private Lesson accessibleLesson;
    private Course accessibleCourse;
    private AccessibleCatalog catalog;

    @BeforeEach
    void setup() {
        accessibleCourse = new Course();
        accessibleCourse.setId(10L);
        accessibleCourse.setTitle("Tin học văn phòng cơ bản");
        accessibleCourse.setIsActive(true);

        accessibleLesson = new Lesson();
        accessibleLesson.setId(101L);
        accessibleLesson.setCourseId(10L);
        accessibleLesson.setTitle("Bài 1: Làm quen Word");
        accessibleLesson.setDuration(25);
        accessibleLesson.setIsPublished(true);

        catalog = new AccessibleCatalog(
                Map.of(10L, accessibleCourse),
                Map.of(101L, accessibleLesson),
                Map.of(),
                Map.of(),
                Map.of(),
                Map.of()
        );

        lenient().when(goalRepository.save(any())).thenAnswer(inv -> {
            LearningGoal g = inv.getArgument(0);
            if (g.getId() == null) g.setId(1L);
            return g;
        });
        lenient().when(pathRepository.save(any())).thenAnswer(inv -> {
            LearningPath p = inv.getArgument(0);
            if (p.getId() == null) p.setId(50L);
            return p;
        });
        lenient().when(stageRepository.save(any())).thenAnswer(inv -> {
            LearningPathStage s = inv.getArgument(0);
            if (s.getId() == null) s.setId(200L);
            return s;
        });
        lenient().when(itemRepository.save(any())).thenAnswer(inv -> {
            LearningPathItem it = inv.getArgument(0);
            if (it.getId() == null) it.setId(300L);
            return it;
        });
        lenient().when(systemSettingRepository.findById(any())).thenReturn(Optional.empty());
    }

    @Test
    void newStudentWithoutData_receivesEntryAssessmentRecommendation_andNotPenalized() {
        when(analyticsCollector.collectStudentAnalytics(1L)).thenReturn(Map.of("hasData", false));
        when(analyticsCollector.collectAccessibleCatalog(1L)).thenReturn(catalog);
        when(pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(1L)).thenReturn(Optional.empty());
        when(aiClientService.generateLearningPath(any())).thenReturn(Map.of(
                "success", true,
                "ragHitsCount", 2,
                "learningPath", Map.of(
                        "title", "Lộ trình khởi đầu Tin học cơ bản",
                        "summary", "Phù hợp cho học viên mới",
                        "stages", List.of(Map.of(
                                "stageOrder", 1,
                                "title", "Chặng 1: Nền tảng",
                                "items", List.of(Map.of(
                                        "itemType", "THEORY_LESSON",
                                        "title", "Bài 1: Làm quen Word",
                                        "lessonId", 101L
                                ))
                        ))
                )
        ));

        Map<String, Object> res = learningPathService.generateLearningPath(1L, Map.of("goalType", "TIN_HOC_CO_BAN"));
        assertEquals(true, res.get("success"));
        assertEquals(false, res.get("usedTemplateFallback"));
        verify(recommendationRepository, atLeastOnce()).save(argThat(r -> "ENTRY_ASSESSMENT".equals(r.getRecommendationType())));
    }

    @Test
    void aiSuggestsInvalidOrUnauthorizedIds_filteredOutAndFallsBackIfEmpty() {
        when(analyticsCollector.collectStudentAnalytics(2L)).thenReturn(Map.of("hasData", true));
        when(analyticsCollector.collectAccessibleCatalog(2L)).thenReturn(catalog);
        when(pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(2L)).thenReturn(Optional.empty());
        when(aiClientService.generateLearningPath(any())).thenReturn(Map.of(
                "success", true,
                "ragHitsCount", 0,
                "learningPath", Map.of(
                        "title", "Lộ trình ảo",
                        "stages", List.of(Map.of(
                                "stageOrder", 1,
                                "title", "Chặng ảo",
                                "items", List.of(
                                        Map.of("itemType", "THEORY_LESSON", "title", "Không tồn tại", "lessonId", 999999L),
                                        Map.of("itemType", "DOCUMENT", "title", "Tài liệu mật", "documentId", 888888L)
                                )
                        ))
                )
        ));

        Map<String, Object> res = learningPathService.generateLearningPath(2L, Map.of("goalType", "TIN_HOC_CO_BAN"));
        assertEquals(true, res.get("usedTemplateFallback"));
        assertTrue(String.valueOf(res.get("fallbackNotice")).contains("lộ trình mẫu"));
        verify(aiLogRepository).save(argThat(log -> log.getRejectedItemsCount() == 2));
    }

    @Test
    void aiServiceError_fallsBackToTemplateWithClearNotice() {
        when(analyticsCollector.collectStudentAnalytics(3L)).thenReturn(Map.of("hasData", false));
        when(analyticsCollector.collectAccessibleCatalog(3L)).thenReturn(catalog);
        when(pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(3L)).thenReturn(Optional.empty());
        when(aiClientService.generateLearningPath(any())).thenReturn(Map.of("success", false, "error", "Connection refused"));

        Map<String, Object> res = learningPathService.generateLearningPath(3L, Map.of("goalType", "PYTHON"));
        assertEquals(true, res.get("usedTemplateFallback"));
        assertTrue(String.valueOf(res.get("fallbackNotice")).contains("không phải lộ trình được cá nhân hóa bằng AI"));
    }

    @Test
    void regeneratePath_preservesCompletedHistoryAndSavesVersionSnapshot() {
        LearningPath oldPath = new LearningPath();
        oldPath.setId(50L);
        oldPath.setUserId(4L);
        oldPath.setTitle("Lộ trình cũ");
        oldPath.setActiveVersionNumber(1);
        oldPath.setSourceType("AI_RAG");

        when(pathRepository.findFirstByUserIdOrderByUpdatedAtDesc(4L)).thenReturn(Optional.of(oldPath));
        when(pathRepository.findById(50L)).thenReturn(Optional.of(oldPath));
        when(analyticsCollector.collectStudentAnalytics(4L)).thenReturn(Map.of("hasData", true));
        when(analyticsCollector.collectAccessibleCatalog(4L)).thenReturn(catalog);
        when(aiClientService.generateLearningPath(any())).thenReturn(Map.of(
                "success", true,
                "ragHitsCount", 1,
                "learningPath", Map.of(
                        "title", "Lộ trình mới",
                        "stages", List.of(Map.of(
                                "stageOrder", 1,
                                "title", "Chặng 1",
                                "items", List.of(Map.of("itemType", "THEORY_LESSON", "title", "Bài 1", "lessonId", 101L))
                        ))
                )
        ));

        LessonCompletion lc = new LessonCompletion();
        lc.setUserId(4L);
        lc.setLessonId(101L);
        when(lessonCompletionRepository.findByUserId(4L)).thenReturn(List.of(lc));

        LearningPathStage savedStage = new LearningPathStage();
        savedStage.setId(200L);
        savedStage.setPathId(50L);
        savedStage.setStageOrder(1);
        LearningPathItem savedItem = new LearningPathItem();
        savedItem.setId(300L);
        savedItem.setPathId(50L);
        savedItem.setStageId(200L);
        savedItem.setItemType("THEORY_LESSON");
        savedItem.setLessonId(101L);

        when(stageRepository.findByPathIdOrderByStageOrderAsc(50L)).thenReturn(List.of(savedStage));
        when(itemRepository.findByPathIdOrderByItemOrderAsc(50L)).thenReturn(List.of(savedItem));

        learningPathService.generateLearningPath(4L, Map.of("goalType", "TIN_HOC_CO_BAN", "changeReason", "Đổi mục tiêu"));

        verify(versionRepository).save(argThat(v -> v.getVersionNumber() == 1));
        verify(progressRepository, never()).deleteAll(any());
        verify(progressRepository, atLeastOnce()).save(argThat(p -> Boolean.TRUE.equals(p.getCompleted()) && Objects.equals(p.getReferenceId(), 101L)));
    }

    @Test
    void lowExcelScore_triggersRemedialRecommendationOnAdaptation() {
        LearningPath path = new LearningPath();
        path.setId(60L);
        path.setUserId(5L);
        path.setGoalType("TIN_HOC_CO_BAN");

        when(pathRepository.findById(60L)).thenReturn(Optional.of(path));
        when(analyticsCollector.collectStudentAnalytics(5L)).thenReturn(Map.of(
                "hasData", true,
                "weakAreas", List.of("Microsoft Excel")
        ));
        when(analyticsCollector.collectAccessibleCatalog(5L)).thenReturn(catalog);
        when(aiClientService.adaptLearningPath(any())).thenReturn(Map.of("success", false, "error", "Offline"));
        when(recommendationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));

        Map<String, Object> res = learningPathService.adaptPath(5L, 60L, Map.of("triggerEvent", "PRACTICE_RESULT"));
        assertEquals(1, res.get("createdCount"));
        ArgumentCaptor<LearningPathRecommendation> captor = ArgumentCaptor.forClass(LearningPathRecommendation.class);
        verify(recommendationRepository).save(captor.capture());
        assertEquals("REMEDIAL", captor.getValue().getRecommendationType());
        assertTrue(captor.getValue().getReason().contains("Microsoft Excel"));
    }

    @Test
    void unauthorizedAccessToAnotherStudentPath_throwsAccessDenied() {
        LearningPath otherPath = new LearningPath();
        otherPath.setId(77L);
        otherPath.setUserId(999L);
        when(pathRepository.findById(77L)).thenReturn(Optional.of(otherPath));

        assertThrows(AccessDeniedException.class, () -> learningPathService.pausePath(1L, 77L));
        assertThrows(AccessDeniedException.class, () -> learningPathService.getInstructorStudentDetail(50L, 999L));
    }

    @Test
    void acceptRecommendation_skipsDuplicateItemAndPreservesProgress() {
        LearningPathStage stage = new LearningPathStage();
        stage.setId(210L);
        stage.setPathId(70L);
        stage.setStageOrder(1);
        stage.setStatus("IN_PROGRESS");

        LearningPathItem existingItem = new LearningPathItem();
        existingItem.setId(310L);
        existingItem.setPathId(70L);
        existingItem.setStageId(210L);
        existingItem.setLessonId(101L);
        existingItem.setTitle("Bài 1: Làm quen Word");
        existingItem.setStatus("COMPLETED");

        LearningPathRecommendation rec = new LearningPathRecommendation();
        rec.setId(88L);
        rec.setUserId(6L);
        rec.setPathId(70L);
        rec.setRecommendationType("REMEDIAL");
        rec.setTitle("Bài 1: Làm quen Word");
        rec.setReason("Ôn lại kiến thức cơ bản");
        rec.setSuggestedLessonId(101L);
        rec.setStatus("PENDING");

        when(recommendationRepository.findById(88L)).thenReturn(Optional.of(rec));
        when(recommendationRepository.save(any())).thenAnswer(inv -> inv.getArgument(0));
        when(stageRepository.findByPathIdOrderByStageOrderAsc(70L)).thenReturn(List.of(stage));
        when(itemRepository.findByPathIdOrderByItemOrderAsc(70L)).thenReturn(List.of(existingItem));

        Map<String, Object> res = learningPathService.respondRecommendation(6L, 88L, "ACCEPT");
        assertEquals(true, res.get("success"));
        assertEquals(false, res.get("appliedNewItem"));
        verify(itemRepository, never()).save(argThat(it -> it.getId() == null));
    }
}
