package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public record NotificationRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 3, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Examination ID is required.")
        @Size(max = 36)
        String examinationId,

        @NotBlank(message = "Category ID is required.")
        @Size(max = 36)
        String categoryId,

        @NotBlank(message = "Recruiting body ID is required.")
        @Size(max = 36)
        String recruitingBodyId,

        @NotBlank(message = "Notification title is required.")
        @Size(min = 4, max = 300)
        String title,

        @Size(max = 400)
        String tamilTitle,

        @NotBlank(message = "Summary is required.")
        @Size(min = 10, max = 5000)
        String summary,

        @NotBlank(message = "Cycle year is required.")
        @Size(min = 4, max = 16)
        String cycleYear,

        @NotNull(message = "Published date is required.")
        LocalDate publishedDate,

        LocalDate applicationStartDate,
        LocalDate applicationEndDate,
        LocalDate examDate,

        @NotBlank(message = "Vacancy summary is required.")
        @Size(min = 3, max = 400)
        String vacancySummary,

        @NotBlank(message = "Application fee summary is required.")
        @Size(min = 1, max = 400)
        String applicationFeeSummary,

        @Valid
        @Size(max = 20)
        List<ImportantLinkDto> importantLinks,

        @NotBlank(message = "Recruitment status is required.")
        @Pattern(
                regexp = "upcoming|active|closed|completed|cancelled",
                message = "Invalid recruitment status.")
        String recruitmentStatus,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus,

        boolean closingSoon
) {
}
