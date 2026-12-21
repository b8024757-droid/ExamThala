package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.dto.cbt.SaveAttemptResponseRequest;
import com.examthala.dto.cbt.StartAttemptRequest;
import com.examthala.dto.cbt.StartAttemptResponse;
import com.examthala.dto.cbt.SubmitAttemptRequest;
import com.examthala.dto.cbt.TestResultResponse;
import com.examthala.entity.AttemptQuestionOrder;
import com.examthala.entity.AttemptResponseEntity;
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.MockTest;
import com.examthala.entity.RecruitingBody;
import com.examthala.entity.ResultReviewedQuestion;
import com.examthala.entity.ResultSectionPerformance;
import com.examthala.entity.ResultSubjectPerformance;
import com.examthala.entity.TestAttempt;
import com.examthala.entity.TestResult;
import com.examthala.entity.TestVersion;
import com.examthala.entity.TestVersionOptionSnapshot;
import com.examthala.entity.TestVersionQuestionSnapshot;
import com.examthala.entity.TestVersionSection;
import com.examthala.exception.ConflictException;
import com.examthala.exception.ForbiddenException;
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
import java.math.BigDecimal;
import java.time.Instant;
import java.time.temporal.ChronoUnit;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.ArgumentCaptor;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;
import org.springframework.transaction.support.TransactionTemplate;
import tools.jackson.databind.json.JsonMapper;

@ExtendWith(MockitoExtension.class)
class CbtAttemptEngineServiceTest {

    @Mock private MockTestRepository mockTestRepository;
    @Mock private TestVersionRepository testVersionRepository;
    @Mock private TestVersionQuestionSnapshotRepository snapshotRepository;
    @Mock private TestAttemptRepository attemptRepository;
    @Mock private AttemptQuestionOrderRepository questionOrderRepository;
    @Mock private AttemptResponseRepository responseRepository;
    @Mock private TestResultRepository resultRepository;
    @Mock private ResultSectionPerformanceRepository sectionPerfRepository;
    @Mock private ResultSubjectPerformanceRepository subjectPerfRepository;
    @Mock private ResultWeakSubjectRepository weakSubjectRepository;
    @Mock private ResultReviewedQuestionRepository reviewedQuestionRepository;
    @Mock private TransactionTemplate transactionTemplate;

    private TokenHashingService tokenHashingService;
    private CbtMapper mapper;
    private CbtAttemptEngineService engine;

    @BeforeEach
    void setUp() {
        tokenHashingService = new TokenHashingService();
        mapper = new CbtMapper(JsonMapper.builder().build());
        engine = new CbtAttemptEngineService(
                mockTestRepository,
                testVersionRepository,
                snapshotRepository,
                attemptRepository,
                questionOrderRepository,
                responseRepository,
                resultRepository,
                sectionPerfRepository,
                subjectPerfRepository,
                weakSubjectRepository,
                reviewedQuestionRepository,
                tokenHashingService,
                mapper,
                new ContentQueryHelper(),
                transactionTemplate
        );
    }

