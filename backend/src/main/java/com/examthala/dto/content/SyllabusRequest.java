package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SyllabusRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 3, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Examination ID is required.")
        @Size(max = 36)
        String examinationId,

        @NotBlank(message = "Syllabus title is required.")
        @Size(min = 3, max = 260)
        String title,

        @NotBlank(message = "Stage is required.")
        @Pattern(
                regexp = "prelims|mains|tier_1|tier_2|single_stage",
                message = "Invalid syllabus stage.")
        String stage,

        @NotBlank(message = "Language is required.")
        @Pattern(regexp = "en|ta|bilingual", message = "Language must be en, ta, or bilingual.")
        String language,

        @NotBlank(message = "Overview is required.")
        @Size(min = 5, max = 5000)
        String overview,

        @Valid
        @NotNull(message = "Units list is required.")
        @Size(max = 50)
        List<SyllabusUnitDto> units,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
