package com.examthala.dto.cbt;

import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.util.List;

public record QuestionRequest(
        @NotBlank(message = "Examination ID is required.") String examinationId,
        @NotBlank(message = "Subject is required.") @Size(max = 160) String subject,
        @NotBlank(message = "Topic is required.") @Size(max = 200) String topic,
        @NotBlank @Pattern(regexp = "easy|moderate|hard", message = "Difficulty must be easy, moderate, or hard.") String difficulty,
        @NotBlank @Pattern(regexp = "en|ta|bilingual", message = "Language must be en, ta, or bilingual.") String language,
        @Pattern(regexp = "manual|pdf_import|question_bank", message = "Invalid question source.") String source,
        String pdfImportJobId,
        Integer sourcePageNumber,
        @NotBlank(message = "Question text in English is required.") @Size(min = 8, max = 5000) String textEn,
        @Size(max = 5000) String textTa,
        @NotEmpty(message = "At least 2 answer options are required.") @Size(min = 2, max = 6) List<@Valid AnswerOptionDto> options,
        String correctOptionId,
        @Size(max = 5000) String explanationEn,
        @Size(max = 5000) String explanationTa,
        @NotNull(message = "Marks are required.") @DecimalMin(value = "0.01", message = "Marks must be greater than 0.") BigDecimal marks,
        @NotNull(message = "Negative marks are required.") @DecimalMin(value = "0.00", message = "Negative marks cannot be negative.") BigDecimal negativeMarks,
        @Valid QuestionMediaAttachmentDto media,
        @Pattern(regexp = "verified|missing_answer|needs_review|extraction_error", message = "Invalid verification status.") String verificationStatus,
        BigDecimal duplicateSimilarityPercent,
        @Size(max = 500) String extractionWarning,
        Boolean isArchived
) {
}
