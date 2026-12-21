package com.examthala.security;

import jakarta.servlet.http.Cookie;
import jakarta.servlet.http.HttpServletRequest;
import java.time.Duration;
import org.springframework.http.ResponseCookie;
import org.springframework.stereotype.Service;

/**
 * Manages HttpOnly refresh token cookies with configurable Secure and SameSite flags.
 * Path is scoped strictly to /api/v1/auth so the browser never sends the refresh cookie elsewhere.
 */
@Service
public class RefreshCookieService {

    public static final String REFRESH_COOKIE_PATH = "/api/v1/auth";

    private final CookieProperties cookieProperties;
    private final JwtProperties jwtProperties;

    public RefreshCookieService(CookieProperties cookieProperties, JwtProperties jwtProperties) {
        this.cookieProperties = cookieProperties;
        this.jwtProperties = jwtProperties;
    }

    public ResponseCookie buildRefreshCookie(String rawRefreshToken) {
        long maxAgeSeconds = Duration.ofDays(jwtProperties.refreshTokenExpirationDays()).toSeconds();
        return ResponseCookie.from(cookieProperties.refreshCookieName(), rawRefreshToken)
                .httpOnly(true)
                .secure(cookieProperties.secure())
                .sameSite(cookieProperties.sameSite())
                .path(REFRESH_COOKIE_PATH)
                .maxAge(maxAgeSeconds)
                .build();
    }

    public ResponseCookie buildClearCookie() {
        return ResponseCookie.from(cookieProperties.refreshCookieName(), "")
                .httpOnly(true)
                .secure(cookieProperties.secure())
                .sameSite(cookieProperties.sameSite())
                .path(REFRESH_COOKIE_PATH)
                .maxAge(0)
                .build();
    }

    public String extractRefreshToken(HttpServletRequest request) {
        Cookie[] cookies = request.getCookies();
        if (cookies == null) {
            return null;
        }
        String cookieName = cookieProperties.refreshCookieName();
        for (Cookie cookie : cookies) {
            if (cookieName.equals(cookie.getName())) {
                String value = cookie.getValue();
                return (value == null || value.isBlank()) ? null : value.trim();
            }
        }
        return null;
    }
}
