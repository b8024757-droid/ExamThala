package com.examthala.dto.pdf;

import java.util.List;

/**
 * Authoritative idempotent finalization outcome reporting imported and skipped items with reasons.
 */
public record PdfFinalizeResultResponse(
    String jobId,
    String jobStatus,
    int importedCount,
    int skippedCount,
    List<String> importedQuestionIds,
    List<SkippedItemDto> skippedItems
) {
    public record SkippedItemDto(
        String extractedQuestionId,
        int questionNumberInPaper,
        String reason
    ) {}
}
