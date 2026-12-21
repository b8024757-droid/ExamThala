package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.platform.UpdateWebsiteSettingsRequest;
import com.examthala.dto.platform.WebsiteSettingsResponse;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.PlatformConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/settings")
@Tag(name = "Admin Website Settings", description = "Global website identity, visibility toggles, and maintenance notice settings.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('settings:write')")
public class AdminWebsiteSettingsController {

    private final PlatformConfigService platformConfigService;

    public AdminWebsiteSettingsController(PlatformConfigService platformConfigService) {
        this.platformConfigService = platformConfigService;
    }

    @GetMapping
    @Operation(summary = "Retrieve global website settings")
    public WebsiteSettingsResponse getSettings() {
        return platformConfigService.getWebsiteSettings();
    }

    @PutMapping
    @Operation(summary = "Update global website settings")
    public WebsiteSettingsResponse updateSettings(
            @Valid @RequestBody UpdateWebsiteSettingsRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return platformConfigService.updateWebsiteSettings(request, actor);
    }
}
