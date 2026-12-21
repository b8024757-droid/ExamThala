package com.examthala.dto.platform;

import java.time.Instant;

/**
 * Route-level SEO and OpenGraph configuration.
 * effectiveAllowIndexing and robotsDirective reflect mandatory noindex guards and
 * the global productionIndexingEnabled deployment flag.
 */
public record SeoMetadataResponse(
        String id,
        String pageId,
        String slug,
        String pageLabel,
        String metaTitle,
        String metaDescription,
        String canonicalPath,
        String ogTitle,
        String ogDescription,
        boolean allowIndexing,
        boolean mandatoryNoindex,
        boolean effectiveAllowIndexing,
        String robotsDirective,
        Instant updatedAt
) {}
