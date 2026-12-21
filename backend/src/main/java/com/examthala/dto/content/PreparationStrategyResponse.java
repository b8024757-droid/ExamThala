package com.examthala.dto.content;

import java.time.Instant;
import java.util.List;

public record PreparationStrategyResponse(
        String id,
        String slug,
        String examinationId,
        String title,
        String focusArea,
        String summary,
        List<String> tactics,
        String editorialStatus,
        Instant updatedAt
) {
}
