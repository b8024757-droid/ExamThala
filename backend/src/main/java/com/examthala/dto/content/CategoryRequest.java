package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record CategoryRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 2, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Category name is required.")
        @Size(min = 2, max = 160)
        String name,

        @Size(max = 240)
        String tamilName,

        @NotBlank(message = "Description is required.")
        @Size(min = 4, max = 500)
        String description,

        @NotBlank(message = "Icon name is required.")
        @Size(min = 1, max = 64)
        String iconName,

        @Min(value = 0, message = "Display order cannot be negative.")
        int displayOrder,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
