package com.examthala.dto.platform;

import java.time.Instant;

public record ContactEnquiryResponse(
        String id,
        String fullName,
        String email,
        String topic,
        String message,
        String status,
        String emailDeliveryStatus,
        String adminNote,
        String handledByUserId,
        Instant handledAt,
        Instant createdAt,
        Instant updatedAt
) {}
