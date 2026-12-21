package com.examthala.dto;

import java.util.List;

/**
 * Role representation aligned with frontend AdminRole model.
 */
public record AdminRoleResponse(
        String id,
        String code,
        String name,
        String description,
        boolean isSystem,
        List<String> permissions
) {
}
