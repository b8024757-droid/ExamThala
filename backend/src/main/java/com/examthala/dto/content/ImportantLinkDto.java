package com.examthala.dto.content;

import com.examthala.validation.SafeHttpUrl;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ImportantLinkDto(
        @NotBlank(message = "Link label is required.")
        @Size(max = 160)
        String label,

        @NotBlank(message = "Link URL is required.")
        @SafeHttpUrl
        String url,

        @NotBlank(message = "Link note is required.")
        @Size(max = 300)
        String note
) {
}
