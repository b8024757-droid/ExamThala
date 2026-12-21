package com.examthala.controller;

import com.examthala.dto.AcceptInvitationRequest;
import com.examthala.dto.AdminUserResponse;
import com.examthala.service.StaffRbacService;
import io.swagger.v3.oas.annotations.Operation;
import io.swagger.v3.oas.annotations.tags.Tag;
import jakarta.servlet.http.HttpServletRequest;
import jakarta.validation.Valid;
import org.springframework.http.ResponseEntity;
import org.springframework.web.bind.annotation.PostMapping;
import org.springframework.web.bind.annotation.RequestBody;
import org.springframework.web.bind.annotation.RequestMapping;
import org.springframework.web.bind.annotation.RestController;

@RestController
@RequestMapping("/api/v1/invitations")
@Tag(name = "Staff Invitations", description = "Single-use staff invitation acceptance endpoint.")
public class InvitationController {

    private final StaffRbacService staffRbacService;

    public InvitationController(StaffRbacService staffRbacService) {
        this.staffRbacService = staffRbacService;
    }

    @PostMapping("/accept")
    @Operation(
            summary = "Accept a staff invitation",
            description = "Consumes a valid, unexpired, unrevoked single-use invitation token, sets the staff member's BCrypt password, and activates the account.")
    public ResponseEntity<AdminUserResponse> accept(
            @Valid @RequestBody AcceptInvitationRequest request,
            HttpServletRequest httpRequest
    ) {
        return ResponseEntity.ok(staffRbacService.acceptInvitation(request, httpRequest));
    }
}
