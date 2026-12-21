package com.examthala.dto;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.Size;

public record LoginRequest(
        @NotBlank(message = "Email is required.")
        @Email(message = "Enter a valid email address.")
        @Size(max = 190, message = "Email must not exceed 190 characters.")
        String email,

        @NotBlank(message = "Password is required.")
        @Size(min = 1, max = 128, message = "Password length is invalid.")
        String password
) {
}
