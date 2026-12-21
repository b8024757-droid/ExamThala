package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.content.ApprovalQueueItemResponse;
import com.examthala.dto.content.AuditEntryResponse;
import com.examthala.dto.content.DashboardSummaryResponse;
import com.examthala.dto.content.EditorialReviewResponse;
import com.examthala.dto.content.EditorialStatusTransitionRequest;
import com.examthala.dto.content.NotificationResponse;
import com.examthala.entity.Category;
import com.examthala.entity.CurrentAffairsArticle;
import com.examthala.entity.CutoffRecord;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.ExamPattern;
import com.examthala.entity.Examination;
import com.examthala.entity.Notification;
import com.examthala.entity.PreparationRoadmap;
import com.examthala.entity.PreparationStrategy;
import com.examthala.entity.RecruitingBody;
import com.examthala.entity.StudyResource;
import com.examthala.entity.Syllabus;
import com.examthala.exception.BadRequestException;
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
import com.examthala.security.AuthenticatedUser;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Sort;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Unified editorial approval queue, review history, status transition dispatcher,
 * and database-backed Phase 3 dashboard summary.
 */
@Service
public class ApprovalAndDashboardService {

    private static final String PUBLISHED = EditorialStatus.PUBLISHED.getValue();
    private static final String PENDING_REVIEW = EditorialStatus.PENDING_REVIEW.getValue();
    private static final String CHANGES_REQUESTED = EditorialStatus.CHANGES_REQUESTED.getValue();
    private static final String DRAFT = EditorialStatus.DRAFT.getValue();

    private static final List<String> DEFAULT_QUEUE_STATUSES = List.of(PENDING_REVIEW, CHANGES_REQUESTED);
    private static final Set<String> VALID_EDITORIAL = Set.of(
            "draft", "pending_review", "changes_requested", "approved", "published", "rejected", "archived"
    );
    private static final Set<String> VALID_ENTITY_TYPES = Set.of(
            "category", "recruiting_body", "examination", "notification", "syllabus",
            "exam_pattern", "study_resource", "roadmap", "strategy", "cutoff", "current_affairs"
    );

    private final CategoryRepository categoryRepository;
    private final RecruitingBodyRepository recruitingBodyRepository;
    private final ExaminationRepository examinationRepository;
    private final NotificationRepository notificationRepository;
    private final SyllabusRepository syllabusRepository;
    private final ExamPatternRepository examPatternRepository;
    private final StudyResourceRepository studyResourceRepository;
    private final PreparationRoadmapRepository roadmapRepository;
    private final PreparationStrategyRepository strategyRepository;
    private final CutoffRecordRepository cutoffRepository;
    private final CurrentAffairsArticleRepository affairsRepository;
    private final EditorialReviewRepository editorialReviewRepository;
    private final MockTestRepository mockTestRepository;
    private final QuestionRepository questionRepository;
    private final QuestionIssueReportRepository issueReportRepository;
    private final TestAttemptRepository testAttemptRepository;
    private final PdfImportJobRepository pdfImportJobRepository;
    private final ContactEnquiryRepository contactEnquiryRepository;
    private final TaxonomyAndExamService taxonomyAndExamService;
    private final NotificationAndLearningService notificationAndLearningService;
    private final GuidanceAndAffairsService guidanceAndAffairsService;
    private final AuditLogService auditLogService;
    private final ContentMapper mapper;
    private final ContentQueryHelper queryHelper;

    public ApprovalAndDashboardService(
            CategoryRepository categoryRepository,
            RecruitingBodyRepository recruitingBodyRepository,
            ExaminationRepository examinationRepository,
            NotificationRepository notificationRepository,
            SyllabusRepository syllabusRepository,
            ExamPatternRepository examPatternRepository,
            StudyResourceRepository studyResourceRepository,
            PreparationRoadmapRepository roadmapRepository,
            PreparationStrategyRepository strategyRepository,
            CutoffRecordRepository cutoffRepository,
            CurrentAffairsArticleRepository affairsRepository,
            EditorialReviewRepository editorialReviewRepository,
            MockTestRepository mockTestRepository,
            QuestionRepository questionRepository,
            QuestionIssueReportRepository issueReportRepository,
            TestAttemptRepository testAttemptRepository,
            PdfImportJobRepository pdfImportJobRepository,
            ContactEnquiryRepository contactEnquiryRepository,
            TaxonomyAndExamService taxonomyAndExamService,
            NotificationAndLearningService notificationAndLearningService,
            GuidanceAndAffairsService guidanceAndAffairsService,
            AuditLogService auditLogService,
            ContentMapper mapper,
            ContentQueryHelper queryHelper
    ) {
        this.categoryRepository = categoryRepository;
        this.recruitingBodyRepository = recruitingBodyRepository;
        this.examinationRepository = examinationRepository;
        this.notificationRepository = notificationRepository;
        this.syllabusRepository = syllabusRepository;
        this.examPatternRepository = examPatternRepository;
        this.studyResourceRepository = studyResourceRepository;
        this.roadmapRepository = roadmapRepository;
        this.strategyRepository = strategyRepository;
        this.cutoffRepository = cutoffRepository;
        this.affairsRepository = affairsRepository;
        this.editorialReviewRepository = editorialReviewRepository;
        this.mockTestRepository = mockTestRepository;
        this.questionRepository = questionRepository;
        this.issueReportRepository = issueReportRepository;
        this.testAttemptRepository = testAttemptRepository;
        this.pdfImportJobRepository = pdfImportJobRepository;
        this.contactEnquiryRepository = contactEnquiryRepository;
        this.taxonomyAndExamService = taxonomyAndExamService;
        this.notificationAndLearningService = notificationAndLearningService;
        this.guidanceAndAffairsService = guidanceAndAffairsService;
        this.auditLogService = auditLogService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
    }

