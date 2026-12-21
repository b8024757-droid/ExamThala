package com.examthala;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;

import com.examthala.dto.cbt.AnswerOptionDto;
import com.examthala.dto.cbt.DailyPracticeCheckRequest;
import com.examthala.dto.cbt.MockTestRequest;
import com.examthala.dto.cbt.MockTestSectionDto;
import com.examthala.dto.cbt.QuestionRequest;
import com.examthala.dto.cbt.SaveAttemptResponseRequest;
import com.examthala.dto.cbt.StartAttemptRequest;
import com.examthala.dto.cbt.SubmitAttemptRequest;
import com.examthala.entity.AttemptQuestionOrder;
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.RecruitingBody;
import com.examthala.exception.ForbiddenException;
import com.examthala.repository.AttemptQuestionOrderRepository;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.service.CbtAttemptEngineService;
import com.examthala.service.DailyPracticeAndIssueService;
import com.examthala.service.MockTestManagementService;
import com.examthala.service.QuestionBankService;
import java.math.BigDecimal;
import java.util.List;
import java.util.Map;
import java.util.UUID;
import java.util.stream.Collectors;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

/**
 * Conditional end-to-end integration test requiring a live MySQL 8.0+ database
 * with Flyway V1–V7 migrations applied.
 *
 * Execute locally with:
 *   RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlPhase4IntegrationTest
 */
@SpringBootTest
@ActiveProfiles("dev")
@Transactional
@EnabledIfEnvironmentVariable(named = "RUN_MYSQL_INTEGRATION_TESTS", matches = "true")
class MySqlPhase4IntegrationTest {

    @Autowired private CategoryRepository categoryRepository;
    @Autowired private RecruitingBodyRepository recruitingBodyRepository;
    @Autowired private ExaminationRepository examinationRepository;
    @Autowired private QuestionBankService questionBankService;
    @Autowired private MockTestManagementService mockTestService;
    @Autowired private CbtAttemptEngineService attemptEngineService;
    @Autowired private AttemptQuestionOrderRepository questionOrderRepository;
    @Autowired private DailyPracticeAndIssueService dailyPracticeService;

