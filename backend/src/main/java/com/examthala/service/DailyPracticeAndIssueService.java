package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.DailyPracticeCheckRequest;
import com.examthala.dto.cbt.DailyPracticeCheckResponse;
import com.examthala.dto.cbt.PublicQuestionPayloadResponse;
import com.examthala.dto.cbt.QuestionIssueReportRequest;
import com.examthala.dto.cbt.QuestionIssueReportResponse;
import com.examthala.dto.cbt.UpdateIssueReportRequest;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.MockTest;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionIssueReport;
import com.examthala.entity.TestAttempt;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ForbiddenException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.CbtMapper;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.QuestionIssueReportRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.security.AuthenticatedUser;
import com.examthala.security.RequestMetadataUtil;
import jakarta.persistence.criteria.Predicate;
import java.time.Instant;
import java.util.ArrayList;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Serves standalone daily practice questions (strictly excluding questions used in any
 * published mock test version or snapshot to prevent answer-key leaks) and manages learner
 * question issue reports and admin triage.
 */
@Service
public class DailyPracticeAndIssueService {

    private static final int DEFAULT_DAILY_PRACTICE_LIMIT = 3;
    private static final int MAX_DAILY_PRACTICE_LIMIT = 10;
    private static final Set<String> VALID_ISSUE_STATUSES = Set.of("open", "in_review", "resolved", "dismissed");
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "reportedAt", "reportedAt",
            "updatedAt", "updatedAt",
            "status", "status",
            "issueCategory", "issueCategory"
    );

    private final QuestionRepository questionRepository;
    private final MockTestRepository mockTestRepository;
    private final QuestionIssueReportRepository issueReportRepository;
    private final CbtAttemptEngineService attemptEngineService;
    private final CbtMapper mapper;
    private final ContentQueryHelper queryHelper;
    private final AuditLogService auditLogService;

    public DailyPracticeAndIssueService(
            QuestionRepository questionRepository,
            MockTestRepository mockTestRepository,
            QuestionIssueReportRepository issueReportRepository,
            CbtAttemptEngineService attemptEngineService,
            CbtMapper mapper,
            ContentQueryHelper queryHelper,
            AuditLogService auditLogService
    ) {
        this.questionRepository = questionRepository;
        this.mockTestRepository = mockTestRepository;
        this.issueReportRepository = issueReportRepository;
        this.attemptEngineService = attemptEngineService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
        this.auditLogService = auditLogService;
    }

    /**
     * Returns up to {@code limit} (default 3) key-stripped verified standalone questions that are
     * NOT referenced by any published mock test version or snapshot.
     */
    @Transactional(readOnly = true)
    public List<PublicQuestionPayloadResponse> getDailyPracticeQuestions(int limit) {
        int safeLimit = limit <= 0 ? DEFAULT_DAILY_PRACTICE_LIMIT : Math.min(limit, MAX_DAILY_PRACTICE_LIMIT);
        return questionRepository.findEligibleDailyPracticeQuestions(PageRequest.of(0, safeLimit)).stream()
                .map(q -> mapper.toPublicQuestionPayload(q, "daily_practice"))
                .toList();
    }

    /**
     * Evaluates a single standalone daily practice question. Refuses with 403 Forbidden if the
     * question is referenced by any published mock test snapshot or version so answer keys for
     * active CBT mock tests can never be extracted.
     */
    @Transactional(readOnly = true)
    public DailyPracticeCheckResponse checkDailyPracticeAnswer(
            String questionId,
            DailyPracticeCheckRequest request
    ) {
        Question question = questionRepository.findById(questionId)
                .orElseThrow(() -> new ResourceNotFoundException("Daily practice question not found: " + questionId));

        if (question.isArchived()
                || !"verified".equals(question.getVerificationStatus())
                || question.getCorrectOptionId() == null) {
            throw new ResourceNotFoundException("Daily practice question is not available.");
        }

        if (questionRepository.isReferencedByPublishedTestSnapshot(questionId)
                || questionRepository.isReferencedByPublishedTestVersion(questionId)) {
            throw new ForbiddenException(
                    "Answer checking via daily practice is blocked for questions assigned to a published mock test."
            );
        }

        String selectedOptionId = queryHelper.trimRequired(request.selectedOptionId(), "selectedOptionId");
        boolean optionExists = question.getOptions().stream()
                .anyMatch(opt -> opt.getId().equals(selectedOptionId));
        if (!optionExists) {
            throw new BadRequestException("selectedOptionId is not a valid option for this question.");
        }

        boolean correct = selectedOptionId.equals(question.getCorrectOptionId());
        return new DailyPracticeCheckResponse(
                question.getId(),
                selectedOptionId,
                question.getCorrectOptionId(),
                correct,
                question.getExplanationEn(),
                question.getExplanationTa()
        );
    }

    @Transactional
    public QuestionIssueReportResponse submitIssueReport(
            QuestionIssueReportRequest request,
            String attemptIdOverride,
            String rawAttemptToken
    ) {
        String resolvedAttemptId = queryHelper.trimToNull(attemptIdOverride != null ? attemptIdOverride : request.attemptId());
        String mockTestId;
        String testVersionId;

        if (resolvedAttemptId != null) {
            TestAttempt attempt = attemptEngineService.verifyAttemptOwnership(resolvedAttemptId, rawAttemptToken);
            mockTestId = attempt.getMockTestId();
            testVersionId = attempt.getTestVersionId();
        } else {
            String reqMockTestId = queryHelper.trimRequired(request.mockTestId(), "mockTestId");
            MockTest mockTest = mockTestRepository.findById(reqMockTestId)
                    .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + reqMockTestId));
            if (!EditorialStatus.PUBLISHED.getValue().equals(mockTest.getEditorialStatus())
                    || mockTest.getPublishedVersionId() == null) {
                throw new ResourceNotFoundException("Published mock test not found: " + reqMockTestId);
            }
            mockTestId = mockTest.getId();
            testVersionId = mockTest.getPublishedVersionId();
        }

        String questionId = queryHelper.trimRequired(request.questionId(), "questionId");
        if (!questionRepository.existsById(questionId)) {
            throw new ResourceNotFoundException("Question not found: " + questionId);
        }

        Instant now = Instant.now();
        QuestionIssueReport report = new QuestionIssueReport();
        report.setId(UUID.randomUUID().toString());
        report.setQuestionId(questionId);
        report.setMockTestId(mockTestId);
        report.setTestVersionId(testVersionId);
        report.setAttemptId(resolvedAttemptId);
        report.setIssueCategory(request.issueCategory().trim());
        report.setDetails(RequestMetadataUtil.truncate(request.description().trim(), 500));
        report.setStatus("open");
        report.setReportedAt(now);
        report.setUpdatedAt(now);

        return mapper.toIssueReportResponse(issueReportRepository.save(report));
    }

    @Transactional(readOnly = true)
    public PagedResponse<QuestionIssueReportResponse> listIssueReports(
            String status,
            String mockTestId,
            String questionId,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normStatus = queryHelper.normalizeFilter(status, VALID_ISSUE_STATUSES, "status");
        String normMockTestId = queryHelper.trimToNull(mockTestId);
        String normQuestionId = queryHelper.trimToNull(questionId);

        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, SORT_FIELDS, "reportedAt", Sort.Direction.DESC);

        Specification<QuestionIssueReport> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normStatus != null) {
                predicates.add(cb.equal(root.get("status"), normStatus));
            }
            if (normMockTestId != null) {
                predicates.add(cb.equal(root.get("mockTestId"), normMockTestId));
            }
            if (normQuestionId != null) {
                predicates.add(cb.equal(root.get("questionId"), normQuestionId));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<QuestionIssueReport> result = issueReportRepository.findAll(spec, pageable);
        List<QuestionIssueReportResponse> content = result.getContent().stream()
                .map(mapper::toIssueReportResponse)
                .toList();
        return new PagedResponse<>(
                content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional
    public QuestionIssueReportResponse updateIssueReportStatus(String id, UpdateIssueReportRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        QuestionIssueReport report = issueReportRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Issue report not found: " + id));

        String newStatus = request.status().trim().toLowerCase(Locale.ROOT);
        if (!VALID_ISSUE_STATUSES.contains(newStatus)) {
            throw new BadRequestException("Invalid issue report status: " + newStatus);
        }

        report.setStatus(newStatus);
        report.setResolutionNote(RequestMetadataUtil.truncate(queryHelper.trimToNull(request.resolutionNote()), 500));
        report.setResolvedByUserId(("resolved".equals(newStatus) || "dismissed".equals(newStatus)) && actor != null
                ? actor.getId()
                : null);
        report.setUpdatedAt(Instant.now());

        QuestionIssueReport saved = issueReportRepository.save(report);
        auditLogService.record(
                "ISSUE_REPORT_UPDATED",
                "question_issue_report",
                saved.getId(),
                saved.getIssueCategory(),
                "Updated issue report status to '" + newStatus + "' for question " + saved.getQuestionId() + "."
        );
        return mapper.toIssueReportResponse(saved);
    }
}
