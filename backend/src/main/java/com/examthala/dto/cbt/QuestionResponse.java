package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

/**
 * Administrative Question response DTO.
 * Never returned on active learner attempt endpoints.
 */
public record QuestionResponse(
        String id,
        String examinationId,
        String subject,
        String topic,
        String difficulty,
        String language,
        String source,
        String pdfImportJobId,
        Integer sourcePageNumber,
        String textEn,
        String textTa,
        List<AnswerOptionDto> options,
        String correctOptionId,
        String explanationEn,
        String explanationTa,
        BigDecimal marks,
        BigDecimal negativeMarks,
        QuestionMediaAttachmentDto media,
        String verificationStatus,
        BigDecimal duplicateSimilarityPercent,
        String extractionWarning,
        boolean isArchived,
        Instant updatedAt
) {
}
