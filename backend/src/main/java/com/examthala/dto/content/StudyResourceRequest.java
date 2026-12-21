package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public record StudyResourceRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 3, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Examination ID is required.")
        @Size(max = 36)
        String examinationId,

        @NotBlank(message = "Category ID is required.")
        @Size(max = 36)
        String categoryId,

        @NotBlank(message = "Title is required.")
        @Size(min = 3, max = 260)
        String title,

        @Size(max = 360)
        String tamilTitle,

        @NotBlank(message = "Resource type is required.")
        @Pattern(
                regexp = "syllabus_guide|textbook_notes|pyq_archive|formula_sheet|bilingual_glossary",
                message = "Invalid resource type.")
        String resourceType,

        @NotBlank(message = "Subject is required.")
        @Size(min = 2, max = 160)
        String subject,

        @NotBlank(message = "Language is required.")
        @Pattern(regexp = "en|ta|bilingual", message = "Language must be en, ta, or bilingual.")
        String language,

        @NotBlank(message = "Summary is required.")
        @Size(min = 5, max = 5000)
        String summary,

        @NotNull(message = "Highlights list is required.")
        @Size(max = 30)
        List<@NotBlank @Size(max = 500) String> highlights,

        @Min(value = 1, message = "Page count must be at least 1.")
        Integer pageCount,

        @NotNull(message = "Published date is required.")
        LocalDate publishedDate,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
