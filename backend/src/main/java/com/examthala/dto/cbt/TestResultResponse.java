package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Finalized authoritative CBT attempt result returned after submission.
 * reviewedQuestions is empty when allowAnswerReview is false on the version.
 */
public record TestResultResponse(
    String id,
    String attemptId,
    String mockTestId,
    String testVersionId,
    String testTitle,
    String mode,
    String submissionReason,
    int totalQuestions,
    int attemptedCount,
    int correctCount,
    int wrongCount,
    int unattemptedCount,
    BigDecimal negativeMarksDeducted,
    BigDecimal marksEarned,
    BigDecimal finalScore,
    BigDecimal maxMarks,
    BigDecimal accuracyPercent,
    int timeTakenSeconds,
    List<SectionPerformanceDto> sectionBreakdown,
    List<SubjectPerformanceDto> subjectBreakdown,
    List<String> weakSubjects,
    boolean answerReviewAllowed,
    List<ReviewedQuestionItemDto> reviewedQuestions,
    Instant submittedAt
) {}
