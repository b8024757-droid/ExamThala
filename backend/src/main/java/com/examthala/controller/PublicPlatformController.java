package com.examthala.controller;

import com.examthala.dto.platform.AdvertisementPlacementResponse;
import com.examthala.dto.platform.ContactEnquirySubmittedResponse;
import com.examthala.dto.platform.PublicAdConfigResponse;
import com.examthala.dto.platform.PublicBootstrapResponse;
import com.examthala.dto.platform.SeoMetadataResponse;
import com.examthala.dto.platform.StudyResourceFileResponse;
import com.examthala.dto.platform.SubmitContactEnquiryRequest;
import com.examthala.dto.platform.WebsiteSettingsResponse;
import com.examthala.security.RequestMetadataUtil;
import com.examthala.service.ContactEnquiryService;
import com.examthala.service.PlatformConfigService;
import com.examthala.service.StudyResourceFileService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import java.util.Locale;
import org.springframework.core.io.InputStreamResource;
import org.springframework.http.HttpHeaders;
import org.springframework.http.HttpStatus;
import org.springframework.http.MediaType;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

/**
 * Public read-only platform configuration (SEO, ad placements, approved website settings),
 * rate-limited contact enquiry submission, and published-only study resource PDF downloads.
 */
@RestController
@RequestMapping("/api/v1/public")
@Tag(name = "Public Platform Config & Enquiries", description = "Public SEO metadata, ad placement config, website settings, contact enquiries, and published study resource file downloads.")
public class PublicPlatformController {

    private final PlatformConfigService platformConfigService;
    private final ContactEnquiryService contactEnquiryService;
    private final StudyResourceFileService studyResourceFileService;

    public PublicPlatformController(
            PlatformConfigService platformConfigService,
            ContactEnquiryService contactEnquiryService,
            StudyResourceFileService studyResourceFileService
    ) {
        this.platformConfigService = platformConfigService;
        this.contactEnquiryService = contactEnquiryService;
        this.studyResourceFileService = studyResourceFileService;
    }

    @GetMapping("/bootstrap")
    @Operation(summary = "Get combined public website settings, SEO metadata, and ad configuration")
    public PublicBootstrapResponse getBootstrap() {
        return platformConfigService.getPublicBootstrap();
    }

    @GetMapping("/seo")
    @Operation(summary = "List public SEO metadata configurations")
    public List<SeoMetadataResponse> listSeoMetadata() {
        return platformConfigService.listSeoMetadata();
    }

    @GetMapping("/seo/{pageId}")
    @Operation(summary = "Get public SEO metadata configuration for a page ID")
    public SeoMetadataResponse getSeoByPageId(@PathVariable String pageId) {
        return platformConfigService.getSeoByPageId(pageId);
    }

    @GetMapping("/ad-placements")
    @Operation(summary = "Get public advertisement placements and disabled-by-default AdSense readiness state")
    public PublicAdConfigResponse getAdPlacements() {
        return platformConfigService.getPublicAdConfig();
    }

    @GetMapping("/ad-placements/{id}")
    @Operation(summary = "Get a single public advertisement placement by placement ID")
    public AdvertisementPlacementResponse getAdPlacement(@PathVariable String id) {
        return platformConfigService.getPublicAdPlacement(id);
    }

    @GetMapping("/settings")
    @Operation(summary = "Get approved public website settings (no secrets or environment values)")
    public WebsiteSettingsResponse getWebsiteSettings() {
        return platformConfigService.getWebsiteSettings();
    }

    @PostMapping("/contact-enquiries")
    @Operation(summary = "Submit a validated, rate-limited public contact enquiry")
    public ResponseEntity<ContactEnquirySubmittedResponse> submitContactEnquiry(
            @Valid @RequestBody SubmitContactEnquiryRequest request,
            HttpServletRequest httpRequest
    ) {
        String clientIp = RequestMetadataUtil.extractIpAddress(httpRequest);
        return ResponseEntity.status(HttpStatus.CREATED)
                .body(contactEnquiryService.submitEnquiry(request, clientIp));
    }

    @GetMapping("/study-resources/{slug}/file/metadata")
    @Operation(summary = "Get attached PDF metadata for a published study resource (published parent chain required)")
    public StudyResourceFileResponse getPublicStudyResourceFileMetadata(@PathVariable String slug) {
        return studyResourceFileService.getPublicFileMetadataBySlug(slug);
    }

    @GetMapping("/study-resources/{slug}/file")
    @Operation(summary = "Download the attached PDF for a published study resource (published parent chain required)")
    public ResponseEntity<InputStreamResource> downloadPublicStudyResourceFile(@PathVariable String slug) {
        StudyResourceFileService.FileDownloadPayload payload = studyResourceFileService.openPublicDownloadBySlug(slug);
        String safeName = sanitizeAttachmentName(payload.fileName());
        return ResponseEntity.ok()
                .contentType(MediaType.APPLICATION_PDF)
                .contentLength(payload.contentLength())
                .header(HttpHeaders.CONTENT_DISPOSITION, "attachment; filename=\"" + safeName + "\"")
                .header("X-Content-Type-Options", "nosniff")
                .header(HttpHeaders.CACHE_CONTROL, "no-store")
                .body(new InputStreamResource(payload.stream()));
    }

    private String sanitizeAttachmentName(String raw) {
        if (raw == null || raw.isBlank()) {
            return "study-resource.pdf";
        }
        String cleaned = raw.replaceAll("[^A-Za-z0-9._-]", "_");
        if (cleaned.isBlank() || ".".equals(cleaned) || "..".equals(cleaned)) {
            return "study-resource.pdf";
        }
        if (!cleaned.toLowerCase(Locale.ROOT).endsWith(".pdf")) {
            cleaned = cleaned + ".pdf";
        }
        return cleaned.length() > 120 ? cleaned.substring(cleaned.length() - 120) : cleaned;
    }
}
