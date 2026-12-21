package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.Mockito.when;

import com.examthala.dto.content.CutoffRecordRequest;
import com.examthala.dto.content.NotificationRequest;
import com.examthala.entity.CutoffRecord;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ForbiddenException;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.CurrentAffairsArticleRepository;
import com.examthala.repository.CutoffRecordRepository;
import com.examthala.repository.EditorialReviewRepository;
import com.examthala.repository.ExamPatternRepository;
import com.examthala.repository.NotificationRepository;
import com.examthala.repository.PreparationRoadmapRepository;
import com.examthala.repository.PreparationStrategyRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.repository.SyllabusRepository;
import com.examthala.security.AuthenticatedUser;
import java.math.BigDecimal;
import java.time.LocalDate;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class NotificationAndLearningServiceTest {

    @Mock private NotificationRepository notificationRepository;
    @Mock private SyllabusRepository syllabusRepository;
    @Mock private ExamPatternRepository examPatternRepository;
    @Mock private StudyResourceRepository studyResourceRepository;
    @Mock private PreparationRoadmapRepository roadmapRepository;
    @Mock private PreparationStrategyRepository strategyRepository;
    @Mock private CutoffRecordRepository cutoffRepository;
    @Mock private CurrentAffairsArticleRepository affairsRepository;
    @Mock private TaxonomyAndExamService taxonomyAndExamService;
    @Mock private EditorialReviewRepository editorialReviewRepository;
    @Mock private AuditLogService auditLogService;

    private NotificationAndLearningService notificationService;
    private GuidanceAndAffairsService guidanceService;

    private final AuthenticatedUser editor = new AuthenticatedUser(
            "u-ed", "ed@examthala.example", "Editor", 0,
            "CONTENT_EDITOR", "Content Editor",
            List.of("CONTENT_EDITOR"),
            List.of("notifications:draft", "study_resources:write")
    );

    @BeforeEach
    void setUp() {
        EditorialWorkflowService workflow = new EditorialWorkflowService(editorialReviewRepository);
        ContentMapper mapper = new ContentMapper();
        ContentQueryHelper helper = new ContentQueryHelper();

        notificationService = new NotificationAndLearningService(
                notificationRepository, syllabusRepository, examPatternRepository, studyResourceRepository,
                taxonomyAndExamService, workflow, auditLogService, mapper, helper
        );
        guidanceService = new GuidanceAndAffairsService(
                roadmapRepository, strategyRepository, cutoffRepository, affairsRepository,
                taxonomyAndExamService, workflow, auditLogService, mapper, helper
        );
    }

    @Test
    void createNotificationRejectsApplicationEndDateBeforeStartDate() {
        when(notificationRepository.existsBySlugIgnoreCase("notice-2026")).thenReturn(false);

        NotificationRequest request = new NotificationRequest(
                "notice-2026", "exam-1", "cat-1", "rb-1",
                "Notice 2026", "அறிவிப்பு 2026", "Summary", "2026",
                LocalDate.of(2026, 3, 1),
                LocalDate.of(2026, 4, 15),
                LocalDate.of(2026, 4, 1),
                LocalDate.of(2026, 6, 20),
                "500 vacancies", "Rs. 100", List.of(),
                "upcoming", "draft", false
        );

        assertThatThrownBy(() -> notificationService.createNotification(request, editor))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("Application end date");
    }

    @Test
    void createCutoffRejectsMarksExceedingMaximumMarks() {
        CutoffRecordRequest request = new CutoffRecordRequest(
                "exam-1", "2025", "Prelims", "General",
                new BigDecimal("210.50"), new BigDecimal("200.00"),
                true, "Note", "draft"
        );

        assertThatThrownBy(() -> guidanceService.createCutoff(request, editor))
                .isInstanceOf(BadRequestException.class)
                .hasMessageContaining("cannot exceed maximum marks");
    }

    @Test
    void deletePublishedCutoffRequiresApprovalPermission() {
        CutoffRecord record = new CutoffRecord();
        record.setId("cut-1");
        record.setEditorialStatus("published");
        when(cutoffRepository.findById("cut-1")).thenReturn(Optional.of(record));

        assertThatThrownBy(() -> guidanceService.deleteCutoff("cut-1", editor))
                .isInstanceOf(ForbiddenException.class)
                .hasMessageContaining("approval permission");
    }
}
