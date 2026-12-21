package com.examthala.dto.pdf;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Administrative PDF import job response.
 * Never exposes internal storage keys or filesystem paths.
 */
public record PdfImportJobResponse(
    String id,
    String fileName,
    BigDecimal fileSizeMb,
    long fileSizeBytes,
    String sha256Checksum,
    int totalPages,
    int processedPages,
    List<Integer> ocrPages,
    List<PdfOcrPageDto> ocrPageDetails,
    boolean ocrAttempted,
    boolean ocrAvailable,
    String examinationId,
    String subject,
    String language,
    boolean copyrightAcknowledged,
    String status,
    String errorMessage,
    int retryCount,
    boolean fileAvailable,
    List<PdfExtractedQuestionResponse> extractedQuestions,
    Instant createdAt,
    Instant updatedAt,
    Instant completedAt
) {}
