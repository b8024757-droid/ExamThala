package com.examthala.dto.platform;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateContactEnquiryStatusRequest(
        @NotBlank(message = "Status is required.")
        @Pattern(
                regexp = "new|in_review|resolved|spam|archived",
                message = "Status must be new, in_review, resolved, spam, or archived."
        )
        String status,

        @Size(max = 500, message = "Admin note cannot exceed 500 characters.")
        String adminNote
) {}
