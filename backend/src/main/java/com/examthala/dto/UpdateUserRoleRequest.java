package com.examthala.dto;

import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record UpdateUserRoleRequest(
        @NotBlank(message = "Role ID is required.")
        @Size(max = 36, message = "Role ID format is invalid.")
        String roleId
) {
}
