package com.examthala.service;

import com.examthala.dto.cbt.MockTestAnalyticsResponse;
import com.examthala.entity.MockTest;
import com.examthala.entity.ResultReviewedQuestion;
import com.examthala.entity.ResultSectionPerformance;
import com.examthala.entity.ResultSubjectPerformance;
import com.examthala.entity.TestResult;
import com.examthala.entity.TestVersion;
import com.examthala.repository.MockTestRepository;
import com.examthala.repository.QuestionIssueReportRepository;
import com.examthala.repository.QuestionRepository;
import com.examthala.repository.ResultReviewedQuestionRepository;
import com.examthala.repository.ResultSectionPerformanceRepository;
import com.examthala.repository.ResultSubjectPerformanceRepository;
import com.examthala.repository.TestAttemptRepository;
import com.examthala.repository.TestResultRepository;
import java.math.BigDecimal;
import java.math.RoundingMode;
import java.util.ArrayList;
import java.util.Comparator;
import java.util.LinkedHashMap;
import java.util.List;
import java.util.Map;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Computes real database-backed CBT analytics across tests, versions, sections, subjects,
 * and individual questions. Returns clean zero/empty states when no attempts exist.
 */
@Service
public class MockTestAnalyticsService {

    private static final BigDecimal HUNDRED = BigDecimal.valueOf(100);

    private final MockTestRepository mockTestRepository;
    private final TestAttemptRepository attemptRepository;
    private final TestResultRepository resultRepository;
    private final ResultSectionPerformanceRepository sectionPerfRepository;
    private final ResultSubjectPerformanceRepository subjectPerfRepository;
    private final ResultReviewedQuestionRepository reviewedQuestionRepository;
    private final QuestionRepository questionRepository;
    private final QuestionIssueReportRepository issueReportRepository;

    public MockTestAnalyticsService(
            MockTestRepository mockTestRepository,
            TestAttemptRepository attemptRepository,
            TestResultRepository resultRepository,
            ResultSectionPerformanceRepository sectionPerfRepository,
            ResultSubjectPerformanceRepository subjectPerfRepository,
            ResultReviewedQuestionRepository reviewedQuestionRepository,
            QuestionRepository questionRepository,
            QuestionIssueReportRepository issueReportRepository
    ) {
        this.mockTestRepository = mockTestRepository;
        this.attemptRepository = attemptRepository;
        this.resultRepository = resultRepository;
        this.sectionPerfRepository = sectionPerfRepository;
        this.subjectPerfRepository = subjectPerfRepository;
        this.reviewedQuestionRepository = reviewedQuestionRepository;
        this.questionRepository = questionRepository;
        this.issueReportRepository = issueReportRepository;
    }

