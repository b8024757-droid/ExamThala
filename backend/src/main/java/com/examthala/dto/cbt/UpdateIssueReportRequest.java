package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

/**
 * Admin triage update for a question issue report.
 */
public record UpdateIssueReportRequest(
    @NotBlank(message = "status is required")
    @Pattern(regexp = "open|in_review|resolved|dismissed", message = "Invalid issue report status")
    String status,

    @Size(max = 2000)
    String resolutionNote
) {}
