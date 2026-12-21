package com.examthala.dto.cbt;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request body for saving or clearing a response to an active attempt question.
 */
public record SaveAttemptResponseRequest(
    @Size(max = 36)
    String selectedOptionId,

    @NotBlank(message = "Navigation status is required")
    @Pattern(
        regexp = "not_visited|not_answered|answered|marked_for_review|answered_and_marked",
        message = "Invalid question navigation status"
    )
    String status,

    @Min(value = 0, message = "timeSpentSeconds must be zero or positive")
    Integer timeSpentSeconds
) {}
