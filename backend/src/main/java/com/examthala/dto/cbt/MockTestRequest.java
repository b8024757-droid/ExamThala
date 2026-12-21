package com.examthala.dto.cbt;

import com.examthala.validation.Slug;
import jakarta.validation.Valid;
import jakarta.validation.constraints.DecimalMin;
import jakarta.validation.constraints.Min;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;
import java.math.BigDecimal;
import java.time.Instant;
import java.util.List;

public record MockTestRequest(
        @NotBlank @Slug @Size(max = 180) String slug,
        @NotBlank @Size(min = 4, max = 320) String title,
        @Size(max = 400) String tamilTitle,
        @NotBlank @Size(max = 2000) String description,
        @NotBlank String examinationId,
        @NotBlank @Size(max = 160) String subject,
        @NotBlank @Size(max = 200) String topic,
        @NotBlank @Pattern(regexp = "easy|moderate|hard") String difficulty,
        @NotBlank @Pattern(regexp = "en|ta|bilingual") String language,
        @NotBlank @Pattern(regexp = "full_length|subject_wise|topic_wise|previous_year|daily_practice|current_affairs_quiz|weekly_test")
        String testType,
        boolean featured,
        @Min(value = 0, message = "Duration cannot be negative.") int durationMinutes,
        boolean timedModeSupported,
        boolean untimedModeSupported,
        @NotNull @DecimalMin(value = "0.01", message = "Marks per correct must be greater than 0.") BigDecimal marksPerCorrect,
        @NotNull @DecimalMin(value = "0.00", message = "Negative marks cannot be negative.") BigDecimal negativeMarkPerWrong,
        boolean shuffleQuestions,
        boolean shuffleOptions,
        boolean allowReattempt,
        boolean allowAnswerReview,
        Instant scheduledPublishAt,
        Instant availabilityStart,
        Instant availabilityEnd,
        @NotNull List<@Valid MockTestSectionDto> sections
) {
}
