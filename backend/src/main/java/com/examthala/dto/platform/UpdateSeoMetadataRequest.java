package com.examthala.dto.platform;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Size;

public record UpdateSeoMetadataRequest(
        @NotBlank(message = "Meta title is required.")
        @Size(min = 3, max = 160, message = "Meta title must be between 3 and 160 characters.")
        String metaTitle,

        @NotBlank(message = "Meta description is required.")
        @Size(min = 10, max = 400, message = "Meta description must be between 10 and 400 characters.")
        String metaDescription,

        @NotBlank(message = "Canonical path is required.")
        @Size(max = 255, message = "Canonical path cannot exceed 255 characters.")
        String canonicalPath,

        @Size(max = 160)
        String ogTitle,

        @Size(max = 400)
        String ogDescription,

        @NotNull(message = "allowIndexing is required.")
        Boolean allowIndexing
) {}
