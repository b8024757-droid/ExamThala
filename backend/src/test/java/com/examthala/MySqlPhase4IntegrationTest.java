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
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.RecruitingBody;
import com.examthala.exception.ForbiddenException;
import com.examthala.repository.CategoryRepository;
import com.examthala.repository.ExaminationRepository;
import com.examthala.repository.RecruitingBodyRepository;
import com.examthala.service.CbtAttemptEngineService;
import com.examthala.service.DailyPracticeAndIssueService;
import com.examthala.service.MockTestManagementService;
import com.examthala.service.QuestionBankService;
import java.math.BigDecimal;
import java.util.List;
import java.util.UUID;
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

        var mockTest = mockTestService.createMockTest(new MockTestRequest(
                "cbt-mock-" + suffix, "CBT Mock Test", "தமிழ் மாதிரித் தேர்வு",
                "Integration mock test", exam.getId(), "Polity", "Constitution",
                "easy", "bilingual", "full_length", false,
                30, true, true, BigDecimal.valueOf(2.00), BigDecimal.valueOf(0.50),
                true, true, true, true, null, null, null,
                List.of(new MockTestSectionDto(null, "Polity Section", "Polity", List.of(createdQ.id())))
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
        assertThat(start.questions()).hasSize(1);
        assertThat(start.questions().get(0).textEn()).isEqualTo("Original immutable question stem in English?");
        assertThat(start.questions().get(0).textTa()).isEqualTo("அசல் கேள்வி உரை தமிழில்?");

        attemptEngineService.saveResponse(
                start.attempt().id(), start.attemptToken(), createdQ.id(),
                new SaveAttemptResponseRequest(optAId, "answered", 15));

        var result = attemptEngineService.submitAttempt(
                start.attempt().id(), start.attemptToken(), new SubmitAttemptRequest("manual"));
        // Scored against immutable snapshot (optAId was original correct answer)
        assertThat(result.correctCount()).isEqualTo(1);
        assertThat(result.finalScore()).isEqualByComparingTo("2.00");
        assertThat(result.reviewedQuestions()).hasSize(1);
        assertThat(result.reviewedQuestions().get(0).explanationTa()).isEqualTo("சட்டத்தின் முன் சமத்துவம்.");
    }
}
