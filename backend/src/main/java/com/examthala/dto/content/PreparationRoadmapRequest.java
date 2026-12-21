package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.Valid;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record PreparationRoadmapRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 3, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Examination ID is required.")
        @Size(max = 36)
        String examinationId,

        @NotBlank(message = "Title is required.")
        @Size(min = 3, max = 260)
        String title,

        @Min(value = 1, message = "Total duration weeks must be at least 1.")
        int totalDurationWeeks,

        @NotBlank(message = "Target audience is required.")
        @Size(min = 3, max = 240)
        String targetAudience,

        @NotBlank(message = "Summary is required.")
        @Size(min = 5, max = 5000)
        String summary,

        @Valid
        @NotNull(message = "Phases list is required.")
        @Size(max = 30)
        List<RoadmapPhaseDto> phases,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
