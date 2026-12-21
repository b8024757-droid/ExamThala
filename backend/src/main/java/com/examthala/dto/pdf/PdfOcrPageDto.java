package com.examthala.dto.pdf;

import java.time.Instant;

/**
 * Per-page OCR outcome record for transparency when scanning image-based PDF pages.
 */
public record PdfOcrPageDto(
    int pageNumber,
    String ocrStatus,
    String note,
    Instant processedAt
) {}
