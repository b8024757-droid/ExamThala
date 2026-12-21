package com.examthala.dto.platform;

import java.time.Instant;

/**
 * Public receipt returned after persisting a contact enquiry.
 * Honestly reports emailDeliveryStatus ('not_configured' when SMTP is absent).
 */
public record ContactEnquirySubmittedResponse(
        String id,
        String topic,
        String status,
        String emailDeliveryStatus,
        String message,
        Instant createdAt
) {}
