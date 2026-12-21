package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record TestVersionResponse(
        String id,
        String mockTestId,
        String versionNumber,
        String editorialStatus,
        boolean isLockedByAttempts,
        int attemptCount,
        int durationMinutes,
        boolean timedModeSupported,
        boolean untimedModeSupported,
        BigDecimal marksPerCorrect,
        BigDecimal negativeMarkPerWrong,
        boolean shuffleQuestions,
        boolean shuffleOptions,
        boolean allowReattempt,
        boolean allowAnswerReview,
        Instant scheduledPublishAt,
        Instant availabilityStart,
        Instant availabilityEnd,
        List<MockTestSectionDto> sections,
        Instant createdAt,
        Instant publishedAt
) {
}
