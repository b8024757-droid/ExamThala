package com.examthala.dto.cbt;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record TestAttemptDto(
        String id,
        String mockTestId,
        String testVersionId,
        String mode,
        String language,
        Instant startedAt,
        Instant deadlineAt,
        Instant submittedAt,
        String submissionReason,
        List<String> questionOrder,
        Map<String, AttemptResponseDto> responses
) {
}
