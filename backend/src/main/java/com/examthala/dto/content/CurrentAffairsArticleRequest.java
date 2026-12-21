package com.examthala.dto.content;

import com.examthala.validation.Slug;
import jakarta.validation.constraints.Max;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.time.LocalDate;
import java.util.List;

public record CurrentAffairsArticleRequest(
        @NotBlank(message = "Slug is required.")
        @Size(min = 3, max = 180)
        @Slug
        String slug,

        @NotBlank(message = "Title is required.")
        @Size(min = 3, max = 280)
        String title,

        @Size(max = 380)
        String tamilTitle,

        @NotBlank(message = "Topic is required.")
        @Pattern(
                regexp = "Economy|Polity|State Policy|Science & Tech|Environment|International",
                message = "Invalid current affairs topic.")
        String topic,

        @NotNull(message = "Exam relevance list is required.")
        @Size(max = 20)
        List<@NotBlank @Size(max = 160) String> examRelevance,

        @NotNull(message = "Published date is required.")
        LocalDate publishedDate,

        @Min(value = 1, message = "Read time must be at least 1 minute.")
        @Max(value = 120, message = "Read time cannot exceed 120 minutes.")
        int readTimeMinutes,

        @NotBlank(message = "Summary is required.")
        @Size(min = 10, max = 5000)
        String summary,

        @NotNull(message = "Body paragraphs list is required.")
        @Size(max = 100)
        List<@NotBlank @Size(max = 10000) String> bodyParagraphs,

        @Size(max = 5000)
        String tamilSummary,

        @NotNull(message = "Key takeaways list is required.")
        @Size(max = 30)
        List<@NotBlank @Size(max = 500) String> keyTakeaways,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
