package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.platform.SeoMetadataResponse;
import com.examthala.dto.platform.UpdateSeoMetadataRequest;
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
@RequestMapping("/api/v1/admin/seo")
@Tag(name = "Admin SEO Management", description = "Route-level SEO, OpenGraph, canonical path, and indexing configuration.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('seo:write')")
public class AdminSeoController {

    private final PlatformConfigService platformConfigService;

    public AdminSeoController(PlatformConfigService platformConfigService) {
        this.platformConfigService = platformConfigService;
    }

    @GetMapping
    @Operation(summary = "List all configured SEO route entries")
    public List<SeoMetadataResponse> listSeoMetadata() {
        return platformConfigService.listSeoMetadata();
    }

    @GetMapping("/{pageId}")
    @Operation(summary = "Get SEO metadata for a specific pageId")
    public SeoMetadataResponse getSeoByPageId(@PathVariable String pageId) {
        return platformConfigService.getSeoByPageId(pageId);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update SEO metadata (enforces canonical path validation and mandatory noindex routes)")
    public SeoMetadataResponse updateSeoMetadata(
            @PathVariable String id,
            @Valid @RequestBody UpdateSeoMetadataRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return platformConfigService.updateSeoMetadata(id, request, actor);
    }
}
