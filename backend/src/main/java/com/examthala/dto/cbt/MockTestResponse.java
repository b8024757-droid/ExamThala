package com.examthala.dto.cbt;

import java.time.Instant;
import java.util.List;

public record MockTestResponse(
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
        String activeVersionId,
        String publishedVersionId,
        List<TestVersionResponse> versions,
        String editorialStatus,
        boolean featured,
        Instant updatedAt
) {
}
