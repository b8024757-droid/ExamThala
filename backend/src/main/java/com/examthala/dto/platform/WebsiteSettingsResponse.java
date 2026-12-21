package com.examthala.dto.platform;

import java.time.Instant;

/**
 * Approved global website settings exposed to both admin and public bootstrap APIs.
 * Contains zero credentials, internal deployment variables, or secret configurations.
 */
public record WebsiteSettingsResponse(
        String siteName,
        String tagline,
        String tamilTagline,
        String supportEmail,
        String editorialDeskEmail,
        String cityLocation,
        String defaultTheme,
        boolean showLatestNotificationStrip,
        boolean showDailyPracticeWidget,
        boolean showRoadmapSection,
        boolean maintenanceNoticeEnabled,
        String maintenanceNoticeText,
        Instant updatedAt
) {}
