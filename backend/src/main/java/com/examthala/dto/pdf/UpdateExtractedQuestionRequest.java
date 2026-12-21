package com.examthala.dto.pdf;

import com.examthala.dto.cbt.AnswerOptionDto;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

/**
 * Partial/full manual verification edit for an extracted PDF question.
 * Passing clearWarning = true removes an extraction/OCR warning after manual inspection.
 */
public record UpdateExtractedQuestionRequest(
    @Size(min = 4, max = 5000, message = "English question text must be between 4 and 5000 characters.")
    String textEn,

    @Size(max = 5000)
    String textTa,

    @Size(min = 2, max = 6, message = "Options must contain between 2 and 6 items.")
    List<@Valid AnswerOptionDto> options,

    @Size(max = 36)
    String correctOptionId,

    Boolean clearCorrectOption,

    @Size(max = 160)
    String subject,

    @Size(max = 200)
    String topic,

    @Pattern(regexp = "easy|moderate|hard", message = "Difficulty must be easy, moderate, or hard.")
    String difficulty,

    @Size(max = 5000)
    String explanationEn,

    @Size(max = 5000)
    String explanationTa,

    @Size(max = 500)
    String extractionWarning,

    Boolean clearWarning
) {
    public boolean shouldClearCorrectOption() {
        return Boolean.TRUE.equals(clearCorrectOption);
    }

    public boolean shouldClearWarning() {
        return Boolean.TRUE.equals(clearWarning);
    }
}
