package com.examthala.dto.content;

import com.examthala.validation.SafeHttpUrl;
import com.examthala.validation.Slug;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record RecruitingBodyRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 2, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Acronym is required.")
        @Size(min = 2, max = 40)
        String acronym,

        @NotBlank(message = "Recruiting body name is required.")
        @Size(min = 3, max = 220)
        String name,

        @Size(max = 280)
        String tamilName,

        @NotBlank(message = "Jurisdiction is required.")
        @Pattern(regexp = "central|state", message = "Jurisdiction must be 'central' or 'state'.")
        String jurisdiction,

        @Size(max = 100)
        String stateName,

        @NotBlank(message = "Official portal URL is required.")
        @SafeHttpUrl
        String officialPortalUrl,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
