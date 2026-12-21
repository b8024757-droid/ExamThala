package com.examthala.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Pattern;

public record UpdateUserStatusRequest(
        @NotBlank(message = "Status is required.")
        @Pattern(regexp = "active|suspended", message = "Status must be either 'active' or 'suspended'.")
        String status
) {
}