    @Test
    void startAttemptStripsAnswerKeysAndHashesToken() {
        MockTest mockTest = buildPublishedMockTest();
        TestVersion version = buildVersion(mockTest, true, true, true, true, true);
        List<TestVersionQuestionSnapshot> snaps = List.of(
                buildSnapshot("ver-1", "sec-1", "q-1", 1, "Polity", "opt-a", "Original snapshot text")
        );

        when(mockTestRepository.findById("mt-1")).thenReturn(Optional.of(mockTest));
        when(testVersionRepository.findByIdForUpdate("ver-1")).thenReturn(Optional.of(version));
        when(snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc("ver-1")).thenReturn(snaps);
        when(attemptRepository.saveAndFlush(any(TestAttempt.class))).thenAnswer(inv -> {
            TestAttempt a = inv.getArgument(0);
            a.setId("att-1");
            return a;
        });
        when(testVersionRepository.saveAndFlush(any(TestVersion.class))).thenAnswer(inv -> inv.getArgument(0));

        StartAttemptResponse start = engine.startAttempt("mt-1", new StartAttemptRequest("timed", "bilingual"));

        assertThat(start.attemptToken()).isNotBlank();
        assertThat(start.questions()).hasSize(1);
        assertThat(start.questions().get(0).textEn()).isEqualTo("Original snapshot text");
        // Verify public payload physically has no correctOptionId or explanation fields
        assertThat(start.questions().get(0).getClass().getRecordComponents())
                .extracting("name")
                .doesNotContain("correctOptionId", "explanationEn", "explanationTa", "extractionWarning", "verificationStatus");
        assertThat(version.isLockedByAttempts()).isTrue();
        assertThat(version.getAttemptCount()).isEqualTo(1);

        @SuppressWarnings("unchecked")
        ArgumentCaptor<List<AttemptQuestionOrder>> orderCaptor = ArgumentCaptor.forClass(List.class);
        verify(questionOrderRepository).saveAll(orderCaptor.capture());
        assertThat(orderCaptor.getValue()).hasSize(1);
        assertThat(orderCaptor.getValue().getFirst().getSectionId()).isEqualTo("sec-1");
    }

    @Test
    void startAttemptRejectsSnapshotWithMissingOrUnknownSection() {
        MockTest mockTest = buildPublishedMockTest();
        TestVersion version = buildVersion(mockTest, true, true, false, false, true);

        when(mockTestRepository.findById("mt-1")).thenReturn(Optional.of(mockTest));
        when(testVersionRepository.findByIdForUpdate("ver-1")).thenReturn(Optional.of(version));
        when(snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc("ver-1"))
                .thenReturn(List.of(buildSnapshot("ver-1", null, "q-1", 1, "Polity", "opt-a", "Missing section")));

        assertThatThrownBy(() -> engine.startAttempt("mt-1", new StartAttemptRequest("timed", "en")))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("section");

        when(snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc("ver-1"))
                .thenReturn(List.of(buildSnapshot("ver-1", "unknown-sec", "q-1", 1, "Polity", "opt-a", "Unknown section")));

        assertThatThrownBy(() -> engine.startAttempt("mt-1", new StartAttemptRequest("timed", "en")))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("section");
    }

    @Test
    void enforcesMissingAndInvalidAttemptTokens() {
        String validToken = tokenHashingService.generateOpaqueToken();
        TestAttempt attempt = new TestAttempt();
        attempt.setId("att-1");
        attempt.setAttemptTokenHash(tokenHashingService.sha256Hex(validToken));

        when(attemptRepository.findByIdForUpdate("att-1")).thenReturn(Optional.of(attempt));

        assertThatThrownBy(() -> engine.resumeAttempt("att-1", null))
                .isInstanceOf(UnauthorizedException.class);
        assertThatThrownBy(() -> engine.resumeAttempt("att-1", "wrong-token"))
                .isInstanceOf(ForbiddenException.class);
    }

