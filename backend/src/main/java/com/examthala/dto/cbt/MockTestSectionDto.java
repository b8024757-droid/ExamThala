package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;
import java.util.List;

public record MockTestSectionDto(
        String id,
        @NotBlank(message = "Section title is required.") @Size(max = 200) String title,
        @NotBlank(message = "Section subject is required.") @Size(max = 160) String subject,
        @NotNull(message = "Section question IDs are required.") List<@NotBlank String> questionIds
) {
}
