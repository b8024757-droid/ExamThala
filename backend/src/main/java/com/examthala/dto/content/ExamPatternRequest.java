package com.examthala.dto.content;

import jakarta.validation.Valid;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.util.List;

public record ExamPatternRequest(
        @NotBlank(message = "Examination ID is required.")
        @Size(max = 36)
        String examinationId,

        @NotBlank(message = "Pattern title is required.")
        @Size(min = 3, max = 260)
        String title,

        @NotBlank(message = "Stage is required.")
        @Size(min = 2, max = 80)
        String stage,

        @Valid
        @NotNull(message = "Papers list is required.")
        @Size(max = 30)
        List<ExamPatternPaperDto> papers,

        @NotBlank(message = "Qualifying notes are required.")
        @Size(max = 5000)
        String qualifyingNotes,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