    @Transactional(readOnly = true)
    public MockTestAnalyticsResponse getAnalytics(String mockTestId, String versionId) {
        String filterMockId = mockTestId != null && !mockTestId.isBlank() ? mockTestId.trim() : null;
        String filterVersionId = versionId != null && !versionId.isBlank() ? versionId.trim() : null;

        List<TestResult> results;
        long totalAttempts;
        long completedAttempts;
        if (filterVersionId != null) {
            results = resultRepository.findByTestVersionId(filterVersionId);
            totalAttempts = attemptRepository.countByTestVersionId(filterVersionId);
            completedAttempts = attemptRepository.countByTestVersionIdAndSubmittedAtIsNotNull(filterVersionId);
        } else if (filterMockId != null) {
            results = resultRepository.findByMockTestId(filterMockId);
            totalAttempts = attemptRepository.countByMockTestId(filterMockId);
            completedAttempts = attemptRepository.countByMockTestIdAndSubmittedAtIsNotNull(filterMockId);
        } else {
            results = resultRepository.findAll();
            completedAttempts = attemptRepository.countBySubmittedAtIsNotNull();
            totalAttempts = completedAttempts + attemptRepository.countBySubmittedAtIsNull();
        }
        long incompleteAttempts = Math.max(0L, totalAttempts - completedAttempts);
        long openIssueReports = issueReportRepository.countByStatus("open");

        BigDecimal avgScore = averageScore(results);
        BigDecimal avgAccuracy = averageAccuracy(results);
        double avgTimeSeconds = results.isEmpty()
                ? 0.0
                : results.stream().mapToInt(TestResult::getTimeTakenSeconds).average().orElse(0.0);
        double roundedAvgTime = Math.round(avgTimeSeconds * 10.0) / 10.0;

        List<MockTest> relevantMockTests = filterMockId != null
                ? mockTestRepository.findById(filterMockId).map(List::of).orElse(List.of())
                : mockTestRepository.findAll();

        Map<String, List<TestResult>> resultsByTest = new LinkedHashMap<>();
        Map<String, List<TestResult>> resultsByVersion = new LinkedHashMap<>();
        List<String> attemptIds = new ArrayList<>(results.size());
        Map<String, String> testIdByAttemptId = new LinkedHashMap<>();

        for (TestResult r : results) {
            resultsByTest.computeIfAbsent(r.getMockTestId(), k -> new ArrayList<>()).add(r);
            resultsByVersion.computeIfAbsent(r.getTestVersionId(), k -> new ArrayList<>()).add(r);
            attemptIds.add(r.getAttemptId());
            testIdByAttemptId.put(r.getAttemptId(), r.getMockTestId());
        }

        List<MockTestAnalyticsResponse.TestAnalyticsRow> testBreakdown = new ArrayList<>();
        List<MockTestAnalyticsResponse.VersionAnalyticsRow> versionBreakdown = new ArrayList<>();

        for (MockTest mt : relevantMockTests) {
            long mtTotal = attemptRepository.countByMockTestId(mt.getId());
            long mtCompleted = attemptRepository.countByMockTestIdAndSubmittedAtIsNotNull(mt.getId());
            List<TestResult> mtResults = resultsByTest.getOrDefault(mt.getId(), List.of());
            BigDecimal mtMaxMarks = mtResults.isEmpty()
                    ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                    : mtResults.get(0).getMaxMarks();

            testBreakdown.add(new MockTestAnalyticsResponse.TestAnalyticsRow(
                    mt.getId(),
                    mt.getTitle(),
                    mt.getTestType(),
                    mtTotal,
                    mtCompleted,
                    Math.max(0L, mtTotal - mtCompleted),
                    averageScore(mtResults),
                    averageAccuracy(mtResults),
                    mtMaxMarks
            ));

            for (TestVersion ver : mt.getVersions()) {
                if (filterVersionId != null && !filterVersionId.equals(ver.getId())) {
                    continue;
                }
                long vTotal = attemptRepository.countByTestVersionId(ver.getId());
                long vCompleted = attemptRepository.countByTestVersionIdAndSubmittedAtIsNotNull(ver.getId());
                List<TestResult> vResults = resultsByVersion.getOrDefault(ver.getId(), List.of());
                versionBreakdown.add(new MockTestAnalyticsResponse.VersionAnalyticsRow(
                        mt.getId(),
                        ver.getId(),
                        ver.getVersionNumber(),
                        ver.getEditorialStatus(),
                        vTotal,
                        vCompleted,
                        Math.max(0L, vTotal - vCompleted),
                        averageScore(vResults),
                        averageAccuracy(vResults)
                ));
            }
        }

        List<MockTestAnalyticsResponse.SectionAnalyticsRow> sectionBreakdown = new ArrayList<>();
        List<MockTestAnalyticsResponse.SubjectAnalyticsRow> subjectBreakdown = new ArrayList<>();
        List<MockTestAnalyticsResponse.QuestionAnalyticsRow> questionBreakdown = new ArrayList<>();

        if (!attemptIds.isEmpty()) {
            // Section breakdown
            Map<String, SectionAgg> secAggs = new LinkedHashMap<>();
            for (ResultSectionPerformance row : sectionPerfRepository.findByAttemptIdIn(attemptIds)) {
                String mId = testIdByAttemptId.getOrDefault(row.getAttemptId(), "");
                String key = mId + "::" + row.getSectionId();
                SectionAgg agg = secAggs.computeIfAbsent(key, k -> new SectionAgg(mId, row.getSectionId(), row.getSectionTitle(), row.getMaxMarks()));
                agg.attempts++;
                agg.scoreSum = agg.scoreSum.add(row.getScore());
                agg.correctSum += row.getCorrectCount();
                agg.attemptedSum += row.getCorrectCount() + row.getIncorrectCount();
            }
            for (SectionAgg agg : secAggs.values()) {
                BigDecimal secAvgScore = agg.attempts == 0
                        ? BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP)
                        : agg.scoreSum.divide(BigDecimal.valueOf(agg.attempts), 2, RoundingMode.HALF_UP);
                sectionBreakdown.add(new MockTestAnalyticsResponse.SectionAnalyticsRow(
                        agg.mockTestId,
                        agg.sectionId,
                        agg.title,
                        agg.attempts,
                        secAvgScore,
                        agg.maxMarks,
                        computePercent(agg.correctSum, agg.attemptedSum)
                ));
            }

            // Subject breakdown
            Map<String, SubjectAgg> subAggs = new LinkedHashMap<>();
            for (ResultSubjectPerformance row : subjectPerfRepository.findByAttemptIdIn(attemptIds)) {
                SubjectAgg agg = subAggs.computeIfAbsent(row.getSubject(), SubjectAgg::new);
                agg.attempts++;
                agg.totalQuestions += row.getTotalQuestions();
                agg.correct += row.getCorrectCount();
                agg.wrong += row.getIncorrectCount();
                agg.unattempted += row.getUnattemptedCount();
            }
            subAggs.values().stream()
                    .sorted(Comparator.comparing(a -> a.subject))
                    .forEach(agg -> subjectBreakdown.add(new MockTestAnalyticsResponse.SubjectAnalyticsRow(
                            agg.subject,
                            agg.attempts,
                            agg.totalQuestions,
                            agg.correct,
                            agg.wrong,
                            agg.unattempted,
                            computePercent(agg.correct, agg.correct + agg.wrong)
                    )));

            // Question-level breakdown
            Map<String, QuestionAgg> qAggs = new LinkedHashMap<>();
            for (ResultReviewedQuestion row : reviewedQuestionRepository.findByAttemptIdIn(attemptIds)) {
                QuestionAgg agg = qAggs.computeIfAbsent(row.getQuestionId(), k -> new QuestionAgg(row.getQuestionId(), row.getSubject(), row.getTopic()));
                agg.attempts++;
                switch (row.getOutcome()) {
                    case "correct" -> {
                        agg.attempted++;
                        agg.correct++;
                    }
                    case "incorrect" -> {
                        agg.attempted++;
                        agg.wrong++;
                    }
                    default -> agg.unattempted++;
                }
            }
            if (!qAggs.isEmpty()) {
                questionRepository.findAllById(qAggs.keySet()).forEach(q -> {
                    QuestionAgg agg = qAggs.get(q.getId());
                    if (agg != null) {
                        agg.difficulty = q.getDifficulty();
                    }
                });
            }
            qAggs.values().stream()
                    .sorted(Comparator.comparing((QuestionAgg a) -> computePercent(a.correct, a.attempted)))
                    .forEach(agg -> questionBreakdown.add(new MockTestAnalyticsResponse.QuestionAnalyticsRow(
                            agg.questionId,
                            agg.subject,
                            agg.topic,
                            agg.difficulty,
                            agg.attempts,
                            agg.attempted,
                            agg.correct,
                            agg.wrong,
                            agg.unattempted,
                            computePercent(agg.correct, agg.attempted)
                    )));
        }

