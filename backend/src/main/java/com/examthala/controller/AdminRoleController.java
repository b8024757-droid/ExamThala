package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.AdminRoleResponse;
import com.examthala.dto.PermissionResponse;
import com.examthala.dto.UpdateRolePermissionsRequest;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.StaffRbacService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PutMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin")
@Tag(name = "Admin Roles & Permissions", description = "RBAC role definitions, permission catalog, and role-permission updates.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminRoleController {

    private final StaffRbacService staffRbacService;

    public AdminRoleController(StaffRbacService staffRbacService) {
        this.staffRbacService = staffRbacService;
    }

    @GetMapping("/roles")
    @PreAuthorize("hasAuthority('users:manage')")
    @Operation(summary = "List RBAC roles with assigned permission codes")
    public ResponseEntity<List<AdminRoleResponse>> listRoles() {
        return ResponseEntity.ok(staffRbacService.listRoles());
    }

    @GetMapping("/permissions")
    @PreAuthorize("hasAuthority('users:manage')")
    @Operation(summary = "List all available RBAC permissions")
    public ResponseEntity<List<PermissionResponse>> listPermissions() {
        return ResponseEntity.ok(staffRbacService.listPermissions());
    }

    @PutMapping("/roles/{id}/permissions")
    @PreAuthorize("hasRole('SUPER_ADMIN') and hasAuthority('users:manage')")
    @Operation(
            summary = "Replace permission assignments for a role",
            description = "Super Admin only. Prevents removing users:manage from SUPER_ADMIN and invalidates sessions of all users holding the modified role.")
    public ResponseEntity<AdminRoleResponse> updateRolePermissions(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable("id") String id,
            @Valid @RequestBody UpdateRolePermissionsRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(staffRbacService.updateRolePermissions(actor, id, request, httpRequest));
    }
}