    @Test
    void scoresNegativeMarkingCorrectlyFromImmutableSnapshotsAndOmitsReviewWhenDisabled() {
        String rawToken = tokenHashingService.generateOpaqueToken();
        MockTest mockTest = buildPublishedMockTest();
        // allowAnswerReview = false
        TestVersion version = buildVersion(mockTest, true, true, false, false, false);
        version.setMarksPerCorrect(BigDecimal.valueOf(2.00));
        version.setNegativeMarkPerWrong(BigDecimal.valueOf(0.50));

        TestAttempt attempt = new TestAttempt();
        attempt.setId("att-1");
        attempt.setMockTestId("mt-1");
        attempt.setTestVersionId("ver-1");
        attempt.setMode("timed");
        attempt.setLanguage("en");
        attempt.setAttemptTokenHash(tokenHashingService.sha256Hex(rawToken));
        attempt.setStartedAt(Instant.now().minus(5, ChronoUnit.MINUTES));
        attempt.setDeadlineAt(Instant.now().plus(25, ChronoUnit.MINUTES));

        AttemptQuestionOrder o1 = orderRow("att-1", "q-1", 1);
        AttemptQuestionOrder o2 = orderRow("att-1", "q-2", 2);
        AttemptQuestionOrder o3 = orderRow("att-1", "q-3", 3);

        // q-1 correct, q-2 wrong, q-3 unattempted => earned 2.00, penalty 0.50, final 1.50 / 6.00, accuracy 50.0%
        AttemptResponseEntity r1 = respRow("att-1", "q-1", "opt-a", "answered", "[\"opt-a\",\"opt-b\"]");
        AttemptResponseEntity r2 = respRow("att-1", "q-2", "opt-b", "answered", "[\"opt-a\",\"opt-b\"]");
        AttemptResponseEntity r3 = respRow("att-1", "q-3", null, "not_visited", "[\"opt-a\",\"opt-b\"]");

        List<TestVersionQuestionSnapshot> snaps = List.of(
                buildSnapshot("ver-1", "sec-1", "q-1", 1, "Polity", "opt-a", "Q1"),
                buildSnapshot("ver-1", "sec-1", "q-2", 2, "Polity", "opt-a", "Q2"),
                buildSnapshot("ver-1", "sec-1", "q-3", 3, "History", "opt-a", "Q3")
        );

        when(attemptRepository.findByIdForUpdate("att-1")).thenReturn(Optional.of(attempt));
        when(mockTestRepository.findById("mt-1")).thenReturn(Optional.of(mockTest));
        when(testVersionRepository.findById("ver-1")).thenReturn(Optional.of(version));
        when(questionOrderRepository.findByAttemptIdOrderByQuestionOrderAsc("att-1")).thenReturn(List.of(o1, o2, o3));
        when(responseRepository.findByAttemptId("att-1")).thenReturn(List.of(r1, r2, r3));
        when(snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc("ver-1")).thenReturn(snaps);
        when(resultRepository.saveAndFlush(any(TestResult.class))).thenAnswer(inv -> inv.getArgument(0));
        when(sectionPerfRepository.findByAttemptIdOrderBySectionOrderAsc("att-1")).thenReturn(List.of());
        when(subjectPerfRepository.findByAttemptId("att-1")).thenReturn(List.of());
        when(weakSubjectRepository.findByAttemptIdOrderByItemOrderAsc("att-1")).thenReturn(List.of());

        TestResultResponse result = engine.submitAttempt("att-1", rawToken, new SubmitAttemptRequest("manual"));

        assertThat(result.totalQuestions()).isEqualTo(3);
        assertThat(result.correctCount()).isEqualTo(1);
        assertThat(result.wrongCount()).isEqualTo(1);
        assertThat(result.unattemptedCount()).isEqualTo(1);
        assertThat(result.negativeMarksDeducted()).isEqualByComparingTo("0.50");
        assertThat(result.finalScore()).isEqualByComparingTo("1.50");
        assertThat(result.maxMarks()).isEqualByComparingTo("6.00");
        assertThat(result.accuracyPercent()).isEqualByComparingTo("50.0");
        assertThat(result.answerReviewAllowed()).isFalse();
        assertThat(result.reviewedQuestions()).isEmpty();
    }

