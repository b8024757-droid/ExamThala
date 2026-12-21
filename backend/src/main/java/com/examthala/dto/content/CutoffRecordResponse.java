package com.examthala.dto.content;

import java.math.BigDecimal;
import java.time.Instant;

public record CutoffRecordResponse(
        String id,
        String examinationId,
        String cycleYear,
        String stage,
        String categoryLabel,
        BigDecimal cutoffMarks,
        BigDecimal maxMarks,
        boolean isIllustrative,
        String notes,
        String editorialStatus,
        Instant updatedAt
) {
}
