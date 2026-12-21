package com.examthala.dto.platform;

import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateAdPlacementRequest(
        Boolean enabled,
        Boolean desktopEnabled,
        Boolean mobileEnabled,

        @Size(max = 120, message = "Sponsor label cannot exceed 120 characters.")
        String sponsorLabel,

        @Pattern(regexp = "^$|^\\d{6,20}$", message = "AdSense slot code must be numeric (6-20 digits) or empty.")
        String adsenseSlotCode
) {}
