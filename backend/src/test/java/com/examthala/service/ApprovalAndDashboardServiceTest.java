package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.when;

import com.examthala.dto.content.DashboardSummaryResponse;
import com.examthala.mapper.ContentMapper;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.ContactEnquiryRepository;
import com.examthala.repository.CurrentAffairsArticleRepository;
import com.examthala.repository.CutoffRecordRepository;
import com.examthala.repository.EditorialReviewRepository;
import com.examthala.repository.ExamPatternRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.NotificationRepository;
import com.examthala.repository.PdfImportJobRepository;
import com.examthala.repository.PreparationRoadmapRepository;
import com.examthala.repository.PreparationStrategyRepository;
import com.examthala.repository.QuestionIssueReportRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.repository.StudyResourceRepository;
import com.examthala.repository.SyllabusRepository;
import com.examthala.repository.TestAttemptRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;

class ApprovalAndDashboardServiceTest {

    @Test
    void computesRealCountsAcrossAllModulesWithoutFabricatedValues() {
        CategoryRepository categoryRepo = mock(CategoryRepository.class);
        RecruitingBodyRepository bodyRepo = mock(RecruitingBodyRepository.class);
        ExaminationRepository examRepo = mock(ExaminationRepository.class);
        NotificationRepository notifRepo = mock(NotificationRepository.class);
        SyllabusRepository syllabusRepo = mock(SyllabusRepository.class);
        ExamPatternRepository patternRepo = mock(ExamPatternRepository.class);
        StudyResourceRepository resourceRepo = mock(StudyResourceRepository.class);
        PreparationRoadmapRepository roadmapRepo = mock(PreparationRoadmapRepository.class);
        PreparationStrategyRepository strategyRepo = mock(PreparationStrategyRepository.class);
        CutoffRecordRepository cutoffRepo = mock(CutoffRecordRepository.class);
        CurrentAffairsArticleRepository affairsRepo = mock(CurrentAffairsArticleRepository.class);
        EditorialReviewRepository reviewRepo = mock(EditorialReviewRepository.class);
        MockTestRepository mockTestRepo = mock(MockTestRepository.class);
        QuestionRepository questionRepo = mock(QuestionRepository.class);
        QuestionIssueReportRepository issueRepo = mock(QuestionIssueReportRepository.class);
        TestAttemptRepository attemptRepo = mock(TestAttemptRepository.class);
        PdfImportJobRepository pdfJobRepo = mock(PdfImportJobRepository.class);
        ContactEnquiryRepository enquiryRepo = mock(ContactEnquiryRepository.class);
        AuditLogService auditLogService = mock(AuditLogService.class);

        when(examRepo.count()).thenReturn(12L);
        when(examRepo.countByEditorialStatus("published")).thenReturn(9L);
        when(notifRepo.count()).thenReturn(7L);
        when(notifRepo.countByEditorialStatus("published")).thenReturn(5L);
        when(notifRepo.findAll(any(Pageable.class))).thenReturn(Page.empty());
        when(resourceRepo.count()).thenReturn(15L);
        when(resourceRepo.countByEditorialStatus("published")).thenReturn(11L);
        when(mockTestRepo.count()).thenReturn(6L);
        when(mockTestRepo.countByEditorialStatus("published")).thenReturn(4L);
        when(mockTestRepo.countByEditorialStatus("pending_review")).thenReturn(1L);
        when(questionRepo.countByArchivedFalse()).thenReturn(240L);
        when(questionRepo.countByArchivedFalseAndVerificationStatus("verified")).thenReturn(210L);
        when(issueRepo.countByStatus("open")).thenReturn(3L);
        when(attemptRepo.countBySubmittedAtIsNotNull()).thenReturn(18L);
        when(attemptRepo.countBySubmittedAtIsNull()).thenReturn(4L);
        when(pdfJobRepo.count()).thenReturn(5L);
        when(pdfJobRepo.countByStatus("extracting")).thenReturn(1L);
        when(pdfJobRepo.countByStatus("ready_for_verification")).thenReturn(2L);
        when(pdfJobRepo.countByStatus("completed")).thenReturn(2L);
        when(enquiryRepo.countByStatus("new")).thenReturn(3L);
        when(auditLogService.listRecent(8)).thenReturn(List.of());

        ApprovalAndDashboardService service = new ApprovalAndDashboardService(
                categoryRepo, bodyRepo, examRepo, notifRepo, syllabusRepo, patternRepo,
                resourceRepo, roadmapRepo, strategyRepo, cutoffRepo, affairsRepo, reviewRepo,
                mockTestRepo, questionRepo, issueRepo, attemptRepo, pdfJobRepo, enquiryRepo,
                mock(TaxonomyAndExamService.class),
                mock(NotificationAndLearningService.class),
                mock(GuidanceAndAffairsService.class),
                auditLogService,
                new ContentMapper(),
                new ContentQueryHelper()
        );

        DashboardSummaryResponse summary = service.getDashboardSummary();
        assertThat(summary.totalExaminations()).isEqualTo(12L);
        assertThat(summary.publishedExaminations()).isEqualTo(9L);
        assertThat(summary.totalPublishedContent()).isEqualTo(29L);
        assertThat(summary.totalMockTests()).isEqualTo(6L);
        assertThat(summary.verifiedQuestions()).isEqualTo(210L);
        assertThat(summary.openIssueReports()).isEqualTo(3L);
        assertThat(summary.totalTestAttempts()).isEqualTo(22L);
        assertThat(summary.activePdfImportJobs()).isEqualTo(1L);
        assertThat(summary.readyForVerificationPdfJobs()).isEqualTo(2L);
        assertThat(summary.newContactEnquiries()).isEqualTo(3L);
        assertThat(summary.pendingReviews()).isEqualTo(1L);
        assertThat(summary.moduleInventory()).hasSize(13);
    }
}
