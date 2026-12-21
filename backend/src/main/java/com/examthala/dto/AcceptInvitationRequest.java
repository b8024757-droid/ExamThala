package com.examthala.dto;

import com.examthala.validation.StrongPassword;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record AcceptInvitationRequest(
        @NotBlank(message = "Invitation token is required.")
        @Size(min = 20, max = 128, message = "Invitation token format is invalid.")
        String token,

        @NotBlank(message = "Password is required.")
        @StrongPassword
        String password
) {
}
