package com.examthala.dto.content;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record RoadmapPhaseDto(
        String id,

        @Min(value = 1, message = "Phase number must be at least 1.")
        int phaseNumber,

        @NotBlank(message = "Phase title is required.")
        @Size(max = 240)
        String title,

        @NotBlank(message = "Duration label is required.")
        @Size(max = 120)
        String durationLabel,

        @NotNull(message = "Objectives list is required.")
        @Size(max = 40)
        List<@NotBlank @Size(max = 500) String> objectives,

        @NotNull(message = "Recommended resources list is required.")
        @Size(max = 40)
        List<@NotBlank @Size(max = 300) String> recommendedResources
) {
}
