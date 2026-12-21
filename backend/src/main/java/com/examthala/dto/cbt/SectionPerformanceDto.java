package com.examthala.dto.cbt;

import java.math.BigDecimal;

/**
 * Section-level breakdown inside a finalized test result.
 */
public record SectionPerformanceDto(
    String sectionId,
    String title,
    int totalQuestions,
    int correctCount,
    int wrongCount,
    int unattemptedCount,
    BigDecimal score,
    BigDecimal maxMarks,
    BigDecimal accuracyPercent
) {}
