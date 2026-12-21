package com.examthala.service;

import com.examthala.config.AppProperties;
import com.examthala.dto.platform.AdvertisementPlacementResponse;
import com.examthala.dto.platform.PublicAdConfigResponse;
import com.examthala.dto.platform.PublicBootstrapResponse;
import com.examthala.dto.platform.SeoMetadataResponse;
import com.examthala.dto.platform.UpdateAdPlacementRequest;
import com.examthala.dto.platform.UpdateSeoMetadataRequest;
import com.examthala.dto.platform.UpdateWebsiteSettingsRequest;
import com.examthala.dto.platform.WebsiteSettingsResponse;
import com.examthala.entity.AdvertisementPlacement;
import com.examthala.entity.SeoMetadata;
import com.examthala.entity.WebsiteSettings;
import com.examthala.exception.BadRequestException;
import com.examthala.exception.ResourceNotFoundException;
import com.examthala.repository.AdvertisementPlacementRepository;
import com.examthala.repository.SeoMetadataRepository;
import com.examthala.repository.WebsiteSettingsRepository;
import com.examthala.security.AuthenticatedUser;
import java.util.List;
import java.util.Locale;
import java.util.Set;
import java.util.regex.Pattern;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

/**
 * Manages route-level SEO metadata (with mandatory noindex and demo-indexing guards),
 * the 11 predefined advertisement placements (future AdSense disabled by default),
 * and approved singleton website settings.
 */
@Service
public class PlatformConfigService {

    public static final List<String> AD_PROHIBITED_ROUTE_PATTERNS = List.of(
            "/admin",
            "/admin/**",
            "/mock-tests/*/attempt",
            "/mock-tests/*/attempt/**"
    );

    private static final Pattern SAFE_CANONICAL_PATH_PATTERN = Pattern.compile("^/[A-Za-z0-9/_-]*$");
    private static final Pattern ATTEMPT_OR_RESULT_PATH = Pattern.compile("^/mock-tests/[^/]+/(attempt|results)(/.*)?$");
    private static final Set<String> NON_INDEXABLE_PAGE_IDS = Set.of(
            "admin-console", "mock-test-attempt", "mock-test-results", "search"
    );
    private static final Set<String> VALID_THEMES = Set.of("light", "dark", "system");

    private final SeoMetadataRepository seoRepository;
    private final AdvertisementPlacementRepository adPlacementRepository;
    private final WebsiteSettingsRepository websiteSettingsRepository;
    private final AppProperties appProperties;
    private final AuditLogService auditLogService;
    private final ContentQueryHelper queryHelper;

    public PlatformConfigService(
            SeoMetadataRepository seoRepository,
            AdvertisementPlacementRepository adPlacementRepository,
            WebsiteSettingsRepository websiteSettingsRepository,
            AppProperties appProperties,
            AuditLogService auditLogService,
            ContentQueryHelper queryHelper
    ) {
        this.seoRepository = seoRepository;
        this.adPlacementRepository = adPlacementRepository;
        this.websiteSettingsRepository = websiteSettingsRepository;
        this.appProperties = appProperties;
        this.auditLogService = auditLogService;
        this.queryHelper = queryHelper;
    }

    // ---------- SEO Management ----------

    @Transactional(readOnly = true)
    public List<SeoMetadataResponse> listSeoMetadata() {
        return seoRepository.findAllByOrderByPageIdAsc().stream()
                .map(this::toSeoResponse)
                .toList();
    }

    @Transactional(readOnly = true)
    public SeoMetadataResponse getSeoByPageId(String pageId) {
        String normalized = queryHelper.trimRequired(pageId, "pageId").toLowerCase(Locale.ROOT);
        SeoMetadata entity = seoRepository.findByPageId(normalized)
                .orElseThrow(() -> new ResourceNotFoundException("SEO configuration not found for page: " + normalized));
        return toSeoResponse(entity);
    }

