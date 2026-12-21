package com.examthala.dto.content;

import java.time.Instant;
import java.util.List;

public record ExamPatternResponse(
        String id,
        String examinationId,
        String title,
        String stage,
        List<ExamPatternPaperDto> papers,
        String qualifyingNotes,
        String editorialStatus,
        Instant updatedAt
) {
}
