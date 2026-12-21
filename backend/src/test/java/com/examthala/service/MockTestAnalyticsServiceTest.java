package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.mockito.Mockito.when;

import com.examthala.dto.cbt.MockTestAnalyticsResponse;
import com.examthala.entity.TestResult;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.QuestionIssueReportRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.repository.ResultReviewedQuestionRepository;
import com.examthala.repository.ResultSectionPerformanceRepository;
import com.examthala.repository.ResultSubjectPerformanceRepository;
import com.examthala.repository.TestAttemptRepository;
import com.examthala.repository.TestResultRepository;
import java.math.BigDecimal;
import java.util.List;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.extension.ExtendWith;
import org.mockito.Mock;
import org.mockito.junit.jupiter.MockitoExtension;

@ExtendWith(MockitoExtension.class)
class MockTestAnalyticsServiceTest {

    @Mock private MockTestRepository mockTestRepository;
    @Mock private TestAttemptRepository attemptRepository;
    @Mock private TestResultRepository resultRepository;
    @Mock private ResultSectionPerformanceRepository sectionPerfRepository;
    @Mock private ResultSubjectPerformanceRepository subjectPerfRepository;
    @Mock private ResultReviewedQuestionRepository reviewedQuestionRepository;
    @Mock private QuestionRepository questionRepository;
    @Mock private QuestionIssueReportRepository issueReportRepository;

    private MockTestAnalyticsService analyticsService;

    @BeforeEach
    void setUp() {
        analyticsService = new MockTestAnalyticsService(
                mockTestRepository,
                attemptRepository,
                resultRepository,
                sectionPerfRepository,
                subjectPerfRepository,
                reviewedQuestionRepository,
                questionRepository,
                issueReportRepository
        );
    }

    @Test
    void returnsCleanZeroEmptyStateWhenNoAttemptsExist() {
        when(resultRepository.findAll()).thenReturn(List.of());
        when(attemptRepository.countBySubmittedAtIsNotNull()).thenReturn(0L);
        when(attemptRepository.countBySubmittedAtIsNull()).thenReturn(0L);
        when(issueReportRepository.countByStatus("open")).thenReturn(0L);
        when(mockTestRepository.findAll()).thenReturn(List.of());

        MockTestAnalyticsResponse res = analyticsService.getAnalytics(null, null);

        assertThat(res.totalAttempts()).isZero();
        assertThat(res.completedAttempts()).isZero();
        assertThat(res.incompleteAttempts()).isZero();
        assertThat(res.averageScore()).isEqualByComparingTo("0.00");
        assertThat(res.averageAccuracyPercent()).isEqualByComparingTo("0.0");
        assertThat(res.testBreakdown()).isEmpty();
        assertThat(res.questionBreakdown()).isEmpty();
    }

    @Test
    void computesRealAveragesFromPersistedResults() {
        TestResult r1 = new TestResult();
        r1.setAttemptId("att-1");
        r1.setMockTestId("mt-1");
        r1.setTestVersionId("ver-1");
        r1.setFinalScore(new BigDecimal("4.00"));
        r1.setAccuracyPercent(new BigDecimal("80.0"));
        r1.setTimeTakenSeconds(120);

        TestResult r2 = new TestResult();
        r2.setAttemptId("att-2");
        r2.setMockTestId("mt-1");
        r2.setTestVersionId("ver-1");
        r2.setFinalScore(new BigDecimal("2.00"));
        r2.setAccuracyPercent(new BigDecimal("40.0"));
        r2.setTimeTakenSeconds(180);

        when(resultRepository.findAll()).thenReturn(List.of(r1, r2));
        when(attemptRepository.countBySubmittedAtIsNotNull()).thenReturn(2L);
        when(attemptRepository.countBySubmittedAtIsNull()).thenReturn(1L);
        when(issueReportRepository.countByStatus("open")).thenReturn(3L);
        when(mockTestRepository.findAll()).thenReturn(List.of());
        when(sectionPerfRepository.findByAttemptIdIn(List.of("att-1", "att-2"))).thenReturn(List.of());
        when(subjectPerfRepository.findByAttemptIdIn(List.of("att-1", "att-2"))).thenReturn(List.of());
        when(reviewedQuestionRepository.findByAttemptIdIn(List.of("att-1", "att-2"))).thenReturn(List.of());

        MockTestAnalyticsResponse res = analyticsService.getAnalytics(null, null);

        assertThat(res.totalAttempts()).isEqualTo(3L);
        assertThat(res.completedAttempts()).isEqualTo(2L);
        assertThat(res.incompleteAttempts()).isEqualTo(1L);
        assertThat(res.openIssueReports()).isEqualTo(3L);
        assertThat(res.averageScore()).isEqualByComparingTo("3.00");
        assertThat(res.averageAccuracyPercent()).isEqualByComparingTo("60.0");
        assertThat(res.averageTimeTakenSeconds()).isEqualTo(150.0);
    }
}
