package com.examthala.dto.pdf;

import com.examthala.dto.cbt.AnswerOptionDto;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Extracted question draft returned during manual verification.
 * Always starts with correctOptionId = null until verified by an administrator.
 */
public record PdfExtractedQuestionResponse(
    String id,
    String jobId,
    int sourcePageNumber,
    int questionNumberInPaper,
    String textEn,
    String textTa,
    List<AnswerOptionDto> options,
    String correctOptionId,
    String subject,
    String topic,
    String difficulty,
    String explanationEn,
    String explanationTa,
    String verificationStatus,
    BigDecimal duplicateSimilarityPercent,
    String duplicateMatchedQuestionId,
    String extractionWarning,
    String promotedQuestionId,
    Instant updatedAt
) {}
