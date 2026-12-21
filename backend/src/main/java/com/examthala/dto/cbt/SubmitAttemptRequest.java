package com.examthala.dto.cbt;

import jakarta.validation.constraints.Pattern;

/**
 * Optional request body when finalizing an active CBT attempt.
 */
public record SubmitAttemptRequest(
    @Pattern(regexp = "manual|timeout", message = "Submission reason must be manual or timeout")
    String reason
) {
    public String normalizedReason() {
        return reason == null || reason.isBlank() ? "manual" : reason;
    }
}
