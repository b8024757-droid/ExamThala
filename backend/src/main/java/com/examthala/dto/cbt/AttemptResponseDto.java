package com.examthala.dto.cbt;

import java.time.Instant;
import java.util.List;
import java.util.Map;

public record AttemptResponseDto(
        String questionId,
        String selectedOptionId,
        String status,
        int timeSpentSeconds,
        List<String> optionOrder
) {
}
