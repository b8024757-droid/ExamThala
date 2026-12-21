package com.examthala.dto.pdf;

import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

/**
 * Optional request body when finalizing verified extracted questions into the Phase 4 question bank.
 * When extractedQuestionIds is null/empty, all eligible verified questions in the job are imported.
 */
public record FinalizePdfImportRequest(
    @Size(max = 500)
    List<@NotBlank String> extractedQuestionIds,

    @DecimalMin(value = "0.01", message = "Default marks must be greater than 0.")
    BigDecimal defaultMarks,

    @DecimalMin(value = "0.00", message = "Default negative marks cannot be negative.")
    BigDecimal defaultNegativeMarks
) {}