    @Test
    void enforcesSnapshotsTamilUtf8ScoringAndDailyPracticeLeakProtectionInMySql() {
        String suffix = UUID.randomUUID().toString().substring(0, 8);

        Category cat = new Category();
        cat.setSlug("cbt-cat-" + suffix);
        cat.setName("CBT Category");
        cat.setTamilName("மாதிரித் தேர்வு வகை");
        cat.setDescription("Integration category");
        cat.setIconName("landmark");
        cat.setDisplayOrder(1);
        cat.setEditorialStatus("published");
        cat = categoryRepository.saveAndFlush(cat);

        RecruitingBody body = new RecruitingBody();
        body.setSlug("cbt-body-" + suffix);
        body.setAcronym("CBT" + suffix.substring(0, 3).toUpperCase());
        body.setName("CBT Body");
        body.setTamilName("தேர்வாணையம்");
        body.setJurisdiction("state");
        body.setStateName("Tamil Nadu");
        body.setOfficialPortalUrl("https://www.tnpsc.gov.in");
        body.setEditorialStatus("published");
        body = recruitingBodyRepository.saveAndFlush(body);

        Examination exam = new Examination();
        exam.setSlug("cbt-exam-" + suffix);
        exam.setTitle("CBT Exam");
        exam.setTamilTitle("மாதிரித் தேர்வு");
        exam.setShortCode("CBT");
        exam.setCategory(cat);
        exam.setRecruitingBody(body);
        exam.setLevel("graduate");
        exam.setSummary("Summary");
        exam.setEligibilitySummary("Degree");
        exam.setAgeLimitSummary("18-32");
        exam.setRecruitmentStatus("upcoming");
        exam.setEditorialStatus("published");
        exam.setOfficialWebsiteUrl("https://www.tnpsc.gov.in");
        exam = examinationRepository.saveAndFlush(exam);

        String optAId = UUID.randomUUID().toString();
        String optBId = UUID.randomUUID().toString();
        var createdQ = questionBankService.createQuestion(new QuestionRequest(
                exam.getId(), "Polity", "Constitution", "easy", "bilingual", "manual",
                null, null,
                "Original immutable question stem in English?",
                "அசல் கேள்வி உரை தமிழில்?",
                List.of(
                        new AnswerOptionDto(optAId, "A", "Article 14", "சரத்து 14"),
                        new AnswerOptionDto(optBId, "B", "Article 21", "சரத்து 21")
                ),
                optAId, "Equality before law.", "சட்டத்தின் முன் சமத்துவம்.",
                BigDecimal.valueOf(2.00), BigDecimal.valueOf(0.50),
                null, "verified", null, null, false
        ));

        String optCId = UUID.randomUUID().toString();
        String optDId = UUID.randomUUID().toString();
        var createdQ2 = questionBankService.createQuestion(new QuestionRequest(
                exam.getId(), "History", "Sangam Age", "easy", "bilingual", "manual",
                null, null,
                "Which dynasty ruled the Chola heartland?",
                "சோழ மண்டலத்தை ஆண்ட வம்சம் எது?",
                List.of(
                        new AnswerOptionDto(optCId, "A", "Cholas", "சோழர்கள்"),
                        new AnswerOptionDto(optDId, "B", "Mauryas", "மௌரியர்கள்")
                ),
                optCId, "Cholas ruled Thanjavur.", "சோழர்கள் தஞ்சாவூரை ஆண்டனர்.",
                BigDecimal.valueOf(2.00), BigDecimal.valueOf(0.50),
                null, "verified", null, null, false
        ));

        var mockTest = mockTestService.createMockTest(new MockTestRequest(
                "cbt-mock-" + suffix, "CBT Mock Test", "தமிழ் மாதிரித் தேர்வு",
                "Integration mock test", exam.getId(), "General Studies", "Mixed",
                "easy", "bilingual", "full_length", false,
                30, true, true, BigDecimal.valueOf(2.00), BigDecimal.valueOf(0.50),
                true, true, true, true, null, null, null,
                List.of(
                        new MockTestSectionDto(null, "Polity Section", "Polity", List.of(createdQ.id())),
                        new MockTestSectionDto(null, "History Section", "History", List.of(createdQ2.id()))
                )
        ));

        var published = mockTestService.publishVersion(mockTest.id(), mockTest.activeVersionId());
        assertThat(published.editorialStatus()).isEqualTo("published");

        // Editing the live question bank item must NOT alter the published snapshot
        questionBankService.updateQuestion(createdQ.id(), new QuestionRequest(
                exam.getId(), "Polity", "Constitution", "easy", "bilingual", "manual",
                null, null,
                "Modified question bank stem AFTER publish",
                "மாற்றப்பட்ட கேள்வி",
                List.of(
                        new AnswerOptionDto(optAId, "A", "Article 14", "சரத்து 14"),
                        new AnswerOptionDto(optBId, "B", "Article 21", "சரத்து 21")
                ),
                optBId, "Changed explanation.", "மாற்றப்பட்ட விளக்கம்.",
                BigDecimal.valueOf(2.00), BigDecimal.valueOf(0.50),
                null, "verified", null, null, false
        ));

        // Daily practice must refuse to check a question referenced by a published mock test snapshot
        assertThatThrownBy(() -> dailyPracticeService.checkDailyPracticeAnswer(
                createdQ.id(), new DailyPracticeCheckRequest(optAId)))
                .isInstanceOf(ForbiddenException.class);

        var start = attemptEngineService.startAttempt(published.id(), new StartAttemptRequest("timed", "bilingual"));
        assertThat(start.questions()).hasSize(2);
        var q1Payload = start.questions().stream()
                .filter(q -> q.id().equals(createdQ.id()))
                .findFirst()
                .orElseThrow();
        assertThat(q1Payload.textEn()).isEqualTo("Original immutable question stem in English?");
        assertThat(q1Payload.textTa()).isEqualTo("அசல் கேள்வி உரை தமிழில்?");

        List<AttemptQuestionOrder> persistedOrders =
                questionOrderRepository.findByAttemptIdOrderByQuestionOrderAsc(start.attempt().id());
        assertThat(persistedOrders).hasSize(2);
        assertThat(persistedOrders).allSatisfy(row -> assertThat(row.getSectionId()).isNotBlank());
        Map<String, String> sectionIdByQuestion = persistedOrders.stream()
                .collect(Collectors.toMap(AttemptQuestionOrder::getQuestionId, AttemptQuestionOrder::getSectionId));
        assertThat(sectionIdByQuestion.get(createdQ.id()))
                .isNotEqualTo(sectionIdByQuestion.get(createdQ2.id()));

        attemptEngineService.saveResponse(
                start.attempt().id(), start.attemptToken(), createdQ.id(),
                new SaveAttemptResponseRequest(optAId, "answered", 15));
        attemptEngineService.saveResponse(
                start.attempt().id(), start.attemptToken(), createdQ2.id(),
                new SaveAttemptResponseRequest(optDId, "answered", 10));

        var result = attemptEngineService.submitAttempt(
                start.attempt().id(), start.attemptToken(), new SubmitAttemptRequest("manual"));
        // Scored against immutable snapshots: Q1 correct (+2.00), Q2 wrong (-0.50) => 1.50 / 4.00
        assertThat(result.correctCount()).isEqualTo(1);
        assertThat(result.wrongCount()).isEqualTo(1);
        assertThat(result.unattemptedCount()).isZero();
        assertThat(result.finalScore()).isEqualByComparingTo("1.50");
        assertThat(result.reviewedQuestions()).hasSize(2);
        var reviewedQ1 = result.reviewedQuestions().stream()
                .filter(r -> r.questionId().equals(createdQ.id()))
                .findFirst()
                .orElseThrow();
        assertThat(reviewedQ1.explanationTa()).isEqualTo("சட்டத்தின் முன் சமத்துவம்.");

        assertThat(result.sectionBreakdown()).hasSize(2);
        var polityPerf = result.sectionBreakdown().stream()
                .filter(s -> s.sectionId().equals(sectionIdByQuestion.get(createdQ.id())))
                .findFirst()
                .orElseThrow();
        assertThat(polityPerf.title()).isEqualTo("Polity Section");
        assertThat(polityPerf.totalQuestions()).isEqualTo(1);
        assertThat(polityPerf.correctCount()).isEqualTo(1);
        assertThat(polityPerf.wrongCount()).isZero();
        assertThat(polityPerf.score()).isEqualByComparingTo("2.00");

        var historyPerf = result.sectionBreakdown().stream()
                .filter(s -> s.sectionId().equals(sectionIdByQuestion.get(createdQ2.id())))
                .findFirst()
                .orElseThrow();
        assertThat(historyPerf.title()).isEqualTo("History Section");
        assertThat(historyPerf.totalQuestions()).isEqualTo(1);
        assertThat(historyPerf.correctCount()).isZero();
        assertThat(historyPerf.wrongCount()).isEqualTo(1);
        assertThat(historyPerf.score()).isEqualByComparingTo("-0.50");
    }
}
