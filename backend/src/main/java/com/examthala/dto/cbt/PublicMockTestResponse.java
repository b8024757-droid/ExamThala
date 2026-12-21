package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Public-safe mock test view for directory and instructions pages.
 * Never includes question IDs, answers, or draft versions.
 */
public record PublicMockTestResponse(
        String id,
        String slug,
        String title,
        String tamilTitle,
        String description,
        String examinationId,
        String subject,
        String topic,
        String difficulty,
        String language,
        String testType,
        boolean featured,
        String publishedVersionId,
        String versionNumber,
        int questionCount,
        int durationMinutes,
        boolean timedModeSupported,
        boolean untimedModeSupported,
        BigDecimal marksPerCorrect,
        BigDecimal negativeMarkPerWrong,
        BigDecimal totalMarks,
        boolean allowReattempt,
        boolean allowAnswerReview,
        Instant availabilityStart,
        Instant availabilityEnd,
        Instant publishedAt,
        List<PublicSectionSummaryDto> sections
) {
    public record PublicSectionSummaryDto(String id, String title, String subject, int questionCount) {
    }
}