    @Transactional
    public SeoMetadataResponse updateSeoMetadata(String id, UpdateSeoMetadataRequest request, AuthenticatedUser actor) {
        SeoMetadata entity = seoRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("SEO metadata record not found: " + id));

        String validatedPath = validateCanonicalPath(request.canonicalPath());
        boolean requestedIndexing = Boolean.TRUE.equals(request.allowIndexing());
        boolean mustBeNoIndex = isMandatoryNoindexRoute(entity, validatedPath);

        if (mustBeNoIndex && requestedIndexing) {
            throw new BadRequestException(
                    "Search engine indexing cannot be enabled for non-indexable route '" + entity.getPageId() + "'."
            );
        }

        entity.setMetaTitle(request.metaTitle().trim());
        entity.setMetaDescription(request.metaDescription().trim());
        entity.setCanonicalPath(validatedPath);
        entity.setOgTitle(blankToFallback(request.ogTitle(), request.metaTitle().trim()));
        entity.setOgDescription(blankToFallback(request.ogDescription(), request.metaDescription().trim()));
        entity.setAllowIndexing(!mustBeNoIndex && requestedIndexing);
        if (actor != null) {
            entity.setUpdatedByUserId(actor.getId());
        }

        SeoMetadata saved = seoRepository.saveAndFlush(entity);
        auditLogService.recordForActor(
                actor,
                "SEO_METADATA_UPDATED",
                "seo_metadata",
                saved.getId(),
                saved.getPageLabel(),
                "Updated SEO metadata for " + saved.getCanonicalPath()
                        + " (requested indexing=" + saved.isAllowIndexing()
                        + ", effective=" + isEffectiveIndexingAllowed(saved) + ")."
        );
        return toSeoResponse(saved);
    }

    public String validateCanonicalPath(String rawPath) {
        if (rawPath == null || rawPath.isBlank()) {
            throw new BadRequestException("Canonical path is required.");
        }
        String path = rawPath.trim();
        if (!path.startsWith("/")) {
            throw new BadRequestException("Canonical path must start with '/'.");
        }
        if (path.startsWith("//") || path.contains("://") || path.contains("\\") || path.contains("..")) {
            throw new BadRequestException("Canonical path must be a safe relative application path.");
        }
        if (!SAFE_CANONICAL_PATH_PATTERN.matcher(path).matches()) {
            throw new BadRequestException("Canonical path contains unsupported characters.");
        }
        if (path.length() > 1 && path.endsWith("/")) {
            path = path.substring(0, path.length() - 1);
        }
        return path;
    }

    // ---------- Advertisement Placements ----------

    @Transactional(readOnly = true)
    public List<AdvertisementPlacementResponse> listAdminAdPlacements() {
        return adPlacementRepository.findAllByOrderByPageGroupAscIdAsc().stream()
                .map(p -> toAdResponse(p, true))
                .toList();
    }

    @Transactional(readOnly = true)
    public PublicAdConfigResponse getPublicAdConfig() {
        boolean adsenseActive = isAdsenseActive();
        String publisherId = adsenseActive ? appProperties.ads().adsensePublisherId().trim() : null;
        boolean autoAdsActive = appProperties.ads() != null && appProperties.ads().effectiveAutoAdsActive();
        List<AdvertisementPlacementResponse> placements = adPlacementRepository.findAllByOrderByPageGroupAscIdAsc()
                .stream()
                .map(p -> toAdResponse(p, adsenseActive))
                .toList();
        return new PublicAdConfigResponse(
                adsenseActive,
                autoAdsActive,
                publisherId,
                AD_PROHIBITED_ROUTE_PATTERNS,
                placements
        );
    }

    @Transactional(readOnly = true)
    public AdvertisementPlacementResponse getPublicAdPlacement(String id) {
        AdvertisementPlacement placement = adPlacementRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Advertisement placement not found: " + id));
        return toAdResponse(placement, isAdsenseActive());
    }

    @Transactional
    public AdvertisementPlacementResponse updateAdPlacement(
            String id,
            UpdateAdPlacementRequest request,
            AuthenticatedUser actor
    ) {
        AdvertisementPlacement entity = adPlacementRepository.findById(id)
                .orElseThrow(() -> new ResourceNotFoundException("Advertisement placement not found: " + id));

        if (request.enabled() != null) {
            entity.setEnabled(request.enabled());
        }
        if (request.desktopEnabled() != null) {
            entity.setDesktopEnabled(request.desktopEnabled());
        }
        if (request.mobileEnabled() != null) {
            entity.setMobileEnabled(request.mobileEnabled());
        }
        if (request.sponsorLabel() != null) {
            String trimmedLabel = request.sponsorLabel().trim();
            entity.setSponsorLabel(trimmedLabel.isEmpty() ? "Advertisement" : trimmedLabel);
        }
        if (request.adsenseSlotCode() != null) {
            String slot = request.adsenseSlotCode().trim();
            entity.setAdsenseSlotCode(slot.isEmpty() ? null : slot);
        }
        if (actor != null) {
            entity.setUpdatedByUserId(actor.getId());
        }

        AdvertisementPlacement saved = adPlacementRepository.saveAndFlush(entity);
        auditLogService.recordForActor(
                actor,
                "AD_PLACEMENT_UPDATED",
                "advertisement_placement",
                saved.getId(),
                saved.getLabel(),
                "Updated placement '" + saved.getId() + "' (enabled=" + saved.isEnabled()
                        + ", desktop=" + saved.isDesktopEnabled()
                        + ", mobile=" + saved.isMobileEnabled() + ")."
        );
        return toAdResponse(saved, true);
    }

    // ---------- Website Settings ----------

    @Transactional(readOnly = true)
    public WebsiteSettingsResponse getWebsiteSettings() {
        WebsiteSettings settings = websiteSettingsRepository.findById(WebsiteSettings.SINGLETON_ID)
                .orElseThrow(() -> new ResourceNotFoundException("Global website settings record is not initialized."));
        return toSettingsResponse(settings);
    }

    @Transactional
    public WebsiteSettingsResponse updateWebsiteSettings(
            UpdateWebsiteSettingsRequest request,
            AuthenticatedUser actor
    ) {
        String theme = request.defaultTheme().trim().toLowerCase(Locale.ROOT);
        if (!VALID_THEMES.contains(theme)) {
            throw new BadRequestException("Default theme must be light, dark, or system.");
        }

        WebsiteSettings settings = websiteSettingsRepository.findById(WebsiteSettings.SINGLETON_ID)
                .orElseThrow(() -> new ResourceNotFoundException("Global website settings record is not initialized."));

        settings.setSiteName(request.siteName().trim());
        settings.setTagline(request.tagline().trim());
        settings.setTamilTagline(request.tamilTagline().trim());
        settings.setSupportEmail(request.supportEmail().trim().toLowerCase(Locale.ROOT));
        settings.setEditorialDeskEmail(request.editorialDeskEmail().trim().toLowerCase(Locale.ROOT));
        settings.setCityLocation(request.cityLocation().trim());
        settings.setDefaultTheme(theme);
        settings.setShowLatestNotificationStrip(Boolean.TRUE.equals(request.showLatestNotificationStrip()));
        settings.setShowDailyPracticeWidget(Boolean.TRUE.equals(request.showDailyPracticeWidget()));
        settings.setShowRoadmapSection(Boolean.TRUE.equals(request.showRoadmapSection()));
        settings.setMaintenanceNoticeEnabled(Boolean.TRUE.equals(request.maintenanceNoticeEnabled()));
        settings.setMaintenanceNoticeText(request.maintenanceNoticeText() != null ? request.maintenanceNoticeText().trim() : "");
        if (actor != null) {
            settings.setUpdatedByUserId(actor.getId());
        }

        WebsiteSettings saved = websiteSettingsRepository.saveAndFlush(settings);
        auditLogService.recordForActor(
                actor,
                "WEBSITE_SETTINGS_UPDATED",
                "website_settings",
                String.valueOf(WebsiteSettings.SINGLETON_ID),
                saved.getSiteName(),
                "Updated global website settings (theme=" + saved.getDefaultTheme()
                        + ", maintenance=" + saved.isMaintenanceNoticeEnabled() + ")."
        );
        return toSettingsResponse(saved);
    }

    // ---------- Aggregated Public Bootstrap ----------

    @Transactional(readOnly = true)
    public PublicBootstrapResponse getPublicBootstrap() {
        return new PublicBootstrapResponse(
                getWebsiteSettings(),
                getPublicAdConfig(),
                listSeoMetadata()
        );
    }

    // ---------- Helpers ----------

    private boolean isMandatoryNoindexRoute(SeoMetadata entity, String canonicalPath) {
        if (entity.isMandatoryNoindex()) {
            return true;
        }
        String pageId = entity.getPageId() != null ? entity.getPageId().toLowerCase(Locale.ROOT) : "";
        if (NON_INDEXABLE_PAGE_IDS.contains(pageId) || pageId.startsWith("admin-")) {
            return true;
        }
        if (canonicalPath != null && (canonicalPath.equals("/admin") || canonicalPath.startsWith("/admin/"))) {
            return true;
        }
        if (canonicalPath != null && ATTEMPT_OR_RESULT_PATH.matcher(canonicalPath).matches()) {
            return true;
        }
        return false;
    }

    private boolean isEffectiveIndexingAllowed(SeoMetadata entity) {
        boolean prodEnabled = appProperties.seo() != null && appProperties.seo().effectiveProductionIndexingEnabled();
        return prodEnabled && !entity.isMandatoryNoindex() && entity.isAllowIndexing();
    }

    private boolean isAdsenseActive() {
        return appProperties.ads() != null && appProperties.ads().effectiveAdsenseActive();
    }

    private SeoMetadataResponse toSeoResponse(SeoMetadata e) {
        boolean effective = isEffectiveIndexingAllowed(e);
        return new SeoMetadataResponse(
                e.getId(),
                e.getPageId(),
                e.getSlug(),
                e.getPageLabel(),
                e.getMetaTitle(),
                e.getMetaDescription(),
                e.getCanonicalPath(),
                e.getOgTitle(),
                e.getOgDescription(),
                e.isAllowIndexing(),
                e.isMandatoryNoindex(),
                effective,
                effective ? "index, follow" : "noindex, nofollow",
                e.getUpdatedAt()
        );
    }

    private AdvertisementPlacementResponse toAdResponse(AdvertisementPlacement p, boolean includeSlotCode) {
        return new AdvertisementPlacementResponse(
                p.getId(),
                p.getLabel(),
                p.getPageGroup(),
                p.getFormatLabel(),
                p.isEnabled(),
                p.isDesktopEnabled(),
                p.isMobileEnabled(),
                p.getSponsorLabel(),
                includeSlotCode ? p.getAdsenseSlotCode() : null,
                p.getUpdatedAt()
        );
    }

    private WebsiteSettingsResponse toSettingsResponse(WebsiteSettings s) {
        return new WebsiteSettingsResponse(
                s.getSiteName(),
                s.getTagline(),
                s.getTamilTagline(),
                s.getSupportEmail(),
                s.getEditorialDeskEmail(),
                s.getCityLocation(),
                s.getDefaultTheme(),
                s.isShowLatestNotificationStrip(),
                s.isShowDailyPracticeWidget(),
                s.isShowRoadmapSection(),
                s.isMaintenanceNoticeEnabled(),
                s.getMaintenanceNoticeText(),
                s.getUpdatedAt()
        );
    }

    private String blankToFallback(String raw, String fallback) {
        return raw == null || raw.isBlank() ? fallback : raw.trim();
    }
}
