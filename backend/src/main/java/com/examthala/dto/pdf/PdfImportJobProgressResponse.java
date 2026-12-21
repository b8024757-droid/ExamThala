package com.examthala.dto.pdf;

import java.time.Instant;
import java.util.List;

/**
 * Lightweight polling payload reporting real persisted extraction progress.
 */
public record PdfImportJobProgressResponse(
    String id,
    String status,
    int totalPages,
    int processedPages,
    int progressPercent,
    int extractedQuestionCount,
    int verifiedQuestionCount,
    int promotedQuestionCount,
    boolean ocrAttempted,
    boolean ocrAvailable,
    List<PdfOcrPageDto> ocrPageDetails,
    String errorMessage,
    Instant lastHeartbeatAt,
    Instant updatedAt
) {}
