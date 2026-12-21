package com.examthala.dto.platform;

import java.util.List;

/**
 * Aggregated non-sensitive public layout bootstrap payload combining approved website settings,
 * advertisement placement configuration, and route-level SEO metadata.
 */
public record PublicBootstrapResponse(
        WebsiteSettingsResponse settings,
        PublicAdConfigResponse adConfig,
        List<SeoMetadataResponse> seoMetadata
) {}