    @Test
    void duplicateSubmitIsIdempotentAndReturnsExistingResult() {
        String rawToken = tokenHashingService.generateOpaqueToken();
        MockTest mockTest = buildPublishedMockTest();
        TestVersion version = buildVersion(mockTest, true, true, false, false, true);

        TestAttempt alreadySubmitted = new TestAttempt();
        alreadySubmitted.setId("att-1");
        alreadySubmitted.setMockTestId("mt-1");
        alreadySubmitted.setTestVersionId("ver-1");
        alreadySubmitted.setAttemptTokenHash(tokenHashingService.sha256Hex(rawToken));
        alreadySubmitted.setSubmittedAt(Instant.now().minusSeconds(30));
        alreadySubmitted.setSubmissionReason("manual");

        TestResult existing = new TestResult();
        existing.setAttemptId("att-1");
        existing.setMockTestId("mt-1");
        existing.setTestVersionId("ver-1");
        existing.setMode("timed");
        existing.setCompletedAt(alreadySubmitted.getSubmittedAt());
        existing.setTotalQuestions(1);
        existing.setCorrectCount(1);
        existing.setFinalScore(new BigDecimal("1.00"));
        existing.setMaxMarks(new BigDecimal("1.00"));
        existing.setAccuracyPercent(new BigDecimal("100.0"));

        when(attemptRepository.findByIdForUpdate("att-1")).thenReturn(Optional.of(alreadySubmitted));
        when(mockTestRepository.findById("mt-1")).thenReturn(Optional.of(mockTest));
        when(testVersionRepository.findById("ver-1")).thenReturn(Optional.of(version));
        when(resultRepository.findById("att-1")).thenReturn(Optional.of(existing));
        when(sectionPerfRepository.findByAttemptIdOrderBySectionOrderAsc("att-1")).thenReturn(List.of());
        when(subjectPerfRepository.findByAttemptId("att-1")).thenReturn(List.of());
        when(weakSubjectRepository.findByAttemptIdOrderByItemOrderAsc("att-1")).thenReturn(List.of());
        when(reviewedQuestionRepository.findByAttemptIdOrderByQuestionNumberAsc("att-1")).thenReturn(List.of());

        TestResultResponse result = engine.submitAttempt("att-1", rawToken, new SubmitAttemptRequest("manual"));

        assertThat(result.finalScore()).isEqualByComparingTo("1.00");
        assertThat(result.submissionReason()).isEqualTo("manual");
    }

    @Test
    void expiredTimedAttemptAutoSubmitsOnSaveAndReturnsConflict() {
        String rawToken = tokenHashingService.generateOpaqueToken();
        MockTest mockTest = buildPublishedMockTest();
        TestVersion version = buildVersion(mockTest, true, true, false, false, true);

        TestAttempt expired = new TestAttempt();
        expired.setId("att-exp");
        expired.setMockTestId("mt-1");
        expired.setTestVersionId("ver-1");
        expired.setMode("timed");
        expired.setAttemptTokenHash(tokenHashingService.sha256Hex(rawToken));
        expired.setStartedAt(Instant.now().minus(60, ChronoUnit.MINUTES));
        expired.setDeadlineAt(Instant.now().minus(1, ChronoUnit.MINUTES));

        AttemptResponseEntity r1 = respRow("att-exp", "q-1", null, "not_answered", "[\"opt-a\",\"opt-b\"]");

        when(attemptRepository.findByIdForUpdate("att-exp")).thenReturn(Optional.of(expired));
        when(responseRepository.findByAttemptIdAndQuestionId("att-exp", "q-1")).thenReturn(Optional.of(r1));
        when(testVersionRepository.findById("ver-1")).thenReturn(Optional.of(version));
        when(questionOrderRepository.findByAttemptIdOrderByQuestionOrderAsc("att-exp"))
                .thenReturn(List.of(orderRow("att-exp", "q-1", 1)));
        when(responseRepository.findByAttemptId("att-exp")).thenReturn(List.of(r1));
        when(snapshotRepository.findByTestVersionIdOrderByQuestionOrderAsc("ver-1"))
                .thenReturn(List.of(buildSnapshot("ver-1", "sec-1", "q-1", 1, "Polity", "opt-a", "Q1")));
        when(resultRepository.saveAndFlush(any(TestResult.class))).thenAnswer(inv -> inv.getArgument(0));

        assertThatThrownBy(() -> engine.saveResponse(
                "att-exp", rawToken, "q-1", new SaveAttemptResponseRequest("opt-a", "answered", 12)))
                .isInstanceOf(ConflictException.class)
                .hasMessageContaining("automatically submitted");

        assertThat(expired.getSubmittedAt()).isNotNull();
        assertThat(expired.getSubmissionReason()).isEqualTo("timeout");
    }

