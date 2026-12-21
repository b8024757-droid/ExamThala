package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record StartAttemptRequest(
        @NotBlank @Pattern(regexp = "timed|untimed", message = "Mode must be timed or untimed.") String mode,
        @NotBlank @Pattern(regexp = "en|ta|bilingual", message = "Language must be en, ta, or bilingual.") String language
) {
}
