package com.examthala.security;

import com.examthala.config.AppProperties;
import jakarta.servlet.http.HttpServletRequest;
import java.util.List;
import java.util.UUID;

/**
 * Extracts sanitized request metadata for audit logging and validates Origin headers
 * on cookie-authenticated endpoints.
 */
public final class RequestMetadataUtil {

    private static final int MAX_IP_LENGTH = 64;
    private static final int MAX_USER_AGENT_LENGTH = 255;
    private static final int MAX_CORRELATION_ID_LENGTH = 64;

    private RequestMetadataUtil() {
    }

    public static String extractIpAddress(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        // Uses remoteAddr (resolved safely by Spring/Tomcat forward-headers-strategy: framework)
        // instead of trusting arbitrary client-supplied X-Forwarded-For headers.
        return truncate(request.getRemoteAddr(), MAX_IP_LENGTH);
    }

    public static String extractUserAgent(HttpServletRequest request) {
        if (request == null) {
            return null;
        }
        return truncate(request.getHeader("User-Agent"), MAX_USER_AGENT_LENGTH);
    }

    public static String resolveCorrelationId(HttpServletRequest request) {
        if (request == null) {
            return UUID.randomUUID().toString();
        }
        String header = request.getHeader("X-Request-Id");
        if (header == null || header.isBlank()) {
            return UUID.randomUUID().toString();
        }
        String cleaned = header.replaceAll("[^a-zA-Z0-9._-]", "");
        return cleaned.isEmpty() ? UUID.randomUUID().toString() : truncate(cleaned, MAX_CORRELATION_ID_LENGTH);
    }

    /**
     * Validates that if an Origin header is present on a cookie-authenticated request,
     * it matches one of the explicitly configured CORS origins.
     */
    public static boolean isAllowedOriginIfPresent(HttpServletRequest request, AppProperties appProperties) {
        if (request == null) {
            return true;
        }
        String origin = request.getHeader("Origin");
        if (origin == null || origin.isBlank()) {
            return true;
        }
        AppProperties.CorsProperties cors = appProperties.cors();
        List<String> allowedOrigins = cors != null ? cors.parsedOrigins() : List.of();
        return allowedOrigins.contains(origin.trim());
    }

    public static String truncate(String value, int maxLength) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.length() <= maxLength ? trimmed : trimmed.substring(0, maxLength);
    }
}
