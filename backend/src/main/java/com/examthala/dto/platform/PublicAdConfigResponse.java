package com.examthala.dto.platform;

import java.util.List;

/**
 * Public read-only advertisement placement configuration.
 * Never exposes publisher IDs, scripts, or credentials while AdSense is inactive.
 */
public record PublicAdConfigResponse(
        boolean adsenseActive,
        boolean adsenseAutoAdsActive,
        String adsensePublisherId,
        List<String> prohibitedRoutePatterns,
        List<AdvertisementPlacementResponse> placements
) {}
