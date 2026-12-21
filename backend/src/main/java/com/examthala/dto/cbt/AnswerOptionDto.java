package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AnswerOptionDto(
        String id,
        @Size(max = 8) String label,
        @NotBlank(message = "Option text in English is required.") @Size(max = 2000) String textEn,
        @Size(max = 2000) String textTa
) {
}
