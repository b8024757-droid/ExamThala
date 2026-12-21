package com.examthala.dto.content;

import java.time.Instant;
import java.util.List;

public record PreparationRoadmapResponse(
        String id,
        String slug,
        String examinationId,
        String title,
        int totalDurationWeeks,
        String targetAudience,
        String summary,
        List<RoadmapPhaseDto> phases,
        String editorialStatus,
        Instant updatedAt
) {
}