    private MockTest buildPublishedMockTest() {
        Category cat = new Category();
        cat.setEditorialStatus("published");
        RecruitingBody body = new RecruitingBody();
        body.setEditorialStatus("published");
        Examination exam = new Examination();
        exam.setId("exam-1");
        exam.setEditorialStatus("published");
        exam.setCategory(cat);
        exam.setRecruitingBody(body);

        MockTest mt = new MockTest();
        mt.setId("mt-1");
        mt.setSlug("tnpsc-test-1");
        mt.setTitle("TNPSC Test 1");
        mt.setDescription("Full mock test");
        mt.setExamination(exam);
        mt.setSubject("General Studies");
        mt.setTopic("Mixed");
        mt.setDifficulty("moderate");
        mt.setLanguage("bilingual");
        mt.setTestType("full_length");
        mt.setEditorialStatus("published");
        mt.setPublishedVersionId("ver-1");
        return mt;
    }

    private TestVersion buildVersion(
            MockTest mt, boolean timed, boolean untimed, boolean shuffleQ, boolean shuffleO, boolean allowReview) {
        TestVersion ver = new TestVersion();
        ver.setId("ver-1");
        ver.setMockTest(mt);
        ver.setVersionNumber("v1.0");
        ver.setEditorialStatus("published");
        ver.setDurationMinutes(30);
        ver.setTimedModeSupported(timed);
        ver.setUntimedModeSupported(untimed);
        ver.setMarksPerCorrect(BigDecimal.ONE);
        ver.setNegativeMarkPerWrong(BigDecimal.ZERO);
        ver.setShuffleQuestions(shuffleQ);
        ver.setShuffleOptions(shuffleO);
        ver.setAllowAnswerReview(allowReview);

        TestVersionSection sec = new TestVersionSection();
        sec.setId("sec-1");
        sec.setTestVersion(ver);
        sec.setSectionOrder(1);
        sec.setTitle("General Studies");
        sec.setSubject("General Studies");
        ver.setSections(List.of(sec));
        return ver;
    }

    private TestVersionQuestionSnapshot buildSnapshot(
            String verId, String secId, String qId, int order, String subject, String correctOptId, String textEn) {
        TestVersionQuestionSnapshot snap = new TestVersionQuestionSnapshot();
        snap.setId("snap-" + qId);
        snap.setTestVersionId(verId);
        snap.setSectionId(secId);
        snap.setQuestionId(qId);
        snap.setQuestionOrder(order);
        snap.setSubject(subject);
        snap.setTopic("Topic");
        snap.setDifficulty("moderate");
        snap.setLanguage("bilingual");
        snap.setTextEn(textEn);
        snap.setCorrectOptionId(correctOptId);
        snap.setExplanationEn("Secret explanation");
        snap.setMarks(BigDecimal.ONE);
        snap.setNegativeMarks(BigDecimal.ZERO);

        TestVersionOptionSnapshot a = new TestVersionOptionSnapshot();
        a.setId("os-a-" + qId);
        a.setQuestionSnapshot(snap);
        a.setOriginalOptionId("opt-a");
        a.setOptionOrder(1);
        a.setLabel("A");
        a.setTextEn("Option A");

        TestVersionOptionSnapshot b = new TestVersionOptionSnapshot();
        b.setId("os-b-" + qId);
        b.setQuestionSnapshot(snap);
        b.setOriginalOptionId("opt-b");
        b.setOptionOrder(2);
        b.setLabel("B");
        b.setTextEn("Option B");

        snap.setOptions(List.of(a, b));
        return snap;
    }

    private AttemptQuestionOrder orderRow(String attemptId, String qId, int order) {
        AttemptQuestionOrder row = new AttemptQuestionOrder();
        row.setId("ord-" + qId);
        row.setAttemptId(attemptId);
        row.setQuestionId(qId);
        row.setSectionId("sec-1");
        row.setQuestionOrder(order);
        return row;
    }

    private AttemptResponseEntity respRow(
            String attemptId, String qId, String selectedId, String status, String optionOrderJson) {
        AttemptResponseEntity row = new AttemptResponseEntity();
        row.setId("resp-" + qId);
        row.setAttemptId(attemptId);
        row.setQuestionId(qId);
        row.setSelectedOptionId(selectedId);
        row.setStatus(status);
        row.setOptionOrderJson(optionOrderJson);
        return row;
    }
}
