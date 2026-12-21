package com.examthala.dto;

import java.time.Instant;

/**
 * Response for login and refresh operations.
 * Refresh tokens are NEVER returned in the JSON body; they travel solely in HttpOnly cookies.
 */
public record AuthTokenResponse(
        String accessToken,
        String tokenType,
        long expiresInSeconds,
        Instant expiresAt,
        CurrentUserResponse user
) {
}
