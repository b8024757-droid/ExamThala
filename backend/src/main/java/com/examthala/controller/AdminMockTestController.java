package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.cbt.MockTestAnalyticsResponse;
import com.examthala.dto.cbt.MockTestRequest;
import com.examthala.dto.cbt.MockTestResponse;
import com.examthala.dto.cbt.MockTestValidationReportResponse;
import com.examthala.dto.cbt.TestVersionResponse;
import com.examthala.service.MockTestAnalyticsService;
import com.examthala.service.MockTestManagementService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.http.HttpStatus;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.ResponseStatus;
import org.springframework.web.bind.annotation.RestController;

/**
 * Administrative mock test management, versioning, validation, publication, and analytics controller.
 * Review/draft/validation/analytics endpoints require mock_tests:review.
 * Revision creation, publishing, and archiving require mock_tests:publish.
 */
@RestController
@RequestMapping("/api/v1/admin/mock-tests")
@Tag(name = "Admin Mock Tests", description = "Mock test creation wizard, versioning, immutable publication snapshots, and analytics.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('mock_tests:review')")
public class AdminMockTestController {

    private final MockTestManagementService mockTestService;
    private final MockTestAnalyticsService analyticsService;

    public AdminMockTestController(
            MockTestManagementService mockTestService,
            MockTestAnalyticsService analyticsService
    ) {
        this.mockTestService = mockTestService;
        this.analyticsService = analyticsService;
    }

    @GetMapping
    @Operation(summary = "Search, filter, sort, and paginate mock tests")
    public PagedResponse<MockTestResponse> listMockTests(
            @RequestParam(required = false) String examinationId,
            @RequestParam(required = false) String testType,
            @RequestParam(required = false) String difficulty,
            @RequestParam(required = false) String language,
            @RequestParam(required = false) String editorialStatus,
            @RequestParam(required = false) Boolean featured,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "updatedAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return mockTestService.listMockTests(
                examinationId,
                testType,
                difficulty,
                language,
                editorialStatus,
                featured,
                q,
                page,
                size,
                sortBy,
                sortDir
        );
    }

    @GetMapping("/analytics")
    @Operation(summary = "Retrieve real database-backed CBT attempt and performance analytics")
    public MockTestAnalyticsResponse getAnalytics(
            @RequestParam(required = false) String mockTestId,
            @RequestParam(required = false) String versionId
    ) {
        return analyticsService.getAnalytics(mockTestId, versionId);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve mock test details with all versions")
    public MockTestResponse getMockTest(@PathVariable String id) {
        return mockTestService.getMockTest(id);
    }

    @PostMapping
    @ResponseStatus(HttpStatus.CREATED)
    @Operation(summary = "Create a new mock test with initial draft version v1.0")
    public MockTestResponse createMockTest(@Valid @RequestBody MockTestRequest request) {
        return mockTestService.createMockTest(request);
    }

    @PutMapping("/{id}")
    @Operation(summary = "Update mock test metadata and unlocked draft version settings/sections")
    public MockTestResponse updateMockTest(
            @PathVariable String id,
            @Valid @RequestBody MockTestRequest request
    ) {
        return mockTestService.updateMockTest(id, request);
    }

    @PostMapping("/{id}/submit-review")
    @Operation(summary = "Submit a draft mock test for editorial review")
    public MockTestResponse submitForReview(@PathVariable String id) {
        return mockTestService.submitForReview(id);
    }

    @GetMapping("/{id}/versions/{versionId}/validation")
    @Operation(summary = "Run authoritative pre-publication validation report on a mock test version")
    public MockTestValidationReportResponse getValidationReport(
            @PathVariable String id,
            @PathVariable String versionId
    ) {
        return mockTestService.getValidationReport(id, versionId);
    }

    @PostMapping("/{id}/revisions")
    @ResponseStatus(HttpStatus.CREATED)
    @PreAuthorize("hasAuthority('mock_tests:publish')")
    @Operation(summary = "Create a new unlocked draft revision preserving locked/published versions")
    public TestVersionResponse createRevision(
            @PathVariable String id,
            @RequestParam(defaultValue = "false") boolean major
    ) {
        return mockTestService.createRevision(id, major);
    }

    @PostMapping("/{id}/versions/{versionId}/publish")
    @PreAuthorize("hasAuthority('mock_tests:publish')")
    @Operation(summary = "Validate strictly, snapshot questions/options immutably, and publish a test version")
    public MockTestResponse publishVersion(
            @PathVariable String id,
            @PathVariable String versionId
    ) {
        return mockTestService.publishVersion(id, versionId);
    }

    @PostMapping("/{id}/archive")
    @PreAuthorize("hasAuthority('mock_tests:publish')")
    @Operation(summary = "Archive a mock test while preserving historical attempts and results")
    public MockTestResponse archiveMockTest(@PathVariable String id) {
        return mockTestService.archiveMockTest(id);
    }
}
