package com.examthala.dto;

public record PermissionResponse(
        String id,
        String code,
        String name,
        String module,
        String description
) {
}
