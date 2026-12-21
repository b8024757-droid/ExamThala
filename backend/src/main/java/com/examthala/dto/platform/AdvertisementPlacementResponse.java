package com.examthala.dto.platform;

import java.time.Instant;

public record AdvertisementPlacementResponse(
        String id,
        String label,
        String pageGroup,
        String formatLabel,
        boolean enabled,
        boolean desktopEnabled,
        boolean mobileEnabled,
        String sponsorLabel,
        String adsenseSlotCode,
        Instant updatedAt
) {}
