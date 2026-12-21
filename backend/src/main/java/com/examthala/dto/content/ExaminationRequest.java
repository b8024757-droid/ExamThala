package com.examthala.dto.content;

import com.examthala.validation.SafeHttpUrl;
import com.examthala.validation.Slug;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public record ExaminationRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 3, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Examination title is required.")
        @Size(min = 3, max = 260)
        String title,

        @Size(max = 360)
        String tamilTitle,

        @NotBlank(message = "Short code is required.")
        @Size(min = 2, max = 64)
        String shortCode,

        @NotBlank(message = "Category ID is required.")
        @Size(max = 36)
        String categoryId,

        @NotBlank(message = "Recruiting body ID is required.")
        @Size(max = 36)
        String recruitingBodyId,

        @NotBlank(message = "Examination level is required.")
        @Pattern(
                regexp = "graduate|higher_secondary|diploma|all_india",
                message = "Level must be graduate, higher_secondary, diploma, or all_india.")
        String level,

        @NotBlank(message = "Summary is required.")
        @Size(min = 10, max = 5000)
        String summary,

        @NotBlank(message = "Eligibility summary is required.")
        @Size(min = 5, max = 5000)
        String eligibilitySummary,

        @NotBlank(message = "Age limit summary is required.")
        @Size(min = 3, max = 400)
        String ageLimitSummary,

        @NotNull(message = "Selection stages list is required.")
        @Size(max = 20)
        List<@NotBlank @Size(max = 200) String> selectionStages,

        @NotBlank(message = "Recruitment status is required.")
        @Pattern(
                regexp = "upcoming|active|closed|completed|cancelled",
                message = "Invalid recruitment status.")
        String recruitmentStatus,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus,

        LocalDate applicationDeadline,
        LocalDate tentativeExamDate,

        @NotBlank(message = "Official website URL is required.")
        @SafeHttpUrl
        String officialWebsiteUrl,

        boolean featured
) {
}
