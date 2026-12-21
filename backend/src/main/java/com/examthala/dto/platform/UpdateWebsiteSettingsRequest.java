package com.examthala.dto.platform;

import jakarta.validation.constraints.Email;
import jakarta.validation.constraints.NotBlank;
import jakarta.validation.constraints.NotNull;
import jakarta.validation.constraints.Pattern;
import jakarta.validation.constraints.Size;

public record UpdateWebsiteSettingsRequest(
        @NotBlank(message = "Site name is required.")
        @Size(max = 120)
        String siteName,

        @NotBlank(message = "English tagline is required.")
        @Size(max = 280)
        String tagline,

        @NotBlank(message = "Tamil tagline is required.")
        @Size(max = 360)
        String tamilTagline,

        @NotBlank(message = "Support email is required.")
        @Email(message = "Support email must be a valid email address.")
        @Size(max = 190)
        String supportEmail,

        @NotBlank(message = "Editorial desk email is required.")
        @Email(message = "Editorial desk email must be a valid email address.")
        @Size(max = 190)
        String editorialDeskEmail,

        @NotBlank(message = "City location is required.")
        @Size(max = 160)
        String cityLocation,

        @NotBlank(message = "Default theme is required.")
        @Pattern(regexp = "light|dark|system", message = "Default theme must be light, dark, or system.")
        String defaultTheme,

        @NotNull
        Boolean showLatestNotificationStrip,

        @NotNull
        Boolean showDailyPracticeWidget,

        @NotNull
        Boolean showRoadmapSection,

        @NotNull
        Boolean maintenanceNoticeEnabled,

        @Size(max = 400)
        String maintenanceNoticeText
) {}
