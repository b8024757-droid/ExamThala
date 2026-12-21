package com.examthala.security;

import org.springframework.boot.context.properties.ConfigurationProperties;

/**
 * Externalized refresh-token cookie configuration reserved for Phase 2 authentication.
 * Refresh tokens will be issued exclusively as HttpOnly, Secure cookies with CSRF protection.
 */
@ConfigurationProperties(prefix = "app.security.cookie")
public record CookieProperties(
        String refreshCookieName,
        boolean secure,
        String sameSite
) {
}
