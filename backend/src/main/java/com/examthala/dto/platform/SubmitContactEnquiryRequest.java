package com.examthala.dto.platform;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Matches frontend contactFormSchema in src/schemas/validation.ts.
 * Includes optional honeypot field `website` (must remain empty for human submissions).
 */
public record SubmitContactEnquiryRequest(
        @NotBlank(message = "Please enter your full name.")
        @Size(min = 2, max = 160, message = "Full name must be between 2 and 160 characters.")
        String fullName,

        @NotBlank(message = "Please enter a valid email address.")
        @Email(message = "Please enter a valid email address.")
        @Size(max = 190)
        String email,

        @NotBlank(message = "Please select an enquiry topic.")
        @Pattern(
                regexp = "Exam Information Correction|Mock Test Feedback|Syllabus or Resource Request|General Enquiry",
                message = "Invalid enquiry topic."
        )
        String topic,

        @NotBlank(message = "Please describe your enquiry.")
        @Size(min = 15, max = 1500, message = "Message must be between 15 and 1500 characters.")
        String message,

        @Size(max = 200)
        String website
) {}
