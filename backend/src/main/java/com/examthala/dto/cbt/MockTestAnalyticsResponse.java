package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.util.List;

/**
 * Real DB-backed mock test analytics payload for administrators.
 * Contains zero fabricated metrics; empty datasets return zeros and empty lists.
 */
public record MockTestAnalyticsResponse(
    long totalAttempts,
    long completedAttempts,
    long incompleteAttempts,
    BigDecimal averageScore,
    BigDecimal averageAccuracyPercent,
    double averageTimeTakenSeconds,
    long openIssueReports,
    List<TestAnalyticsRow> testBreakdown,
    List<VersionAnalyticsRow> versionBreakdown,
    List<SectionAnalyticsRow> sectionBreakdown,
    List<SubjectAnalyticsRow> subjectBreakdown,
    List<QuestionAnalyticsRow> questionBreakdown
) {
    public record TestAnalyticsRow(
        String mockTestId,
        String title,
        String testType,
        long totalAttempts,
        long completedAttempts,
        long incompleteAttempts,
        BigDecimal averageScore,
        BigDecimal averageAccuracyPercent,
        BigDecimal maxMarks
    ) {}

    public record VersionAnalyticsRow(
        String mockTestId,
        String testVersionId,
        String versionLabel,
        String status,
        long totalAttempts,
        long completedAttempts,
        long incompleteAttempts,
        BigDecimal averageScore,
        BigDecimal averageAccuracyPercent
    ) {}

    public record SectionAnalyticsRow(
        String mockTestId,
        String sectionId,
        String title,
        long attemptsEvaluated,
        BigDecimal averageScore,
        BigDecimal maxMarks,
        BigDecimal averageAccuracyPercent
    ) {}

    public record SubjectAnalyticsRow(
        String subject,
        long attemptsEvaluated,
        long totalQuestions,
        long correctCount,
        long wrongCount,
        long unattemptedCount,
        BigDecimal accuracyPercent
    ) {}

    public record QuestionAnalyticsRow(
        String questionId,
        String subject,
        String topic,
        String difficulty,
        long attemptsEvaluated,
        long attemptedCount,
        long correctCount,
        long wrongCount,
        long unattemptedCount,
        BigDecimal accuracyPercent
    ) {}
}
