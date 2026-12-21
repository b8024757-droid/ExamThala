package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.MockTestRequest;
import com.examthala.dto.cbt.MockTestResponse;
import com.examthala.dto.cbt.MockTestSectionDto;
import com.examthala.dto.cbt.MockTestValidationReportResponse;
import com.examthala.dto.cbt.TestVersionResponse;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.Examination;
import com.examthala.entity.MockTest;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.entity.TestVersion;
import com.examthala.entity.TestVersionOptionSnapshot;
import com.examthala.entity.TestVersionQuestionSnapshot;
import com.examthala.entity.TestVersionSection;
import com.examthala.entity.TestVersionSectionQuestion;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.mapper.CbtMapper;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.repository.TestVersionQuestionSnapshotRepository;
import com.examthala.repository.TestVersionRepository;
import com.examthala.security.AuthenticatedUser;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.HashMap;
import java.util.HashSet;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Administrative service managing mock tests, 5-step wizard persistence, versioned revisions,
 * strict publication validation, and immutable question/option snapshot creation at publish time.
 */
@Service
public class MockTestManagementService {

    private static final Set<String> VALID_DIFFICULTIES = Set.of("easy", "moderate", "hard");
    private static final Set<String> VALID_LANGUAGES = Set.of("en", "ta", "bilingual");
    private static final Set<String> VALID_TEST_TYPES = Set.of(
            "full_length",
            "subject_wise",
            "topic_wise",
            "previous_year",
            "daily_practice",
            "current_affairs_quiz",
            "weekly_test"
    );
    private static final Set<String> VALID_EDITORIAL_STATUSES = Set.of(
            "draft", "pending_review", "changes_requested", "approved", "published", "rejected", "archived"
    );
    private static final Map<String, String> SORT_FIELDS = Map.of(
            "updatedAt", "updatedAt",
            "createdAt", "createdAt",
            "title", "title",
            "testType", "testType",
            "difficulty", "difficulty",
            "editorialStatus", "editorialStatus"
    );

    private final MockTestRepository mockTestRepository;
    private final TestVersionRepository testVersionRepository;
    private final TestVersionQuestionSnapshotRepository snapshotRepository;
    private final QuestionRepository questionRepository;
    private final TaxonomyAndExamService taxonomyAndExamService;
    private final MockTestValidationService validationService;
    private final EditorialWorkflowService editorialWorkflowService;
    private final CbtMapper mapper;
    private final ContentQueryHelper queryHelper;
    private final AuditLogService auditLogService;

    public MockTestManagementService(
            MockTestRepository mockTestRepository,
            TestVersionRepository testVersionRepository,
            TestVersionQuestionSnapshotRepository snapshotRepository,
            QuestionRepository questionRepository,
            TaxonomyAndExamService taxonomyAndExamService,
            MockTestValidationService validationService,
            EditorialWorkflowService editorialWorkflowService,
            CbtMapper mapper,
            ContentQueryHelper queryHelper,
            AuditLogService auditLogService
    ) {
        this.mockTestRepository = mockTestRepository;
        this.testVersionRepository = testVersionRepository;
        this.snapshotRepository = snapshotRepository;
        this.questionRepository = questionRepository;
        this.taxonomyAndExamService = taxonomyAndExamService;
        this.validationService = validationService;
        this.editorialWorkflowService = editorialWorkflowService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
        this.auditLogService = auditLogService;
    }

    @Transactional(readOnly = true)
    public PagedResponse<MockTestResponse> listMockTests(
            String examinationId,
            String testType,
            String difficulty,
            String language,
            String editorialStatus,
            Boolean featured,
            String search,
            int page,
            int size,
            String sortBy,
            String sortDir
    ) {
        String normExamId = queryHelper.trimToNull(examinationId);
        String normType = queryHelper.normalizeFilter(testType, VALID_TEST_TYPES, "testType");
        String normDifficulty = queryHelper.normalizeFilter(difficulty, VALID_DIFFICULTIES, "difficulty");
        String normLanguage = queryHelper.normalizeFilter(language, VALID_LANGUAGES, "language");
        String normStatus = queryHelper.normalizeFilter(editorialStatus, VALID_EDITORIAL_STATUSES, "editorialStatus");
        String normSearch = queryHelper.normalizeSearchQuery(search);

        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, SORT_FIELDS, "updatedAt", Sort.Direction.DESC);

