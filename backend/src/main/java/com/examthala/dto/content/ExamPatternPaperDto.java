package com.examthala.dto.content;

import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ExamPatternPaperDto(
        @NotBlank(message = "Paper name is required.")
        @Size(max = 180)
        String paperName,

        @NotBlank(message = "Subjects are required.")
        @Size(max = 500)
        String subjects,

        @Min(value = 1, message = "Question count must be at least 1.")
        int questionCount,

        @Min(value = 1, message = "Max marks must be at least 1.")
        int maxMarks,

        @Min(value = 1, message = "Duration minutes must be at least 1.")
        int durationMinutes,

        @NotBlank(message = "Negative marking note is required.")
        @Size(max = 160)
        String negativeMarking
) {
}
