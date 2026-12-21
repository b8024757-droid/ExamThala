package com.examthala.dto.content;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record EditorialStatusTransitionRequest(
        @NotBlank(message = "Next editorial status is required.")
        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String nextStatus,

        @Size(max = 2000, message = "Review comment must not exceed 2000 characters.")
        String comment
) {
}
