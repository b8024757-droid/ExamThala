package com.examthala.dto.content;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record ExaminationResponse(
        String id,
        String slug,
        String title,
        String tamilTitle,
        String shortCode,
        String categoryId,
        String recruitingBodyId,
        String level,
        String summary,
        String eligibilitySummary,
        String ageLimitSummary,
        List<String> selectionStages,
        String recruitmentStatus,
        String editorialStatus,
        LocalDate applicationDeadline,
        LocalDate tentativeExamDate,
        String officialWebsiteUrl,
        boolean featured,
        Instant updatedAt
) {
}
