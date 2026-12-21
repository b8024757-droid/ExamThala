package com.examthala.service;

import static org.assertj.core.api.Assertions.assertThat;
import static org.assertj.core.api.Assertions.assertThatThrownBy;
import static org.mockito.ArgumentMatchers.any;
import static org.mockito.ArgumentMatchers.eq;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

import com.examthala.config.AppProperties;
import com.examthala.dto.platform.PublicAdConfigResponse;
import com.examthala.dto.platform.SeoMetadataResponse;
import com.examthala.dto.platform.UpdateSeoMetadataRequest;
import com.examthala.dto.platform.UpdateWebsiteSettingsRequest;
import com.examthala.dto.platform.WebsiteSettingsResponse;
import com.examthala.entity.AdvertisementPlacement;
import com.examthala.entity.SeoMetadata;
import com.examthala.entity.WebsiteSettings;
import com.examthala.exception.BadRequestException;
import com.examthala.repository.AdvertisementPlacementRepository;
import com.examthala.repository.SeoMetadataRepository;
import com.examthala.repository.WebsiteSettingsRepository;
import com.examthala.security.AuthenticatedUser;
import java.time.Instant;
import java.util.List;
import java.util.Optional;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;

class PlatformConfigServiceTest {

    private SeoMetadataRepository seoRepository;
    private AdvertisementPlacementRepository adPlacementRepository;
    private WebsiteSettingsRepository websiteSettingsRepository;
    private AuditLogService auditLogService;
    private ContentQueryHelper queryHelper;
    private AuthenticatedUser superAdmin;

    @BeforeEach
    void setUp() {
        seoRepository = mock(SeoMetadataRepository.class);
        adPlacementRepository = mock(AdvertisementPlacementRepository.class);
        websiteSettingsRepository = mock(WebsiteSettingsRepository.class);
        auditLogService = mock(AuditLogService.class);
        queryHelper = new ContentQueryHelper();
        superAdmin = new AuthenticatedUser(
                "u-admin", "admin@examthala.example", "Super Admin", 0,
                "SUPER_ADMIN", "Super Admin",
                List.of("SUPER_ADMIN"),
                List.of("seo:write", "ads:write", "settings:write")
        );
    }

    private PlatformConfigService serviceWith(AppProperties.SeoProperties seo, AppProperties.AdsProperties ads) {
        AppProperties props = new AppProperties(
                "ExamThala", "1.0", null, null, seo, ads, null, null
        );
        return new PlatformConfigService(
                seoRepository, adPlacementRepository, websiteSettingsRepository,
                props, auditLogService, queryHelper
        );
    }

