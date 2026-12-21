package com.examthala.dto.content;

import java.time.Instant;
import java.time.LocalDate;
import java.util.List;

public record StudyResourceResponse(
        String id,
        String slug,
        String examinationId,
        String categoryId,
        String title,
        String tamilTitle,
        String resourceType,
        String subject,
        String language,
        String summary,
        List<String> highlights,
        Integer pageCount,
        LocalDate publishedDate,
        String editorialStatus,
        Instant updatedAt
) {
}
