package com.examthala.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record InviteStaffRequest(
        @NotBlank(message = "Display name is required.")
        @Size(min = 2, max = 120, message = "Display name must be between 2 and 120 characters.")
        String displayName,

        @NotBlank(message = "Email is required.")
        @Email(message = "Enter a valid email address.")
        @Size(max = 190, message = "Email must not exceed 190 characters.")
        String email,

        @NotBlank(message = "Role ID is required.")
        @Size(max = 36, message = "Role ID format is invalid.")
        String roleId
) {
}
