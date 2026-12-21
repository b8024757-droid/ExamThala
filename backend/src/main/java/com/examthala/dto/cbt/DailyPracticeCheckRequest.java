package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

/**
 * Request body for checking an answer to a standalone daily practice question.
 */
public record DailyPracticeCheckRequest(
    @NotBlank(message = "selectedOptionId is required")
    @Size(max = 36)
    String selectedOptionId
) {}
