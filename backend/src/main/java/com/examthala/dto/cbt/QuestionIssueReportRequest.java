package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Request body for learners submitting a question issue report during or after an attempt.
 */
public record QuestionIssueReportRequest(
    @NotBlank(message = "questionId is required")
    @Size(max = 36)
    String questionId,

    @Size(max = 36)
    String mockTestId,

    @Size(max = 36)
    String attemptId,

    @NotBlank(message = "issueCategory is required")
    @Pattern(
        regexp = "Incorrect question|Incorrect answer key|Missing or incorrect options|Translation error|Missing image or diagram|Other issue",
        message = "Invalid issue category"
    )
    String issueCategory,

    @NotBlank(message = "description is required")
    @Size(max = 2000, message = "description must not exceed 2000 characters")
    String description
) {}