    @Test
    void validatesAndRejectsUnsafeCanonicalPaths() {
        PlatformConfigService service = serviceWith(
                new AppProperties.SeoProperties(false),
                new AppProperties.AdsProperties(false, "", false)
        );

        assertThat(service.validateCanonicalPath("/exams/")).isEqualTo("/exams");
        assertThat(service.validateCanonicalPath("/")).isEqualTo("/");
        assertThatThrownBy(() -> service.validateCanonicalPath("//evil.example/path"))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.validateCanonicalPath("https://evil.example/path"))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.validateCanonicalPath("/exams/../admin"))
                .isInstanceOf(BadRequestException.class);
        assertThatThrownBy(() -> service.validateCanonicalPath("/exams?redirect=https://evil.example"))
                .isInstanceOf(BadRequestException.class);
    }

    @Test
    void blocksIndexingOnMandatoryNoindexRoutes() {
        SeoMetadata adminSeo = new SeoMetadata();
        adminSeo.setId("seo-admin");
        adminSeo.setPageId("admin-console");
        adminSeo.setSlug("/admin");
        adminSeo.setPageLabel("Admin Console");
        adminSeo.setMetaTitle("Admin");
        adminSeo.setMetaDescription("Internal admin console metadata.");
        adminSeo.setCanonicalPath("/admin");
        adminSeo.setAllowIndexing(false);
        adminSeo.setMandatoryNoindex(true);
        when(seoRepository.findById("seo-admin")).thenReturn(Optional.of(adminSeo));

        PlatformConfigService service = serviceWith(
                new AppProperties.SeoProperties(true),
                new AppProperties.AdsProperties(false, "", false)
        );

        assertThatThrownBy(() -> service.updateSeoMetadata(
                "seo-admin",
                new UpdateSeoMetadataRequest(
                        "Admin Console",
                        "Internal admin console metadata.",
                        "/admin",
                        "Admin Console",
                        "Internal admin console metadata.",
                        true
                ),
                superAdmin
        )).isInstanceOf(BadRequestException.class)
                .hasMessageContaining("non-indexable");
    }

    @Test
    void keepsEffectiveIndexingFalseWhileProductionFlagDisabled() {
        SeoMetadata homeSeo = new SeoMetadata();
        homeSeo.setId("seo-home");
        homeSeo.setPageId("home");
        homeSeo.setSlug("/");
        homeSeo.setPageLabel("Homepage");
        homeSeo.setMetaTitle("ExamThala");
        homeSeo.setMetaDescription("Bilingual government exam portal.");
        homeSeo.setCanonicalPath("/");
        homeSeo.setOgTitle("ExamThala");
        homeSeo.setOgDescription("Bilingual government exam portal.");
        homeSeo.setAllowIndexing(false);
        homeSeo.setMandatoryNoindex(false);
        homeSeo.setUpdatedAt(Instant.now());

        when(seoRepository.findById("seo-home")).thenReturn(Optional.of(homeSeo));
        when(seoRepository.saveAndFlush(any(SeoMetadata.class))).thenAnswer(inv -> inv.getArgument(0));

        PlatformConfigService demoService = serviceWith(
                new AppProperties.SeoProperties(false),
                new AppProperties.AdsProperties(false, "", false)
        );

        SeoMetadataResponse response = demoService.updateSeoMetadata(
                "seo-home",
                new UpdateSeoMetadataRequest(
                        "ExamThala Home",
                        "Official bilingual exam preparation portal.",
                        "/",
                        "ExamThala Home",
                        "Official bilingual exam preparation portal.",
                        true
                ),
                superAdmin
        );

        assertThat(response.allowIndexing()).isTrue();
        assertThat(response.effectiveAllowIndexing()).isFalse();
        assertThat(response.robotsDirective()).isEqualTo("noindex, nofollow");
        verify(auditLogService).recordForActor(
                eq(superAdmin), eq("SEO_METADATA_UPDATED"), eq("seo_metadata"),
                eq("seo-home"), any(), any()
        );
    }

    @Test
    void hidesPublisherIdAndSlotCodesWhenAdsenseDisabledOrInvalid() {
        AdvertisementPlacement p = new AdvertisementPlacement();
        p.setId("home-banner");
        p.setLabel("Home Banner");
        p.setPageGroup("Homepage");
        p.setFormatLabel("Horizontal Banner");
        p.setEnabled(true);
        p.setDesktopEnabled(true);
        p.setMobileEnabled(true);
        p.setSponsorLabel("Advertisement");
        p.setAdsenseSlotCode("1234567890");
        when(adPlacementRepository.findAllByOrderByPageGroupAscIdAsc()).thenReturn(List.of(p));

        PlatformConfigService invalidIdService = serviceWith(
                new AppProperties.SeoProperties(false),
                new AppProperties.AdsProperties(true, "ca-pub-invalid", true)
        );
        PublicAdConfigResponse inactiveConfig = invalidIdService.getPublicAdConfig();
        assertThat(inactiveConfig.adsenseActive()).isFalse();
        assertThat(inactiveConfig.adsenseAutoAdsActive()).isFalse();
        assertThat(inactiveConfig.adsensePublisherId()).isNull();
        assertThat(inactiveConfig.placements().get(0).adsenseSlotCode()).isNull();
        assertThat(inactiveConfig.prohibitedRoutePatterns()).contains("/admin/**", "/mock-tests/*/attempt/**");

        PlatformConfigService activeService = serviceWith(
                new AppProperties.SeoProperties(false),
                new AppProperties.AdsProperties(true, "ca-pub-1234567890123456", false)
        );
        PublicAdConfigResponse activeConfig = activeService.getPublicAdConfig();
        assertThat(activeConfig.adsenseActive()).isTrue();
        assertThat(activeConfig.adsenseAutoAdsActive()).isFalse();
        assertThat(activeConfig.adsensePublisherId()).isEqualTo("ca-pub-1234567890123456");
        assertThat(activeConfig.placements().get(0).adsenseSlotCode()).isEqualTo("1234567890");
    }

    @Test
    void updatesSingletonWebsiteSettingsAndRecordsAuditLog() {
        WebsiteSettings existing = new WebsiteSettings();
        existing.setId(WebsiteSettings.SINGLETON_ID);
        existing.setSiteName("ExamThala");
        when(websiteSettingsRepository.findById(WebsiteSettings.SINGLETON_ID)).thenReturn(Optional.of(existing));
        when(websiteSettingsRepository.saveAndFlush(any(WebsiteSettings.class))).thenAnswer(inv -> inv.getArgument(0));

        PlatformConfigService service = serviceWith(
                new AppProperties.SeoProperties(false),
                new AppProperties.AdsProperties(false, "", false)
        );

        WebsiteSettingsResponse updated = service.updateWebsiteSettings(
                new UpdateWebsiteSettingsRequest(
                        "ExamThala",
                        "Structured preparation for government exams",
                        "அரசுப் போட்டித் தேர்வுகளுக்கான கட்டமைக்கப்பட்ட தயாரிப்புத் தளம்",
                        "support@examthala.example",
                        "editorial@examthala.example",
                        "Chennai, Tamil Nadu",
                        "light",
                        true,
                        true,
                        true,
                        false,
                        ""
                ),
                superAdmin
        );

        assertThat(updated.tamilTagline()).contains("அரசுப் போட்டித் தேர்வு");
        assertThat(updated.defaultTheme()).isEqualTo("light");
        verify(auditLogService).recordForActor(
                eq(superAdmin), eq("WEBSITE_SETTINGS_UPDATED"), eq("website_settings"),
                eq("1"), eq("ExamThala"), any()
        );
    }
}
