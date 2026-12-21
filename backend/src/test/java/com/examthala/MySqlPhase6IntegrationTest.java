package com.examthala;

import static org.assertj.core.api.Assertions.assertThat;

import com.examthala.entity.AdvertisementPlacement;
import com.examthala.entity.ContactEnquiry;
import com.examthala.entity.SeoMetadata;
import com.examthala.entity.WebsiteSettings;
import com.examthala.repository.AdvertisementPlacementRepository;
import com.examthala.repository.ContactEnquiryRepository;
import com.examthala.repository.SeoMetadataRepository;
import com.examthala.repository.WebsiteSettingsRepository;
import java.util.List;
import org.junit.jupiter.api.Test;
import org.junit.jupiter.api.condition.EnabledIfEnvironmentVariable;
import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.boot.test.context.SpringBootTest;
import org.springframework.test.context.ActiveProfiles;
import org.springframework.transaction.annotation.Transactional;

/**
 * Conditional integration test requiring a live MySQL 8.0+ database
 * with Flyway V1–V9 migrations applied.
 *
 * Execute locally with:
 *   RUN_MYSQL_INTEGRATION_TESTS=true ./mvnw test -Dtest=MySqlPhase6IntegrationTest
 */
@SpringBootTest
@ActiveProfiles("dev")
@Transactional
@EnabledIfEnvironmentVariable(named = "RUN_MYSQL_INTEGRATION_TESTS", matches = "true")
class MySqlPhase6IntegrationTest {

    private static final List<String> EXPECTED_AD_IDS = List.of(
            "home-banner",
            "exam-directory-inline",
            "exam-details-sidebar",
            "notifications-inline",
            "study-resources-inline",
            "resource-details-sidebar",
            "current-affairs-inline",
            "article-inline",
            "mock-directory-inline",
            "mock-instructions-banner",
            "mock-results-inline"
    );

    @Autowired private SeoMetadataRepository seoRepository;
    @Autowired private AdvertisementPlacementRepository adPlacementRepository;
    @Autowired private WebsiteSettingsRepository websiteSettingsRepository;
    @Autowired private ContactEnquiryRepository contactEnquiryRepository;

    @Test
    void verifiesV9StructuralSeedsAndSafetyDefaults() {
        List<SeoMetadata> seoRows = seoRepository.findAllByOrderByPageIdAsc();
        assertThat(seoRows).hasSize(8);
        assertThat(seoRows).allMatch(row -> !row.isAllowIndexing());
        assertThat(seoRows)
                .filteredOn(row -> List.of("admin-console", "mock-test-attempt", "mock-test-results", "search")
                        .contains(row.getPageId()))
                .allMatch(SeoMetadata::isMandatoryNoindex);

        List<AdvertisementPlacement> placements = adPlacementRepository.findAllByOrderByPageGroupAscIdAsc();
        assertThat(placements).hasSize(11);
        assertThat(placements).extracting(AdvertisementPlacement::getId)
                .containsExactlyInAnyOrderElementsOf(EXPECTED_AD_IDS);
        assertThat(placements).allMatch(p -> p.getAdsenseSlotCode() == null);

        WebsiteSettings settings = websiteSettingsRepository.findById(WebsiteSettings.SINGLETON_ID).orElseThrow();
        assertThat(settings.getSiteName()).isEqualTo("ExamThala");
    }

    @Test
    void persistsTamilUtf8TaglineAndContactEnquiry() {
        WebsiteSettings settings = websiteSettingsRepository.findById(WebsiteSettings.SINGLETON_ID).orElseThrow();
        String tamil = "அரசுப் போட்டித் தேர்வுகளுக்கான ஒருங்கிணைந்த தயாரிப்புத் தளம்";
        settings.setTamilTagline(tamil);
        websiteSettingsRepository.saveAndFlush(settings);
        assertThat(websiteSettingsRepository.findById(WebsiteSettings.SINGLETON_ID).orElseThrow().getTamilTagline())
                .isEqualTo(tamil);

        ContactEnquiry enquiry = new ContactEnquiry();
        enquiry.setFullName("Kavitha Murugan");
        enquiry.setEmail("kavitha@example.com");
        enquiry.setTopic("General Enquiry");
        enquiry.setMessage("தமிழ் வழியில் பாடத்திட்டக் குறிப்புகள் எப்போது சேர்க்கப்படும்?");
        enquiry.setStatus("new");
        enquiry.setEmailDeliveryStatus("not_configured");
        ContactEnquiry saved = contactEnquiryRepository.saveAndFlush(enquiry);
        assertThat(contactEnquiryRepository.findById(saved.getId()).orElseThrow().getMessage())
                .contains("தமிழ்");
    }
}
