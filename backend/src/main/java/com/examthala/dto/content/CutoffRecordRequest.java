package com.examthala.dto.content;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;

public record CutoffRecordRequest(
        @NotBlank(message = "Examination ID is required.")
        @Size(max = 36)
        String examinationId,

        @NotBlank(message = "Cycle year is required.")
        @Size(min = 4, max = 16)
        String cycleYear,

        @NotBlank(message = "Stage is required.")
        @Size(min = 2, max = 80)
        String stage,

        @NotBlank(message = "Category label is required.")
        @Size(min = 1, max = 120)
        String categoryLabel,

        @NotNull(message = "Cutoff marks are required.")
        @DecimalMin(value = "0.00", message = "Cutoff marks cannot be negative.")
        BigDecimal cutoffMarks,

        @NotNull(message = "Max marks are required.")
        @DecimalMin(value = "0.01", message = "Max marks must be greater than zero.")
        BigDecimal maxMarks,

        boolean isIllustrative,

        @NotBlank(message = "Notes are required.")
        @Size(max = 5000)
        String notes,

        @Pattern(
                regexp = "draft|pending_review|changes_requested|approved|published|rejected|archived",
                message = "Invalid editorial status.")
        String editorialStatus
) {
}
