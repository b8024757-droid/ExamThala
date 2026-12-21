package com.examthala.dto;

public record FieldValidationError(
        String field,
        String message
) {
}
