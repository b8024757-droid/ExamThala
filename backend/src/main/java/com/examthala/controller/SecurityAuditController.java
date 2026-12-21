package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.PagedResponse;
import com.examthala.dto.SecurityAuditEventResponse;
import com.examthala.service.StaffRbacService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RequestParam;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/security-events")
@PreAuthorize("hasAuthority('audit_logs:read')")
@Tag(name = "Security Audit Events", description = "Read-only paginated access to append-only authentication and RBAC security audit events.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class SecurityAuditController {

    private final StaffRbacService staffRbacService;

    public SecurityAuditController(StaffRbacService staffRbacService) {
        this.staffRbacService = staffRbacService;
    }

    @GetMapping
    @Operation(summary = "List security audit events")
    public ResponseEntity<PagedResponse<SecurityAuditEventResponse>> listSecurityEvents(
            @RequestParam(value = "eventType", required = false) String eventType,
            @RequestParam(value = "page", defaultValue = "0") int page,
            @RequestParam(value = "size", defaultValue = "25") int size
    ) {
        return ResponseEntity.ok(staffRbacService.listSecurityEvents(eventType, page, size));
    }
}
