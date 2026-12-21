package com.examthala.service;

import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.cbt.AttemptResponseDto;
import com.examthala.dto.cbt.PublicMockTestResponse;
import com.examthala.dto.cbt.PublicQuestionPayloadResponse;
import com.examthala.dto.cbt.QuestionMediaAttachmentDto;
import com.examthala.dto.cbt.ResumeAttemptResponse;
import com.examthala.dto.cbt.SaveAttemptResponseRequest;
import com.examthala.dto.cbt.StartAttemptRequest;
import com.examthala.dto.cbt.StartAttemptResponse;
import com.examthala.dto.cbt.SubmitAttemptRequest;
import com.examthala.dto.cbt.TestAttemptDto;
import com.examthala.dto.cbt.TestResultResponse;
import com.examthala.entity.AttemptQuestionOrder;
import com.examthala.entity.AttemptResponseEntity;
import com.examthala.entity.EditorialStatus;
import com.examthala.entity.MockTest;
import com.examthala.entity.ResultReviewedQuestion;
import com.examthala.entity.ResultSectionPerformance;
import com.examthala.entity.ResultSubjectPerformance;
import com.examthala.entity.ResultWeakSubject;
import com.examthala.entity.TestAttempt;
import com.examthala.entity.TestResult;
import com.examthala.entity.TestVersion;
import com.examthala.entity.TestVersionOptionSnapshot;
import com.examthala.entity.TestVersionQuestionSnapshot;
import com.examthala.entity.TestVersionSection;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.exception.UnauthorizedException;
import com.examthala.mapper.CbtMapper;
import com.examthala.repository.AttemptQuestionOrderRepository;
import com.examthala.repository.AttemptResponseRepository;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.ResultReviewedQuestionRepository;
import com.examthala.repository.ResultSectionPerformanceRepository;
import com.examthala.repository.ResultSubjectPerformanceRepository;
import com.examthala.repository.ResultWeakSubjectRepository;
import com.examthala.repository.TestAttemptRepository;
import com.examthala.repository.TestResultRepository;
import com.examthala.repository.TestVersionQuestionSnapshotRepository;
import com.examthala.repository.TestVersionRepository;
import com.examthala.security.TokenHashingService;
import jakarta.persistence.criteria.Predicate;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.security.SecureRandom;
import java.time.Duration;
import java.time.Instant;
import java.util.ArrayList;
import java.util.Collections;
import java.util.Comparator;
import java.util.HashMap;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import java.util.UUID;
import java.util.function.Function;
import java.util.stream.Collectors;
import org.slf4j.Logger;
import org.slf4j.LoggerFactory;
import org.springframework.data.domain.Page;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.data.jpa.domain.Specification;
import org.springframework.scheduling.annotation.Scheduled;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;
import org.springframework.transaction.support.TransactionTemplate;

/**
 * Authoritative server-side anonymous CBT attempt engine.
 * - Issues CSPRNG attempt tokens stored exclusively as SHA-256 hashes (X-Attempt-Token header).
 * - Serves active attempt questions strictly from immutable publish-time snapshots with answer keys stripped.
 * - Enforces server-side deadline, idempotent submission, pessimistic locking, and BigDecimal scoring.
 * - Returns answer review & explanations ONLY after submission AND when allowAnswerReview is true.
 */
@Service
public class CbtAttemptEngineService {

