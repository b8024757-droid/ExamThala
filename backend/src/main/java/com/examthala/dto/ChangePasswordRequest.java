package com.examthala.dto;

import com.examthala.validation.StrongPassword;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record ChangePasswordRequest(
        @NotBlank(message = "Current password is required.")
        @Size(max = 128, message = "Current password length is invalid.")
        String currentPassword,

        @NotBlank(message = "New password is required.")
        @StrongPassword
        String newPassword
) {
}