        return new MockTestAnalyticsResponse(
                totalAttempts,
                completedAttempts,
                incompleteAttempts,
                avgScore,
                avgAccuracy,
                roundedAvgTime,
                openIssueReports,
                testBreakdown,
                versionBreakdown,
                sectionBreakdown,
                subjectBreakdown,
                questionBreakdown
        );
    }

    private BigDecimal averageScore(List<TestResult> results) {
        if (results.isEmpty()) {
            return BigDecimal.ZERO.setScale(2, RoundingMode.HALF_UP);
        }
        BigDecimal sum = results.stream()
                .map(TestResult::getFinalScore)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(results.size()), 2, RoundingMode.HALF_UP);
    }

    private BigDecimal averageAccuracy(List<TestResult> results) {
        if (results.isEmpty()) {
            return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        }
        BigDecimal sum = results.stream()
                .map(TestResult::getAccuracyPercent)
                .reduce(BigDecimal.ZERO, BigDecimal::add);
        return sum.divide(BigDecimal.valueOf(results.size()), 1, RoundingMode.HALF_UP);
    }

    private BigDecimal computePercent(long correct, long attempted) {
        if (attempted <= 0) {
            return BigDecimal.ZERO.setScale(1, RoundingMode.HALF_UP);
        }
        return BigDecimal.valueOf(correct)
                .multiply(HUNDRED)
                .divide(BigDecimal.valueOf(attempted), 1, RoundingMode.HALF_UP);
    }

    private static final class SectionAgg {
        final String mockTestId;
        final String sectionId;
        final String title;
        final BigDecimal maxMarks;
        long attempts;
        BigDecimal scoreSum = BigDecimal.ZERO;
        long correctSum;
        long attemptedSum;

        SectionAgg(String mockTestId, String sectionId, String title, BigDecimal maxMarks) {
            this.mockTestId = mockTestId;
            this.sectionId = sectionId;
            this.title = title;
            this.maxMarks = maxMarks;
        }
    }

    private static final class SubjectAgg {
        final String subject;
        long attempts;
        long totalQuestions;
        long correct;
        long wrong;
        long unattempted;

        SubjectAgg(String subject) {
            this.subject = subject;
        }
    }

    private static final class QuestionAgg {
        final String questionId;
        final String subject;
        final String topic;
        String difficulty = "";
        long attempts;
        long attempted;
        long correct;
        long wrong;
        long unattempted;

        QuestionAgg(String questionId, String subject, String topic) {
            this.questionId = questionId;
            this.subject = subject;
            this.topic = topic;
        }
    }
}
