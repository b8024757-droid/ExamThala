package com.examthala.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized authentication hardening, throttling, invitation, and bootstrap properties.
 */
@ConfigurationProperties(prefix = "app.security.auth")
public record AuthSecurityProperties(
        int maxFailedLoginAttempts,
        long lockoutDurationMinutes,
        long invitationExpirationHours,
        int loginRateLimitPerMinute,
        boolean bootstrapSuperAdminEnabled
) {
}
