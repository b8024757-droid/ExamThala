package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.platform.AdvertisementPlacementResponse;
import com.examthala.dto.platform.UpdateAdPlacementRequest;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.PlatformConfigService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/ad-placements")
@Tag(name = "Admin Advertisement Management", description = "Configuration for all 11 predefined public advertisement placements.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('ads:write')")
public class AdminAdPlacementController {

    private final PlatformConfigService platformConfigService;

    public AdminAdPlacementController(PlatformConfigService platformConfigService) {
        this.platformConfigService = platformConfigService;
    }

    @GetMapping
    @Operation(summary = "List all 11 advertisement placement configurations")
    public List<AdvertisementPlacementResponse> listAdPlacements() {
        return platformConfigService.listAdminAdPlacements();
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update visibility, sponsor label, or optional numeric AdSense slot code for a placement")
    public AdvertisementPlacementResponse updateAdPlacement(
            @PathVariable String id,
            @Valid @RequestBody UpdateAdPlacementRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return platformConfigService.updateAdPlacement(id, request, actor);
    }
}
