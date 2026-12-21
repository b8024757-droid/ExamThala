package com.examthala.service;

import com.examthala.exception.BadRequestException;
import com.examthala.security.AuthenticatedUser;
import java.util.Locale;
import java.util.Map;
import java.util.Set;
import org.springframework.data.domain.PageRequest;
import org.springframework.data.domain.Pageable;
import org.springframework.data.domain.Sort;
import org.springframework.security.core.Authentication;
import org.springframework.security.core.context.SecurityContextHolder;
import org.springframework.stereotype.Component;

/**
 * Shared validation, normalization, safe pagination/sorting, and SQL LIKE escaping helpers
 * used across Phase 3 content services.
 */
@Component
public class ContentQueryHelper {

    public static final int DEFAULT_PAGE_SIZE = 20;
    public static final int MAX_PAGE_SIZE = 100;

    public Pageable buildPageable(
            int page,
            int size,
            String sortBy,
            String sortDir,
            Map<String, String> allowedSortProperties,
            String defaultSortProperty,
            Sort.Direction defaultDirection
    ) {
        int safePage = Math.max(0, page);
        int safeSize = size <= 0 ? DEFAULT_PAGE_SIZE : Math.min(size, MAX_PAGE_SIZE);

        String resolvedProperty = defaultSortProperty;
        if (sortBy != null && !sortBy.isBlank()) {
            String candidate = allowedSortProperties.get(sortBy.trim());
            if (candidate == null) {
                throw new BadRequestException("Unsupported sort field: " + sortBy.trim());
            }
            resolvedProperty = candidate;
        }

        Sort.Direction direction = defaultDirection;
        if (sortDir != null && !sortDir.isBlank()) {
            String normalizedDir = sortDir.trim().toLowerCase(Locale.ROOT);
            if ("asc".equals(normalizedDir)) {
                direction = Sort.Direction.ASC;
            } else if ("desc".equals(normalizedDir)) {
                direction = Sort.Direction.DESC;
            } else {
                throw new BadRequestException("Sort direction must be 'asc' or 'desc'.");
            }
        }

        return PageRequest.of(safePage, safeSize, Sort.by(direction, resolvedProperty));
    }

    public String normalizeSlug(String rawSlug) {
        if (rawSlug == null || rawSlug.isBlank()) {
            throw new BadRequestException("Slug is required.");
        }
        return rawSlug.trim().toLowerCase(Locale.ROOT);
    }

    public String trimRequired(String value, String fieldLabel) {
        if (value == null || value.isBlank()) {
            throw new BadRequestException(fieldLabel + " is required.");
        }
        return value.trim();
    }

    public String trimToNull(String value) {
        if (value == null) {
            return null;
        }
        String trimmed = value.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public String escapeLikePattern(String raw) {
        if (raw == null || raw.isBlank()) {
            return "";
        }
        String escaped = raw.trim().toLowerCase(Locale.ROOT)
                .replace("\\", "\\\\")
                .replace("%", "\\%")
                .replace("_", "\\_");
        return "%" + escaped + "%";
    }

    public String normalizeSearchQuery(String raw) {
        if (raw == null) {
            return null;
        }
        String trimmed = raw.trim();
        return trimmed.isEmpty() ? null : trimmed;
    }

    public String normalizeFilter(String raw, Set<String> allowedValues, String fieldLabel) {
        if (raw == null || raw.isBlank()) {
            return null;
        }
        String normalized = raw.trim().toLowerCase(Locale.ROOT);
        if (!allowedValues.contains(normalized)) {
            throw new BadRequestException("Invalid " + fieldLabel + ": " + raw.trim());
        }
        return normalized;
    }

    public AuthenticatedUser currentActor() {
        Authentication authentication = SecurityContextHolder.getContext().getAuthentication();
        if (authentication != null && authentication.getPrincipal() instanceof AuthenticatedUser user) {
            return user;
        }
        return null;
    }
}
