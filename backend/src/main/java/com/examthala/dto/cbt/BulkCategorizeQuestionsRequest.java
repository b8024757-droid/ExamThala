package com.examthala.dto.cbt;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.List;

public record BulkCategorizeQuestionsRequest(
        @NotEmpty(message = "Select at least one question.") @Size(max = 200) List<@NotBlank String> questionIds,
        @NotBlank(message = "Subject is required.") @Size(max = 160) String subject,
        @NotBlank(message = "Topic is required.") @Size(max = 200) String topic
) {
}
