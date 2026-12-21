package com.examthala.dto.content;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record SyllabusUnitDto(
        String id,

        @NotBlank(message = "Unit number is required.")
        @Size(max = 40)
        String unitNumber,

        @NotBlank(message = "Unit title is required.")
        @Size(max = 260)
        String title,

        @Size(max = 360)
        String tamilTitle,

        @NotNull(message = "Topics list is required.")
        @Size(max = 100)
        List<@NotBlank @Size(max = 500) String> topics,

        @NotBlank(message = "Weightage hint is required.")
        @Size(max = 160)
        String weightageHint
) {
}
