package com.examthala.controller;

import com.examthala.config.OpenApiConfig;
import com.examthala.dto.AdminUserResponse;
import com.examthala.dto.InviteStaffRequest;
import com.examthala.dto.InviteStaffResponse;
import com.examthala.dto.UpdateUserRoleRequest;
import com.examthala.dto.UpdateUserStatusRequest;
import com.examthala.security.AuthenticatedUser;
import com.examthala.service.StaffRbacService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.security.SecurityRequirement;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import java.util.List;
import org.springframework.http.HttpStatus;
import org.springframework.http.ResponseEntity;
import org.springframework.security.access.prepost.PreAuthorize;
import org.springframework.security.core.annotation.AuthenticationPrincipal;
import org.springframework.web.bind.annotation.GetMapping;
import org.springframework.web.bind.annotation.PatchMapping;
import org.springframework.web.bind.annotation.PathVariable;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/admin/users")
@PreAuthorize("hasAuthority('users:manage')")
@Tag(name = "Admin Staff Management", description = "Staff directory, invitations, role reassignment, and status lifecycle.")
@SecurityRequirement(name = OpenApiConfig.BEARER_SCHEME_NAME)
public class AdminUserController {

    private final StaffRbacService staffRbacService;

    public AdminUserController(StaffRbacService staffRbacService) {
        this.staffRbacService = staffRbacService;
    }

    @GetMapping
    @Operation(summary = "List staff members")
    public ResponseEntity<List<AdminUserResponse>> listStaff() {
        return ResponseEntity.ok(staffRbacService.listStaff());
    }

    @GetMapping("/{id}")
    @Operation(summary = "Get staff member details")
    public ResponseEntity<AdminUserResponse> getStaff(@PathVariable("id") String id) {
        return ResponseEntity.ok(staffRbacService.getStaff(id));
    }

    @PostMapping("/invite")
    @Operation(
            summary = "Invite a new staff member (MANUAL_OUT_OF_BAND)",
            description = "Creates an invited staff account and a single-use hashed invitation token. Email delivery is not configured in Phase 2; the token is returned once for secure manual delivery.")
    public ResponseEntity<InviteStaffResponse> inviteStaff(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @Valid @RequestBody InviteStaffRequest request,
            HttpServletRequest httpRequest
    ) {
        InviteStaffResponse response = staffRbacService.inviteStaff(actor, request, httpRequest);
        return ResponseEntity.status(HttpStatus.CREATED).body(response);
    }

    @PostMapping("/{id}/invitations/revoke")
    @Operation(summary = "Revoke pending invitations for a staff member")
    public ResponseEntity<Void> revokeInvitations(
            @PathVariable("id") String id,
            HttpServletRequest httpRequest
    ) {
        staffRbacService.revokePendingInvitations(id, httpRequest);
        return ResponseEntity.noContent().build();
    }

    @PatchMapping("/{id}/role")
    @Operation(
            summary = "Update a staff member's assigned role",
            description = "Enforces anti-privilege-escalation and last-active Super Admin protection, and invalidates active sessions.")
    public ResponseEntity<AdminUserResponse> updateRole(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable("id") String id,
            @Valid @RequestBody UpdateUserRoleRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(staffRbacService.updateUserRole(actor, id, request, httpRequest));
    }

    @PatchMapping("/{id}/status")
    @Operation(
            summary = "Suspend or reactivate a staff member",
            description = "Blocks self-suspension and suspending the last active Super Admin. Suspending invalidates active sessions immediately.")
    public ResponseEntity<AdminUserResponse> updateStatus(
            @AuthenticationPrincipal AuthenticatedUser actor,
            @PathVariable("id") String id,
            @Valid @RequestBody UpdateUserStatusRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(staffRbacService.updateUserStatus(actor, id, request, httpRequest));
    }
}