    @Transactional(readOnly = true)
    public PagedResponse<ApprovalQueueItemResponse> listApprovalQueue(
            String statusFilter,
            String entityTypeFilter,
            String q,
            int page,
            int size
    ) {
        List<String> statuses = resolveQueueStatuses(statusFilter);
        String normalizedType = queryHelper.normalizeFilter(entityTypeFilter, VALID_ENTITY_TYPES, "entityType");
        String normalizedQuery = queryHelper.normalizeSearchQuery(q);
        String lowerQuery = normalizedQuery != null ? normalizedQuery.toLowerCase(Locale.ROOT) : null;

        List<ApprovalQueueItemResponse> items = collectQueueItems(statuses, normalizedType);
        if (lowerQuery != null) {
            items = items.stream()
                    .filter(item -> containsIgnoreCase(item.title(), lowerQuery)
                            || containsIgnoreCase(item.contextLabel(), lowerQuery)
                            || containsIgnoreCase(item.entityType(), lowerQuery))
                    .toList();
        }

        List<ApprovalQueueItemResponse> sorted = items.stream()
                .sorted(Comparator.comparing(
                        ApprovalQueueItemResponse::updatedAt,
                        Comparator.nullsLast(Comparator.reverseOrder())
                ))
                .toList();

        int safePage = Math.max(0, page);
        int safeSize = size <= 0 ? 20 : Math.min(size, ContentQueryHelper.MAX_PAGE_SIZE);
        int fromIndex = safePage * safeSize;
        if (fromIndex >= sorted.size()) {
            int totalPages = sorted.isEmpty() ? 0 : (int) Math.ceil((double) sorted.size() / safeSize);
            return new PagedResponse<>(List.of(), safePage, safeSize, sorted.size(), totalPages);
        }
        int toIndex = Math.min(fromIndex + safeSize, sorted.size());
        int totalPages = (int) Math.ceil((double) sorted.size() / safeSize);
        return new PagedResponse<>(sorted.subList(fromIndex, toIndex), safePage, safeSize, sorted.size(), totalPages);
    }

    @Transactional
    public ApprovalQueueItemResponse transitionEntityStatus(
            String entityType,
            String id,
            EditorialStatusTransitionRequest request,
            AuthenticatedUser actor
    ) {
        String type = normalizeRequiredEntityType(entityType);
        return switch (type) {
            case "category" -> {
                var r = taxonomyAndExamService.transitionCategoryStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("category", r.id(), r.name(), r.editorialStatus(), r.updatedAt(), "Taxonomy");
            }
            case "recruiting_body" -> {
                var r = taxonomyAndExamService.transitionRecruitingBodyStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("recruiting_body", r.id(), r.acronym() + " — " + r.name(), r.editorialStatus(), r.updatedAt(), r.jurisdiction());
            }
            case "examination" -> {
                var r = taxonomyAndExamService.transitionExaminationStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("examination", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.shortCode());
            }
            case "notification" -> {
                var r = notificationAndLearningService.transitionNotificationStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("notification", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.cycleYear());
            }
            case "syllabus" -> {
                var r = notificationAndLearningService.transitionSyllabusStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("syllabus", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.stage());
            }
            case "exam_pattern" -> {
                var r = notificationAndLearningService.transitionExamPatternStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("exam_pattern", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.stage());
            }
            case "study_resource" -> {
                var r = notificationAndLearningService.transitionStudyResourceStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("study_resource", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.subject());
            }
            case "roadmap" -> {
                var r = guidanceAndAffairsService.transitionRoadmapStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("roadmap", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.totalDurationWeeks() + " weeks");
            }
            case "strategy" -> {
                var r = guidanceAndAffairsService.transitionStrategyStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("strategy", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.focusArea());
            }
            case "cutoff" -> {
                var r = guidanceAndAffairsService.transitionCutoffStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("cutoff", r.id(), r.cycleYear() + " " + r.stage() + " (" + r.categoryLabel() + ")", r.editorialStatus(), r.updatedAt(), "Cutoff");
            }
            case "current_affairs" -> {
                var r = guidanceAndAffairsService.transitionCurrentAffairsStatus(id, request, actor);
                yield new ApprovalQueueItemResponse("current_affairs", r.id(), r.title(), r.editorialStatus(), r.updatedAt(), r.topic());
            }
            default -> throw new BadRequestException("Unsupported entity type: " + entityType);
        };
    }

