package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.Mockito.when;

import com.examthala.dto.cbt.MockTestValidationReportResponse;
import com.examthala.entity.Category;
import com.examthala.entity.Examination;
import com.examthala.entity.MockTest;
import com.examthala.entity.Question;
import com.examthala.entity.QuestionOption;
import com.examthala.entity.RecruitingBody;
import com.examthala.entity.TestVersion;
import com.examthala.entity.TestVersionSection;
import com.examthala.entity.TestVersionSectionQuestion;
import com.examthala.repository.QuestionRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MockTestValidationServiceTest {

    @Mock
    private QuestionRepository questionRepository;

    private MockTestValidationService validationService;

    @BeforeEach
    void setUp() {
        validationService = new MockTestValidationService(questionRepository);
    }

    @Test
    void validPublishedExamAndVerifiedQuestionsPassValidation() {
        MockTest mockTest = buildMockTest("published", "published", "published");
        Question q = buildQuestion("q-1", "verified", "opt-a", null, null);
        TestVersion version = buildVersion(mockTest, true, true, 30, BigDecimal.valueOf(1.5), BigDecimal.valueOf(0.5), List.of("q-1"));

        when(questionRepository.findAllById(any())).thenReturn(List.of(q));

        MockTestValidationReportResponse report = validationService.validateForPublication(mockTest, version, true);

        assertThat(report.isValidToPublish()).isTrue();
        assertThat(report.totalQuestions()).isEqualTo(1);
        assertThat(report.verifiedQuestions()).isEqualTo(1);
        assertThat(report.blockingReasons()).isEmpty();
    }

    @Test
    void blocksPublicationForUnpublishedParentMissingAnswerExtractionWarningAndDuplicateThreshold() {
        MockTest mockTest = buildMockTest("draft", "published", "published");
        Question missingAns = buildQuestion("q-1", "missing_answer", null, null, null);
        Question extractionErr = buildQuestion("q-2", "verified", "opt-a", "OCR warning", null);
        Question duplicate = buildQuestion("q-3", "verified", "opt-a", null, BigDecimal.valueOf(82.5));
        TestVersion version = buildVersion(mockTest, true, false, 0, BigDecimal.ONE, BigDecimal.ZERO, List.of("q-1", "q-2", "q-3"));

        when(questionRepository.findAllById(any())).thenReturn(List.of(missingAns, extractionErr, duplicate));

        MockTestValidationReportResponse report = validationService.validateForPublication(mockTest, version, true);

        assertThat(report.isValidToPublish()).isFalse();
        assertThat(report.missingAnswersCount()).isEqualTo(1);
        assertThat(report.extractionErrorsCount()).isEqualTo(1);
        assertThat(report.duplicateWarningsCount()).isEqualTo(1);
        assertThat(report.blockingReasons()).anyMatch(r -> r.contains("Parent examination"));
        assertThat(report.blockingReasons()).anyMatch(r -> r.contains("Duration must be greater than 0"));
        assertThat(report.blockingReasons()).anyMatch(r -> r.contains("75%+"));
    }

    @Test
    void blocksPublicationWhenNeitherModeEnabledOrZeroQuestions() {
        MockTest mockTest = buildMockTest("published", "published", "published");
        TestVersion version = buildVersion(mockTest, false, false, 30, BigDecimal.ONE, BigDecimal.ZERO, List.of());

        MockTestValidationReportResponse report = validationService.validateForPublication(mockTest, version, true);

        assertThat(report.isValidToPublish()).isFalse();
        assertThat(report.blockingReasons()).anyMatch(r -> r.contains("At least one attempt mode"));
        assertThat(report.blockingReasons()).anyMatch(r -> r.contains("zero assigned questions"));
    }

    private MockTest buildMockTest(String examStatus, String catStatus, String bodyStatus) {
        Category cat = new Category();
        cat.setEditorialStatus(catStatus);

        RecruitingBody body = new RecruitingBody();
        body.setEditorialStatus(bodyStatus);

        Examination exam = new Examination();
        exam.setEditorialStatus(examStatus);
        exam.setCategory(cat);
        exam.setRecruitingBody(body);

        MockTest mt = new MockTest();
        mt.setId("mt-1");
        mt.setSlug("tnpsc-group-4-test-1");
        mt.setTitle("TNPSC Group 4 Full Mock 1");
        mt.setLanguage("en");
        mt.setExamination(exam);
        return mt;
    }

    private TestVersion buildVersion(
            MockTest mockTest,
            boolean timed,
            boolean untimed,
            int duration,
            BigDecimal marks,
            BigDecimal neg,
            List<String> questionIds
    ) {
        TestVersion version = new TestVersion();
        version.setId("ver-1");
        version.setMockTest(mockTest);
        version.setTimedModeSupported(timed);
        version.setUntimedModeSupported(untimed);
        version.setDurationMinutes(duration);
        version.setMarksPerCorrect(marks);
        version.setNegativeMarkPerWrong(neg);

        if (!questionIds.isEmpty()) {
            TestVersionSection section = new TestVersionSection();
            section.setId("sec-1");
            section.setTestVersion(version);
            section.setSectionOrder(1);
            section.setTitle("General Studies");
            section.setSubject("General Studies");

            for (int i = 0; i < questionIds.size(); i++) {
                TestVersionSectionQuestion sq = new TestVersionSectionQuestion();
                sq.setId("sq-" + i);
                sq.setSection(section);
                sq.setTestVersionId(version.getId());
                sq.setQuestionId(questionIds.get(i));
                sq.setQuestionOrder(i + 1);
                section.getSectionQuestions().add(sq);
            }
            version.getSections().add(section);
        }
        return version;
    }

    private Question buildQuestion(
            String id,
            String status,
            String correctOptionId,
            String warning,
            BigDecimal dupPercent
    ) {
        Question q = new Question();
        q.setId(id);
        q.setTextEn("Which article deals with equality before law?");
        q.setExplanationEn("Article 14 guarantees equality before law.");
        q.setVerificationStatus(status);
        q.setCorrectOptionId(correctOptionId);
        q.setExtractionWarning(warning);
        q.setDuplicateSimilarityPercent(dupPercent);
        q.setArchived(false);

        QuestionOption a = new QuestionOption();
        a.setId("opt-a");
        a.setQuestion(q);
        a.setOptionOrder(1);
        a.setLabel("A");
        a.setTextEn("Article 14");

        QuestionOption b = new QuestionOption();
        b.setId("opt-b");
        b.setQuestion(q);
        b.setOptionOrder(2);
        b.setLabel("B");
        b.setTextEn("Article 19");

        q.setOptions(List.of(a, b));
        return q;
    }
}
