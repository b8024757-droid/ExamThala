package com.examthala.dto.cbt;

/**
 * Result returned after checking a daily practice question that is NOT used in any published mock test.
 */
public record DailyPracticeCheckResponse(
    String questionId,
    String selectedOptionId,
    String correctOptionId,
    boolean correct,
    String explanationEn,
    String explanationTa
) {}