    @Transactional(readOnly = true)
    public List<EditorialReviewResponse> listReviewsForEntity(String entityType, String entityId) {
        String type = normalizeRequiredEntityType(entityType);
        return editorialReviewRepository.findByEntityTypeAndEntityIdOrderByCreatedAtDesc(type, entityId)
                .stream()
                .map(mapper::toEditorialReviewResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public PagedResponse<EditorialReviewResponse> listReviewHistory(int page, int size) {
        int safePage = Math.max(0, page);
        int safeSize = size <= 0 ? 20 : Math.min(size, ContentQueryHelper.MAX_PAGE_SIZE);
        Page<EditorialReviewResponse> result = editorialReviewRepository
                .findAllByOrderByCreatedAtDesc(PageRequest.of(safePage, safeSize))
                .map(mapper::toEditorialReviewResponse);
        return new PagedResponse<>(
                result.getContent(),
                result.getNumber(),
                result.getSize(),
                result.getTotalElements(),
                result.getTotalPages()
        );
    }

    /**
     * Real MySQL-backed dashboard summary across all implemented ExamThala modules.
     * Never fabricates counts, trends, or chart values.
     */
    @Transactional(readOnly = true)
    public DashboardSummaryResponse getDashboardSummary() {
        long totalCategories = categoryRepository.count();
        long publishedCategories = categoryRepository.countByEditorialStatus(PUBLISHED);

        long totalBodies = recruitingBodyRepository.count();
        long publishedBodies = recruitingBodyRepository.countByEditorialStatus(PUBLISHED);

        long totalExams = examinationRepository.count();
        long publishedExams = examinationRepository.countByEditorialStatus(PUBLISHED);

        long totalNotifications = notificationRepository.count();
        long publishedNotifications = notificationRepository.countByEditorialStatus(PUBLISHED);

        long totalSyllabi = syllabusRepository.count();
        long publishedSyllabi = syllabusRepository.countByEditorialStatus(PUBLISHED);

        long totalPatterns = examPatternRepository.count();
        long publishedPatterns = examPatternRepository.countByEditorialStatus(PUBLISHED);

        long totalResources = studyResourceRepository.count();
        long publishedResources = studyResourceRepository.countByEditorialStatus(PUBLISHED);

        long totalRoadmaps = roadmapRepository.count();
        long publishedRoadmaps = roadmapRepository.countByEditorialStatus(PUBLISHED);

        long totalStrategies = strategyRepository.count();
        long publishedStrategies = strategyRepository.countByEditorialStatus(PUBLISHED);

        long totalCutoffs = cutoffRepository.count();
        long publishedCutoffs = cutoffRepository.countByEditorialStatus(PUBLISHED);

        long totalAffairs = affairsRepository.count();
        long publishedAffairs = affairsRepository.countByEditorialStatus(PUBLISHED);

        long totalMockTests = mockTestRepository.count();
        long publishedMockTests = mockTestRepository.countByEditorialStatus(PUBLISHED);

        long totalQuestions = questionRepository.countByArchivedFalse();
        long verifiedQuestions = questionRepository.countByArchivedFalseAndVerificationStatus("verified");
        long openIssueReports = issueReportRepository.countByStatus("open");

        long submittedAttempts = testAttemptRepository.countBySubmittedAtIsNotNull();
        long inProgressAttempts = testAttemptRepository.countBySubmittedAtIsNull();
        long totalAttempts = submittedAttempts + inProgressAttempts;

        long totalPdfJobs = pdfImportJobRepository.count();
        long activePdfJobs = pdfImportJobRepository.countByStatus("uploading")
                + pdfImportJobRepository.countByStatus("extracting");
        long readyPdfJobs = pdfImportJobRepository.countByStatus("ready_for_verification");
        long failedPdfJobs = pdfImportJobRepository.countByStatus("failed");
        long completedPdfJobs = pdfImportJobRepository.countByStatus("completed");

        long newContactEnquiries = contactEnquiryRepository.countByStatus("new");

        long totalPublishedContent = publishedCategories + publishedBodies + publishedExams
                + publishedNotifications + publishedSyllabi + publishedPatterns + publishedResources
                + publishedRoadmaps + publishedStrategies + publishedCutoffs + publishedAffairs
                + publishedMockTests;

        long pendingReviews = countByStatus(PENDING_REVIEW) + mockTestRepository.countByEditorialStatus(PENDING_REVIEW);
        long changesRequested = countByStatus(CHANGES_REQUESTED) + mockTestRepository.countByEditorialStatus(CHANGES_REQUESTED);
        long drafts = countByStatus(DRAFT) + mockTestRepository.countByEditorialStatus(DRAFT);

        List<DashboardSummaryResponse.ModuleCountDto> inventory = List.of(
                new DashboardSummaryResponse.ModuleCountDto("categories", totalCategories, publishedCategories),
                new DashboardSummaryResponse.ModuleCountDto("recruiting_bodies", totalBodies, publishedBodies),
                new DashboardSummaryResponse.ModuleCountDto("examinations", totalExams, publishedExams),
                new DashboardSummaryResponse.ModuleCountDto("notifications", totalNotifications, publishedNotifications),
                new DashboardSummaryResponse.ModuleCountDto("syllabi", totalSyllabi, publishedSyllabi),
                new DashboardSummaryResponse.ModuleCountDto("exam_patterns", totalPatterns, publishedPatterns),
                new DashboardSummaryResponse.ModuleCountDto("study_resources", totalResources, publishedResources),
                new DashboardSummaryResponse.ModuleCountDto("roadmaps", totalRoadmaps, publishedRoadmaps),
                new DashboardSummaryResponse.ModuleCountDto("strategies", totalStrategies, publishedStrategies),
                new DashboardSummaryResponse.ModuleCountDto("cutoffs", totalCutoffs, publishedCutoffs),
                new DashboardSummaryResponse.ModuleCountDto("current_affairs", totalAffairs, publishedAffairs),
                new DashboardSummaryResponse.ModuleCountDto("mock_tests", totalMockTests, publishedMockTests),
                new DashboardSummaryResponse.ModuleCountDto("questions", totalQuestions, verifiedQuestions)
        );

        List<NotificationResponse> upcomingNotifications = notificationRepository
                .findAll(PageRequest.of(0, 6, Sort.by(Sort.Direction.DESC, "publishedDate")))
                .getContent()
                .stream()
                .map(mapper::toNotificationResponse)
                .toList();

        List<ApprovalQueueItemResponse> approvalHighlights = listApprovalQueue(null, null, null, 0, 6).content();
        List<AuditEntryResponse> recentActivities = auditLogService.listRecent(8);

        return new DashboardSummaryResponse(
                totalExams,
                publishedExams,
                totalNotifications,
                publishedNotifications,
                totalResources,
                publishedResources,
                totalPublishedContent,
                pendingReviews,
                changesRequested,
                drafts,
                totalMockTests,
                publishedMockTests,
                totalQuestions,
                verifiedQuestions,
                openIssueReports,
                totalAttempts,
                submittedAttempts,
                inProgressAttempts,
                totalPdfJobs,
                activePdfJobs,
                readyPdfJobs,
                failedPdfJobs,
                completedPdfJobs,
                newContactEnquiries,
                inventory,
                upcomingNotifications,
                approvalHighlights,
                recentActivities
        );
    }

    // ---------- Helpers ----------

    private long countByStatus(String status) {
        return categoryRepository.countByEditorialStatus(status)
                + recruitingBodyRepository.countByEditorialStatus(status)
                + examinationRepository.countByEditorialStatus(status)
                + notificationRepository.countByEditorialStatus(status)
                + syllabusRepository.countByEditorialStatus(status)
                + examPatternRepository.countByEditorialStatus(status)
                + studyResourceRepository.countByEditorialStatus(status)
                + roadmapRepository.countByEditorialStatus(status)
                + strategyRepository.countByEditorialStatus(status)
                + cutoffRepository.countByEditorialStatus(status)
                + affairsRepository.countByEditorialStatus(status);
    }

    private List<ApprovalQueueItemResponse> collectQueueItems(List<String> statuses, String entityTypeFilter) {
        List<ApprovalQueueItemResponse> items = new ArrayList<>();

        if (entityTypeFilter == null || "examination".equals(entityTypeFilter)) {
            for (Examination e : examinationRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("examination", e.getId(), e.getTitle(), e.getEditorialStatus(), e.getUpdatedAt(), e.getShortCode()));
            }
        }
        if (entityTypeFilter == null || "notification".equals(entityTypeFilter)) {
            for (Notification n : notificationRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("notification", n.getId(), n.getTitle(), n.getEditorialStatus(), n.getUpdatedAt(), n.getCycleYear()));
            }
        }
        if (entityTypeFilter == null || "syllabus".equals(entityTypeFilter)) {
            for (Syllabus s : syllabusRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("syllabus", s.getId(), s.getTitle(), s.getEditorialStatus(), s.getUpdatedAt(), s.getStage()));
            }
        }
        if (entityTypeFilter == null || "exam_pattern".equals(entityTypeFilter)) {
            for (ExamPattern p : examPatternRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("exam_pattern", p.getId(), p.getTitle(), p.getEditorialStatus(), p.getUpdatedAt(), p.getStage()));
            }
        }
        if (entityTypeFilter == null || "study_resource".equals(entityTypeFilter)) {
            for (StudyResource r : studyResourceRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("study_resource", r.getId(), r.getTitle(), r.getEditorialStatus(), r.getUpdatedAt(), r.getSubject()));
            }
        }
        if (entityTypeFilter == null || "roadmap".equals(entityTypeFilter)) {
            for (PreparationRoadmap rm : roadmapRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("roadmap", rm.getId(), rm.getTitle(), rm.getEditorialStatus(), rm.getUpdatedAt(), rm.getTotalDurationWeeks() + " weeks"));
            }
        }
        if (entityTypeFilter == null || "strategy".equals(entityTypeFilter)) {
            for (PreparationStrategy st : strategyRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("strategy", st.getId(), st.getTitle(), st.getEditorialStatus(), st.getUpdatedAt(), st.getFocusArea()));
            }
        }
        if (entityTypeFilter == null || "cutoff".equals(entityTypeFilter)) {
            for (CutoffRecord c : cutoffRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                String examCode = c.getExamination() != null ? c.getExamination().getShortCode() : "Exam";
                items.add(new ApprovalQueueItemResponse("cutoff", c.getId(), examCode + " " + c.getCycleYear() + " " + c.getStage(), c.getEditorialStatus(), c.getUpdatedAt(), c.getCategoryLabel()));
            }
        }
        if (entityTypeFilter == null || "current_affairs".equals(entityTypeFilter)) {
            for (CurrentAffairsArticle a : affairsRepository.findByEditorialStatusInOrderByUpdatedAtDesc(statuses)) {
                items.add(new ApprovalQueueItemResponse("current_affairs", a.getId(), a.getTitle(), a.getEditorialStatus(), a.getUpdatedAt(), a.getTopic()));
            }
        }
        if ("category".equals(entityTypeFilter)) {
            for (Category c : categoryRepository.findAll()) {
                if (statuses.contains(c.getEditorialStatus())) {
                    items.add(new ApprovalQueueItemResponse("category", c.getId(), c.getName(), c.getEditorialStatus(), nonNullInstant(c.getUpdatedAt()), "Taxonomy"));
                }
            }
        }
        if ("recruiting_body".equals(entityTypeFilter)) {
            for (RecruitingBody b : recruitingBodyRepository.findAll()) {
                if (statuses.contains(b.getEditorialStatus())) {
                    items.add(new ApprovalQueueItemResponse("recruiting_body", b.getId(), b.getAcronym() + " — " + b.getName(), b.getEditorialStatus(), nonNullInstant(b.getUpdatedAt()), b.getJurisdiction()));
                }
            }
        }
        return items;
    }

    private List<String> resolveQueueStatuses(String statusFilter) {
        if (statusFilter == null || statusFilter.isBlank()) {
            return DEFAULT_QUEUE_STATUSES;
        }
        String normalized = queryHelper.normalizeFilter(statusFilter, VALID_EDITORIAL, "status");
        return List.of(normalized);
    }

    private String normalizeRequiredEntityType(String entityType) {
        String normalized = queryHelper.normalizeFilter(entityType, VALID_ENTITY_TYPES, "entityType");
        if (normalized == null) {
            throw new BadRequestException("Entity type is required.");
        }
        return normalized;
    }

    private boolean containsIgnoreCase(String value, String lowerQuery) {
        return value != null && value.toLowerCase(Locale.ROOT).contains(lowerQuery);
    }

    private Instant nonNullInstant(Instant value) {
        return value != null ? value : Instant.EPOCH;
    }
}
