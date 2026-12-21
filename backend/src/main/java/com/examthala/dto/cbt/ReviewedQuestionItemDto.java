package com.examthala.dto.cbt;

import java.math.BigDecimal;
import java.util.List;

/**
 * Per-question answer review item returned ONLY after submission when allowAnswerReview is true.
 */
public record ReviewedQuestionItemDto(
    String questionId,
    int orderIndex,
    String sectionId,
    String sectionTitle,
    String subject,
    String topic,
    String difficulty,
    String textEn,
    String textTa,
    String selectedOptionId,
    String correctOptionId,
    boolean correct,
    boolean attempted,
    BigDecimal marksAwarded,
    String explanationEn,
    String explanationTa,
    List<AnswerOptionDto> options,
    List<QuestionMediaAttachmentDto> mediaAttachments
) {}
