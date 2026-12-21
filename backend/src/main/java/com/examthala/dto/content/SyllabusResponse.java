package com.examthala.dto.content;

import java.time.Instant;
import java.util.List;

public record SyllabusResponse(
        String id,
        String slug,
        String examinationId,
        String title,
        String stage,
        String language,
        String overview,
        List<SyllabusUnitDto> units,
        String editorialStatus,
        Instant updatedAt
) {
}