        Specification<MockTest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            if (normExamId != null) {
                predicates.add(cb.equal(root.get("examination").get("id"), normExamId));
            }
            if (normType != null) {
                predicates.add(cb.equal(root.get("testType"), normType));
            }
            if (normDifficulty != null) {
                predicates.add(cb.equal(root.get("difficulty"), normDifficulty));
            }
            if (normLanguage != null) {
                predicates.add(cb.equal(root.get("language"), normLanguage));
            }
            if (normStatus != null) {
                predicates.add(cb.equal(root.get("editorialStatus"), normStatus));
            }
            if (featured != null) {
                predicates.add(cb.equal(root.get("featured"), featured));
            }
            if (normSearch != null) {
                String pattern = queryHelper.escapeLikePattern(normSearch);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("slug")), pattern, '\\'),
                        cb.like(cb.lower(root.get("subject")), pattern, '\\'),
                        cb.like(cb.lower(root.get("topic")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<MockTest> result = mockTestRepository.findAll(spec, pageable);
        List<MockTestResponse> content = result.getContent().stream()
                .map(mapper::toMockTestResponse)
                .toList();
        return new PagedResponse<>(
                content, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public MockTestResponse getMockTest(String id) {
        return mapper.toMockTestResponse(findMockTestOrThrow(id));
    }

    @Transactional
    public MockTestResponse createMockTest(MockTestRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        String slug = queryHelper.normalizeSlug(request.slug());
        if (mockTestRepository.existsBySlugIgnoreCase(slug)) {
            throw new ConflictException("A mock test with slug '" + slug + "' already exists.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        validateVersionSettings(request);

        MockTest mockTest = new MockTest();
        mockTest.setSlug(slug);
        applyMockTestMetadata(mockTest, request, exam, actor, true);
        mockTest.setEditorialStatus(EditorialStatus.DRAFT.getValue());

        MockTest savedMock = mockTestRepository.saveAndFlush(mockTest);

        TestVersion initialVersion = new TestVersion();
        initialVersion.setMockTest(savedMock);
        initialVersion.setVersionNumber("v1.0");
        initialVersion.setEditorialStatus(EditorialStatus.DRAFT.getValue());
        initialVersion.setLockedByAttempts(false);
        initialVersion.setAttemptCount(0);
        applyVersionSettings(initialVersion, request);
        TestVersion savedVersion = testVersionRepository.saveAndFlush(initialVersion);

        replaceSections(savedVersion, request.sections());
        savedMock.setActiveVersionId(savedVersion.getId());
        savedMock.getVersions().add(savedVersion);
        mockTestRepository.saveAndFlush(savedMock);

        auditLogService.record(
                "MOCK_TEST_CREATED",
                "mock_test",
                savedMock.getId(),
                savedMock.getTitle(),
                "Created mock test '" + savedMock.getTitle() + "' with initial draft version v1.0."
        );
        return mapper.toMockTestResponse(savedMock);
    }

    @Transactional
    public MockTestResponse updateMockTest(String id, MockTestRequest request) {
        AuthenticatedUser actor = queryHelper.currentActor();
        MockTest mockTest = mockTestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + id));

        String slug = queryHelper.normalizeSlug(request.slug());
        if (mockTestRepository.existsBySlugIgnoreCaseAndIdNot(slug, id)) {
            throw new ConflictException("Another mock test already uses slug '" + slug + "'.");
        }
        Examination exam = taxonomyAndExamService.findExaminationOrThrow(request.examinationId());
        validateVersionSettings(request);

        TestVersion activeVersion = resolveActiveVersion(mockTest);
        if (activeVersion.isLockedByAttempts()
                || EditorialStatus.PUBLISHED.getValue().equals(activeVersion.getEditorialStatus())) {
            throw new ConflictException(
                    "Version " + activeVersion.getVersionNumber()
                            + " is locked or already published. Create a new revision before editing settings or sections."
            );
        }

        mockTest.setSlug(slug);
        applyMockTestMetadata(mockTest, request, exam, actor, false);
        applyVersionSettings(activeVersion, request);
        replaceSections(activeVersion, request.sections());

        testVersionRepository.saveAndFlush(activeVersion);
        MockTest saved = mockTestRepository.saveAndFlush(mockTest);

        auditLogService.record(
                "MOCK_TEST_UPDATED",
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                "Updated mock test and draft version " + activeVersion.getVersionNumber() + "."
        );
        return mapper.toMockTestResponse(saved);
    }

    @Transactional
    public TestVersionResponse createRevision(String mockTestId, boolean majorBump) {
        AuthenticatedUser actor = queryHelper.currentActor();
        MockTest mockTest = mockTestRepository.findByIdForUpdate(mockTestId)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + mockTestId));

        TestVersion sourceVersion = resolveActiveVersion(mockTest);
        String nextVersionNumber = computeNextVersionNumber(mockTest.getVersions(), majorBump);

        TestVersion newVersion = new TestVersion();
        newVersion.setMockTest(mockTest);
        newVersion.setVersionNumber(nextVersionNumber);
        newVersion.setEditorialStatus(EditorialStatus.DRAFT.getValue());
        newVersion.setLockedByAttempts(false);
        newVersion.setAttemptCount(0);
        newVersion.setDurationMinutes(sourceVersion.getDurationMinutes());
        newVersion.setTimedModeSupported(sourceVersion.isTimedModeSupported());
        newVersion.setUntimedModeSupported(sourceVersion.isUntimedModeSupported());
        newVersion.setMarksPerCorrect(sourceVersion.getMarksPerCorrect());
        newVersion.setNegativeMarkPerWrong(sourceVersion.getNegativeMarkPerWrong());
        newVersion.setShuffleQuestions(sourceVersion.isShuffleQuestions());
        newVersion.setShuffleOptions(sourceVersion.isShuffleOptions());
        newVersion.setAllowReattempt(sourceVersion.isAllowReattempt());
        newVersion.setAllowAnswerReview(sourceVersion.isAllowAnswerReview());
        newVersion.setScheduledPublishAt(null);
        newVersion.setAvailabilityStart(sourceVersion.getAvailabilityStart());
        newVersion.setAvailabilityEnd(sourceVersion.getAvailabilityEnd());

        TestVersion savedVersion = testVersionRepository.saveAndFlush(newVersion);

        List<TestVersionSection> sourceSections = sourceVersion.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .toList();
        for (int sIdx = 0; sIdx < sourceSections.size(); sIdx++) {
            TestVersionSection srcSec = sourceSections.get(sIdx);
            TestVersionSection secCopy = new TestVersionSection();
            secCopy.setId(UUID.randomUUID().toString());
            secCopy.setTestVersion(savedVersion);
            secCopy.setSectionOrder(sIdx + 1);
            secCopy.setTitle(srcSec.getTitle());
            secCopy.setSubject(srcSec.getSubject());

            List<TestVersionSectionQuestion> srcQuestions = srcSec.getSectionQuestions().stream()
                    .sorted(Comparator.comparingInt(TestVersionSectionQuestion::getQuestionOrder))
                    .toList();
            for (int qIdx = 0; qIdx < srcQuestions.size(); qIdx++) {
                TestVersionSectionQuestion sq = new TestVersionSectionQuestion();
                sq.setId(UUID.randomUUID().toString());
                sq.setSection(secCopy);
                sq.setTestVersionId(savedVersion.getId());
                sq.setQuestionId(srcQuestions.get(qIdx).getQuestionId());
                sq.setQuestionOrder(qIdx + 1);
                secCopy.getSectionQuestions().add(sq);
            }
            savedVersion.getSections().add(secCopy);
        }

        testVersionRepository.saveAndFlush(savedVersion);
        mockTest.setActiveVersionId(savedVersion.getId());
        mockTest.setUpdatedByUserId(actor != null ? actor.getId() : null);
        mockTestRepository.save(mockTest);

        auditLogService.record(
                "MOCK_TEST_REVISION_CREATED",
                "mock_test",
                mockTest.getId(),
                mockTest.getTitle(),
                "Created revision " + nextVersionNumber + " from " + sourceVersion.getVersionNumber() + "."
        );
        return mapper.toTestVersionResponse(savedVersion);
    }

    @Transactional(readOnly = true)
    public MockTestValidationReportResponse getValidationReport(String mockTestId, String versionId) {
        MockTest mockTest = findMockTestOrThrow(mockTestId);
        TestVersion version = testVersionRepository.findByIdAndMockTestId(versionId, mockTestId)
                .orElseThrow(() -> new ResourceNotFoundException("Test version not found: " + versionId));
        return validationService.validateForPublication(mockTest, version, true);
    }

    /**
     * Validates a version strictly, creates immutable question/option snapshots, and publishes it.
     */
    @Transactional
    public MockTestResponse publishVersion(String mockTestId, String versionId) {
        AuthenticatedUser actor = queryHelper.currentActor();
        MockTest mockTest = mockTestRepository.findByIdForUpdate(mockTestId)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + mockTestId));
        TestVersion version = testVersionRepository.findByIdForUpdate(versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Test version not found: " + versionId));

        if (!version.getMockTest().getId().equals(mockTestId)) {
            throw new ResourceNotFoundException("Test version does not belong to mock test: " + mockTestId);
        }
        if (EditorialStatus.PUBLISHED.getValue().equals(version.getEditorialStatus())) {
            throw new ConflictException("Version " + version.getVersionNumber() + " is already published.");
        }

        // Enforce parent Examination / Category / RecruitingBody published invariant
        editorialWorkflowService.assertPublishedParent(mockTest.getExamination(), "mock test");

        // Run strict publication validator
        MockTestValidationReportResponse report = validationService.validateForPublication(mockTest, version, true);
        if (!report.isValidToPublish()) {
            throw new ConflictException(
                    "Mock test failed publication validation: " + String.join(" | ", report.blockingReasons())
            );
        }

        // Freeze immutable question & option snapshots for this published version
        if (!snapshotRepository.existsByTestVersionId(version.getId())) {
            createImmutableSnapshots(version);
        }

        Instant now = Instant.now();
        // Mark any previously published version as archived while keeping its snapshots & attempts intact
        if (mockTest.getPublishedVersionId() != null && !mockTest.getPublishedVersionId().equals(version.getId())) {
            testVersionRepository.findByIdAndMockTestId(mockTest.getPublishedVersionId(), mockTestId)
                    .ifPresent(prev -> {
                        if (EditorialStatus.PUBLISHED.getValue().equals(prev.getEditorialStatus())) {
                            prev.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
                            testVersionRepository.save(prev);
                        }
                    });
        }

        EditorialStatus prevStatus = EditorialStatus.fromValue(mockTest.getEditorialStatus());
        version.setEditorialStatus(EditorialStatus.PUBLISHED.getValue());
        version.setPublishedAt(now);
        testVersionRepository.saveAndFlush(version);

        mockTest.setPublishedVersionId(version.getId());
        mockTest.setActiveVersionId(version.getId());
        mockTest.setEditorialStatus(EditorialStatus.PUBLISHED.getValue());
        mockTest.setUpdatedByUserId(actor != null ? actor.getId() : null);
        MockTest saved = mockTestRepository.saveAndFlush(mockTest);

        editorialWorkflowService.recordReview(
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                prevStatus,
                EditorialStatus.PUBLISHED,
                "Published version " + version.getVersionNumber() + " with " + report.totalQuestions() + " immutable question snapshots.",
                actor
        );
        auditLogService.record(
                "MOCK_TEST_PUBLISHED",
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                "Published version " + version.getVersionNumber() + " (" + report.totalQuestions() + " questions snapshotted)."
        );
        return mapper.toMockTestResponse(saved);
    }

    @Transactional
    public MockTestResponse archiveMockTest(String id) {
        AuthenticatedUser actor = queryHelper.currentActor();
        MockTest mockTest = mockTestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + id));
        EditorialStatus prev = EditorialStatus.fromValue(mockTest.getEditorialStatus());
        if (prev == EditorialStatus.ARCHIVED) {
            return mapper.toMockTestResponse(mockTest);
        }
        mockTest.setEditorialStatus(EditorialStatus.ARCHIVED.getValue());
        mockTest.setUpdatedByUserId(actor != null ? actor.getId() : null);
        MockTest saved = mockTestRepository.save(mockTest);

        editorialWorkflowService.recordReview(
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                prev,
                EditorialStatus.ARCHIVED,
                "Archived mock test; historical attempts and results remain preserved.",
                actor
        );
        auditLogService.record(
                "MOCK_TEST_ARCHIVED",
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                "Archived mock test."
        );
        return mapper.toMockTestResponse(saved);
    }

    @Transactional
    public MockTestResponse submitForReview(String id) {
        AuthenticatedUser actor = queryHelper.currentActor();
        MockTest mockTest = mockTestRepository.findByIdForUpdate(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + id));
        EditorialStatus current = EditorialStatus.fromValue(mockTest.getEditorialStatus());
        if (current != EditorialStatus.DRAFT && current != EditorialStatus.CHANGES_REQUESTED
                && current != EditorialStatus.REJECTED) {
            throw new ConflictException(
                    "Only draft, changes_requested, or rejected mock tests can be submitted for review."
            );
        }
        TestVersion activeVersion = resolveActiveVersion(mockTest);
        mockTest.setEditorialStatus(EditorialStatus.PENDING_REVIEW.getValue());
        activeVersion.setEditorialStatus(EditorialStatus.PENDING_REVIEW.getValue());
        mockTest.setUpdatedByUserId(actor != null ? actor.getId() : null);
        testVersionRepository.save(activeVersion);
        MockTest saved = mockTestRepository.save(mockTest);

        editorialWorkflowService.recordReview(
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                current,
                EditorialStatus.PENDING_REVIEW,
                "Submitted version " + activeVersion.getVersionNumber() + " for review.",
                actor
        );
        auditLogService.record(
                "MOCK_TEST_SUBMITTED_FOR_REVIEW",
                "mock_test",
                saved.getId(),
                saved.getTitle(),
                "Submitted mock test for editorial review."
        );
        return mapper.toMockTestResponse(saved);
    }

    private void createImmutableSnapshots(TestVersion version) {
        Instant now = Instant.now();
        List<TestVersionSection> sections = version.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .toList();

        Set<String> allQuestionIds = new HashSet<>();
        for (TestVersionSection sec : sections) {
            sec.getSectionQuestions().forEach(sq -> allQuestionIds.add(sq.getQuestionId()));
        }
        Map<String, Question> questionsById = new HashMap<>();
        questionRepository.findAllById(allQuestionIds).forEach(q -> questionsById.put(q.getId(), q));

        List<TestVersionQuestionSnapshot> snapshots = new ArrayList<>();
        int globalOrder = 1;
        for (TestVersionSection sec : sections) {
            List<TestVersionSectionQuestion> secQuestions = sec.getSectionQuestions().stream()
                    .sorted(Comparator.comparingInt(TestVersionSectionQuestion::getQuestionOrder))
                    .toList();
            for (TestVersionSectionQuestion sq : secQuestions) {
                Question q = questionsById.get(sq.getQuestionId());
                if (q == null || q.getCorrectOptionId() == null) {
                    throw new ConflictException("Question missing or lacks answer key during snapshot: " + sq.getQuestionId());
                }

                TestVersionQuestionSnapshot snap = new TestVersionQuestionSnapshot();
                snap.setId(UUID.randomUUID().toString());
                snap.setTestVersionId(version.getId());
                snap.setSectionId(sec.getId());
                snap.setQuestionId(q.getId());
                snap.setQuestionOrder(globalOrder++);
                snap.setSubject(q.getSubject());
                snap.setTopic(q.getTopic());
                snap.setDifficulty(q.getDifficulty());
                snap.setLanguage(q.getLanguage());
                snap.setTextEn(q.getTextEn());
                snap.setTextTa(q.getTextTa());
                snap.setCorrectOptionId(q.getCorrectOptionId());
                snap.setExplanationEn(q.getExplanationEn());
                snap.setExplanationTa(q.getExplanationTa());
                snap.setMarks(q.getMarks());
                snap.setNegativeMarks(q.getNegativeMarks());
                snap.setMediaType(q.getMediaType());
                snap.setMediaLabel(q.getMediaLabel());
                snap.setMediaContent(q.getMediaContent());
                snap.setMediaTableHeadersJson(q.getMediaTableHeadersJson());
                snap.setMediaTableRowsJson(q.getMediaTableRowsJson());
                snap.setSnapshottedAt(now);

                List<QuestionOption> sortedOpts = q.getOptions().stream()
                        .sorted(Comparator.comparingInt(QuestionOption::getOptionOrder))
                        .toList();
                for (QuestionOption opt : sortedOpts) {
                    TestVersionOptionSnapshot optSnap = new TestVersionOptionSnapshot();
                    optSnap.setId(UUID.randomUUID().toString());
                    optSnap.setQuestionSnapshot(snap);
                    optSnap.setOriginalOptionId(opt.getId());
                    optSnap.setOptionOrder(opt.getOptionOrder());
                    optSnap.setLabel(opt.getLabel());
                    optSnap.setTextEn(opt.getTextEn());
                    optSnap.setTextTa(opt.getTextTa());
                    snap.getOptions().add(optSnap);
                }
                snapshots.add(snap);
            }
        }
        snapshotRepository.saveAllAndFlush(snapshots);
    }

    private void replaceSections(TestVersion version, List<MockTestSectionDto> sectionDtos) {
        if (!version.getSections().isEmpty()) {
            version.getSections().clear();
            testVersionRepository.flush();
        }
        if (sectionDtos == null || sectionDtos.isEmpty()) {
            return;
        }

        Set<String> allRequestedQuestionIds = new HashSet<>();
        for (MockTestSectionDto secDto : sectionDtos) {
            if (secDto.questionIds() != null) {
                for (String qId : secDto.questionIds()) {
                    String trimmed = queryHelper.trimRequired(qId, "Question ID");
                    if (!allRequestedQuestionIds.add(trimmed)) {
                        throw new BadRequestException("Question '" + trimmed + "' cannot appear more than once in the same test version.");
                    }
                }
            }
        }

        if (!allRequestedQuestionIds.isEmpty()) {
            List<Question> found = questionRepository.findAllById(allRequestedQuestionIds);
            if (found.size() != allRequestedQuestionIds.size()) {
                throw new ResourceNotFoundException("One or more referenced question IDs do not exist in the question bank.");
            }
        }

        for (int sIdx = 0; sIdx < sectionDtos.size(); sIdx++) {
            MockTestSectionDto secDto = sectionDtos.get(sIdx);
            TestVersionSection section = new TestVersionSection();
            section.setId(UUID.randomUUID().toString());
            section.setTestVersion(version);
            section.setSectionOrder(sIdx + 1);
            section.setTitle(queryHelper.trimRequired(secDto.title(), "Section title"));
            section.setSubject(queryHelper.trimRequired(secDto.subject(), "Section subject"));

            List<String> qIds = secDto.questionIds() != null ? secDto.questionIds() : List.of();
            for (int qIdx = 0; qIdx < qIds.size(); qIdx++) {
                TestVersionSectionQuestion mapping = new TestVersionSectionQuestion();
                mapping.setId(UUID.randomUUID().toString());
                mapping.setSection(section);
                mapping.setTestVersionId(version.getId());
                mapping.setQuestionId(qIds.get(qIdx).trim());
                mapping.setQuestionOrder(qIdx + 1);
                section.getSectionQuestions().add(mapping);
            }
            version.getSections().add(section);
        }
    }

    private void applyMockTestMetadata(
            MockTest mockTest,
            MockTestRequest request,
            Examination exam,
            AuthenticatedUser actor,
            boolean isCreate
    ) {
        mockTest.setTitle(queryHelper.trimRequired(request.title(), "Title"));
        mockTest.setTamilTitle(queryHelper.trimToNull(request.tamilTitle()));
        mockTest.setDescription(queryHelper.trimRequired(request.description(), "Description"));
        mockTest.setExamination(exam);
        mockTest.setSubject(queryHelper.trimRequired(request.subject(), "Subject"));
        mockTest.setTopic(queryHelper.trimRequired(request.topic(), "Topic"));
        mockTest.setDifficulty(request.difficulty().trim().toLowerCase(Locale.ROOT));
        mockTest.setLanguage(request.language().trim().toLowerCase(Locale.ROOT));
        mockTest.setTestType(request.testType().trim().toLowerCase(Locale.ROOT));
        mockTest.setFeatured(request.featured());
        String actorId = actor != null ? actor.getId() : null;
        if (isCreate) {
            mockTest.setCreatedByUserId(actorId);
        }
        mockTest.setUpdatedByUserId(actorId);
    }

    private void validateVersionSettings(MockTestRequest request) {
        if (!request.timedModeSupported() && !request.untimedModeSupported()) {
            throw new BadRequestException("At least one mode (timed or untimed) must be supported.");
        }
        if (request.timedModeSupported() && request.durationMinutes() <= 0) {
            throw new BadRequestException("Duration must be greater than 0 minutes when timed mode is enabled.");
        }
        if (request.marksPerCorrect() == null || request.marksPerCorrect().compareTo(BigDecimal.ZERO) <= 0) {
            throw new BadRequestException("Marks per correct answer must be greater than 0.");
        }
        if (request.negativeMarkPerWrong() == null || request.negativeMarkPerWrong().compareTo(BigDecimal.ZERO) < 0) {
            throw new BadRequestException("Negative mark per wrong answer cannot be negative.");
        }
        if (request.availabilityStart() != null && request.availabilityEnd() != null
                && request.availabilityEnd().isBefore(request.availabilityStart())) {
            throw new BadRequestException("availabilityEnd must not be before availabilityStart.");
        }
    }

    private void applyVersionSettings(TestVersion version, MockTestRequest request) {
        version.setDurationMinutes(request.durationMinutes());
        version.setTimedModeSupported(request.timedModeSupported());
        version.setUntimedModeSupported(request.untimedModeSupported());
        version.setMarksPerCorrect(request.marksPerCorrect());
        version.setNegativeMarkPerWrong(request.negativeMarkPerWrong());
        version.setShuffleQuestions(request.shuffleQuestions());
        version.setShuffleOptions(request.shuffleOptions());
        version.setAllowReattempt(request.allowReattempt());
        version.setAllowAnswerReview(request.allowAnswerReview());
        version.setScheduledPublishAt(request.scheduledPublishAt());
        version.setAvailabilityStart(request.availabilityStart());
        version.setAvailabilityEnd(request.availabilityEnd());
    }

    private TestVersion resolveActiveVersion(MockTest mockTest) {
        if (mockTest.getActiveVersionId() != null) {
            return testVersionRepository.findByIdAndMockTestId(mockTest.getActiveVersionId(), mockTest.getId())
                    .orElseThrow(() -> new ResourceNotFoundException("Active test version not found."));
        }
        List<TestVersion> versions = testVersionRepository.findByMockTestIdOrderByCreatedAtDesc(mockTest.getId());
        if (versions.isEmpty()) {
            throw new ResourceNotFoundException("Mock test has no versions.");
        }
        return versions.get(0);
    }

    private String computeNextVersionNumber(List<TestVersion> existing, boolean majorBump) {
        int maxMajor = 1;
        int maxMinor = 0;
        for (TestVersion v : existing) {
            String raw = v.getVersionNumber();
            if (raw == null) {
                continue;
            }
            String cleaned = raw.startsWith("v") || raw.startsWith("V") ? raw.substring(1) : raw;
            String[] parts = cleaned.split("\\.");
            try {
                int maj = Integer.parseInt(parts[0]);
                int min = parts.length > 1 ? Integer.parseInt(parts[1]) : 0;
                if (maj > maxMajor || (maj == maxMajor && min > maxMinor)) {
                    maxMajor = maj;
                    maxMinor = min;
                }
            } catch (NumberFormatException ignored) {
                // Skip non-semver labels
            }
        }
        return majorBump ? "v" + (maxMajor + 1) + ".0" : "v" + maxMajor + "." + (maxMinor + 1);
    }

    MockTest findMockTestOrThrow(String id) {
        return mockTestRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + id));
    }
}