    public static final String ATTEMPT_TOKEN_HEADER = "X-Attempt-Token";
    private static final Logger log = LoggerFactory.getLogger(CbtAttemptEngineService.class);
    private static final SecureRandom SECURE_RANDOM = new SecureRandom();
    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);
    private static final BigDecimal WEAK_SUBJECT_THRESHOLD = BigDecimal.valueOf(70);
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
    private static final Map<String, String> PUBLIC_SORT_FIELDS = Map.of(
            "updatedAt", "updatedAt",
            "title", "title",
            "difficulty", "difficulty",
            "testType", "testType"
    );

    private final MockTestRepository mockTestRepository;
    private final TestVersionRepository testVersionRepository;
    private final TestVersionQuestionSnapshotRepository snapshotRepository;
    private final TestAttemptRepository attemptRepository;
    private final AttemptQuestionOrderRepository questionOrderRepository;
    private final AttemptResponseRepository responseRepository;
    private final TestResultRepository resultRepository;
    private final ResultSectionPerformanceRepository sectionPerfRepository;
    private final ResultSubjectPerformanceRepository subjectPerfRepository;
    private final ResultWeakSubjectRepository weakSubjectRepository;
    private final ResultReviewedQuestionRepository reviewedQuestionRepository;
    private final TokenHashingService tokenHashingService;
    private final CbtMapper mapper;
    private final ContentQueryHelper queryHelper;
    private final TransactionTemplate transactionTemplate;

    public CbtAttemptEngineService(
            MockTestRepository mockTestRepository,
            TestVersionRepository testVersionRepository,
            TestVersionQuestionSnapshotRepository snapshotRepository,
            TestAttemptRepository attemptRepository,
            AttemptQuestionOrderRepository questionOrderRepository,
            AttemptResponseRepository responseRepository,
            TestResultRepository resultRepository,
            ResultSectionPerformanceRepository sectionPerfRepository,
            ResultSubjectPerformanceRepository subjectPerfRepository,
            ResultWeakSubjectRepository weakSubjectRepository,
            ResultReviewedQuestionRepository reviewedQuestionRepository,
            TokenHashingService tokenHashingService,
            CbtMapper mapper,
            ContentQueryHelper queryHelper,
            TransactionTemplate transactionTemplate
    ) {
        this.mockTestRepository = mockTestRepository;
        this.testVersionRepository = testVersionRepository;
        this.snapshotRepository = snapshotRepository;
        this.attemptRepository = attemptRepository;
        this.questionOrderRepository = questionOrderRepository;
        this.responseRepository = responseRepository;
        this.resultRepository = resultRepository;
        this.sectionPerfRepository = sectionPerfRepository;
        this.subjectPerfRepository = subjectPerfRepository;
        this.weakSubjectRepository = weakSubjectRepository;
        this.reviewedQuestionRepository = reviewedQuestionRepository;
        this.tokenHashingService = tokenHashingService;
        this.mapper = mapper;
        this.queryHelper = queryHelper;
        this.transactionTemplate = transactionTemplate;
    }

    @Transactional(readOnly = true)
    public PagedResponse<PublicMockTestResponse> listPublicMockTests(
            String examinationId,
            String testType,
            String difficulty,
            String language,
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
        String normSearch = queryHelper.normalizeSearchQuery(search);

        Pageable pageable = queryHelper.buildPageable(
                page, size, sortBy, sortDir, PUBLIC_SORT_FIELDS, "updatedAt", Sort.Direction.DESC);

        Specification<MockTest> spec = (root, query, cb) -> {
            List<Predicate> predicates = new ArrayList<>();
            predicates.add(cb.equal(root.get("editorialStatus"), EditorialStatus.PUBLISHED.getValue()));
            predicates.add(cb.isNotNull(root.get("publishedVersionId")));
            predicates.add(cb.equal(root.get("examination").get("editorialStatus"), EditorialStatus.PUBLISHED.getValue()));
            predicates.add(cb.equal(root.get("examination").get("category").get("editorialStatus"), EditorialStatus.PUBLISHED.getValue()));
            predicates.add(cb.equal(root.get("examination").get("recruitingBody").get("editorialStatus"), EditorialStatus.PUBLISHED.getValue()));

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
            if (featured != null) {
                predicates.add(cb.equal(root.get("featured"), featured));
            }
            if (normSearch != null) {
                String pattern = queryHelper.escapeLikePattern(normSearch);
                predicates.add(cb.or(
                        cb.like(cb.lower(root.get("title")), pattern, '\\'),
                        cb.like(cb.lower(root.get("tamilTitle")), pattern, '\\'),
                        cb.like(cb.lower(root.get("subject")), pattern, '\\'),
                        cb.like(cb.lower(root.get("topic")), pattern, '\\')
                ));
            }
            return cb.and(predicates.toArray(new Predicate[0]));
        };

        Page<MockTest> result = mockTestRepository.findAll(spec, pageable);
        List<PublicMockTestResponse> items = new ArrayList<>();
        for (MockTest mt : result.getContent()) {
            testVersionRepository.findByIdAndMockTestId(mt.getPublishedVersionId(), mt.getId())
                    .ifPresent(ver -> items.add(mapper.toPublicMockTestResponse(mt, ver)));
        }
        return new PagedResponse<>(
                items, result.getNumber(), result.getSize(), result.getTotalElements(), result.getTotalPages());
    }

    @Transactional(readOnly = true)
    public PublicMockTestResponse getPublicMockTestBySlug(String slug) {
        String normalized = queryHelper.normalizeSlug(slug);
        MockTest mockTest = mockTestRepository.findPublicBySlug(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("Published mock test not found: " + normalized));
        TestVersion version = findPublishedVersionOrThrow(mockTest);
        return mapper.toPublicMockTestResponse(mockTest, version);
    }

    @Transactional
    public StartAttemptResponse startAttempt(String mockTestId, StartAttemptRequest request) {
        MockTest mockTest = mockTestRepository.findById(mockTestId)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + mockTestId));

        assertMockTestPubliclyAvailable(mockTest);

        String publishedVersionId = mockTest.getPublishedVersionId();
        TestVersion version = testVersionRepository.findByIdForUpdate(publishedVersionId)
                .orElseThrow(() -> new ConflictException("Mock test has no published version available."));

        Instant now = Instant.now();
        if (version.getAvailabilityStart() != null && now.isBefore(version.getAvailabilityStart())) {
            throw new ConflictException("This mock test is not open yet.");
        }
        if (version.getAvailabilityEnd() != null && now.isAfter(version.getAvailabilityEnd())) {
            throw new ConflictException("The availability window for this mock test has ended.");
        }

        String mode = request.mode().trim().toLowerCase(Locale.ROOT);
        if ("timed".equals(mode) && !version.isTimedModeSupported()) {
            throw new BadRequestException("Timed mode is not enabled for this mock test.");
        }
        if ("untimed".equals(mode) && !version.isUntimedModeSupported()) {
            throw new BadRequestException("Untimed mode is not enabled for this mock test.");
        }
        if ("timed".equals(mode) && version.getDurationMinutes() <= 0) {
            throw new ConflictException("Timed mock test has invalid duration configuration.");
        }

        List<TestVersionQuestionSnapshot> snapshots =
                snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc(version.getId());
        if (snapshots.isEmpty()) {
            throw new ConflictException("Published mock test version has no immutable question snapshots.");
        }

        List<TestVersionSection> sortedSections = version.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .toList();
        Set<String> validSectionIds = sortedSections.stream()
                .map(TestVersionSection::getId)
                .collect(Collectors.toSet());
        for (TestVersionQuestionSnapshot snap : snapshots) {
            if (snap.getSectionId() == null || snap.getSectionId().isBlank()
                    || (!validSectionIds.isEmpty() && !validSectionIds.contains(snap.getSectionId()))) {
                throw new ConflictException("Published mock test snapshot references an invalid or missing section.");
            }
        }

        String rawToken = tokenHashingService.generateOpaqueToken();
        String tokenHash = tokenHashingService.sha256Hex(rawToken);

        TestAttempt attempt = new TestAttempt();
        attempt.setMockTestId(mockTest.getId());
        attempt.setTestVersionId(version.getId());
        attempt.setAttemptTokenHash(tokenHash);
        attempt.setMode(mode);
        attempt.setLanguage(request.language().trim().toLowerCase(Locale.ROOT));
        attempt.setStartedAt(now);
        attempt.setDeadlineAt("timed".equals(mode)
                ? now.plus(Duration.ofMinutes(version.getDurationMinutes()))
                : null);

        TestAttempt savedAttempt = attemptRepository.saveAndFlush(attempt);

        // Order questions within each section, optionally shuffling within sections.
        Map<String, List<TestVersionQuestionSnapshot>> bySection = new LinkedHashMap<>();
        for (TestVersionSection sec : sortedSections) {
            bySection.put(sec.getId(), new ArrayList<>());
        }
        for (TestVersionQuestionSnapshot snap : snapshots) {
            bySection.computeIfAbsent(snap.getSectionId(), k -> new ArrayList<>()).add(snap);
        }

        List<TestVersionQuestionSnapshot> orderedSnapshots = new ArrayList<>(snapshots.size());
        for (List<TestVersionQuestionSnapshot> sectionSnaps : bySection.values()) {
            if (version.isShuffleQuestions()) {
                Collections.shuffle(sectionSnaps, SECURE_RANDOM);
            }
            orderedSnapshots.addAll(sectionSnaps);
        }

        List<AttemptQuestionOrder> orderRows = new ArrayList<>(orderedSnapshots.size());
        List<AttemptResponseEntity> responseRows = new ArrayList<>(orderedSnapshots.size());
        List<String> questionOrderIds = new ArrayList<>(orderedSnapshots.size());
        List<PublicQuestionPayloadResponse> publicQuestions = new ArrayList<>(orderedSnapshots.size());

        for (int i = 0; i < orderedSnapshots.size(); i++) {
            TestVersionQuestionSnapshot snap = orderedSnapshots.get(i);
            questionOrderIds.add(snap.getQuestionId());

            AttemptQuestionOrder orderRow = new AttemptQuestionOrder();
            orderRow.setId(UUID.randomUUID().toString());
            orderRow.setAttemptId(savedAttempt.getId());
            orderRow.setQuestionId(snap.getQuestionId());
            orderRow.setSectionId(snap.getSectionId());
            orderRow.setQuestionOrder(i + 1);
            orderRows.add(orderRow);

            List<String> optionOrder = snap.getOptions().stream()
                    .sorted(Comparator.comparingInt(TestVersionOptionSnapshot::getOptionOrder))
                    .map(TestVersionOptionSnapshot::getOriginalOptionId)
                    .collect(Collectors.toCollection(ArrayList::new));
            if (version.isShuffleOptions()) {
                Collections.shuffle(optionOrder, SECURE_RANDOM);
            }

            AttemptResponseEntity respRow = new AttemptResponseEntity();
            respRow.setId(UUID.randomUUID().toString());
            respRow.setAttemptId(savedAttempt.getId());
            respRow.setQuestionId(snap.getQuestionId());
            respRow.setSelectedOptionId(null);
            respRow.setStatus(i == 0 ? "not_answered" : "not_visited");
            respRow.setTimeSpentSeconds(0);
            respRow.setOptionOrderJson(mapper.writeJson(optionOrder));
            respRow.setUpdatedAt(now);
            responseRows.add(respRow);

            publicQuestions.add(mapper.toPublicQuestionPayload(
                    snap, optionOrder, version.getMarksPerCorrect(), version.getNegativeMarkPerWrong()));
        }

        questionOrderRepository.saveAll(orderRows);
        responseRepository.saveAll(responseRows);

        version.setLockedByAttempts(true);
        version.setAttemptCount(version.getAttemptCount() + 1);
        testVersionRepository.saveAndFlush(version);

        TestAttemptDto attemptDto = mapper.toTestAttemptDto(savedAttempt, questionOrderIds, responseRows);
        PublicMockTestResponse publicTest = mapper.toPublicMockTestResponse(mockTest, version);
        return new StartAttemptResponse(rawToken, attemptDto, publicTest, publicQuestions);
    }

    @Transactional
    public ResumeAttemptResponse resumeAttempt(String attemptId, String rawToken) {
        TestAttempt attempt = loadAuthorizedAttemptForUpdate(attemptId, rawToken);
        MockTest mockTest = findMockTestOrThrow(attempt.getMockTestId());
        TestVersion version = findVersionOrThrow(attempt.getTestVersionId());

        if (isExpired(attempt, Instant.now())) {
            finalizeAttemptInternal(attempt, version, "timeout");
        }

        List<String> questionOrder = loadQuestionOrderIds(attempt.getId());
        List<AttemptResponseEntity> responses = responseRepository.findByAttemptId(attempt.getId());
        List<PublicQuestionPayloadResponse> questions = buildPublicQuestions(version, questionOrder, responses);

        return new ResumeAttemptResponse(
                mapper.toTestAttemptDto(attempt, questionOrder, responses),
                mapper.toPublicMockTestResponse(mockTest, version),
                questions
        );
    }

    @Transactional
    public List<PublicQuestionPayloadResponse> getAttemptQuestions(String attemptId, String rawToken) {
        TestAttempt attempt = loadAuthorizedAttemptForUpdate(attemptId, rawToken);
        TestVersion version = findVersionOrThrow(attempt.getTestVersionId());

        if (isExpired(attempt, Instant.now())) {
            finalizeAttemptInternal(attempt, version, "timeout");
        }

        List<String> questionOrder = loadQuestionOrderIds(attempt.getId());
        List<AttemptResponseEntity> responses = responseRepository.findByAttemptId(attempt.getId());
        return buildPublicQuestions(version, questionOrder, responses);
    }

    /**
     * Saves or clears an answer response. Uses noRollbackFor ConflictException so an expired
     * timed attempt commits its automatic timeout submission before returning HTTP 409.
     */
    @Transactional(noRollbackFor = ConflictException.class)
    public AttemptResponseDto saveResponse(
            String attemptId,
            String rawToken,
            String questionId,
            SaveAttemptResponseRequest request
    ) {
        TestAttempt attempt = loadAuthorizedAttemptForUpdate(attemptId, rawToken);
        if (attempt.getSubmittedAt() != null) {
            throw new ConflictException("This attempt has already been submitted and cannot be modified.");
        }

        AttemptResponseEntity responseEntity = responseRepository.findByAttemptIdAndQuestionId(attemptId, questionId)
                .orElseThrow(() -> new ResourceNotFoundException("Question does not belong to this attempt: " + questionId));

        String selectedOptionId = queryHelper.trimToNull(request.selectedOptionId());
        if (selectedOptionId != null) {
            List<String> validOptions = mapper.readStringList(responseEntity.getOptionOrderJson());
            if (!validOptions.contains(selectedOptionId)) {
                throw new BadRequestException("selectedOptionId is not a valid option for this question.");
            }
        }

        if (isExpired(attempt, Instant.now())) {
            TestVersion version = findVersionOrThrow(attempt.getTestVersionId());
            finalizeAttemptInternal(attempt, version, "timeout");
            throw new ConflictException("This timed attempt has expired and has been automatically submitted.");
        }

        String requestedStatus = request.status().trim().toLowerCase(Locale.ROOT);
        String resolvedStatus;
        if (selectedOptionId == null) {
            if ("answered".equals(requestedStatus)) {
                resolvedStatus = "not_answered";
            } else if ("answered_and_marked".equals(requestedStatus)) {
                resolvedStatus = "marked_for_review";
            } else {
                resolvedStatus = requestedStatus;
            }
        } else {
            if ("not_visited".equals(requestedStatus) || "not_answered".equals(requestedStatus)) {
                resolvedStatus = "answered";
            } else if ("marked_for_review".equals(requestedStatus)) {
                resolvedStatus = "answered_and_marked";
            } else {
                resolvedStatus = requestedStatus;
            }
        }

        responseEntity.setSelectedOptionId(selectedOptionId);
        responseEntity.setStatus(resolvedStatus);
        if (request.timeSpentSeconds() != null) {
            responseEntity.setTimeSpentSeconds(Math.max(responseEntity.getTimeSpentSeconds(), request.timeSpentSeconds()));
        }
        responseEntity.setUpdatedAt(Instant.now());

        return mapper.toAttemptResponseDto(responseRepository.save(responseEntity));
    }

    @Transactional(noRollbackFor = ConflictException.class)
    public AttemptResponseDto markQuestionVisited(String attemptId, String rawToken, String questionId) {
        TestAttempt attempt = loadAuthorizedAttemptForUpdate(attemptId, rawToken);
        if (attempt.getSubmittedAt() != null) {
            throw new ConflictException("This attempt has already been submitted.");
        }

        AttemptResponseEntity responseEntity = responseRepository.findByAttemptIdAndQuestionId(attemptId, questionId)
                .orElseThrow(() -> new ResourceNotFoundException("Question does not belong to this attempt: " + questionId));

        if (isExpired(attempt, Instant.now())) {
            TestVersion version = findVersionOrThrow(attempt.getTestVersionId());
            finalizeAttemptInternal(attempt, version, "timeout");
            throw new ConflictException("This timed attempt has expired and has been automatically submitted.");
        }

        if ("not_visited".equals(responseEntity.getStatus())) {
            responseEntity.setStatus("not_answered");
            responseEntity.setUpdatedAt(Instant.now());
            responseRepository.save(responseEntity);
        }
        return mapper.toAttemptResponseDto(responseEntity);
    }

    @Transactional
    public TestResultResponse submitAttempt(String attemptId, String rawToken, SubmitAttemptRequest request) {
        TestAttempt attempt = loadAuthorizedAttemptForUpdate(attemptId, rawToken);
        MockTest mockTest = findMockTestOrThrow(attempt.getMockTestId());
        TestVersion version = findVersionOrThrow(attempt.getTestVersionId());

        // Idempotent submission: duplicate calls return the persisted authoritative result.
        if (attempt.getSubmittedAt() != null) {
            return loadResultResponse(attempt, mockTest, version);
        }

        String requestedReason = request != null ? request.normalizedReason() : "manual";
        String finalReason = isExpired(attempt, Instant.now()) ? "timeout" : requestedReason;
        TestResult result = finalizeAttemptInternal(attempt, version, finalReason);
        return loadResultResponseFromEntity(result, attempt, mockTest, version);
    }

    @Transactional
    public TestResultResponse getResult(String attemptId, String rawToken) {
        TestAttempt attempt = loadAuthorizedAttemptForUpdate(attemptId, rawToken);
        MockTest mockTest = findMockTestOrThrow(attempt.getMockTestId());
        TestVersion version = findVersionOrThrow(attempt.getTestVersionId());

        if (attempt.getSubmittedAt() == null) {
            if (isExpired(attempt, Instant.now())) {
                TestResult result = finalizeAttemptInternal(attempt, version, "timeout");
                return loadResultResponseFromEntity(result, attempt, mockTest, version);
            }
            throw new ConflictException("Results are not available until the attempt has been submitted.");
        }
        return loadResultResponse(attempt, mockTest, version);
    }

    /**
     * Authorizes an optional attempt reference (e.g. when a learner submits an issue report during/after an attempt).
     */
    @Transactional(readOnly = true)
    public TestAttempt verifyAttemptOwnership(String attemptId, String rawToken) {
        return loadAuthorizedAttemptReadOnly(attemptId, rawToken);
    }

    /**
     * Scheduled safety net that auto-submits timed attempts whose deadline passed even if the
     * learner closed their browser tab.
     */
    @Scheduled(fixedDelayString = "${app.cbt.timeout-sweep-interval-ms:30000}")
    public void sweepExpiredTimedAttempts() {
        List<String> expiredIds = attemptRepository.findExpiredUnsubmittedAttemptIds(
                Instant.now(), PageRequest.of(0, 50));
        for (String attemptId : expiredIds) {
            try {
                transactionTemplate.executeWithoutResult(status -> finalizeExpiredAttemptById(attemptId));
            } catch (Exception ex) {
                log.warn("Skipped auto-submission for expired attempt {}: {}", attemptId, ex.getMessage());
            }
        }
    }

    private void finalizeExpiredAttemptById(String attemptId) {
        TestAttempt attempt = attemptRepository.findByIdForUpdate(attemptId).orElse(null);
        if (attempt == null || !isExpired(attempt, Instant.now())) {
            return;
        }
        TestVersion version = testVersionRepository.findById(attempt.getTestVersionId()).orElse(null);
        if (version == null) {
            return;
        }
        finalizeAttemptInternal(attempt, version, "timeout");
    }

    private TestResult finalizeAttemptInternal(TestAttempt attempt, TestVersion version, String reason) {
        Instant now = Instant.now();
        Instant submittedAt = attempt.getDeadlineAt() != null && now.isAfter(attempt.getDeadlineAt())
                ? attempt.getDeadlineAt()
                : now;

        attempt.setSubmittedAt(submittedAt);
        attempt.setSubmissionReason("timeout".equals(reason) ? "timeout" : "manual");
        attemptRepository.saveAndFlush(attempt);

        List<String> questionOrder = loadQuestionOrderIds(attempt.getId());
        List<AttemptResponseEntity> responseRows = responseRepository.findByAttemptId(attempt.getId());
        Map<String, AttemptResponseEntity> responseByQId = responseRows.stream()
                .collect(Collectors.toMap(AttemptResponseEntity::getQuestionId, Function.identity(), (a, b) -> a));

        List<TestVersionQuestionSnapshot> snapshots =
                snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc(version.getId());
        Map<String, TestVersionQuestionSnapshot> snapshotByQId = snapshots.stream()
                .collect(Collectors.toMap(TestVersionQuestionSnapshot::getQuestionId, Function.identity(), (a, b) -> a));

        Map<String, SectionAccumulator> sectionStats = new LinkedHashMap<>();
        List<TestVersionSection> sortedSections = version.getSections().stream()
                .sorted(Comparator.comparingInt(TestVersionSection::getSectionOrder))
                .toList();
        for (int i = 0; i < sortedSections.size(); i++) {
            TestVersionSection sec = sortedSections.get(i);
            sectionStats.put(sec.getId(), new SectionAccumulator(sec.getId(), sec.getTitle(), i + 1));
        }

        Map<String, SubjectAccumulator> subjectStats = new LinkedHashMap<>();
        List<ResultReviewedQuestion> reviewedRows = new ArrayList<>(questionOrder.size());

        int correctCount = 0;
        int incorrectCount = 0;
        int unattemptedCount = 0;
        BigDecimal negativeMarksDeducted = BigDecimal.ZERO;
        BigDecimal finalScore = BigDecimal.ZERO;
        BigDecimal maxMarks = BigDecimal.ZERO;

        for (int idx = 0; idx < questionOrder.size(); idx++) {
            String qId = questionOrder.get(idx);
            TestVersionQuestionSnapshot snap = snapshotByQId.get(qId);
            if (snap == null) {
                continue;
            }

            BigDecimal qMarks = version.getMarksPerCorrect() != null
                    ? version.getMarksPerCorrect()
                    : snap.getMarks();
            BigDecimal qNeg = version.getNegativeMarkPerWrong() != null
                    ? version.getNegativeMarkPerWrong()
                    : snap.getNegativeMarks();
            maxMarks = maxMarks.add(qMarks);

            SectionAccumulator secAcc = sectionStats.computeIfAbsent(
                    snap.getSectionId(),
                    sid -> new SectionAccumulator(sid, sid, sectionStats.size() + 1)
            );
            SubjectAccumulator subAcc = subjectStats.computeIfAbsent(
                    snap.getSubject(),
                    SubjectAccumulator::new
            );

            AttemptResponseEntity resp = responseByQId.get(qId);
            String selectedOptionId = resp != null ? resp.getSelectedOptionId() : null;

            String outcome;
            BigDecimal marksEarned;
            if (selectedOptionId == null || selectedOptionId.isBlank()) {
                unattemptedCount++;
                outcome = "unattempted";
                marksEarned = BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
                secAcc.unattempted++;
                subAcc.unattempted++;
            } else if (selectedOptionId.equals(snap.getCorrectOptionId())) {
                correctCount++;
                outcome = "correct";
                marksEarned = qMarks.setScale(2, RoundingMode.HALF_UP);
                finalScore = finalScore.add(qMarks);
                secAcc.correct++;
                secAcc.score = secAcc.score.add(qMarks);
                subAcc.correct++;
            } else {
                incorrectCount++;
                outcome = "incorrect";
                marksEarned = qNeg.negate().setScale(2, RoundingMode.HALF_UP);
                negativeMarksDeducted = negativeMarksDeducted.add(qNeg);
                finalScore = finalScore.subtract(qNeg);
                secAcc.incorrect++;
                secAcc.score = secAcc.score.subtract(qNeg);
                subAcc.incorrect++;
            }

            secAcc.total++;
            secAcc.maxMarks = secAcc.maxMarks.add(qMarks);
            subAcc.total++;

            List<String> optionOrder = resp != null ? mapper.readStringList(resp.getOptionOrderJson()) : List.of();
            List<AnswerOptionDto> orderedOptions = buildOrderedOptions(snap, optionOrder);

            ResultReviewedQuestion reviewed = new ResultReviewedQuestion();
            reviewed.setId(UUID.randomUUID().toString());
            reviewed.setAttemptId(attempt.getId());
            reviewed.setQuestionId(snap.getQuestionId());
            reviewed.setQuestionNumber(idx + 1);
            reviewed.setSectionId(snap.getSectionId());
            reviewed.setSubject(snap.getSubject());
            reviewed.setTopic(snap.getTopic());
            reviewed.setTextEn(snap.getTextEn());
            reviewed.setTextTa(snap.getTextTa());
            reviewed.setOptionsJson(mapper.writeJson(orderedOptions));
            reviewed.setSelectedOptionId(selectedOptionId);
            reviewed.setCorrectOptionId(snap.getCorrectOptionId());
            reviewed.setExplanationEn(snap.getExplanationEn());
            reviewed.setExplanationTa(snap.getExplanationTa());
            reviewed.setMarksEarned(marksEarned);
            reviewed.setOutcome(outcome);
            reviewedRows.add(reviewed);
        }

        int attemptedTotal = correctCount + incorrectCount;
        BigDecimal accuracyPercent = computeAccuracy(correctCount, attemptedTotal);

        long elapsedMs = Math.max(0L, Duration.between(attempt.getStartedAt(), submittedAt).toMillis());
        int timeTakenSeconds = Math.max(1, (int) Math.round(elapsedMs / 1000.0));

        TestResult result = new TestResult();
        result.setAttemptId(attempt.getId());
        result.setMockTestId(attempt.getMockTestId());
        result.setTestVersionId(attempt.getTestVersionId());
        result.setMode(attempt.getMode());
        result.setCompletedAt(submittedAt);
        result.setTimeTakenSeconds(timeTakenSeconds);
        result.setTotalQuestions(questionOrder.size());
        result.setCorrectCount(correctCount);
        result.setIncorrectCount(incorrectCount);
        result.setUnattemptedCount(unattemptedCount);
        result.setNegativeMarksDeducted(negativeMarksDeducted.setScale(2, RoundingMode.HALF_UP));
        result.setFinalScore(finalScore.setScale(2, RoundingMode.HALF_UP));
        result.setMaxMarks(maxMarks.setScale(2, RoundingMode.HALF_UP));
        result.setAccuracyPercent(accuracyPercent);
        TestResult savedResult = resultRepository.saveAndFlush(result);

        List<ResultSectionPerformance> sectionRows = new ArrayList<>();
        for (SectionAccumulator acc : sectionStats.values()) {
            ResultSectionPerformance row = new ResultSectionPerformance();
            row.setId(UUID.randomUUID().toString());
            row.setAttemptId(attempt.getId());
            row.setSectionId(acc.sectionId);
            row.setSectionTitle(acc.title);
            row.setSectionOrder(acc.order);
            row.setTotalQuestions(acc.total);
            row.setCorrectCount(acc.correct);
            row.setIncorrectCount(acc.incorrect);
            row.setUnattemptedCount(acc.unattempted);
            row.setAccuracyPercent(computeAccuracy(acc.correct, acc.correct + acc.incorrect));
            row.setScore(acc.score.setScale(2, RoundingMode.HALF_UP));
            row.setMaxMarks(acc.maxMarks.setScale(2, RoundingMode.HALF_UP));
            sectionRows.add(row);
        }
        sectionPerfRepository.saveAll(sectionRows);

        List<ResultSubjectPerformance> subjectRows = new ArrayList<>();
        List<ResultWeakSubject> weakRows = new ArrayList<>();
        int weakOrder = 1;
        for (SubjectAccumulator acc : subjectStats.values()) {
            BigDecimal subAccuracy = computeAccuracy(acc.correct, acc.correct + acc.incorrect);
            ResultSubjectPerformance row = new ResultSubjectPerformance();
            row.setId(UUID.randomUUID().toString());
            row.setAttemptId(attempt.getId());
            row.setSubject(acc.subject);
            row.setTotalQuestions(acc.total);
            row.setCorrectCount(acc.correct);
            row.setIncorrectCount(acc.incorrect);
            row.setUnattemptedCount(acc.unattempted);
            row.setAccuracyPercent(subAccuracy);
            subjectRows.add(row);

            if (subAccuracy.compareTo(WEAK_SUBJECT_THRESHOLD) < 0 || acc.unattempted == acc.total) {
                ResultWeakSubject weak = new ResultWeakSubject();
                weak.setId(UUID.randomUUID().toString());
                weak.setAttemptId(attempt.getId());
                weak.setSubject(acc.subject);
                weak.setItemOrder(weakOrder++);
                weakRows.add(weak);
            }
        }
        subjectPerfRepository.saveAll(subjectRows);
        if (!weakRows.isEmpty()) {
            weakSubjectRepository.saveAll(weakRows);
        }
        reviewedQuestionRepository.saveAll(reviewedRows);
        return savedResult;
    }

    private TestResultResponse loadResultResponse(TestAttempt attempt, MockTest mockTest, TestVersion version) {
        TestResult result = resultRepository.findById(attempt.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Result not found for attempt: " + attempt.getId()));
        return loadResultResponseFromEntity(result, attempt, mockTest, version);
    }

    private TestResultResponse loadResultResponseFromEntity(
            TestResult result,
            TestAttempt attempt,
            MockTest mockTest,
            TestVersion version
    ) {
        List<ResultSectionPerformance> sectionRows =
                sectionPerfRepository.findByAttemptIdOrderBySectionOrderAsc(attempt.getId());
        List<ResultSubjectPerformance> subjectRows =
                subjectPerfRepository.findByAttemptId(attempt.getId());
        List<String> weakSubjects = weakSubjectRepository.findByAttemptIdOrderByItemOrderAsc(attempt.getId())
                .stream()
                .map(ResultWeakSubject::getSubject)
                .toList();

        boolean allowReview = version.isAllowAnswerReview();
        List<ResultReviewedQuestion> reviewedRows = allowReview
                ? reviewedQuestionRepository.findByAttemptIdOrderByQuestionNumberAsc(attempt.getId())
                : List.of();

        Map<String, QuestionMediaAttachmentDto> mediaByQuestionId = new HashMap<>();
        if (allowReview && !reviewedRows.isEmpty()) {
            snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc(version.getId())
                    .forEach(snap -> {
                        QuestionMediaAttachmentDto media = mapper.toMediaDto(
                                snap.getMediaType(),
                                snap.getMediaLabel(),
                                snap.getMediaContent(),
                                snap.getMediaTableHeadersJson(),
                                snap.getMediaTableRowsJson()
                        );
                        if (media != null) {
                            mediaByQuestionId.put(snap.getQuestionId(), media);
                        }
                    });
        }

        return mapper.toTestResultResponse(
                result,
                mockTest,
                attempt,
                allowReview,
                sectionRows,
                subjectRows,
                weakSubjects,
                reviewedRows,
                mediaByQuestionId
        );
    }

    private List<PublicQuestionPayloadResponse> buildPublicQuestions(
            TestVersion version,
            List<String> questionOrder,
            List<AttemptResponseEntity> responses
    ) {
        Map<String, TestVersionQuestionSnapshot> snapshotByQId =
                snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc(version.getId()).stream()
                        .collect(Collectors.toMap(
                                TestVersionQuestionSnapshot::getQuestionId,
                                Function.identity(),
                                (a, b) -> a
                        ));
        Map<String, AttemptResponseEntity> responseByQId = responses.stream()
                .collect(Collectors.toMap(AttemptResponseEntity::getQuestionId, Function.identity(), (a, b) -> a));

        List<PublicQuestionPayloadResponse> payload = new ArrayList<>(questionOrder.size());
        for (String qId : questionOrder) {
            TestVersionQuestionSnapshot snap = snapshotByQId.get(qId);
            if (snap == null) {
                continue;
            }
            AttemptResponseEntity resp = responseByQId.get(qId);
            List<String> optionOrder = resp != null ? mapper.readStringList(resp.getOptionOrderJson()) : List.of();
            payload.add(mapper.toPublicQuestionPayload(
                    snap, optionOrder, version.getMarksPerCorrect(), version.getNegativeMarkPerWrong()));
        }
        return payload;
    }

    private List<AnswerOptionDto> buildOrderedOptions(
            TestVersionQuestionSnapshot snap,
            List<String> optionOrder
    ) {
        Map<String, TestVersionOptionSnapshot> byOrigId = snap.getOptions().stream()
                .collect(Collectors.toMap(
                        TestVersionOptionSnapshot::getOriginalOptionId,
                        Function.identity(),
                        (a, b) -> a,
                        LinkedHashMap::new
                ));
        List<TestVersionOptionSnapshot> ordered = new ArrayList<>();
        if (optionOrder != null && !optionOrder.isEmpty()) {
            for (String optId : optionOrder) {
                TestVersionOptionSnapshot opt = byOrigId.remove(optId);
                if (opt != null) {
                    ordered.add(opt);
                }
            }
        }
        byOrigId.values().stream()
                .sorted(Comparator.comparingInt(TestVersionOptionSnapshot::getOptionOrder))
                .forEach(ordered::add);

        List<AnswerOptionDto> result = new ArrayList<>(ordered.size());
        for (int i = 0; i < ordered.size(); i++) {
            TestVersionOptionSnapshot opt = ordered.get(i);
            result.add(new AnswerOptionDto(
                    opt.getOriginalOptionId(),
                    mapper.optionLabelForIndex(i),
                    opt.getTextEn(),
                    opt.getTextTa()
            ));
        }
        return result;
    }

    private TestAttempt loadAuthorizedAttemptForUpdate(String attemptId, String rawToken) {
        requireNonBlankToken(rawToken);
        TestAttempt attempt = attemptRepository.findByIdForUpdate(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found: " + attemptId));
        verifyTokenHash(attempt, rawToken);
        return attempt;
    }

    private TestAttempt loadAuthorizedAttemptReadOnly(String attemptId, String rawToken) {
        requireNonBlankToken(rawToken);
        TestAttempt attempt = attemptRepository.findById(attemptId)
                .orElseThrow(() -> new ResourceNotFoundException("Attempt not found: " + attemptId));
        verifyTokenHash(attempt, rawToken);
        return attempt;
    }

    private void requireNonBlankToken(String rawToken) {
        if (rawToken == null || rawToken.isBlank()) {
            throw new UnauthorizedException("Missing required " + ATTEMPT_TOKEN_HEADER + " header.");
        }
    }

    private void verifyTokenHash(TestAttempt attempt, String rawToken) {
        String presentedHash = tokenHashingService.sha256Hex(rawToken.trim());
        if (!tokenHashingService.constantTimeEquals(attempt.getAttemptTokenHash(), presentedHash)) {
            throw new ForbiddenException("Invalid attempt token for this attempt.");
        }
    }

    private boolean isExpired(TestAttempt attempt, Instant now) {
        return "timed".equals(attempt.getMode())
                && attempt.getSubmittedAt() == null
                && attempt.getDeadlineAt() != null
                && !now.isBefore(attempt.getDeadlineAt());
    }

    private void assertMockTestPubliclyAvailable(MockTest mockTest) {
        if (!EditorialStatus.PUBLISHED.getValue().equals(mockTest.getEditorialStatus())
                || mockTest.getPublishedVersionId() == null) {
            throw new ResourceNotFoundException("Published mock test not found: " + mockTest.getId());
        }
        if (mockTest.getExamination() == null
                || !EditorialStatus.PUBLISHED.getValue().equals(mockTest.getExamination().getEditorialStatus())
                || mockTest.getExamination().getCategory() == null
                || !EditorialStatus.PUBLISHED.getValue().equals(mockTest.getExamination().getCategory().getEditorialStatus())
                || mockTest.getExamination().getRecruitingBody() == null
                || !EditorialStatus.PUBLISHED.getValue().equals(mockTest.getExamination().getRecruitingBody().getEditorialStatus())) {
            throw new ResourceNotFoundException("Published mock test not found: " + mockTest.getId());
        }
    }

    private TestVersion findPublishedVersionOrThrow(MockTest mockTest) {
        if (mockTest.getPublishedVersionId() == null) {
            throw new ResourceNotFoundException("No published version exists for mock test: " + mockTest.getId());
        }
        return testVersionRepository.findByIdAndMockTestId(mockTest.getPublishedVersionId(), mockTest.getId())
                .orElseThrow(() -> new ResourceNotFoundException("Published test version not found."));
    }

    private MockTest findMockTestOrThrow(String mockTestId) {
        return mockTestRepository.findById(mockTestId)
                .orElseThrow(() -> new ResourceNotFoundException("Mock test not found: " + mockTestId));
    }

    private TestVersion findVersionOrThrow(String versionId) {
        return testVersionRepository.findById(versionId)
                .orElseThrow(() -> new ResourceNotFoundException("Test version not found: " + versionId));
    }

    private List<String> loadQuestionOrderIds(String attemptId) {
        return questionOrderRepository.findByAttemptIdOrderByQuestionOrderAsc(attemptId).stream()
                .map(AttemptQuestionOrder::getQuestionId)
                .toList();
    }

    private BigDecimal computeAccuracy(int correct, int attempted) {
        if (attempted <= 0) {
            return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(correct)
                .multiply(HUNDRED)
                .divide(BigDecimal.valueOf(attempted), 1, RoundingMode.HALF_UP);
    }

    private static final class SectionAccumulator {
        final String sectionId;
        final String title;
        final int order;
        int total;
        int correct;
        int incorrect;
        int unattempted;
        BigDecimal score = BigDecimal.ZERO;
        BigDecimal maxMarks = BigDecimal.ZERO;

        SectionAccumulator(String sectionId, String title, int order) {
            this.sectionId = sectionId;
            this.title = title;
            this.order = order;
        }
    }

    private static final class SubjectAccumulator {
        final String subject;
        int total;
        int correct;
        int incorrect;
        int unattempted;

        SubjectAccumulator(String subject) {
            this.subject = subject;
        }
    }
}
