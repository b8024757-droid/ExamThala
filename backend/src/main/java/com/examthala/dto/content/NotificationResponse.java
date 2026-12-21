package com.examthala.dto.content;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record NotificationResponse(
        String id,
        String slug,
        String examinationId,
        String categoryId,
        String recruitingBodyId,
        String title,
        String tamilTitle,
        String summary,
        String cycleYear,
        LocalDate publishedDate,
        LocalDate applicationStartDate,
        LocalDate applicationEndDate,
        LocalDate examDate,
        String vacancySummary,
        String applicationFeeSummary,
        List<ImportantLinkDto> importantLinks,
        String recruitmentStatus,
        String editorialStatus,
        boolean closingSoon,
        Instant updatedAt
) {
}
