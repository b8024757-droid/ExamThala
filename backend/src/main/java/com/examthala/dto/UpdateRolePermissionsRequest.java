package com.examthala.dto;

import jakarta.validation.constraints.NotEmpty;
import jakarta.validation.constraints.Size;
import java.util.Set;

public record UpdateRolePermissionsRequest(
        @NotEmpty(message = "At least one permission must be supplied.")
        @Size(max = 100, message = "Too many permissions supplied.")
        Set<String> permissionCodes
) {
}
