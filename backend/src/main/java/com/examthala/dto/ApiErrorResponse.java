package com.examthala.dto;

import java.time.Instant;
import java.util.List;

/**
 * Standard API error response contract returned by GlobalExceptionHandler and SecurityProblemSupport.
 */
public record ApiErrorResponse(
        Instant timestamp,
        int status,
        String error,
        String code,
        String message,
        String path,
        String correlationId,
        List<FieldValidationError> fieldErrors
) {
}
