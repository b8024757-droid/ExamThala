package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.util.List;

/**
 * Public-safe question payload sent during an active CBT attempt or daily practice.
 * Structurally excludes correctOptionId, explanationEn, explanationTa, extractionWarning,
 * and verificationStatus so answer keys can never leak during active tests.
 */
public record PublicQuestionPayloadResponse(
        String id,
        String sectionId,
        String subject,
        String topic,
        String difficulty,
        String language,
        String textEn,
        String textTa,
        List<AnswerOptionDto> options,
        BigDecimal marks,
        BigDecimal negativeMarks,
        QuestionMediaAttachmentDto media
) {
}
