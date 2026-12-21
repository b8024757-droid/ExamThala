package com.examthala.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized JWT configuration properties reserved for Phase 2 authentication.
 * Secrets must be supplied strictly via environment variables (JWT_SECRET).
 */
@ConfigurationProperties(prefix = "app.security.jwt")
public record JwtProperties(
        String secret,
        String issuer,
        String audience,
        long accessTokenExpirationMinutes,
        long refreshTokenExpirationDays
) {
}
