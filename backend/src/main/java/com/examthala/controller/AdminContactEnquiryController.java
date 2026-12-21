package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.platform.ContactEnquiryResponse;
import com.examthala.dto.platform.UpdateContactEnquiryStatusRequest;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.ContactEnquiryService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.validation.Valid;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/contact-enquiries")
@Tag(name = "Admin Contact Enquiries", description = "Authorized triage and status management for public contact enquiries.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
@PreAuthorize("hasAuthority('settings:write')")
public class AdminContactEnquiryController {

    private final ContactEnquiryService enquiryService;

    public AdminContactEnquiryController(ContactEnquiryService enquiryService) {
        this.enquiryService = enquiryService;
    }

    @GetMapping
    @Operation(summary = "Search, filter, sort, and paginate submitted contact enquiries")
    public PagedResponse<ContactEnquiryResponse> listEnquiries(
            @RequestParam(required = false) String status,
            @RequestParam(required = false) String topic,
            @RequestParam(required = false) String q,
            @RequestParam(defaultValue = "0") int page,
            @RequestParam(defaultValue = "20") int size,
            @RequestParam(defaultValue = "createdAt") String sortBy,
            @RequestParam(defaultValue = "desc") String sortDir
    ) {
        return enquiryService.listEnquiries(status, topic, q, page, size, sortBy, sortDir);
    }

    @GetMapping("/{id}")
    @Operation(summary = "Retrieve a single contact enquiry by ID")
    public ContactEnquiryResponse getEnquiry(@PathVariable String id) {
        return enquiryService.getEnquiry(id);
    }

    @PatchMapping("/{id}/status")
    @Operation(summary = "Update enquiry triage status and optional internal note")
    public ContactEnquiryResponse updateStatus(
            @PathVariable String id,
            @Valid @RequestBody UpdateContactEnquiryStatusRequest request,
            @AuthenticationPrincipal AuthenticatedUser actor
    ) {
        return enquiryService.updateStatus(id, request, actor);
    }
}
