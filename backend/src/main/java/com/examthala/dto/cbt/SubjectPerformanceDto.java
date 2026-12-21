package com.examthala.dto.cbt;

import java.math.BigDecimal;

/**
 * Subject-level breakdown inside a finalized test result.
 */
public record SubjectPerformanceDto(
    String subject,
    int totalQuestions,
    int correctCount,
    int wrongCount,
    int unattemptedCount,
    BigDecimal accuracyPercent
) {}
