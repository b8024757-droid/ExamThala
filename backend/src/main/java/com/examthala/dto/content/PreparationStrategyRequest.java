package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record PreparationStrategyRequest(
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

        @NotBlank(message = "Focus area is required.")
        @Size(min = 2, max = 200)
        String focusArea,

        @NotBlank(message = "Summary is required.")
        @Size(min = 5, max = 5000)
        String summary,

        @NotNull(message = "Tactics list is required.")
        @Size(max = 40)
        List<@NotBlank @Size(max = 500) String> tactics,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
