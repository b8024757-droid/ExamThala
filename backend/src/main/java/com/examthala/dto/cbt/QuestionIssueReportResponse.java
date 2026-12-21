package com.examthala.dto.cbt;

import java.time.Instant;

/**
 * Response representation of a question issue report.
 */
public record QuestionIssueReportResponse(
    String id,
    String questionId,
    String mockTestId,
    String testVersionId,
    String attemptId,
    String issueCategory,
    String details,
    String status,
    String resolutionNote,
    String resolvedByUserId,
    Instant reportedAt,
    Instant updatedAt
) {}
